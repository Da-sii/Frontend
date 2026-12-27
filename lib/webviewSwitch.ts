import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';

/**
 * 웹뷰 화면을 원격으로 끄는 스위치.
 *
 * Da-sii/app-config 의 version.json 에서 플랫폼별 webview.enabled 를 읽는다.
 *   { "ios": { ..., "webview": { "enabled": false } }, "android": { ... } }
 *
 * - false 면 기존 네이티브 화면을 띄운다. 값이 없으면 켜진 것으로 본다.
 * - 설정을 못 받으면 마지막으로 받은 값을, 그것도 없으면 켜짐을 쓴다.
 * - 끄기는 받는 즉시 적용하고, 다시 켜기는 다음 실행부터 적용한다
 *   (정상 동작 중인 네이티브 화면을 쓰는 도중에 바꾸지 않기 위해).
 */

const APP_CONFIG_URL =
  (__DEV__ && process.env.EXPO_PUBLIC_APP_CONFIG_URL) ||
  'https://raw.githubusercontent.com/Da-sii/app-config/refs/heads/main/version.json';

const STORAGE_KEY = '@webview_enabled';

export interface PlatformAppConfig {
  minimumVersion: string;
  storeUrl: string;
  webview?: { enabled?: boolean };
}

interface WebviewSwitchState {
  enabled: boolean;
  /** 저장된 값을 읽었는지. 읽기 전에는 화면을 그리지 않는다. */
  isReady: boolean;
}

const useWebviewSwitchStore = create<WebviewSwitchState>(() => ({
  enabled: true,
  isReady: false,
}));

export const useWebviewEnabled = () =>
  useWebviewSwitchStore((state) => state.enabled);

export const useIsWebviewSwitchReady = () =>
  useWebviewSwitchStore((state) => state.isReady);

/** 앱 시작 때 한 번, 마지막으로 받은 값을 불러온다. */
export async function loadWebviewSwitch(): Promise<void> {
  let saved: string | null = null;
  try {
    saved = await AsyncStorage.getItem(STORAGE_KEY);
  } catch {
    // 못 읽으면 기본값(켜짐)
  }
  useWebviewSwitchStore.setState((state) => ({
    // 원격 값이 먼저 도착해 이미 꺼졌다면 그대로 둔다
    enabled: state.enabled && saved !== 'false',
    isReady: true,
  }));
}

/** 원격 설정에서 이 플랫폼의 값을 받고, 웹뷰 스위치를 반영한다. 실패하면 throw 한다. */
export async function fetchAppConfig(): Promise<PlatformAppConfig> {
  const response = await fetch(APP_CONFIG_URL);
  if (!response.ok) throw new Error(`앱 설정 응답 오류: ${response.status}`);
  const config = await response.json();
  const platformConfig: PlatformAppConfig =
    Platform.OS === 'ios' ? config.ios : config.android;

  const enabled = platformConfig.webview?.enabled !== false;
  if (!enabled) useWebviewSwitchStore.setState({ enabled: false });
  await AsyncStorage.setItem(STORAGE_KEY, String(enabled)).catch(() => {});

  return platformConfig;
}
