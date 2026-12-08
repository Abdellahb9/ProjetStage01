import { createTheme } from '@mui/material/styles';
import { frFR } from '@mui/material/locale';
import type {} from '@mui/material/themeCssVarsAugmentation';

/**
 * Design tokens for HP Solutions Inventory.
 *
 * A calm, data-first tool: flat surfaces with 1px borders, one indigo accent, and
 * an ochre reserved for stock warnings. Colors are chosen so text reaches at
 * least 4.5:1 contrast in both schemes. Light/dark switching is handled by MUI
 * (stored in localStorage, defaults to the system preference).
 */

export const fontSans = '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const fontMono = '"IBM Plex Mono", ui-monospace, "Cascadia Mono", Consolas, monospace';

/** Chart colors: a series step and the chart chrome, separate from the UI accent. */
declare module '@mui/material/styles' {
  interface Palette {
    chart: { series: string; grid: string; axis: string };
  }
  interface PaletteOptions {
    chart?: { series: string; grid: string; axis: string };
  }
}

/** Attribute on <html> that selects the scheme; index.html sets it early to avoid a flash. */
export const COLOR_SCHEME_ATTRIBUTE = 'data-mui-color-scheme';

/** Page backgrounds. index.html repeats them for the theme-color meta tag. */
export const BACKGROUND = { light: '#F4F6F8', dark: '#12161F' } as const;

export const theme = createTheme(
  {
    cssVariables: { colorSchemeSelector: COLOR_SCHEME_ATTRIBUTE },
    colorSchemes: {
      light: {
        palette: {
          primary: { main: '#2B3990', light: '#4A57B0', dark: '#1F2A6E', contrastText: '#FFFFFF' },
          secondary: { main: '#4A5568', contrastText: '#FFFFFF' },
          warning: { main: '#9A5B00', light: '#D98A1C', dark: '#7A4800', contrastText: '#FFFFFF' },
          success: { main: '#1E7A4C', contrastText: '#FFFFFF' },
          error: { main: '#B42318', contrastText: '#FFFFFF' },
          info: { main: '#2B3990', contrastText: '#FFFFFF' },
          background: { default: BACKGROUND.light, paper: '#FFFFFF' },
          text: { primary: '#1C2433', secondary: '#4A5568' },
          divider: '#DDE2E8',
          // Series step validated with the dataviz checks (lightness band, chroma, 3:1 on paper);
          // the brand indigo itself is too dark for a chart mark.
          chart: { series: '#4553C4', grid: '#E9ECF1', axis: '#B8C0CC' },
        },
      },
      dark: {
        palette: {
          primary: { main: '#9AA8FF', light: '#B9C3FF', dark: '#7584E0', contrastText: '#12161F' },
          secondary: { main: '#A6AFBF', contrastText: '#12161F' },
          warning: { main: '#E8A33D', light: '#F2BE6C', dark: '#C9861F', contrastText: '#12161F' },
          success: { main: '#5CC28F', contrastText: '#12161F' },
          error: { main: '#F97066', contrastText: '#12161F' },
          info: { main: '#9AA8FF', contrastText: '#12161F' },
          background: { default: BACKGROUND.dark, paper: '#1A2030' },
          text: { primary: '#E6E9EF', secondary: '#A6AFBF' },
          divider: '#2A3245',
          chart: { series: '#7B8AF2', grid: '#252C3D', axis: '#465069' },
        },
      },
    },
    shape: { borderRadius: 8 },
    typography: {
      fontFamily: fontSans,
      // Scale: 32 / 24 / 20 / 16 / 14 px, weights 400–600.
      h1: { fontSize: '2rem', fontWeight: 600, lineHeight: 1.25, letterSpacing: '-0.01em' },
      h2: { fontSize: '1.5rem', fontWeight: 600, lineHeight: 1.3 },
      h3: { fontSize: '1.25rem', fontWeight: 600, lineHeight: 1.35 },
      h4: { fontSize: '1.25rem', fontWeight: 600, lineHeight: 1.35 },
      h5: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.4 },
      h6: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.4 },
      subtitle1: { fontSize: '1rem', fontWeight: 500 },
      subtitle2: { fontSize: '0.875rem', fontWeight: 500 },
      body1: { fontSize: '1rem', lineHeight: 1.5 },
      body2: { fontSize: '0.875rem', lineHeight: 1.5 },
      caption: { fontSize: '0.8125rem', lineHeight: 1.4 },
      overline: { fontSize: '0.8125rem', fontWeight: 500, letterSpacing: 0, textTransform: 'none' },
      button: { fontWeight: 500, textTransform: 'none' },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: (theme) => ({
          // The app bar is fixed (56–64px tall): keep the element that gets focus,
          // or the target of a link, below it rather than behind it.
          html: { scrollPaddingTop: 80 },
          '#root': { minHeight: '100dvh' },
          'a, button, input, label, select, summary, textarea, [role="button"]': {
            touchAction: 'manipulation',
          },
          ':focus-visible': {
            outline: `2px solid ${theme.vars.palette.primary.main}`,
            outlineOffset: 2,
          },
          '@media (prefers-reduced-motion: reduce)': {
            '*, *::before, *::after': {
              animationDuration: '0.01ms !important',
              animationIterationCount: '1 !important',
              transitionDuration: '0.01ms !important',
              scrollBehavior: 'auto !important',
            },
          },
        }),
      },
      MuiButtonBase: {
        // Ripples are decorative motion; a clear focus outline does the job instead.
        defaultProps: { disableRipple: true },
        styleOverrides: {
          root: ({ theme }) => ({
            '&.Mui-focusVisible': {
              outline: `2px solid ${theme.vars.palette.primary.main}`,
              outlineOffset: 2,
            },
          }),
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { borderRadius: 8, transitionProperty: 'background-color, border-color, color' },
          sizeSmall: { borderRadius: 6 },
        },
      },
      MuiIconButton: {
        styleOverrides: { root: { borderRadius: 8 } },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: { backgroundImage: 'none' } },
      },
      MuiCard: {
        defaultProps: { variant: 'outlined' },
      },
      MuiAppBar: {
        defaultProps: { elevation: 0, color: 'inherit' },
        styleOverrides: {
          root: ({ theme }) => ({
            backgroundColor: theme.vars.palette.background.paper,
            borderBottom: `1px solid ${theme.vars.palette.divider}`,
          }),
        },
      },
      MuiDrawer: {
        styleOverrides: { paper: { overscrollBehavior: 'contain' } },
      },
      MuiDialogContent: {
        styleOverrides: { root: { overscrollBehavior: 'contain' } },
      },
      MuiChip: {
        styleOverrides: { root: { borderRadius: 6, fontWeight: 500 } },
      },
      MuiTableCell: {
        styleOverrides: {
          root: ({ theme }) => ({
            fontVariantNumeric: 'tabular-nums',
            borderColor: theme.vars.palette.divider,
          }),
          head: ({ theme }) => ({
            fontWeight: 600,
            color: theme.vars.palette.text.secondary,
            backgroundColor: theme.vars.palette.background.paper,
            whiteSpace: 'nowrap',
          }),
        },
      },
      MuiTabs: {
        defaultProps: { variant: 'scrollable', allowScrollButtonsMobile: true },
      },
      MuiTab: {
        styleOverrides: { root: { textTransform: 'none', fontWeight: 500, minHeight: 44 } },
      },
      MuiListItemButton: {
        styleOverrides: { root: { borderRadius: 6 } },
      },
      MuiTooltip: {
        defaultProps: { enterDelay: 400 },
      },
      MuiSnackbar: {
        defaultProps: { anchorOrigin: { vertical: 'bottom', horizontal: 'center' } },
      },
    },
  },
  frFR,
);
