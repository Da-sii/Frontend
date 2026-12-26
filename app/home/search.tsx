import WebScreen from '@/components/common/WebScreen';
import SearchScreen from '@/components/page/native/SearchScreen';
import { buildWebPath } from '@/lib/webBridge';
import { toHashtagName } from '@/utils/search';
import { useWebviewEnabled } from '@/lib/webviewSwitch';
import { useLocalSearchParams } from 'expo-router';

/**
 * 검색 화면은 web.dasii.kr /search 를 띄운다.
 * 해시태그로 들어오면 '#태그' 검색어로 넘겨, 웹이 해시태그 검색(tag)으로 요청하게 한다.
 */
function SearchWeb() {
  const { word, tag } = useLocalSearchParams<{ word?: string; tag?: string }>();
  const tagName = tag ? toHashtagName(tag) : '';
  const query = tagName ? `#${tagName}` : word;
  return <WebScreen path={buildWebPath('/search', { word: query })} />;
}

/** 원격 스위치가 꺼지면 기존 네이티브 화면을 띄운다. */
export default function Search() {
  return useWebviewEnabled() ? <SearchWeb /> : <SearchScreen />;
}
