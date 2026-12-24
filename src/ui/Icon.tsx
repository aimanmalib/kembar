// Material Symbols subset (Apache-2.0), path data from src/data/icons.json.
import icons from '../data/icons.json';

export type IconName = keyof typeof icons.paths;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg viewBox={icons.viewBox} width={size} height={size} aria-hidden="true" focusable="false">
      <path fill="currentColor" d={icons.paths[name]} />
    </svg>
  );
}
