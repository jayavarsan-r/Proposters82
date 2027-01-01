import { DesignRequest } from '~/components/design-request';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { usePhotoPage } from '~/lib/use-photo-page';
import type { Route } from './+types/customize.design';

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: 'Custom poster design, made for you',
    description: 'Tell us the format, the words, the photos and the style. You get a price before anything is printed.',
    siteUrl: findSiteUrl(matches),
  });

export default function DesignPage() {
  const { common, item, key } = usePhotoPage('request');
  const { photos, ready, forgetful, editing } = common;
  return <DesignRequest key={key} heading="Made for you" initial={item} {...{ photos, ready, forgetful, editing }} />;
}
