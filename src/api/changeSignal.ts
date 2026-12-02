// 같은 브라우저의 다른 탭·창에 "데이터가 바뀌었다"는 신호를 보낸다. 서버에서 오는 알림이 아니라서 다른 기기에는 닿지 않는다.
// 신호를 보낸 탭 자신은 받지 않는다. 그 탭의 화면은 저장 직후 스스로 다시 읽는다.
const CHANNEL = 'withgo-data-changed';
const STORAGE_KEY = 'withgo.data-changed';
const TAB = Math.random().toString(36).slice(2);

/** 저장에 성공한 뒤 한 번 부른다. 신호가 실패해도 저장 결과에는 영향이 없다. */
export function notifyDataChanged(): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL);
      channel.postMessage(TAB);
      channel.close();
    } else {
      localStorage.setItem(STORAGE_KEY, `${TAB}:${Date.now()}`);
    }
  } catch {
    // 신호는 편의 기능이다.
  }
}

/** 다른 탭·창에서 데이터가 바뀌면 onChange를 부른다. 반환 함수로 구독을 끝낸다. */
export function subscribeDataChanged(onChange: () => void): () => void {
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (e) => {
      if (e.data !== TAB) onChange();
    };
    return () => channel.close();
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY && !e.newValue?.startsWith(`${TAB}:`)) onChange();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}
