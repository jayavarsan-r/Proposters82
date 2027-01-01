import { env } from '~/config/env.server';
import { shopData } from '~/data/index.server';
import { publicPages } from '~/data/public-pages';
import { isListed } from '~/domain/catalogue';

/** Every page, and for posters and sets also their pictures: those are found in image search too. */
export async function loader() {
  const entries: string[] = [];
  if (env.APP_MODE === 'live') {
    const [pages, products, sets] = await Promise.all([publicPages(shopData), shopData.products(), shopData.sets()]);
    const pictures = new Map<string, readonly string[]>([
      ...products.filter(isListed).map(({ slug, image }) => [`/product/${slug}`, [image]] as const),
      ...sets.map(({ slug, pictures }) => [`/sets/${slug}`, pictures.map(({ medium }) => medium)] as const),
    ]);
    // Addresses of designs, walls and pictures hold only a-z, 0-9, "-", "_", "." and "/", so nothing here needs escaping
    const image = (path: string) => `<image:image><image:loc>${new URL(path, env.SITE_URL).href}</image:loc></image:image>`;
    entries.push(...pages.map((path) => `<url><loc>${env.SITE_URL}${path}</loc>${(pictures.get(path) ?? []).map(image).join('')}</url>`));
  }
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${entries.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
}
