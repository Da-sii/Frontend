import WebScreen from '@/components/common/WebScreen';
import BannerScreen from '@/components/page/native/BannerScreen';
import { useWebviewEnabled } from '@/lib/webviewSwitch';
import { useLocalSearchParams } from 'expo-router';

/** 배너 상세는 web.dasii.kr /banners/:id 를 띄운다. id 는 배너 order 다. */
function BannerWeb() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WebScreen path={`/banners/${encodeURIComponent(id ?? '')}`} />;
}

/** 원격 스위치가 꺼지면 기존 네이티브 화면을 띄운다. */
export default function Banner() {
  return useWebviewEnabled() ? <BannerWeb /> : <BannerScreen />;
}
