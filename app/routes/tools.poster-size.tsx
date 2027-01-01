import { Link } from 'react-router';
import { Crumbs } from '~/components/crumbs';
import { HelpPart } from '~/components/help-page';
import { SizeTool } from '~/components/size-tool';
import { loadGuideFacts } from '~/data/guide-page.server';
import { formatRupees } from '~/domain/money';
import { FINISHED, POSTER_LABEL, POSTER_SIZES } from '~/domain/sizes';
import { formatSizeCm, formatSizeInches } from '~/domain/units';
import styles from '~/guides/guides.module.css';
import { Table } from '~/guides/parts';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { toolFacts } from '~/lib/structured-data';
import type { Route } from './+types/tools.poster-size';

const TITLE = 'Poster size tool: A3, A4 and A6 on your wall';
const DESCRIPTION = 'See A3, A4 and A6 posters to scale in cm and inches. Type in how wide your desk, bed, sofa or door is, and see how many posters fit and what they cost.';
const PATH = '/tools/poster-size';
const TRAIL = [{ name: 'Guides and tools', to: '/guides' }];

export async function loader() {
  const { rules, posters, samples } = await loadGuideFacts();
  return { rules, posters, samples };
}

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: TITLE,
    description: DESCRIPTION,
    siteUrl: findSiteUrl(matches),
    trail: [...TRAIL, { name: 'Poster size tool', to: PATH }],
    about: (siteUrl) => [toolFacts('Poster size tool', DESCRIPTION, PATH, siteUrl)],
  });

export default function PosterSizeTool({ loaderData }: Route.ComponentProps) {
  const { rules } = loaderData;
  return (
    <main className={styles.list}>
      <Crumbs trail={TRAIL} />
      <h1>How big is it on your wall?</h1>
      <p className={styles.lead}>Pick a size on the left and a place on the right. Everything is drawn to scale.</p>
      <div className={styles.tool}><SizeTool {...loaderData} /></div>
      <HelpPart title="Poster sizes in cm and inches">
        <Table
          head={['Size', 'Centimetres', 'Inches', 'Price']}
          rows={POSTER_SIZES.map((size) => [POSTER_LABEL[size], formatSizeCm(FINISHED[size]), formatSizeInches(FINISHED[size]), formatRupees(rules.poster[size])])}
        />
      </HelpPart>
      <HelpPart title="How to measure">
        <p>Measure what stands under the wall, from edge to edge. Posters look best when they are a little narrower than that, with the same gap between all of them. The tool leaves 4 cm.</p>
        <p>Read on: <Link to="/guides/a3-a4-a6-poster-size">which size to buy</Link>, and <Link to="/guides/how-many-posters-for-a-wall">how many posters a wall needs</Link>.</p>
      </HelpPart>
    </main>
  );
}
