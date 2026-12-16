import { describe, expect, it } from 'vitest';

import { switchTheme as switchThemeEn } from '@/shared/i18n/en/features/switch-theme';
import { switchTheme as switchThemeEs } from '@/shared/i18n/es/features/switch-theme';
import { APP_THEMES, THEME_PROVIDER_CONFIG } from '@/shared/theme/themes';

describe('theme config', () => {
  it('ships exactly light and dark, defaulting to system', () => {
    expect(APP_THEMES).toEqual(['light', 'dark']);
    expect(THEME_PROVIDER_CONFIG.defaultTheme).toBe('system');
    expect(THEME_PROVIDER_CONFIG.enableSystem).toBe(true);
    expect(THEME_PROVIDER_CONFIG.attribute).toBe('data-theme');
    expect(THEME_PROVIDER_CONFIG.storage).toBe('hybrid');
  });
});

describe('switch-theme copy', () => {
  it('uses the agreed English copy', () => {
    expect(switchThemeEn.ui.themes).toEqual({
      system: 'System',
      light: 'Light',
      dark: 'Dark',
    });
  });

  it('uses the agreed Spanish copy', () => {
    expect(switchThemeEs.ui.themes).toEqual({
      system: 'Sistema',
      light: 'Claro',
      dark: 'Oscuro',
    });
  });
});
