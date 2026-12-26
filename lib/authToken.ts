// 토큰 관리 유틸
import * as SecureStore from 'expo-secure-store';
import { KEYS } from '../constants/storage';

// 인터셉터가 요청마다 SecureStore I/O를 하지 않고, 앱 실행 이후에는 메모리에서 바로 가져오기 위한 메모리 캐시
let memAT: string | null = null;
let memRT: string | null = null;

// ---- 로그인 사용자 변경 알림
// 웹뷰처럼 로그인 상태를 따로 들고 있는 화면이 로그인/로그아웃/계정 전환 때 새로 고치도록 알린다.
// 토큰 갱신(같은 사용자)에는 알리지 않는다.
type AuthUserListener = (userId: string | null) => void;
const authUserListeners = new Set<AuthUserListener>();
// undefined: 아직 모름(앱 시작 직후). 첫 확인 때는 알리지 않는다.
let knownUserId: string | null | undefined;

function updateKnownUser(token: string | null) {
  const userId = token ? getUserIdFromAccessToken(token) : null;
  const previous = knownUserId;
  knownUserId = userId;
  if (previous === undefined || previous === userId) return;
  authUserListeners.forEach((listener) => listener(userId));
}

/** 로그인 사용자가 바뀔 때(로그인, 로그아웃, 계정 전환) 호출된다. 해제 함수를 돌려준다. */
export function onAuthUserChange(listener: AuthUserListener) {
  authUserListeners.add(listener);
  return () => {
    authUserListeners.delete(listener);
  };
}

export async function getAccessToken() {
  if (memAT !== null) return memAT;
  memAT = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
  if (knownUserId === undefined) updateKnownUser(memAT);
  return memAT;
}

export function getUserIdFromAccessToken(token: string): string | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;

    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      '=',
    );
    const claims = JSON.parse(globalThis.atob(padded)) as {
      user_id?: string | number;
    };

    return claims.user_id == null ? null : String(claims.user_id);
  } catch {
    return null;
  }
}

export async function setAccessToken(token: string) {
  memAT = token;
  updateKnownUser(token);
  return SecureStore.setItemAsync(KEYS.ACCESS_TOKEN, token);
}

export async function getRefreshToken() {
  if (memRT !== null) return memRT;
  memRT = await SecureStore.getItemAsync(KEYS.REFRESH_TOKEN);
  return memRT;
}

export async function setTokens(at: string) {
  memAT = at;
  updateKnownUser(at);
  await SecureStore.setItemAsync(KEYS.ACCESS_TOKEN, at);
  // if (rt) {
  //   memRT = rt;
  //   await SecureStore.setItemAsync(KEYS.REFRESH_TOKEN, rt);
  // }
}

export async function clearTokens() {
  memAT = null;
  memRT = null;
  await Promise.all([
    SecureStore.deleteItemAsync(KEYS.ACCESS_TOKEN),
    SecureStore.deleteItemAsync(KEYS.REFRESH_TOKEN),
  ]);
  // 저장소에서 지운 뒤 알린다. 먼저 알리면 새로 고친 웹뷰가 아직 남은 옛 토큰을 다시 읽을 수 있다.
  updateKnownUser(null);
}
