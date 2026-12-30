import { env } from '~/config/env.server';

/** The demo's pages ask search engines themselves to leave them out. They can only read that if they may come in. */
export const loader = () =>
  new Response(env.APP_MODE === 'demo' ? 'User-agent: *\nAllow: /\n' : `User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${env.SITE_URL}/sitemap.xml\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
