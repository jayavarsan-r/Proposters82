import { data } from 'react-router';
import { ShopPage } from '~/components/shop-page';
import { loadShopPage } from '~/data/shop-page.server';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import type { Route } from './+types/collection';

export { shouldRevalidate } from './shop';

export async function loader({ params }: Route.LoaderArgs) {
  const shop = await loadShopPage();
  // A collection without designs is hidden, so its address does not work either.
  const collection = shop.collections.find(({ slug }) => slug === params.slug);
  if (!collection) throw data(null, { status: 404 });
  return { ...shop, collection };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: 'Page not found | Pro Posters' }];
  const { collection, products } = loaderData;
  const titles = products.filter((product) => product.collections.includes(collection.slug)).map(({ title }) => title);
  return pageMeta({
    title: `${collection.name} posters`,
    description: `${titles.slice(0, 5).join(', ')}. ${collection.name} posters, printed in Tamil Nadu in A3, A4 and A6.`,
    image: products.find((product) => product.collections.includes(collection.slug))?.shareImage,
    siteUrl: findSiteUrl(matches),
  });
};

export default function CollectionPage({ loaderData }: Route.ComponentProps) {
  return <ShopPage {...loaderData} />;
}
