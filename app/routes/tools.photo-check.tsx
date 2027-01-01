import { Link } from 'react-router';
import { Crumbs } from '~/components/crumbs';
import { HelpPart } from '~/components/help-page';
import { PhotoCheck } from '~/components/photo-check';
import { LEAST_PPI } from '~/domain/crop';
import { PRINT_DPI } from '~/domain/sizes';
import styles from '~/guides/guides.module.css';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { toolFacts } from '~/lib/structured-data';
import type { Route } from './+types/tools.photo-check';

const DESCRIPTION = 'Check if your photo has enough pixels for an A3, A4, A6 or Polaroid-style print. Free, in your browser, and nothing is uploaded.';
const PATH = '/tools/photo-check';
const TRAIL = [{ name: 'Guides and tools', to: '/guides' }];

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: 'Photo checker: is your photo sharp enough to print?',
    description: DESCRIPTION,
    siteUrl: findSiteUrl(matches),
    trail: [...TRAIL, { name: 'Photo checker', to: PATH }],
    about: (siteUrl) => [toolFacts('Photo checker', DESCRIPTION, PATH, siteUrl)],
  });

export default function PhotoCheckTool() {
  return (
    <main className={styles.list}>
      <Crumbs trail={TRAIL} />
      <h1>Is your photo sharp enough?</h1>
      <p className={styles.lead}>Pick a photo and see how sharp it gets in every size, before you order.</p>
      <div className={styles.tool}><PhotoCheck /></div>
      <HelpPart title="What the words mean">
        <ul>
          <li><strong>Sharp:</strong> {PRINT_DPI} dots of your photo or more on every inch of paper.</li>
          <li><strong>Good:</strong> {LEAST_PPI} to {PRINT_DPI - 1}. That is fine on a wall, one or two metres away.</li>
          <li><strong>Too soft:</strong> less than {LEAST_PPI}. Our editor warns you about it too.</li>
        </ul>
      </HelpPart>
      <HelpPart title="What it cannot see">
        <p>It counts pixels. It does not know if the photo is dark, shaken or out of focus. Zoom in on the eyes: if they are soft on the screen, they will be soft on paper.</p>
        <p>Read on: <Link to="/guides/photo-resolution-for-posters">how many pixels a poster needs</Link>, and why photos from WhatsApp turn out soft.</p>
      </HelpPart>
    </main>
  );
}
