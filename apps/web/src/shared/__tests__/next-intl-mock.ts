type Catalog = Record<string, unknown>;

type Locale = 'en' | 'es';

interface CreateNextIntlMockOptions {
  getLocale: () => Locale;
  catalogs: Record<Locale, Record<string, Catalog>>;
}

const lookup = (catalog: Catalog, key: string): unknown =>
  key.split('.').reduce<unknown>((current, part) => {
    if (current && typeof current === 'object' && part in current) {
      return (current as Record<string, unknown>)[part];
    }
    return undefined;
  }, catalog);

const interpolate = (template: string, values?: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? ''));

/**
 * Test-only `next-intl` mock: resolves namespaced en/es catalogs and fills
 * `{placeholder}` values the same way the real translator does.
 */
export const createNextIntlMock = ({ getLocale, catalogs }: CreateNextIntlMockOptions) => ({
  useLocale: () => getLocale(),
  useTranslations: (namespace: string) => (key: string, values?: Record<string, string | number>) => {
    const catalog = catalogs[getLocale()][namespace];
    const value = catalog ? lookup(catalog, key) : undefined;
    return typeof value === 'string' ? interpolate(value, values) : key;
  },
});
