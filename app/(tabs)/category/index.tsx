import WebScreen from '@/components/common/WebScreen';
import CategoryScreen from '@/components/page/native/CategoryScreen';
import { useWebviewEnabled } from '@/lib/webviewSwitch';

/** 카테고리 탭은 web.dasii.kr /category 를 띄운다. */
function CategoryWeb() {
  return <WebScreen path='/category' />;
}

/** 원격 스위치가 꺼지면 기존 네이티브 화면을 띄운다. */
export default function Category() {
  return useWebviewEnabled() ? <CategoryWeb /> : <CategoryScreen />;
}
