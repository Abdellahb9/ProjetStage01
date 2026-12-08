import { useEffect } from 'react';
import { useColorScheme } from '@mui/material/styles';
import { BACKGROUND } from '../../theme';

/**
 * Keeps the browser's theme color (the address bar on phones) on the page
 * background after the user switches theme, including to the opposite of the
 * system setting that the meta tags' media queries follow.
 */
export default function ThemeColorMeta() {
  const { mode, systemMode } = useColorScheme();
  const resolved = mode === 'system' ? systemMode : mode;

  useEffect(() => {
    if (!resolved) return;
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((meta) => meta.setAttribute('content', BACKGROUND[resolved]));
  }, [resolved]);

  return null;
}
