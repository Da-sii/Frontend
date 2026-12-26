import WebScreen from '@/components/common/WebScreen';
import IngredientGuideDetailScreen from '@/components/page/native/IngredientGuideDetailScreen';
import { buildWebPath } from '@/lib/webBridge';
import { useWebviewEnabled } from '@/lib/webviewSwitch';
import { useLocalSearchParams } from 'expo-router';

/** 성분 가이드 상세는 web.dasii.kr /ingredients/guides/:id 를 띄운다. */
function IngredientGuideDetailWeb() {
  const { id, from } = useLocalSearchParams<{
    id: string;
    from?: 'list' | 'product';
  }>();
  return (
    <WebScreen
      path={buildWebPath(`/ingredients/guides/${encodeURIComponent(id ?? '')}`, {
        from: from === 'product' ? 'product' : undefined,
      })}
    />
  );
}

/** 원격 스위치가 꺼지면 기존 네이티브 화면을 띄운다. */
export default function IngredientGuideDetail() {
  return useWebviewEnabled() ? <IngredientGuideDetailWeb /> : <IngredientGuideDetailScreen />;
}
