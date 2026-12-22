// Auto-growing note body textarea (composer and editor).
import { useLayoutEffect, useRef } from 'react';
import ui from '../data/ui.json';
import { fitText } from '../ui/fitText.ts';

type Props = { value: string; onChange: (text: string) => void; className?: string; autoFocus?: boolean };

export function TextBody({ value, onChange, className, autoFocus }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (ref.current) fitText(ref.current);
  }, [value]);
  useLayoutEffect(() => {
    // A narrower window wraps the text into more lines.
    const refit = () => ref.current && fitText(ref.current);
    window.addEventListener('resize', refit);
    return () => window.removeEventListener('resize', refit);
  }, []);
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
