import { Icon } from './Icon';
import { useTheme } from './useTheme';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const on = theme === 'dark';
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label="다크 모드"
      onClick={toggle}
      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fx-primary ${
        on ? 'border-fx-primary bg-fx-primary-soft text-fx-text' : 'border-fx-border text-fx-text-muted hover:bg-fx-primary-soft'
      } ${className}`}
    >
      <Icon name="moon" className="size-5" />
    </button>
  );
}
