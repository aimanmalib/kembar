// Fixed, non-dismissable Clone Hackathon label, required by the event. Text
// lives in src/data/label.json. It ignores pointer events so it never blocks the clone.
// On a narrow screen the text wraps, so the pill tells the page how tall it is
// (--pill-h) and the toast stays above it.
import { useEffect, useRef } from 'react';
import label from '../data/label.json';
import styles from './LabelPill.module.css';

export function LabelPill() {
  const pill = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = pill.current;
    if (!el) return;
    const publish = () => document.documentElement.style.setProperty('--pill-h', `${el.offsetHeight}px`);
    const watch = new ResizeObserver(publish);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <aside ref={pill} className={styles.pill} aria-label="About this site" data-part="LabelPill" data-testid="label-pill">
      {label.text}
    </aside>
  );
}
