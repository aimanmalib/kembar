// W05 background colour: a popover of swatches (radio group). The swatch
// colours come from tokens.css (`--k-note-<name>`), the names from ui.json.
import * as Popover from '@radix-ui/react-popover';
import ui from '../data/ui.json';
import { aboveLabel } from '../label/labelHeight.ts';
import { Icon } from '../ui/Icon.tsx';
import { IconButton } from '../ui/IconButton.tsx';
import styles from './ColorPicker.module.css';

type Props = {
  value: string;
  onChange: (color: string) => void;
  size?: 'normal' | 'small';
  /** False inside a modal <dialog>: a portal to <body> would sit under the dialog's top layer. */
  portal?: boolean;
};

export function ColorPicker({ value, onChange, size = 'small', portal = true }: Props) {
  const content = (
    <Popover.Content className={styles.panel} side="bottom" align="start" sideOffset={4} collisionPadding={aboveLabel()} data-part="ColorPicker" data-testid="color-panel">
      <div role="radiogroup" aria-label={ui.card.color} className={styles.swatches}>
        {ui.colors.map(([name, label]) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={value === name}
            aria-label={label}
            title={label}
            className={styles.swatch}
            data-color={name}
            style={{ background: `var(--k-note-${name})` }}
            onClick={() => onChange(name as string)}
          >
            {name === 'default' && value !== name && <Icon name="format_color_reset" size={18} />}
            {value === name && <Icon name="check" size={18} />}
          </button>
        ))}
      </div>
    </Popover.Content>
  );
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <IconButton icon="palette" label={ui.card.color} size={size} data-testid="color-trigger" />
      </Popover.Trigger>
      {portal ? <Popover.Portal>{content}</Popover.Portal> : content}
    </Popover.Root>
  );
}
