import { useEffect, useRef } from 'react';
import { notifyDataChanged, subscribeDataChanged } from '../../api/changeSignal';

// 접수 저장·취소처럼 화면에서 일어난 변경도 같은 신호로 보낸다. 서버에서 오는 알림이 아니다.
/** 저장에 성공한 뒤 한 번 부른다. 신호가 실패해도 결과에는 영향이 없다. */
export function notifyDonationCreated(): void {
  notifyDataChanged();
}

// 신호가 연달아 오면 마지막 신호 뒤 이 시간만 기다렸다가 한 번만 부른다.
const SETTLE_MS = 300;

/** 다른 탭·창에서 데이터가 바뀌면 onSignal을 부른다. 화면은 이때 서버에서 다시 읽는다. */
export function useOnDataChanged(onSignal: () => void): void {
  const ref = useRef(onSignal);
  ref.current = onSignal;

  useEffect(() => {
    let timer: number | undefined;
    const off = subscribeDataChanged(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ref.current(), SETTLE_MS);
    });
    return () => {
      window.clearTimeout(timer);
      off();
    };
  }, []);
}

/** 이전 이름. 접수 화면들이 그대로 쓴다. */
export const useOnDonationCreated = useOnDataChanged;
