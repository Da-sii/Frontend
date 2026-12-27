import WebScreen from '@/components/common/WebScreen';
import HomeScreen from '@/components/page/native/HomeScreen';
import RecommendationPromptBottomSheet from '@/components/page/home/RecommendationPromptBottomSheet';
import { useFetchMainScreenQuery } from '@/hooks/useProductQueries';
import { useWebviewEnabled } from '@/lib/webviewSwitch';
import { router, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

/** 홈 화면은 web.dasii.kr "/" 를 띄운다. 약관 확인과 추천 안내 시트는 네이티브에서 처리한다. */
function HomeWeb() {
  const { data: mainScreenInfo, isLoading } = useFetchMainScreenQuery();
  const isTermsAgreed = mainScreenInfo?.user?.isTermsAgreed;
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading) return;
    if (!mainScreenInfo) return;

    // 이미 약관 화면이면 스킵(루프 방지)
    if (pathname?.includes('/terms')) return;

    // ✅ 약관 미동의인 경우에만 강제 이동
    if (isTermsAgreed === false) {
      router.replace({ pathname: '/terms', params: { mode: 'terms' } });
    }
  }, [isLoading, mainScreenInfo, isTermsAgreed, pathname]);

  return (
    <View className='flex-1 bg-white'>
      <WebScreen path='/' />
      <RecommendationPromptBottomSheet />
    </View>
  );
}

/** 원격 스위치가 꺼지면 기존 네이티브 화면을 띄운다. */
export default function Home() {
  return useWebviewEnabled() ? <HomeWeb /> : <HomeScreen />;
}
