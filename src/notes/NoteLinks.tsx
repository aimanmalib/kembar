// Links in notes (ADR 0029): addresses inside a card's text, and the list of
// addresses under the editor's text field, which cannot hold links itself.
// They open in a new tab and the other site is not told where from.
import ui from '../data/ui.json';
import type { NoteBody } from '../store/model.ts';
import { Icon } from '../ui/Icon.tsx';
import { linkParts, linksIn } from './links.ts';
import styles from './NoteLinks.module.css';

const outside = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** Card text. `data-note-link` lets a press on the link still hold or drag the card (useCardDrag). */
export function LinkedText({ text }: { text: string }) {
  return linkParts(text).map((p, i) =>
    p.href ? (
      <a key={i} href={p.href} {...outside} className={styles.inline} draggable={false} data-note-link="">
        {p.text}
      </a>
    ) : (
      p.text
    ),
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
