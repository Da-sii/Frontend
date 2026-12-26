import WebScreen from '@/components/common/WebScreen';
import IngredientGuidesScreen from '@/components/page/native/IngredientGuidesScreen';
import { useWebviewEnabled } from '@/lib/webviewSwitch';

/** 성분 가이드 목록은 web.dasii.kr /ingredients/guides 를 띄운다. */
function IngredientGuidesWeb() {
  return <WebScreen path='/ingredients/guides' />;
}

/** 원격 스위치가 꺼지면 기존 네이티브 화면을 띄운다. */
export default function IngredientGuides() {
  return useWebviewEnabled() ? <IngredientGuidesWeb /> : <IngredientGuidesScreen />;
}
