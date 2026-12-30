import Head from 'expo-router/head';
import { publicUrl } from '@/config/env';
import { metaDescription } from '@/services/site-seo';

/**
 * The <head> of a simple public page: the title and description search
 * results and link previews show, and the one address to index.
 *
 * Every page answers with and without a trailing slash
 * (scripts/url-aliases.mjs), so `path` must use the same form as the sitemap
 * (services/event-listing.ts buildSitemap): folder pages end with "/",
 * single pages do not. The canonical and og:url are left out when the site
 * address is not configured.
 */
export function PageHead({
  path,
  title,
  description,
}: {
  path: string;
  title: string;
  description: string;
}) {
  const href = publicUrl(path);
  const fullTitle = `${title} · Meyalo`;
  const summary = metaDescription(description);
  return (
    <Head>
      <title>{fullTitle}</title>
      <meta name="description" content={summary} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Meyalo" />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={summary} />
      {href ? <link rel="canonical" href={href} /> : null}
      {href ? <meta property="og:url" content={href} /> : null}
    </Head>
  );
}
