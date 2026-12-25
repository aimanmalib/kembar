// The two ways to turn "Show the parts" on and off: an item of the settings
// menu and a button on /about. Both say what the next press does.
import * as Menu from '@radix-ui/react-dropdown-menu';
import { useStore } from 'zustand';
import ui from '../data/ui.json';
import { partsStore } from './partsStore.ts';

function useParts() {
  const on = useStore(partsStore, (s) => s.on);
  return { text: on ? ui.settings.partsOff : ui.settings.partsOn, toggle: () => partsStore.getState().set(!on) };
}

export function PartsMenuItem({ className }: { className?: string }) {
  const { text, toggle } = useParts();
  return (
    <Menu.Item className={className} onSelect={toggle} data-testid="parts-menu">
      {text}
    </Menu.Item>
  );
}

export function PartsButton({ className }: { className?: string }) {
  const { text, toggle } = useParts();
  return (
    <button type="button" className={className} onClick={toggle} data-testid="parts-toggle">
      {text}
    </button>
  );
}
