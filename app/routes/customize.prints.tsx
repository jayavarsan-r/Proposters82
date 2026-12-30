import { CardEditor } from '~/components/card-editor';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { useUnfinished } from '~/lib/unfinished';
import { usePhotoPage } from '~/lib/use-photo-page';
import type { Route } from './+types/customize.prints';

export const loader = async () => ({ rules: await shopData.rules() });

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: 'Polaroid-style prints of your photos',
    description: `Your photos as small prints with a white border and a caption, ${formatRupees(loaderData?.rules.card ?? 0)} each. Crop each one yourself.`,
    siteUrl: findSiteUrl(matches),
  });

export default function PrintsPage({ loaderData: { rules } }: Route.ComponentProps) {
  const cards = usePhotoPage('cards');
  const four = usePhotoPage('addOn');
  const asked = four.query.has('four');
  const { common, item, key } = asked ? four : cards;
  const kept = useUnfinished((work) => work.cards);
  const started = common.ready && !asked ? kept.filter(({ photo }) => common.photos.some(({ id }) => id === photo)) : [];
  return (
    <CardEditor
      key={key}
      heading={asked ? 'Four of your photos' : 'Polaroid-style prints'}
      rules={rules}
      four={asked}
      initial={item?.cards ?? started}
      {...common}
    />
  );
}
