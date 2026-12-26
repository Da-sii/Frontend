import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { router } from 'expo-router';
import { resetAmplitudeUser } from '../lib/amplitude';
import { clearTokens, getAccessToken, setTokens } from '../lib/authToken';

const baseUrl = process.env.EXPO_PUBLIC_API_URL;

export const axiosInstance = axios.create({
  baseURL: baseUrl,
  withCredentials: true,
});

export const publicAxios = axios.create({
  baseURL: baseUrl,
  withCredentials: false,
});

// ---- 요청 로깅 + accessToken 주입
axiosInstance.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const accessToken = await getAccessToken();

    if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
    return config;
  },
);

// ---- 401 갱신 큐
let isRefreshing = false;
let waitQueue: {
  resolve: (token: string) => void;
  reject: (e: any) => void;
}[] = [];

function flushQueue(token?: string, err?: unknown) {
  waitQueue.forEach((p) => (token ? p.resolve(token) : p.reject(err)));
  waitQueue = [];
}

async function refreshViaCookie() {
  const { data } = await axiosInstance.post('/auth/token/refresh/');
  const newAT = data.access;
  await setTokens(newAT);
  return newAT;
}

// 동시에 여러 곳(인터셉터, 웹뷰 브리지)이 갱신을 요청해도 한 번만 보낸다.
// 서버가 refresh 토큰을 회전·블랙리스트하므로 두 번 보내면 두 번째가 실패해 로그아웃된다.
let refreshInFlight: Promise<string> | null = null;

/**
 * 쿠키의 refresh 토큰으로 access 토큰을 새로 받는다. 실패하면 throw 한다.
 * 화면 이동·토큰 삭제 같은 부수효과는 없다(인터셉터가 따로 처리).
 */
export function refreshAccessToken(): Promise<string> {
  if (!refreshInFlight) {
    refreshInFlight = refreshViaCookie().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

// ✅ refresh 제외 엔드포인트
function shouldSkipRefresh(url?: string) {
  if (!url) return false;
  // 로그인 전 / 인증 시작 단계는 refresh 의미 없음
  return (
    url.includes('/auth/prelogin/') ||
    // url.includes('/auth/login') ||
    // url.includes('/auth/signup') ||
    url.includes('/auth/token/refresh/') // refresh 자체는 재귀 방지
  );
}

axiosInstance.interceptors.response.use(
  (res) => {
    if (__DEV__) {
      const url = (res.config.baseURL || '') + (res.config.url || '');
      console.log('[AXIOS RES] ←', res.status, url);
    }
    return res;
  },
  async (error: AxiosError) => {
    const status = error.response?.status;
    const original = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
      disableRedirect?: boolean;
    };

    if (__DEV__) {
      const cfg = error.config as InternalAxiosRequestConfig | undefined;
      const url = (cfg?.baseURL || '') + (cfg?.url || '');

      console.log('[AXIOS ERR] ←', status, url, 'data=', error.response?.data);
    }

    // ✅ 1) refresh 제외 엔드포인트면 그대로 반환 (덮어쓰기 방지 핵심)
    if (shouldSkipRefresh(original?.url)) {
      return Promise.reject(error);
    }

    // ✅ 2) 401 + 아직 재시도 안 했으면 refresh 시도
    if (status === 401 && !original?._retry) {
      original._retry = true;

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          waitQueue.push({
            resolve: (token) => {
              original.headers.Authorization = `Bearer ${token}`;
              resolve(axiosInstance(original));
            },
            reject: (e) => {
              // ✅ refresh 실패해도 "원래 에러"를 유지
              reject(error);
            },
          });
        });
      }

      isRefreshing = true;

      try {
        const newAT = await refreshAccessToken();
        flushQueue(newAT);
        original.headers.Authorization = `Bearer ${newAT}`;
        return axiosInstance(original);
      } catch (e) {
        flushQueue(undefined, e);
        await clearTokens();
        void resetAmplitudeUser().catch((error) => {
          if (__DEV__) console.warn('[Amplitude] 사용자 식별 해제 실패', error);
        });

        if (!original.disableRedirect) {
          router.replace('/auth/login');
        }

        // ✅ refresh 실패해도 "원래 error"로 reject (덮어쓰기 방지 핵심)
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);
