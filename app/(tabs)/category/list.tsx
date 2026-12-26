import WebScreen from '@/components/common/WebScreen';
import CategoryListScreen from '@/components/page/native/CategoryListScreen';
import { buildWebPath } from '@/lib/webBridge';
import { useWebviewEnabled } from '@/lib/webviewSwitch';
import { useLocalSearchParams } from 'expo-router';

/** 카테고리 상품 목록. 네이티브에서 들어오는 main/middle/sub 를 웹 쿼리로 넘긴다. */
function CategoryListWeb() {
  const { main, middle, sub } = useLocalSearchParams<{
    main?: string;
    middle?: string;
    sub?: string;
  }>();
  return (
    <WebScreen path={buildWebPath('/category/list', { main, middle, sub })} />
  );
}

/** 원격 스위치가 꺼지면 기존 네이티브 화면을 띄운다. */
export default function CategoryList() {
  return useWebviewEnabled() ? <CategoryListWeb /> : <CategoryListScreen />;
}
