import type { MetaDescriptor } from 'react-router';

interface PageMeta {
  title: string;
  description: string;
  /** Path of a 1200 × 630 JPG. */
  image?: string | null;
  /** Link previews need a full address, so the picture needs the site's own. */
  siteUrl?: string | undefined;
}

/** Title, description and link preview for a page people may share. */
export function pageMeta({ title, description, image, siteUrl }: PageMeta): MetaDescriptor[] {
  return [
    { title: `${title} | Pro Posters` },
    { name: 'description', content: description },
    { property: 'og:site_name', content: 'Pro Posters' },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    ...(image && siteUrl
      ? [
          { property: 'og:image', content: new URL(image, siteUrl).href },
          { property: 'og:image:width', content: '1200' },
          { property: 'og:image:height', content: '630' },
          { name: 'twitter:card', content: 'summary_large_image' },
        ]
      : []),
  ];
}

/** The site's address, from the root route's data. */
export function findSiteUrl(matches: readonly ({ id: string; loaderData?: unknown } | undefined)[]) {
  const root = matches.find((match) => match?.id === 'root')?.loaderData;
  return (root as { siteUrl?: string } | undefined)?.siteUrl;
}
