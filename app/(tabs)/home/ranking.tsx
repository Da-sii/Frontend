import WebScreen from '@/components/common/WebScreen';
import RankingScreen from '@/components/page/native/RankingScreen';
import { useWebviewEnabled } from '@/lib/webviewSwitch';

/** 랭킹 화면은 web.dasii.kr /ranking 을 띄운다. */
function RankingWeb() {
  return <WebScreen path='/ranking' />;
}

/** 원격 스위치가 꺼지면 기존 네이티브 화면을 띄운다. */
export default function Ranking() {
  return useWebviewEnabled() ? <RankingWeb /> : <RankingScreen />;
}
