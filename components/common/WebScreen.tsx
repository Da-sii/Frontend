import { trackScreenViewed } from '@/lib/amplitude';
import { getAccessToken, onAuthUserChange } from '@/lib/authToken';
import {
  WEB_ORIGIN,
  WEB_URL,
  WEBVIEW_USER_AGENT_SUFFIX,
  buildAuthReplyScript,
  buildInjectedScript,
  isFromWebOrigin,
  isTabHref,
  parseWebMessage,
  webPathToNativeHref,
} from '@/lib/webBridge';
import { refreshAccessToken } from '@/services';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WebView, {
  type WebViewMessageEvent,
  type WebViewNavigation,
} from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

interface WebScreenProps {
  /** 웹 경로(쿼리 포함). 예: "/", "/category/list?main=..." */
  path: string;
}

/**
 * web.dasii.kr 의 한 화면을 띄운다.
 *
 * 웹 안의 일반 이동(검색, 카테고리 목록 등)은 웹뷰 안에서 처리하고,
 * 상품 상세·추천·마이페이지·다른 탭은 웹이 메시지로 넘겨 네이티브 화면을 연다.
 */
export default function WebScreen({ path }: WebScreenProps) {
  const webviewRef = useRef<WebView>(null);
  const canGoBackRef = useRef(false);
  const [hasError, setHasError] = useState(false);
  const [webviewKey, setWebviewKey] = useState(0);

  // 웹이 인식하는 이 웹뷰의 루트. 쿼리는 빼고 비교한다.
  const root = useMemo(() => new URL(path, WEB_ORIGIN).pathname, [path]);
  const source = useMemo(() => ({ uri: `${WEB_URL}${path}` }), [path]);
  const injected = useMemo(() => buildInjectedScript(root), [root]);

  // Android 뒤로가기: 웹 히스토리가 있으면 웹에서 먼저 뒤로 간다
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!canGoBackRef.current) return false;
        webviewRef.current?.goBack();
        return true;
      });
      return () => sub.remove();
    }, []),
  );

  // 로그인/로그아웃/계정 전환 시 웹이 들고 있던 로그인 상태를 버리도록 새로 고친다
  useEffect(
    () => onAuthUserChange(() => webviewRef.current?.reload()),
    [],
  );

  const onNavigationStateChange = useCallback((nav: WebViewNavigation) => {
    canGoBackRef.current = nav.canGoBack;
  }, []);

  // 웹의 토큰 요청에 답한다. 갱신 실패·비로그인은 null(웹은 비로그인으로 처리).
  // 갱신 실패여도 여기서 로그인 화면으로 보내지 않는다.
  const replyAuth = useCallback(async (id: string, rejected: boolean) => {
    let token: string | null = null;
    try {
      const current = await getAccessToken();
      if (current) token = rejected ? await refreshAccessToken() : current;
    } catch {
      token = null;
    }
    webviewRef.current?.injectJavaScript(buildAuthReplyScript(id, token));
  }, []);

  const onMessage = useCallback((event: WebViewMessageEvent) => {
    // 우리 웹이 아닌 페이지의 메시지는 무시한다
    if (!isFromWebOrigin(event.nativeEvent.url)) return;
    const message = parseWebMessage(event.nativeEvent.data);
    if (!message) return;

    switch (message.type) {
      case 'navigate': {
        const href = webPathToNativeHref(message.path);
        if (!href) return;
        if (isTabHref(href)) router.navigate(href);
        else router.push(href);
        return;
      }
      case 'back':
        // 웹 히스토리가 있으면 웹에서, 없으면 이 네이티브 화면을 닫는다
        if (canGoBackRef.current) webviewRef.current?.goBack();
        else if (router.canGoBack()) router.back();
        return;
      case 'openExternal':
        void Linking.openURL(message.url).catch(() => {});
        return;
      case 'route':
        void trackScreenViewed(`/web${message.path}`, {
          path: message.path,
        }).catch(() => {});
        return;
      case 'auth':
        void replyAuth(message.id, message.rejected === true);
        return;
      case 'login':
        router.push('/auth/login');
        return;
    }
  }, [replyAuth]);

  // 메모리 부족 등으로 웹 프로세스가 종료되면 빈 화면이 남는다.
  // Android 는 reload 로 살아나지 않으므로 웹뷰를 새로 만들어 처음 경로부터 다시 연다.
  const restartWebview = useCallback(() => {
    canGoBackRef.current = false;
    setWebviewKey((key) => key + 1);
  }, []);

  // 브리지가 없는 웹(배포 전)이나 일반 a 태그의 전체 이동에 대한 안전장치:
  // 다른 도메인은 웹뷰 안에서 열지 않는다.
  const onShouldStartLoadWithRequest = useCallback(
    (req: ShouldStartLoadRequest) => {
      const { url } = req;
      // iOS 는 페이지 안 프레임(광고·분석 태그 등)도 물어본다. 막으면 Safari 가 열린다.
      if (req.isTopFrame === false) return true;
      if (url.startsWith('about:') || url.startsWith('data:')) return true;
      let origin: string;
      try {
        origin = new URL(url).origin;
      } catch {
        return false;
      }
      if (origin === WEB_ORIGIN) return true;
      void Linking.openURL(url).catch(() => {});
      return false;
    },
    [],
  );

  if (hasError) {
    return (
      <SafeAreaView className='flex-1 items-center justify-center bg-white'>
        <Text className='text-base text-gray-700 mb-4'>
          화면을 불러오지 못했어요.
        </Text>
        <Pressable
          className='px-5 py-3 rounded-xl bg-gray-900'
          onPress={() => setHasError(false)}
        >
          <Text className='text-white font-n-bd'>다시 시도</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className='flex-1 bg-white' edges={['top']}>
      <WebView
        key={webviewKey}
        ref={webviewRef}
        source={source}
        injectedJavaScriptBeforeContentLoaded={injected}
        applicationNameForUserAgent={WEBVIEW_USER_AGENT_SUFFIX}
        onMessage={onMessage}
        onNavigationStateChange={onNavigationStateChange}
        onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        onError={() => setHasError(true)}
        onHttpError={(e) => {
          if (e.nativeEvent.statusCode >= 500) setHasError(true);
        }}
        onContentProcessDidTerminate={restartWebview}
        onRenderProcessGone={restartWebview}
        startInLoadingState
        renderLoading={() => (
          <View
            style={StyleSheet.absoluteFill}
            className='items-center justify-center bg-white'
          >
            <ActivityIndicator />
          </View>
        )}
        originWhitelist={['https://*', 'http://*']}
        javaScriptEnabled
        domStorageEnabled
        allowsBackForwardNavigationGestures
        allowsInlineMediaPlayback
        setSupportMultipleWindows={false}
        pullToRefreshEnabled
        // iOS 의 'normal' 과 같은 값. 문자열로 주면 Android 에서 앱이 종료된다.
        decelerationRate={0.998}
      />
    </SafeAreaView>
  );
}
