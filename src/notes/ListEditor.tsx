// W02 checklist editor (composer and editor dialog): add, tick, edit, delete,
// a "N Checked items" section, and reorder by dragging the handle or with
// Alt+ArrowUp / Alt+ArrowDown in an item. M07: with an item's checkbox focused,
// n / p go to the next / previous item and Shift+N / Shift+P move it.
// H08: Ctrl+] / Ctrl+[ in an item, or dragging its handle right / left, indent it
// one level or bring it back. H10: two settings choose where new and checked items go.
import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react';
import ui from '../data/ui.json';
import layout from '../data/layout.json';
import doc from '../data/shortcuts.json';
import { checkShortcuts, type ShortcutDoc } from '../data/shortcuts.ts';
import { comboOf, index, isTyping } from '../keys/match.ts';
import type { ListItem } from '../store/model.ts';
import { usePrefs } from '../store/usePrefs.ts';
import { Icon } from '../ui/Icon.tsx';
import { IconButton } from '../ui/IconButton.tsx';
import {
  addItem,
  checked,
  dropItem,
  indentItem,
  insertAfter,
  mainRows,
  moveItem,
  pastedLines,
  pasteLines,
  setItem,
  shownIndented,
} from './listItems.ts';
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
  /** Pointer x where the drag began, and the indent the drop would give the row (null = as it is). */
  const dragX = useRef(0);
  const [pull, setPull] = useState<'in' | 'out' | null>(null);
  const { newItemsBottom, checkedItemsBottom: split } = usePrefs();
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

  /** M07 item shortcuts; rows are in screen order (main part, then the checked section). */
  const onItemKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || isTyping(e.target)) return;
    const id = (e.target as Element).closest<HTMLElement>('[data-item-id]')?.dataset.itemId;
    const shortcut = id ? byCombo.get(comboOf(e))?.id : undefined;
    if (!id || !shortcut?.startsWith('item-')) return;
    e.preventDefault();
    e.stopPropagation();
    const rows = [...main, ...done];
    const at = rows.findIndex((i) => i.id === id);
    if (shortcut === 'item-next' || shortcut === 'item-prev') {
      const to = rows[at + (shortcut === 'item-next' ? 1 : -1)];
      if (to) boxes.current.get(to.id)?.focus();
    } else if (main.some((i) => i.id === id)) {
      // The row keeps its key, so React DOM moves the focused checkbox and puts
      // focus back on it after the commit (ADR 0016); e2e/reorder.spec.ts checks it.
      change(moveItem(items, id, shortcut === 'item-move-next' ? 1 : -1, split));
    }
  };

  const change = (next: ListItem[], focusId?: string) => {
    onChange(next);
    if (focusId) setFocus(focusId);
  };

  /** Several pasted lines become several items; one line is an ordinary paste. `into` is the item, or none for the "List item" row. */
  const onPaste = (e: ClipboardEvent<HTMLInputElement>, into?: ListItem) => {
    const [first, ...rest] = pastedLines(e.clipboardData.getData('text/plain')).map((line) => newItem(line));
    const last = rest.at(-1);
    if (!first || !last) return;
    e.preventDefault();
    const { selectionStart, selectionEnd } = e.currentTarget;
    const at = into ?? { ...first, text: '' };
    const range: [number, number] = into ? [selectionStart ?? into.text.length, selectionEnd ?? into.text.length] : [0, 0];
    change(pasteLines(into ? items : addItem(items, at, newItemsBottom, split), at.id, range, first.text, rest), last.id);
  };

  const main = mainRows(items, split);
  const done = split ? checked(items) : [];

  const endDrag = () => {
    setDragging(null);
    setPull(null);
  };

  const row = (item: ListItem) => {
    const inMain = !(split && item.checked);
    // While a row is dragged sideways it already draws at the level the drop will give it.
    const asDropped = dragging === item.id && pull ? indentItem(items, item.id, pull === 'in', split) : items;
    const indented = shownIndented(asDropped, asDropped.find((i) => i.id === item.id) ?? item, split);
    // Both dragenter and dragover must accept the drop: a release right after the
    // pointer crosses into another part of the row is refused otherwise.
    const over = (e: DragEvent) => {
      if (!dragging || !inMain) return;
      e.preventDefault();
      const dx = e.clientX - dragX.current;
      setPull(Math.abs(dx) < layout.drag.indentPx ? null : dx > 0 ? 'in' : 'out');
    };
    return (
      <li
        key={item.id}
        className={styles.row}
        data-testid="list-item"
        data-item-id={item.id}
        data-checked={item.checked}
        data-indent={indented || undefined}
        aria-level={indented ? 2 : undefined}
        data-dragging={dragging === item.id || undefined}
        onDragEnter={over}
        onDragOver={over}
        onDrop={(e) => {
          e.preventDefault();
          if (!dragging) return;
          const box = e.currentTarget.getBoundingClientRect();
          const where = e.clientY > box.top + box.height / 2 ? 'after' : 'before';
          const dx = e.clientX - dragX.current;
          change(dropItem(items, dragging, { target: item.id, where, dx, step: layout.drag.indentPx }, split));
          endDrag();
        }}
      >
        {inMain ? (
          <span
            className={styles.handle}
            draggable
            title={ui.editor.moveItem}
            aria-hidden="true"
            data-testid="drag-handle"
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', item.id);
              dragX.current = e.clientX;
              setDragging(item.id);
            }}
            onDragEnd={endDrag}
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
          aria-keyshortcuts={inMain ? 'n p Shift+N Shift+P' : 'n p'}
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
          dir="auto"
          value={item.text}
          aria-label={ui.editor.listItem}
          aria-keyshortcuts={inMain ? 'Alt+ArrowUp Alt+ArrowDown Control+] Control+[' : undefined}
          onChange={(e) => change(setItem(items, item.id, { text: e.target.value }))}
          onPaste={(e) => inMain && onPaste(e, item)}
          onKeyDown={(e) => {
            const shortcut = byCombo.get(comboOf(e))?.id;
            if (shortcut === 'indent' || shortcut === 'dedent') {
              e.preventDefault();
              change(indentItem(items, item.id, shortcut === 'indent', split));
            } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && inMain) {
              e.preventDefault();
              change(moveItem(items, item.id, e.key === 'ArrowUp' ? -1 : 1, split), item.id);
            } else if (e.key === 'Enter' && inMain) {
              e.preventDefault();
              const next = newItem();
              change(insertAfter(items, item.id, next), next.id);
            } else if (e.key === 'Backspace' && item.text === '') {
              e.preventDefault();
              const prev = main[main.findIndex((i) => i.id === item.id) - 1];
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
  };

  const adderRow = (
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
          change(addItem(items, next, newItemsBottom, split), next.id);
        }}
        onPaste={(e) => onPaste(e)}
      />
    </div>
  );

  return (
    <div className={styles.list} data-testid="list-editor" onKeyDown={onItemKey}>
      {!newItemsBottom && adderRow}
      <ul className={styles.rows}>{main.map(row)}</ul>
      {newItemsBottom && adderRow}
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
