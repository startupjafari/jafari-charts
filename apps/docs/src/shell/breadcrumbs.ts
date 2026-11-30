import { useLang, useT } from '../i18n';
import { useLocation } from '../lib/router';
import { findPage } from '../nav';

export interface Crumb {
  /** Sidebar group the page belongs to (e.g. “Getting started”). */
  group: string | null;
  /** The page's own sidebar label. */
  page: string | null;
}

/** Where the current page sits in the sidebar: its group and label. */
export function useBreadcrumb(): Crumb {
  const t = useT();
  const lang = useLang();
  const { path } = useLocation();
  const found = findPage(t, lang, path);
  return found
    ? {
        group: found.parent ? `${found.group.title} · ${found.parent.label}` : found.group.title,
        page: found.item.label,
      }
    : { group: null, page: null };
}
