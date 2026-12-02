import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { inputCls } from './ui';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface Props {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
}

interface Place {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

const GAP = 4;
const MAX_HEIGHT = 288;

// 브라우저 기본 선택 상자 대신 앱의 색·글씨체·터치 크기를 따르는 목록. 카드 안에서 잘리지 않도록 body에 띄운다.
export function Select({ id, value, onChange, options, placeholder = '선택', ariaLabel }: Props) {
  const listId = `${useId()}-list`;
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [place, setPlace] = useState<Place | null>(null);

  const selectedIdx = options.findIndex((o) => o.value === value);
  const selected = options[selectedIdx];

  const step = (from: number, dir: 1 | -1) => {
    for (let i = from + dir; i >= 0 && i < options.length; i += dir) if (!options[i].disabled) return i;
    return from;
  };

  const show = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - GAP - 8;
    const above = r.top - GAP - 8;
    const flip = below < 200 && above > below;
    setPlace(
      flip
        ? { left: r.left, width: r.width, bottom: window.innerHeight - r.top + GAP, maxHeight: Math.min(MAX_HEIGHT, above) }
        : { left: r.left, width: r.width, top: r.bottom + GAP, maxHeight: Math.min(MAX_HEIGHT, below) },
    );
    setActive(selectedIdx >= 0 && !options[selectedIdx].disabled ? selectedIdx : step(-1, 1));
    setOpen(true);
  };

  const pick = (i: number) => {
    if (i < 0 || options[i].disabled) return;
    onChange(options[i].value);
    setOpen(false);
    btn.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (btn.current?.contains(t) || list.current?.contains(t)) return;
      setOpen(false);
    };
    const onScroll = (e: Event) => {
      if (!list.current?.contains(e.target as Node)) setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  useEffect(() => {
    if (open && active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, listId]);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        show();
      }
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActive((a) => step(a, 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActive((a) => step(a, -1));
        break;
      case 'Home':
        e.preventDefault();
        setActive(step(-1, 1));
        break;
      case 'End':
        e.preventDefault();
        setActive(step(options.length, -1));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        pick(active);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        break;
      case 'Tab':
        setOpen(false);
        break;
    }
  };

  return (
    <>
      <button
        ref={btn}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        className={`${inputCls} flex cursor-pointer items-center justify-between gap-2 text-left`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
      >
        <span className={`min-w-0 flex-1 truncate ${selected ? '' : 'text-fx-text-muted'}`}>{selected ? selected.label : placeholder}</span>
        <Icon name="chevronDown" className={`size-4 shrink-0 text-fx-text-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open &&
        place &&
        createPortal(
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            className="fixed z-50 overflow-y-auto rounded-xl border border-fx-border bg-fx-surface p-1 text-fx-text shadow-lg"
            style={{ left: place.left, width: place.width, top: place.top, bottom: place.bottom, maxHeight: place.maxHeight }}
          >
            {options.map((o, i) => {
              const on = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={on}
                  aria-disabled={o.disabled || undefined}
                  onPointerDown={(e) => e.preventDefault()}
                  onPointerEnter={() => !o.disabled && setActive(i)}
                  onClick={() => pick(i)}
                  className={`flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm ${
                    o.disabled ? 'cursor-not-allowed text-fx-text-muted opacity-60' : 'cursor-pointer'
                  } ${i === active && !o.disabled ? 'bg-fx-primary-soft' : ''} ${on ? 'font-semibold' : ''}`}
                >
                  <span className="min-w-0 break-words">{o.label}</span>
                  {on && <Icon name="check" className="size-4 shrink-0 text-fx-primary" />}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </>
  );
}
