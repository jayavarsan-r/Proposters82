import type { ShouldRevalidateFunctionArgs } from 'react-router';
import { ShopPage } from '~/components/shop-page';
import { shopData } from '~/data/index.server';
import { loadShopPage } from '~/data/shop-page.server';
import { toCard } from '~/domain/sets';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import type { Route } from './+types/shop';

/** The search here finds sets too. The collections hold single posters, so their pages do without. */
export async function loader() {
  const [page, sets] = await Promise.all([loadShopPage(), shopData.sets()]);
  return { ...page, sets: sets.map(toCard) };
}

/** Search and filters only change what is shown, not what was loaded. */
export const shouldRevalidate = ({ currentUrl, nextUrl }: ShouldRevalidateFunctionArgs) =>
  currentUrl.pathname !== nextUrl.pathname;

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: 'All posters',
    description:
      'Cinema, cricket, superhero, motorsport, anime and devotional posters. Printed in Tamil Nadu in A3, A4 and A6.',
    siteUrl: findSiteUrl(matches),
  });

export default function Shop({ loaderData }: Route.ComponentProps) {
  return <ShopPage {...loaderData} />;
}
