import recommendationPromptImage from '@/assets/images/home/recommendation-prompt.png';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const DISMISS_STORAGE_KEY = 'homeRecommendationPromptDismissed';

/** 기기 기준 오늘 날짜(YYYY-MM-DD). toISOString은 UTC라 한국 시간 오전 9시에 날짜가 바뀌어 쓰지 않습니다. */
function getLocalDateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export default function RecommendationPromptBottomSheet() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const loadDismissedState = async () => {
      // '오늘 그만 보기'를 누른 날에만 숨기고, 다음 날부터 다시 노출합니다.
      const dismissedDate = await AsyncStorage.getItem(DISMISS_STORAGE_KEY);
      setIsVisible(dismissedDate !== getLocalDateKey());
    };

    loadDismissedState().catch(() => setIsVisible(true));
  }, []);

  const handleDismissToday = async () => {
    setIsVisible(false);
    try {
      await AsyncStorage.setItem(DISMISS_STORAGE_KEY, getLocalDateKey());
    } catch {
      // 저장에 실패해도 현재 세션에서는 시트를 닫습니다.
    }
  };

  const handleStartRecommendation = () => {
    setIsVisible(false);
    router.push('/recommendation' as never);
  };

  return (
    <Modal
      transparent
      animationType='fade'
      visible={isVisible}
      statusBarTranslucent
      onRequestClose={() => setIsVisible(false)}
    >
      <View className='justify-end flex-1 bg-black/60'>
        <View className='w-full overflow-hidden bg-white rounded-t-2xl'>
          <View className='h-[150px] bg-[#CFE1FF] px-10 pt-[27px]'>
            <Text className='text-sm text-gray-900 font-n-eb'>
              내 몸에 맞는 보조제 추천받기
            </Text>
            <Text className='mt-[7px] text-c2 text-gray-600 font-n-bd'>
              어떤 게 좋을지 몰라 고민인 당신에게,{`\n`}
              <Text className='text-green-600'>3분</Text> 만에 딱 맞는 보조제를
              알려드려요!
            </Text>

            <Pressable
              onPress={handleStartRecommendation}
              className='mt-[20px] self-start flex-row items-center rounded-[22px] bg-gray-50 py-[6px] px-[10px]'
              accessibilityRole='button'
              accessibilityLabel='보조제 추천 받기'
            >
              <Text className='text-gray-600 text-c2 font-n-bd'>
                추천받으러 가기
              </Text>
              <Text className='ml-[5px] text-c2 font-n-bd text-gray-600'>
                →
              </Text>
            </Pressable>

            <Image
              source={recommendationPromptImage}
              className='absolute bottom-[0px] right-[0px] h-[150px] w-[190px]'
              resizeMode='contain'
              accessibilityIgnoresInvertColors
            />
          </View>

          <View className='h-[63px] flex-row py-[10px] justify-between px-6'>
            <Pressable
              hitSlop={8}
              onPress={handleDismissToday}
              accessibilityRole='button'
            >
              <Text className='text-gray-300 text-c2 font-n-bd'>
                오늘 그만 보기
              </Text>
            </Pressable>
            <Pressable
              hitSlop={8}
              onPress={() => setIsVisible(false)}
              accessibilityRole='button'
            >
              <Text className='text-gray-900 text-c2 font-n-bd'>닫기</Text>
            </Pressable>
          </View>

          <SafeAreaView className='bg-white' edges={['bottom']} />
        </View>
      </View>
    </Modal>
  );
}
