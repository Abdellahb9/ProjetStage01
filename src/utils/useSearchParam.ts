import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * One URL query parameter as state, so filters, tabs and open panels survive a
 * reload and can be linked to. The value is dropped from the URL when it is
 * back to its default, and changes replace the history entry instead of
 * adding one per keystroke.
 *
 * Call one setter per event. React Router hands every setter the URL as of the
 * last render, so a second setter in the same event undoes the first; to reset
 * several parameters at once, use `useClearSearchParams`.
 */
export function useSearchParam(name: string, fallback = ''): [string, (value: string) => void] {
  const [params, setParams] = useSearchParams();
  const value = params.get(name) ?? fallback;

  const setValue = useCallback(
    (next: string) =>
      setParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (next === fallback) updated.delete(name);
          else updated.set(name, next);
          return updated;
        },
        { replace: true },
      ),
    [name, fallback, setParams],
  );

  return [value, setValue];
}

/**
 * Removes the given parameters in a single URL change, which puts each of
 * them back to its default (see `useSearchParam`).
 */
export function useClearSearchParams(names: readonly string[]): () => void {
  const [, setParams] = useSearchParams();
  const key = names.join('&');

  return useCallback(
    () =>
      setParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          key.split('&').forEach((name) => updated.delete(name));
          return updated;
        },
        { replace: true },
      ),
    [key, setParams],
  );
}
