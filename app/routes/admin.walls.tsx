import { useState } from 'react';
import { data, Link } from 'react-router';
import { z } from 'zod';
import { ShopTabs } from '~/components/portal/frame';
import styles from '~/components/portal/walls.module.css';
import { WallPicture } from '~/components/wall-picture';
import { env } from '~/config/env.server';
import { formatRupees } from '~/domain/money';
import { priceWall } from '~/domain/pricing';
import { formatSizeCm } from '~/domain/units';
import { countSizes, layoutWall, slotSizes } from '~/domain/walls';
import { printsOf } from '~/lib/packs';
import { designsSchema } from '~/owner/designs';
import { ask } from '~/owner/portal.server';
import { requireOwner } from '~/owner/session.server';
import { rulesOnlySchema } from '~/owner/settings';
import { ownerWallSchema, toProducts, toTemplate, workOf } from '~/owner/walls';
import type { Route } from './+types/admin.walls';

export async function loader({ request }: Route.LoaderArgs) {
  const owner = await requireOwner(request);
  const [walls, { designs }, { rules }] = await Promise.all([ask(owner, z.array(ownerWallSchema), 'all_walls'), ask(owner, designsSchema, 'all_designs'), ask(owner, rulesOnlySchema, 'all_settings')]);
  const products = toProducts(designs, owner.supabase.pictures.address);
  return data(
    {
      siteUrl: env.SITE_URL,
      walls: walls.map((wall) => {
        const work = workOf(wall);
        const template = toTemplate(wall, work);
        const prints = printsOf(template, products);
        const sizes = slotSizes(template);
        return {
          id: wall.id, slug: wall.slug, code: wall.code, status: wall.status, version: wall.version, name: work.name, pack: work.pack, changed: wall.draft !== null && wall.version > 0,
          facts: `${countSizes(sizes)}, ${formatSizeCm(layoutWall(work.rows, work.defaultGap).size)}`,
          rows: work.rows, gap: work.defaultGap,
          total: priceWall(template, sizes, rules, prints).total,
          prints: work.defaultDesigns.map((slug) => { const product = products.find((one) => one.slug === slug); return { slug, imageSmall: product?.imageSmall ?? null }; }),
        };
      }),
    },
    { headers: owner.headers },
  );
}

export default function AdminWalls({ loaderData: { walls, siteUrl } }: Route.ComponentProps) {
  const [copied, setCopied] = useState<string | null>(null);
  async function copy(slug: string) {
    try {
      await navigator.clipboard.writeText(`${siteUrl}/wall/${slug}`);
      setCopied(slug);
    } catch {
      setCopied(null);
    }
  }
  return (
    <>
      <ShopTabs />
      <header className={styles.top}>
        <h1>Walls</h1>
        <Link to="/admin/walls/new" className="button">New wall</Link>
      </header>
      {([['Ready walls', false], ['Combo packs', true]] as const).map(([title, pack]) => (
        <section key={title} aria-labelledby={pack ? 'packs' : 'walls'} className={styles.section}>
          <h2 id={pack ? 'packs' : 'walls'}>{title}</h2>
          <ul className={styles.list}>
            {walls.filter((wall) => wall.pack === pack).map(({ id, slug, code, status, version, name, changed, facts, rows, gap, total, prints }) => (
              <li key={id} data-off={status === 'archived' || undefined}>
                <Link to={`/admin/walls/${id}`}>
                  <span className={styles.picture}><WallPicture layout={layoutWall(rows, gap)} prints={prints} /></span>
                  <strong>{name}</strong>
                  <span>{facts}</span>
                  <span>{formatRupees(total)}, code {code}</span>
                  {(status !== 'published' || changed) && <em>{status === 'archived' ? 'Not in the shop' : status === 'draft' ? 'Draft' : 'Has changes that are not published'}</em>}
                </Link>
                {status === 'published' && (
                  <button type="button" onClick={() => copy(slug)}>
                    {copied === slug ? 'Copied' : 'Copy Reel link'}<span className="visually-hidden"> of {name}, version {version}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p role="status" className="visually-hidden">{copied && 'The link is copied.'}</p>
    </>
  );
}
