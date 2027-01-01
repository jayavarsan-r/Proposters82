import type { MetaDescriptor } from 'react-router';
import { breadcrumbs, graph, type Thing } from './structured-data';

interface PageMeta {
  title: string;
  description: string;
  /** Path of a JPG: a poster, or a 1200 × 630 wall preview. */
  image?: string | null | undefined;
  /** Link previews need a full address, so the picture needs the site's own. */
  siteUrl?: string | undefined;
  /** The pages above this one, as the page shows them, and this one last. Home is added. */
  trail?: readonly Crumb[];
  /** What the page is about, for search engines. Only what the page says too. */
  about?: (siteUrl: string) => readonly Thing[];
}

export interface Crumb {
  name: string;
  to: string;
}

/** Search engines cut a longer one. They show about this much of it. */
const LONGEST_DESCRIPTION = 165;

/** Whole sentences, as long as they fit. The first one always stays. */
export function shorten(sentences: readonly string[], longest = LONGEST_DESCRIPTION): string {
  let text = '';
  for (const sentence of sentences.filter(Boolean)) {
    if (text && text.length + 1 + sentence.length > longest) break;
    text = text ? `${text} ${sentence}` : sentence;
  }
  return text;
}

/** Title, description, link preview and facts for search engines. The page's own address is in the root route. */
export function pageMeta({ title, description, image, siteUrl, trail, about }: PageMeta): MetaDescriptor[] {
  const things = siteUrl ? [...(about?.(siteUrl) ?? []), ...(trail ? [breadcrumbs(trail, siteUrl)] : [])] : [];
  return [
    { title: `${title} | Pro Posters` },
    { name: 'description', content: description },
    { property: 'og:site_name', content: 'Pro Posters' },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    ...(image && siteUrl
      ? [
          { property: 'og:image', content: new URL(image, siteUrl).href },
          { name: 'twitter:card', content: 'summary_large_image' },
        ]
      : []),
    ...(things.length > 0 ? [{ 'script:ld+json': graph(things) }] : []),
  ];
}

/** The site's address, from the root route's data. */
export function findSiteUrl(matches: readonly ({ id: string; loaderData?: unknown } | undefined)[]) {
  const root = matches.find((match) => match?.id === 'root')?.loaderData;
  return (root as { siteUrl?: string } | undefined)?.siteUrl;
}
