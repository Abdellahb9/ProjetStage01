import { useEffect } from 'react';

const APP_NAME = 'HP Solutions';

// The description written in index.html, used by pages that don't give their own.
const DEFAULT_DESCRIPTION =
  typeof document === 'undefined'
    ? ''
    : (document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '');

/**
 * Sets the browser tab title ("<page> – HP Solutions", or the app's own title
 * without a page) and the page's meta description.
 */
export function useDocumentTitle(page?: string, description?: string) {
  useEffect(() => {
    document.title = page ? `${page} – ${APP_NAME}` : `${APP_NAME} – Gestion de stock`;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description ?? DEFAULT_DESCRIPTION);
  }, [page, description]);
}
