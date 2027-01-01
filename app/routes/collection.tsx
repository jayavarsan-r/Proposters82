import { data } from 'react-router';
import { ShopPage } from '~/components/shop-page';
import { searchName, tipOf } from '~/data/collection-words';
import { loadShopPage } from '~/data/shop-page.server';
import { openTopics, toLink, topicsIn } from '~/data/topics';
import { isListed } from '~/domain/catalogue';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { aboutPosters, rangeOf } from '~/lib/page-words';
import { listFacts } from '~/lib/structured-data';
import type { Route } from './+types/collection';

export { shouldRevalidate } from './shop';

export async function loader({ params }: Route.LoaderArgs) {
  const shop = await loadShopPage();
  // A collection without designs is hidden, so its address does not work either.
  const collection = shop.collections.find(({ slug }) => slug === params.slug);
  if (!collection) throw data(null, { status: 404 });
  const inside = shop.products.filter((product) => isListed(product) && product.collections.includes(collection.slug));
  const tip = tipOf(collection.slug);
  return {
    ...shop,
    collection,
    topics: topicsIn(collection, openTopics(shop.products)).map(toLink),
    search: searchName(collection),
    about: [aboutPosters(searchName(collection), inside, shop.rules), ...(tip ? [tip] : [])],
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: 'Page not found | Pro Posters' }];
  const { collection, search, products, rules, about } = loaderData;
  const inside = products.filter((product) => isListed(product) && product.collections.includes(collection.slug));
  const path = `/collections/${collection.slug}`;
  const description = `${about[0]} Printed in Tamil Nadu.`;
  return pageMeta({
    title: `${search} posters in ${rangeOf(inside, rules).sizes}`,
    description,
    image: inside[0]?.shareImage,
    siteUrl: findSiteUrl(matches),
    trail: [{ name: 'Posters', to: '/shop' }, { name: collection.name, to: path }],
    about: (siteUrl) => [listFacts(`${search} posters`, description, path, inside.map(({ slug, title }) => ({ name: title, to: `/product/${slug}` })), siteUrl)],
  });
};

export default function CollectionPage({ loaderData }: Route.ComponentProps) {
  return <ShopPage {...loaderData} />;
}
