import { PosterEditor, type PosterWork } from '~/components/poster-editor';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { cutOf } from '~/lib/own-photos';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { usePhotoPage } from '~/lib/use-photo-page';
import type { Route } from './+types/customize.poster';

export const loader = async () => ({ rules: await shopData.rules() });

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: 'Custom photo posters in A3, A4 and A6',
    description: `One of your photos as an A6, A4 or A3 poster, from ${formatRupees(loaderData?.rules.poster.a6 ?? 0)}. See it on a wall before you order.`,
    siteUrl: findSiteUrl(matches),
  });

export default function PosterPage({ loaderData: { rules } }: Route.ComponentProps) {
  const { common, item, cuts, key } = usePhotoPage('poster');
  const cut = item && cuts.find(({ id }) => id === cutOf(item.design));
  const initial: PosterWork | null =
    item && cut ? { photo: cut.photo, crop: cut.crop, wide: cut.wide, size: item.size, quantity: item.quantity } : null;
  const { photos, ready, forgetful, editing } = common;
  return (
    <PosterEditor key={key} heading="Your photo as a poster" rules={rules} initial={initial} {...{ photos, ready, forgetful, editing }} />
  );
}
