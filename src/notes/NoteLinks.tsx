// Links in notes (ADR 0029): addresses inside a card's text, and the list of
// addresses under the editor's text field, which cannot hold links itself.
// They open in a new tab and the other site is not told where from.
import { useEffect, useRef } from 'react';
import ui from '../data/ui.json';
import type { NoteBody } from '../store/model.ts';
import { Icon } from '../ui/Icon.tsx';
import { linkParts, linksIn, shortAddress } from './links.ts';
import styles from './NoteLinks.module.css';

const outside = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** Card text, with each address shortened on screen only: the link and its tooltip hold all of it.
    `data-note-link` lets a press on the link still hold or drag the card (useCardDrag). */
export function LinkedText({ text }: { text: string }) {
  return linkParts(text).map((p, i) =>
    p.href ? (
      <a key={i} href={p.href} title={p.href} {...outside} className={styles.inline} draggable={false} data-note-link="">
        {shortAddress(p.text)}
      </a>
    ) : (
      p.text
    ),
  );
}

/** How far past the cut a link must reach to count as showing: less than a line, more than the
    few pixels by which the letters of the first hidden line stand above it. */
const CUT_PX = 4;

/** A card's text, cut after a set number of lines. A link below the cut leaves the Tab order (the
    editor lists it), and the text never stays scrolled: both would hide the start of the note. */
export function CardText({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const links = ref.current?.querySelectorAll('a') ?? [];
    if (!links.length) return;
    const watch = new IntersectionObserver(
      (seen) => {
        for (const { target, isIntersecting } of seen) (target as HTMLElement).tabIndex = isIntersecting ? 0 : -1;
      },
      { root: ref.current, rootMargin: `0px 0px -${CUT_PX}px` },
    );
    for (const a of links) watch.observe(a);
    return () => watch.disconnect();
  }, [text]);
  return (
    <p ref={ref} className={className} dir="auto" data-testid="card-text" onScroll={(e) => (e.currentTarget.scrollTop = 0)}>
      <LinkedText text={text} />
      {/* WebKit moves a link that is the whole last line up to the cut, over the end of the line
          there. With an empty element after it, the link stays in its place. */}
      <span />
    </p>
  );
}

export function EditorLinks({ body }: { body: NoteBody }) {
  const links = linksIn(body);
  if (!links.length) return null;
  return (
    <ul className={styles.list} aria-label={ui.links.inNote} data-testid="editor-links">
      {links.map((l) => (
        <li key={l.href}>
          <a href={l.href} {...outside} className={styles.row} title={ui.links.open}>
            <Icon name="link" size={18} />
            <span>{l.text}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
