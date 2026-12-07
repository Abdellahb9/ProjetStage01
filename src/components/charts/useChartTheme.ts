import { createContext, useContext } from 'react';

export type ChartTheme = 'default' | 'dark' | 'colorful' | 'minimal';

export interface ChartThemeContextType {
  theme: ChartTheme;
  setTheme: (theme: ChartTheme) => void;
  getThemeColors: () => string[];
}

// Kept separate from the ChartThemeProvider component so React Fast Refresh works.
export const ChartThemeContext = createContext<ChartThemeContextType | undefined>(undefined);

export const useChartTheme = () => {
  const context = useContext(ChartThemeContext);
  if (!context) {
    throw new Error('useChartTheme must be used within a ChartThemeProvider');
  }
  return context;
};
