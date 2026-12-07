import { useEffect } from 'react';

const APP_NAME = 'HP Solutions';

/** Sets the browser tab title: "<page> – HP Solutions", or the app's own title without a page. */
export function useDocumentTitle(page?: string) {
  useEffect(() => {
    document.title = page ? `${page} – ${APP_NAME}` : `${APP_NAME} – Gestion de stock`;
  }, [page]);
}
