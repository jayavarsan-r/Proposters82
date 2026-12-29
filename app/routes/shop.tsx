import type { ShouldRevalidateFunctionArgs } from 'react-router';
import { ShopPage } from '~/components/shop-page';
import { loadShopPage } from '~/data/shop-page.server';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import type { Route } from './+types/shop';

export const loader = loadShopPage;

/** Search and filters only change what is shown, not what was loaded. */
export const shouldRevalidate = ({ currentUrl, nextUrl }: ShouldRevalidateFunctionArgs) =>
  currentUrl.pathname !== nextUrl.pathname;

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: 'All prints',
    description:
      'Original poster designs from Tamil Nadu: motorsport, Tamil lettering, local life and nature. Printed in A3, A4 and A6.',
    siteUrl: findSiteUrl(matches),
  });

export default function Shop({ loaderData }: Route.ComponentProps) {
  return <ShopPage {...loaderData} />;
}
