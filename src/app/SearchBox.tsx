// W07 header search. The box owns the text being typed and copies it to the
// /search URL (replacing history while on the page); focusing it opens the
// search page; the cross or Escape closes search and returns to Notes.
import { startTransition, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import ui from '../data/ui.json';
import { emptyQuery, readQuery, writeQuery } from '../notes/search.ts';
import { Icon } from '../ui/Icon.tsx';
import { IconButton } from '../ui/IconButton.tsx';
import { isAt, SEARCH } from './address.ts';
import { useNavigate } from './links.tsx';
import styles from './Header.module.css';

/**
 * The query in the address bar right now, or null off the search page. Each
 * letter is rendered in a transition, so while someone types quickly the
 * router's location can be several letters behind; the address never is.
 */
function addressQuery() {
  const { pathname, search } = window.location;
  return isAt(pathname, SEARCH) ? readQuery(new URLSearchParams(search)) : null;
}

const addressText = () => (addressQuery() ?? emptyQuery).text;

export function SearchBox({ autoFocus }: { autoFocus?: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [text, setText] = useState(addressText);
  const close = () => navigate('/');

  // Follow Back, the cross, a link or a filter. After typing this changes
  // nothing, because each letter reached the address before it was rendered.
  useEffect(() => setText(addressText()), [location]);

  return (
    <div className={styles.search} role="search" data-part="SearchBox" data-testid="search-box">
      <Icon name="search" />
      <input
        className={styles.searchInput}
        type="search"
        placeholder={ui.header.search}
        aria-label={ui.header.search}
        value={text}
        autoFocus={autoFocus}
        onFocus={() => {
          if (!addressQuery()) navigate(SEARCH);
        }}
        onChange={(e) => {
          const typed = e.target.value;
          const current = addressQuery();
          setText(typed);
          // The box shows the letter at once; hundreds of cards may follow a moment later.
          startTransition(() => {
            void navigate(writeQuery({ ...(current ?? emptyQuery), text: typed }), { replace: current !== null });
          });
        }}
        onKeyDown={(e) => {
          // While an input method is composing, Escape belongs to it.
          if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
            // Chromium would also clear the box, and that change would reopen search.
            e.preventDefault();
            e.currentTarget.blur();
            close();
          }
        }}
        data-testid="search-input"
      />
      {isAt(location.pathname, SEARCH) && (
        <IconButton icon="close" label={ui.header.closeSearch} size="small" onClick={close} data-testid="search-close" />
      )}
    </div>
  );
}
