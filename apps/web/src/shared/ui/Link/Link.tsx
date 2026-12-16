import type { ComponentProps } from 'react';

import { IntlLink } from '../../i18n';

export const Link = (props: ComponentProps<typeof IntlLink>) => <IntlLink {...props} />;
