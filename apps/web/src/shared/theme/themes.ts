export const APP_THEMES = ['light', 'dark'] as const;

export type AppTheme = (typeof APP_THEMES)[number];
export type AppThemeSelection = AppTheme | 'system';

export const THEME_PROVIDER_CONFIG = {
  themes: APP_THEMES,
  defaultTheme: 'system' as const,
  enableSystem: true,
  attribute: 'data-theme' as const,
  enableColorScheme: false,
  storage: 'hybrid' as const,
  disableTransitionOnChange: true,
};
