import { data } from 'react-router';
import { CalendarEditor } from '~/components/calendar-editor';
import { shopData } from '~/data/index.server';
import { MONTHS } from '~/domain/calendar';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { useUnfinished } from '~/lib/unfinished';
import { usePhotoPage } from '~/lib/use-photo-page';
import type { Route } from './+types/customize.calendar';

/** There is no such page until the owner sets a price. */
export async function loader() {
  const { calendar: price } = await shopData.rules();
  if (price === null) throw data(null, { status: 404 });
  // From October on people buy next year's
  const today = new Date();
  return { price, year: today.getUTCFullYear() + (today.getUTCMonth() >= 9 ? 1 : 0) };
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: 'A calendar of your photos',
    description: 'Twelve cards, one of your photos for each month.',
    siteUrl: findSiteUrl(matches),
  });

export default function CalendarPage({ loaderData: { price, year } }: Route.ComponentProps) {
  const { common, item, key } = usePhotoPage('calendar');
  const kept = useUnfinished((work) => work.calendar);
  const shots = MONTHS.map((_, month) => {
    const shot = common.ready ? (kept?.shots[month] ?? null) : null;
    return common.photos.some(({ id }) => id === shot?.photo) ? shot : null;
  });
  const { photos, ready, forgetful, editing } = common;
  return (
    <CalendarEditor key={key} heading="Photo calendar" price={price} initial={item ?? { shots, year, quantity: 1 }} {...{ photos, ready, forgetful, editing }} />
  );
}
