// W02 checklist editor (composer and editor dialog): add, tick, edit, delete,
// a "N Checked items" section, and reorder by dragging the handle or with
// Alt+ArrowUp / Alt+ArrowDown in an item. M07: with an item's checkbox focused,
// n / p go to the next / previous item and Shift+N / Shift+P move it.
// H08: Ctrl+] / Ctrl+[ in an item indent it one level or bring it back.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import ui from '../data/ui.json';
import doc from '../data/shortcuts.json';
import { checkShortcuts, type ShortcutDoc } from '../data/shortcuts.ts';
import { comboOf, index, isTyping } from '../keys/match.ts';
import type { ListItem } from '../store/model.ts';
import { Icon } from '../ui/Icon.tsx';
import { IconButton } from '../ui/IconButton.tsx';
import { checked, indentItem, insertAfter, moveItem, reorder, setItem, shownIndented, unchecked } from './listItems.ts';
import styles from './ListEditor.module.css';

type Props = { items: ListItem[]; onChange: (items: ListItem[]) => void; autoFocus?: boolean };

const byCombo = index(checkShortcuts(doc as ShortcutDoc));

const newItem = (text = ''): ListItem => ({ id: `item-${crypto.randomUUID()}`, text, checked: false });

export function checkedHeading(n: number): string {
  return n === 1 ? ui.editor.checkedSectionOne : ui.editor.checkedSection.replace('{n}', String(n));
}

export function ListEditor({ items, onChange, autoFocus }: Props) {
  const inputs = useRef(new Map<string, HTMLInputElement>());
  const adder = useRef<HTMLInputElement>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const boxes = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (autoFocus) adder.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (!focus) return;
    const el = inputs.current.get(focus);
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
    setFocus(null);
  }, [focus, items]);

  /** M07 item shortcuts; rows are in screen order (unchecked, then checked). */
  const onItemKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || isTyping(e.target)) return;
    const id = (e.target as Element).closest<HTMLElement>('[data-item-id]')?.dataset.itemId;
    const shortcut = id ? byCombo.get(comboOf(e))?.id : undefined;
    if (!id || !shortcut?.startsWith('item-')) return;
    e.preventDefault();
    e.stopPropagation();
    const rows = [...unchecked(items), ...checked(items)];
    const at = rows.findIndex((i) => i.id === id);
    if (shortcut === 'item-next' || shortcut === 'item-prev') {
      const to = rows[at + (shortcut === 'item-next' ? 1 : -1)];
      if (to) boxes.current.get(to.id)?.focus();
    } else if (!rows[at]?.checked) {
      // The row keeps its key, so React DOM moves the focused checkbox and puts
      // focus back on it after the commit (ADR 0016); e2e/reorder.spec.ts checks it.
      change(moveItem(items, id, shortcut === 'item-move-next' ? 1 : -1));
    }
  };

  const change = (next: ListItem[], focusId?: string) => {
    onChange(next);
    if (focusId) setFocus(focusId);
  };

  const row = (item: ListItem) => (
    <li
      key={item.id}
      className={styles.row}
      data-testid="list-item"
      data-item-id={item.id}
      data-checked={item.checked}
      data-indent={shownIndented(items, item) || undefined}
      aria-level={shownIndented(items, item) ? 2 : undefined}
      data-dragging={dragging === item.id || undefined}
      onDragOver={(e) => {
        if (dragging && !item.checked) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (!dragging) return;
        const box = e.currentTarget.getBoundingClientRect();
        const where = e.clientY > box.top + box.height / 2 ? 'after' : 'before';
        change(reorder(items, dragging, item.id, where));
        setDragging(null);
      }}
    >
      {!item.checked ? (
        <span
          className={styles.handle}
          draggable
          title={ui.editor.moveItem}
          aria-hidden="true"
          data-testid="drag-handle"
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', item.id);
            setDragging(item.id);
          }}
          onDragEnd={() => setDragging(null)}
        >
          <Icon name="drag_indicator" size={18} />
        </span>
      ) : (
        <span className={styles.handle} />
      )}
      <button
        type="button"
        role="checkbox"
        ref={(el) => {
          if (el) boxes.current.set(item.id, el);
          else boxes.current.delete(item.id);
        }}
        aria-keyshortcuts={item.checked ? 'n p' : 'n p Shift+N Shift+P'}
        aria-checked={item.checked}
        aria-label={`${item.checked ? ui.card.untick : ui.card.tick}: ${item.text}`}
        className={styles.box}
        onClick={() => change(setItem(items, item.id, { checked: !item.checked }))}
      >
        <Icon name={item.checked ? 'check_box' : 'check_box_outline_blank'} size={18} />
      </button>
      <input
        ref={(el) => {
          if (el) inputs.current.set(item.id, el);
          else inputs.current.delete(item.id);
        }}
        className={styles.text}
        value={item.text}
        aria-label={ui.editor.listItem}
        aria-keyshortcuts={item.checked ? undefined : 'Alt+ArrowUp Alt+ArrowDown Control+] Control+['}
        onChange={(e) => change(setItem(items, item.id, { text: e.target.value }))}
        onKeyDown={(e) => {
          const shortcut = byCombo.get(comboOf(e))?.id;
          if (shortcut === 'indent' || shortcut === 'dedent') {
            e.preventDefault();
            change(indentItem(items, item.id, shortcut === 'indent'));
          } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !item.checked) {
            e.preventDefault();
            change(moveItem(items, item.id, e.key === 'ArrowUp' ? -1 : 1), item.id);
          } else if (e.key === 'Enter' && !item.checked) {
            e.preventDefault();
            const next = newItem();
            change(insertAfter(items, item.id, next), next.id);
          } else if (e.key === 'Backspace' && item.text === '') {
            e.preventDefault();
            const open = unchecked(items);
            const prev = open[open.findIndex((i) => i.id === item.id) - 1];
            change(
              items.filter((i) => i.id !== item.id),
              prev?.id,
            );
          }
        }}
      />
      <IconButton
        icon="close"
        label={ui.editor.removeItem}
        size="small"
        className={styles.remove}
        onClick={() => change(items.filter((i) => i.id !== item.id))}
      />
    </li>
  );

  const done = checked(items);
  return (
    <div className={styles.list} data-testid="list-editor" onKeyDown={onItemKey}>
      <ul className={styles.rows}>{unchecked(items).map(row)}</ul>
      <div className={styles.adder}>
        <Icon name="add" size={18} />
        <input
          ref={adder}
          className={styles.text}
          placeholder={ui.editor.listItem}
          aria-label={ui.editor.listItem}
          value=""
          data-testid="list-add"
          onChange={(e) => {
            const next = newItem(e.target.value);
            change(insertAfter(items, null, next), next.id);
          }}
        />
      </div>
      {done.length > 0 && (
        <>
          <p className={styles.checkedHeading} data-testid="checked-heading">
            {checkedHeading(done.length)}
          </p>
          <ul className={styles.rows}>{done.map(row)}</ul>
        </>
      )}
    </div>
  );
}
