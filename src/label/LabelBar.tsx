// Fixed, non-dismissable Clone Hackathon label, required by the event: a bar
// along the bottom edge. Text lives in src/data/label.json. The page, the
// dialogs and the panels end above it, all through one length, --label-h. The
// style sheet has a first value for it; the bar then says how tall it really
// is, because the text wraps on a narrow screen or in a larger font. After the
// label comes a link to /about, for a visitor who wants to know more.
import { useEffect, useRef } from 'react';
import about from '../data/about.json';
import label from '../data/label.json';
import { ABOUT } from '../app/address.ts';
import { Link } from '../app/links.tsx';
import styles from './LabelBar.module.css';

export function LabelBar() {
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const publish = () =>
      document.documentElement.style.setProperty('--label-h', `${Math.ceil(el.getBoundingClientRect().height)}px`);
    const watch = new ResizeObserver(publish);
    // Border box: turning the phone changes the padding, not the text.
    watch.observe(el, { box: 'border-box' });
    return () => watch.disconnect();
  }, []);
  return (
    <aside ref={bar} className={styles.bar} aria-label="About this site" data-part="LabelBar" data-testid="event-label">
      <p className={styles.line}>
        <span data-testid="event-label-text">{label.text}</span>{' '}
        <Link className={styles.about} to={ABOUT} data-testid="event-label-about">
          {about.title}
        </Link>
      </p>
    </aside>
  );
}
