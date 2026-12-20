// Auto-growing note body textarea (composer and editor).
import { useLayoutEffect, useRef } from 'react';
import ui from '../data/ui.json';

type Props = { value: string; onChange: (text: string) => void; className?: string; autoFocus?: boolean };

export function TextBody({ value, onChange, className, autoFocus }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  useLayoutEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  return (
    <textarea
      ref={ref}
      className={className}
      placeholder={ui.composer.placeholder}
      aria-label={ui.composer.placeholder}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
