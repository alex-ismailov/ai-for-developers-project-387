'use client';

import { createThemes } from '@wrksz/themes/client';

import { THEME_PROVIDER_CONFIG } from './themes';

export const { useTheme } = createThemes(THEME_PROVIDER_CONFIG);
