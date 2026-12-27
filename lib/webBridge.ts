import Constants from 'expo-constants';
import type { Href } from 'expo-router';
import { Platform } from 'react-native';

/**
 * 웹(Da-sii/Web, web.dasii.kr)을 웹뷰로 띄울 때 쓰는 앱 쪽 브리지.
 * 메시지 형식은 Web 저장소의 src/lib/app-bridge.ts 와 맞춰야 한다.
 */

export const WEB_URL = (
  process.env.EXPO_PUBLIC_WEB_URL ?? 'https://web.dasii.kr'
).replace(/\/+$/, '');

export const WEB_ORIGIN = new URL(WEB_URL).origin;

export type WebBridgeMessage =
  | { source: 'dasii-web'; type: 'navigate'; path: string }
  | { source: 'dasii-web'; type: 'openExternal'; url: string }
  | { source: 'dasii-web'; type: 'route'; path: string }
  | { source: 'dasii-web'; type: 'back' }
  /**
   * 로그인 토큰 요청. 앱은 window.__dasiiAppReply({id, token}) 로 답한다(비로그인은 null).
   * rejected: 받은 토큰이 401로 거절됐으니 갱신해서 달라는 뜻.
   */
  | { source: 'dasii-web'; type: 'auth'; id: string; rejected?: boolean }
  /** 로그인이 필요한 기능에서 네이티브 로그인 화면을 연다 */
  | { source: 'dasii-web'; type: 'login' };

/** 이 앱 빌드가 지원하는 브리지 기능. 웹은 이 목록을 보고 기능을 켠다(구버전 앱 대비). */
export const APP_CAPABILITIES = ['auth', 'login'] as const;

/** 웹이 보낸 토큰 요청에 대한 답장 스크립트 */
export function buildAuthReplyScript(id: string, token: string | null): string {
  const payload = JSON.stringify({ id, token });
  return `window.__dasiiAppReply && window.__dasiiAppReply(${payload}); true;`;
}

/** 메시지를 보낸 페이지가 우리 웹인지 확인한다 */
export function isFromWebOrigin(url: string | undefined): boolean {
  if (!url) return false;
  try {
    return new URL(url).origin === WEB_ORIGIN;
  } catch {
    return false;
  }
}

export function parseWebMessage(raw: string): WebBridgeMessage | null {
  try {
    const data = JSON.parse(raw);
    if (data?.source !== 'dasii-web') return null;
    if (data.type === 'navigate' && typeof data.path === 'string') return data;
    if (data.type === 'route' && typeof data.path === 'string') return data;
    if (data.type === 'back') return data;
    if (data.type === 'login') return data;
    if (data.type === 'auth' && typeof data.id === 'string') {
      return {
        source: 'dasii-web',
        type: 'auth',
        id: data.id,
        rejected: data.rejected === true,
      };
    }
    if (data.type === 'openExternal' && typeof data.url === 'string') {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

/** 쿼리를 붙인 웹 경로를 만든다. 빈 값은 뺀다. */
export function buildWebPath(
  pathname: string,
  query?: Record<string, string | undefined | null>,
): string {
  const params = new URLSearchParams();
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

/**
 * 웹 경로를 앱의 네이티브 화면으로 바꾼다.
 * 웹이 네이티브로 넘긴 경로(상품 상세·추천·마이페이지·다른 탭)만 다룬다.
 */
export function webPathToNativeHref(path: string): Href | null {
  const url = new URL(path, WEB_ORIGIN);
  const pathname =
    url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

  const product = pathname.match(/^\/products\/([^/]+)$/);
  if (product) return `/product/${product[1]}/productDetail` as Href;

  if (pathname === '/recommendation' || pathname.startsWith('/recommendation/')) {
    return '/recommendation' as Href;
  }
  if (pathname === '/mypage' || pathname.startsWith('/mypage/')) {
    return '/(tabs)/mypage' as Href;
  }
  if (pathname === '/') return '/(tabs)/home' as Href;
  if (pathname === '/category') return '/(tabs)/category' as Href;
  return null;
}

/** 탭 전환처럼 스택에 쌓지 않고 이동해야 하는 화면 */
export function isTabHref(href: Href): boolean {
  return typeof href === 'string' && href.startsWith('/(tabs)/');
}

/**
 * 페이지가 그려지기 전에 실행되는 스크립트.
 * 웹은 이 표시로 하단 탭 같은 중복 UI를 숨기고 브리지를 켠다.
 */
export function buildInjectedScript(root: string): string {
  const context = JSON.stringify({
    root,
    platform: Platform.OS,
    version: Constants.expoConfig?.version ?? 'unknown',
    capabilities: APP_CAPABILITIES,
  });
  return `
    (function () {
      window.__DASII_APP__ = ${context};
      function mark() {
        if (!document.documentElement) return false;
        document.documentElement.setAttribute('data-dasii-app', '');
        return true;
      }
      // Android 는 <html> 이 생기기 전에 실행될 수 있어, 그때는 생길 때까지 기다린다.
      if (!mark()) {
        new MutationObserver(function (_, observer) {
          if (mark()) observer.disconnect();
        }).observe(document, { childList: true });
      }
    })();
    true;
  `;
}

export const WEBVIEW_USER_AGENT_SUFFIX = `DasiiApp/${
  Constants.expoConfig?.version ?? 'unknown'
}`;
