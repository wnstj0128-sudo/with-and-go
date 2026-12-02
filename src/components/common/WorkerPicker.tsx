import { useState } from 'react';
import type { Staff } from '../../api/types';
import { Select } from './Select';
import { Field } from './ui';

const KEY = 'nanum.worker';

export function useWorker(): [string, (n: string) => void] {
  const [name, setName] = useState(() => localStorage.getItem(KEY) ?? '');
  const set = (n: string) => {
    setName(n);
    localStorage.setItem(KEY, n);
  };
  return [name, set];
}

export function WorkerPicker({ staff, value, onChange }: { staff: Staff[]; value: string; onChange: (n: string) => void }) {
  return (
    <Field label="처리자" htmlFor="worker">
      <Select
        id="worker"
        value={value || staff[0]?.name || ''}
        onChange={onChange}
        options={staff.map((s) => ({ value: s.name, label: `${s.name} · ${s.role}` }))}
      />
    </Field>
  );
}
