// The router's links, kept inside the notes that are on screen (see dossier.ts).
// Every link and navigation in the app uses these: one that did not would open
// the visitor's own notes from the dossier. tests/alat/dossier.test.ts checks it.
import { useCallback } from 'react';
import * as router from 'react-router';
import { here } from './dossier.ts';

export const Link = ({ to, ...rest }: router.LinkProps) => <router.Link {...rest} to={here(to)} />;

export const NavLink = ({ to, ...rest }: router.NavLinkProps) => <router.NavLink {...rest} to={here(to)} />;

export const Navigate = ({ to, ...rest }: router.NavigateProps) => <router.Navigate {...rest} to={here(to)} />;

export function useNavigate() {
  const navigate = router.useNavigate();
  return useCallback(
    (to: router.To | number, options?: router.NavigateOptions) =>
      typeof to === 'number' ? navigate(to) : navigate(here(to), options),
    [navigate],
  );
}
