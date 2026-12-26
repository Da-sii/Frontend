import type { SmallCategory } from '@/types/models/product';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, Text, View } from 'react-native';

type Props = {
  smallCategories: SmallCategory[];
};

const FUNCTIONAL_CATEGORIES = new Set([
  '체지방관리',
  '체지방감소',
  '장건강개선',
  '혈당조절',
  '혈당관리',
]);

export default function CategorySection({ smallCategories }: Props) {
  const visibleCategories = smallCategories.filter(({ category }) =>
    FUNCTIONAL_CATEGORIES.has(category.replace(/\s/g, '')),
  );

  if (visibleCategories.length === 0) return null;

  return (
    // 아래 섹션(기능성 원료)이 자체 위 패딩 20px을 갖고 있어, 아래 여백은 0으로 두고 위 여백을 20px로 맞춰 위아래 간격을 같게 합니다.
    <View className='px-5 pt-5'>
      <LinearGradient
        colors={['#FDFFFB', '#F5FDFE']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingHorizontal: 20,
          paddingVertical: 15,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: '#82E3AF33',
        }}
      >
        {/* 줄바꿈(flexWrap) 배치를 LinearGradient에 직접 주면 아이콘 줄이 약 2pt 아래로 내려가서, 안쪽 View로 분리해 박스 안 위아래 여백을 맞춥니다. */}
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 20,
          }}
        >
          {visibleCategories.map(({ category, iconUrl }, index) => (
            <View
              key={`${category}-${index}`}
              className='flex-row items-center gap-1'
            >
              {iconUrl !== '' && (
                <Image
                  source={{ uri: iconUrl }}
                  style={{ width: 26, height: 26 }}
                  resizeMode='contain'
                  accessible={false}
                />
              )}
              <Text className='text-c2 font-n-bd text-gray-900'>
                {category}
              </Text>
            </View>
          ))}
        </View>
      </LinearGradient>
    </View>
  );
}
