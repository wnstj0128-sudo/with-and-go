import { useEffect, useRef, useState } from 'react';
import { SHIPMENT_FLOW, SHIPMENT_STATUS_LABEL } from '../../api/types';
import type { Shipment, ShipmentStatus } from '../../api/types';
import { fmtDateTime } from './format';

const STEP_LABEL: Record<ShipmentStatus, string> = {
  scheduled: '배차',
  picked_up: '상차',
  in_transit: '운송',
  delivered: '인계',
};

function TruckMark() {
  return (
    <svg viewBox="0 0 28 24" fill="none" aria-hidden="true" className="shipment-truck">
      <g className="shipment-truck__body" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 5.5h13v12H3zM16 10h5l4 4v3.5h-9" />
        <path d="M20.5 10.5V14H25" />
      </g>
      <g fill="var(--fx-color-surface)" stroke="currentColor" strokeWidth="1.7">
        <circle cx="8" cy="18" r="3" />
        <circle cx="21" cy="18" r="3" />
      </g>
      <g className="shipment-truck__wheel" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        <path d="M8 16.8v2.4M6.8 18h2.4" />
      </g>
      <g className="shipment-truck__wheel" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
        <path d="M21 16.8v2.4M19.8 18h2.4" />
      </g>
    </svg>
  );
}

/** The recorded status controls the step; motion never changes shipment data. */
export function ShipmentTimeline({ shipment, showRoute = false }: { shipment: Shipment; showRoute?: boolean }) {
  const current = SHIPMENT_FLOW.indexOf(shipment.status);
  const moving = shipment.status === 'in_transit';
  const panelRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);

  useEffect(() => {
    if (!moving) return;
    const node = panelRef.current;
    const onVisibility = () => setPageVisible(document.visibilityState === 'visible');
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    const observer = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.1 })
      : null;
    if (node && observer) observer.observe(node);
    else setVisible(true);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [moving]);

  return (
    <div ref={panelRef} className="shipment-journey" data-running={moving && !paused && visible && pageVisible}>
      <div className="shipment-journey__status">
        <span className="shipment-journey__status-label"><span className="shipment-journey__status-dot" aria-hidden="true" />{SHIPMENT_STATUS_LABEL[shipment.status]}</span>
        {moving && (
          <button
            type="button"
            className="shipment-motion-toggle"
            aria-label={paused ? '운송 애니메이션 재생' : '운송 애니메이션 일시 정지'}
            title={paused ? '애니메이션 재생' : '애니메이션 일시 정지'}
            onClick={() => setPaused((value) => !value)}
          >
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {paused ? <path d="m7 4 9 6-9 6V4Z" /> : <path d="M7 5v10M13 5v10" />}
            </svg>
          </button>
        )}
      </div>
      {showRoute && (
        <div className="shipment-journey__route">
          <div><span className="shipment-journey__route-label">출발</span><strong>{shipment.fromAddress}</strong></div>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg>
          <div><span className="shipment-journey__route-label">도착</span><strong>{shipment.toName}</strong></div>
        </div>
      )}
      <ol className="shipment-steps" aria-label="운송 단계">
        {SHIPMENT_FLOW.map((status, i) => {
          const reached = i <= current;
          const isCurrent = i === current;
          const truck = isCurrent && status !== 'delivered';
          const activeSegment = moving && isCurrent && i < SHIPMENT_FLOW.length - 1;
          return (
            <li key={status} className="shipment-step" data-reached={reached} aria-current={isCurrent ? 'step' : undefined}>
              {i < SHIPMENT_FLOW.length - 1 && (
                <svg className="shipment-step__link" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
                  <path className="shipment-step__rail" d="M0 2H100" />
                  {i < current && <path className="shipment-step__completed" d="M0 2H100" />}
                  {activeSegment && <path className="shipment-step__flow" d="M0 2H100" />}
                </svg>
              )}
              <span className={`shipment-step__marker ${truck ? 'shipment-step__marker--current' : ''}`}>
                {truck ? (
                  <TruckMark />
                ) : reached ? (
                  <span className="shipment-step__dot shipment-step__dot--done">
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 10 3.2 3.2L15 6.5" /></svg>
                  </span>
                ) : (
                  <span className="shipment-step__dot" />
                )}
              </span>
              <span className="shipment-step__label">{STEP_LABEL[status]}</span>
            </li>
          );
        })}
      </ol>
      <details className="shipment-records">
        <summary>
          운송 기록 <span className="shipment-records__count">{shipment.events.length}건</span>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 8 4 4 4-4" /></svg>
        </summary>
        <ol>
          {shipment.events.map((event, i) => (
            <li key={`${event.status}-${event.at}-${i}`}>
              <div className="shipment-records__event"><strong>{STEP_LABEL[event.status]}</strong><time dateTime={event.at}>{fmtDateTime(event.at)}</time></div>
              <p>{event.note || SHIPMENT_STATUS_LABEL[event.status]}{event.by && <span> · {event.by}</span>}</p>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
