import type { ShouldRevalidateFunctionArgs } from 'react-router';
import { ShopPage } from '~/components/shop-page';
import { shopData } from '~/data/index.server';
import { loadShopPage } from '~/data/shop-page.server';
import { openTopics, toLink } from '~/data/topics';
import { isListed } from '~/domain/catalogue';
import { toCard } from '~/domain/sets';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { rangeOf } from '~/lib/page-words';
import { listFacts } from '~/lib/structured-data';
import type { Route } from './+types/shop';

/** The search here finds sets too. The collections hold single posters, so their pages do without. */
export async function loader() {
  const [page, sets] = await Promise.all([loadShopPage(), shopData.sets()]);
  return { ...page, sets: sets.map(toCard), topics: openTopics(page.products).map(({ topic }) => toLink(topic)) };
}

/** Search and filters only change what is shown, not what was loaded. */
export const shouldRevalidate = ({ currentUrl, nextUrl }: ShouldRevalidateFunctionArgs) =>
  currentUrl.pathname !== nextUrl.pathname;

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [];
  const listed = loaderData.products.filter(isListed);
  const { sizes, from } = rangeOf(listed, loaderData.rules);
  const description = `${listed.length.toLocaleString('en-IN')} wall posters from ${from} in ${sizes}: Tamil movies, cricket, anime, superheroes, cars, Formula 1, gods and more. Printed in Tamil Nadu. Order on WhatsApp.`;
  return pageMeta({
    title: `Buy wall posters online from ${from}`,
    description,
    siteUrl: findSiteUrl(matches),
    trail: [{ name: 'Posters', to: '/shop' }],
    about: (siteUrl) => [listFacts('All posters', description, '/shop', listed.map(({ slug, title }) => ({ name: title, to: `/product/${slug}` })), siteUrl)],
  });
};

export default function Shop({ loaderData }: Route.ComponentProps) {
  return <ShopPage {...loaderData} />;
}
