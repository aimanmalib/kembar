// W07 header search. Typing writes the text into the /search URL (replacing
// history while on the page); focusing it opens the search page; the cross or
// Escape closes search and returns to Notes.
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import ui from '../data/ui.json';
import { emptyQuery, readQuery, writeQuery } from '../notes/search.ts';
import { Icon } from '../ui/Icon.tsx';
import { IconButton } from '../ui/IconButton.tsx';
import styles from './Header.module.css';

export function SearchBox({ autoFocus }: { autoFocus?: boolean }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const onSearch = pathname === '/search';
  const query = onSearch ? readQuery(params) : emptyQuery;
  const close = () => navigate('/');

  return (
    <div className={styles.search} role="search" data-testid="search-box">
      <Icon name="search" />
      <input
        className={styles.searchInput}
        type="search"
        placeholder={ui.header.search}
        aria-label={ui.header.search}
        value={query.text}
        autoFocus={autoFocus}
        onFocus={() => {
          if (!onSearch) navigate('/search');
        }}
        onChange={(e) =>
          navigate(writeQuery({ ...query, text: e.target.value }), {
            replace: onSearch,
          })
        }
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.currentTarget.blur();
            close();
          }
        }}
        data-testid="search-input"
      />
      {onSearch && <IconButton icon="close" label={ui.header.closeSearch} size="small" onClick={close} data-testid="search-close" />}
    </div>
  );
}
