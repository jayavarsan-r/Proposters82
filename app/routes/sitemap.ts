import { env } from '~/config/env.server';
import { shopData } from '~/data/index.server';
import { publicPages } from '~/data/public-pages';

/** Addresses of designs and walls hold only a-z, 0-9 and "-", so nothing here needs escaping. */
export async function loader() {
  const pages = env.APP_MODE === 'demo' ? [] : await publicPages(shopData);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((path) => `<url><loc>${env.SITE_URL}${path}</loc></url>`).join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
}
