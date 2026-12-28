// W07 search start screen: filter tiles for the types, labels and colours the
// notes actually have. Each tile is a link to the filtered search URL.
import { Link } from '../app/links.tsx';
import ui from '../data/ui.json';
import type { Label, Note } from '../store/model.ts';
import { Icon, type IconName } from '../ui/Icon.tsx';
import { emptyQuery, facets, writeQuery, type NoteType, type Query } from './search.ts';
import styles from './Search.module.css';

const typeIcon: Record<NoteType, IconName> = {
  lists: 'check_box',
  urls: 'link',
  images: 'image',
  reminders: 'notifications',
};
const colorOrder = ui.colors.map(([name]) => name as string);
const colorName = Object.fromEntries(ui.colors.map(([n, l]) => [n, l])) as Record<string, string>;

export function SearchFacets({ notes, labels }: { notes: Note[]; labels: Label[] }) {
  const f = facets(notes, labels, colorOrder);
  if (!f.types.length && !f.labels.length && !f.colors.length) {
    return <p className={styles.nothing}>{ui.search.nothing}</p>;
  }
  return (
    <div className={styles.facets} data-part="SearchFacets" data-testid="search-facets">
      {f.types.length > 0 && (
        <section className={styles.group} aria-labelledby="facet-types">
          <h2 id="facet-types" className={styles.groupTitle}>
            {ui.search.types}
          </h2>
          <ul className={styles.tiles}>
            {f.types.map((t) => (
              <li key={t}>
                <Link className={styles.tile} to={writeQuery({ ...emptyQuery, type: t })} data-testid="facet-type">
                  <Icon name={typeIcon[t]} size={32} />
                  <span>{ui.search.type[t]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {f.labels.length > 0 && (
        <section className={styles.group} aria-labelledby="facet-labels">
          <h2 id="facet-labels" className={styles.groupTitle}>
            {ui.search.labels}
          </h2>
          <ul className={styles.tiles}>
            {f.labels.map((l) => (
              <li key={l.id}>
                <Link className={styles.tile} to={writeQuery({ ...emptyQuery, label: l.name })} data-testid="facet-label">
                  <Icon name="label" size={32} />
                  <span className={styles.tileText}>{l.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {f.colors.length > 0 && (
        <section className={styles.group} aria-labelledby="facet-colors">
          <h2 id="facet-colors" className={styles.groupTitle}>
            {ui.search.colors}
          </h2>
          <ul className={styles.swatches}>
            {f.colors.map((c) => (
              <li key={c}>
                <Link
                  className={styles.swatch}
                  to={writeQuery({ ...emptyQuery, color: c })}
                  style={{ background: `var(--k-note-${c})` }}
                  aria-label={colorName[c]}
                  title={colorName[c]}
                  data-testid="facet-color"
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** The type, label or colour filter in force, with a button that drops it and keeps the text. */
export function ActiveFilter({ query }: { query: Query }) {
  const name = query.type ? ui.search.type[query.type] : (query.label ?? (query.color ? colorName[query.color] : null));
  if (!name) return null;
  return (
    <div className={styles.filter}>
      <span className={styles.filterChip} data-testid="search-filter">
        {name}
        <Link
          to={writeQuery({ ...emptyQuery, text: query.text })}
          className={styles.filterClear}
          aria-label={`${ui.header.clearSearch}: ${name}`}
          title={`${ui.header.clearSearch}: ${name}`}
        >
          <Icon name="close" size={16} />
        </Link>
      </span>
    </div>
  );
}
