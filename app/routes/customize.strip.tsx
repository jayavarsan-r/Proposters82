import { StripEditor } from '~/components/strip-editor';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { useUnfinished } from '~/lib/unfinished';
import { usePhotoPage } from '~/lib/use-photo-page';
import type { Route } from './+types/customize.strip';

export const loader = async () => ({ rules: await shopData.rules() });

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: 'Photo booth strips from your own photos',
    description: `Four of your photos and a caption on one strip, ${formatRupees(loaderData?.rules.strip ?? 0)} each. Put them in order and crop each one.`,
    siteUrl: findSiteUrl(matches),
  });

export default function StripPage({ loaderData: { rules } }: Route.ComponentProps) {
  const { common, item, key } = usePhotoPage('strip');
  const kept = useUnfinished((work) => work.strip);
  // A space whose photo is gone from this phone is an empty space
  const shots = (kept?.shots ?? []).map((shot) => (common.photos.some(({ id }) => id === shot?.photo) ? shot : null));
  const started = common.ready && kept ? { ...kept, shots, quantity: rules.minimumPieces.strip } : null;
  return <StripEditor key={key} heading="Photo strip" rules={rules} initial={item ?? started} {...common} />;
}
