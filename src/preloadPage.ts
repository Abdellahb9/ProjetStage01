import { preloadPage } from './lazyPages';

// Imported first by main.tsx, so this runs before the rest of the app is
// evaluated: the first page downloads while React and the theme start up.
preloadPage(window.location.pathname);
