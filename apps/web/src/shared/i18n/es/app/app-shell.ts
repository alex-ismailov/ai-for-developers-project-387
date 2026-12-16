import type { appShell as appShellEn } from '../../en/app/app-shell';

export const appShell = {
  appName: 'Calendar',
  navigation: {
    bookCall: 'Reservar una llamada',
    admin: 'Administración',
  } satisfies typeof appShellEn.navigation,
};
