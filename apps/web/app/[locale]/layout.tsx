import { getTheme, ThemeProvider } from '@wrksz/themes/next';
import { Calendar } from 'lucide-react';
import type { Metadata } from 'next';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Inter } from 'next/font/google';
import { notFound } from 'next/navigation';
import NextTopLoader from 'nextjs-toploader';
import { Suspense } from 'react';

import '@/_app/styles';
import { LanguageSwitcher } from '@/features/switch-language';
import { ThemeSwitcher } from '@/features/switch-theme';
import { routing } from '@/shared/i18n';
import { THEME_PROVIDER_CONFIG } from '@/shared/theme/index.server';
import { Header } from '@/shared/ui/Header';
import { Link } from '@/shared/ui/Link';
import { ToastProvider } from '@/shared/ui/Toast';
import { AdminMenu } from '@/widgets/admin-menu';

const font = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const generateMetadata = async (props: Pick<LayoutProps<'/[locale]'>, 'params'>): Promise<Metadata> => {
  const { locale } = await props.params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations({ locale, namespace: 'app.metadata' });
  const title = t('title');
  const description = t('description');

  return {
    metadataBase: new URL('http://localhost:3000'),
    title,
    description,
    openGraph: {
      type: 'website',
      locale: locale === 'es' ? 'es_ES' : 'en_US',
      url: '/',
      siteName: title,
      title,
      description,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
};

export const generateStaticParams = () => routing.locales.map(locale => ({ locale }));

const LocaleLayout = async (props: LayoutProps<'/[locale]'>) => {
  const { children, params } = props;
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations('app.appShell');
  const storedTheme = await getTheme();

  return (
    <html suppressHydrationWarning lang={locale} data-theme={storedTheme === 'system' ? undefined : storedTheme}>
      <head>
        <meta charSet='utf-8' />
      </head>
      <body
        suppressHydrationWarning
        className={`${font.className} font-base flex-y bg-base-100 min-h-dvh w-full antialiased`}
      >
        <ThemeProvider {...THEME_PROVIDER_CONFIG}>
          <NextIntlClientProvider>
            <NextTopLoader color='var(--color-primary)' shadow={false} showSpinner={false} />
            <ToastProvider>
              <Header
                className='bg-base-100 border-base-content/10 sticky top-0 z-10 border-b'
                leftSlot={
                  <Link className='flex-x items-center gap-2 text-base font-semibold' href='/'>
                    <Calendar aria-hidden className='text-primary size-5' />
                    <span className='sr-only sm:not-sr-only'>{t('appName')}</span>
                  </Link>
                }
                rightSlot={
                  <div className='flex-x items-center gap-2 md:gap-4'>
                    <Link className='btn btn-ghost btn-sm' href='/book'>
                      {t('navigation.bookCall')}
                    </Link>
                    <AdminMenu />
                    <ThemeSwitcher />
                    <Suspense fallback={null}>
                      <LanguageSwitcher />
                    </Suspense>
                  </div>
                }
              />
              <main className='flex-y-grow'>{children}</main>
            </ToastProvider>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
};

export default LocaleLayout;
