import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { SizeStage, paperOf, type ToolSize } from '~/components/size-stage';
import type { ToolPoster } from '~/data/tool-posters';
import { evenWall } from '~/domain/even-wall';
import { formatRupees } from '~/domain/money';
import { quoteBag, type BagLine, type ShopRules } from '~/domain/pricing';
import type { Over } from '~/domain/space';
import { formatSizeCm, type Hmm } from '~/domain/units';
import { topicPath } from '~/lib/shop-link';
import styles from './guides.module.css';

/** What every guide can use, so that no number in it is typed by hand. */
export interface GuideFacts {
  rules: ShopRules;
  posters: readonly ToolPoster[];
  /** The topics and collections that have a page now: slug to address and name. */
  pages: Readonly<Record<string, { to: string; name: string }>>;
}

/** A link to all posters of somebody, or just the name while there is no such page. */
export function To({ page, facts, children }: { page: string; facts: GuideFacts; children?: ReactNode }) {
  const found = facts.pages[page];
  return found ? <Link to={found.to}>{children ?? found.name}</Link> : <>{children ?? page}</>;
}

export const pagesOf = (topics: readonly { slug: string; name: string }[], collections: readonly { slug: string; name: string }[]): GuideFacts['pages'] =>
  Object.fromEntries([
    ...collections.map(({ slug, name }) => [slug, { to: `/collections/${slug}`, name }] as const),
    ...topics.map(({ slug, name }) => [slug, { to: topicPath(slug), name }] as const),
  ]);

/** What these cost together, with delivery. */
export function totalOf(lines: readonly BagLine[], rules: ShopRules) {
  const quote = quoteBag([...lines], 'delivery', rules);
  return { prints: formatRupees(quote.prints), delivery: quote.delivery === 0 ? 'free delivery' : `${formatRupees(quote.delivery ?? 0)} delivery`, total: formatRupees(quote.knownTotal), gifts: quote.free.cards };
}

export const posters = (size: 'a3' | 'a4' | 'a6', quantity: number): BagLine => ({ kind: 'poster', size, quantity });

interface Sketch {
  size: ToolSize;
  count: number;
  over: Over;
  width: Hmm;
  gap: Hmm;
  name: string;
}

/** Walls drawn to scale, each with its size and its price. */
export function Sketches({ sketches, facts }: { sketches: readonly Sketch[]; facts: GuideFacts }) {
  return (
    <ul className={styles.sketches}>
      {sketches.map(({ size, count, over, width, gap, name }) => {
        const wall = evenWall(paperOf(size), count, over, width, gap)!;
        const line: BagLine = size === 'card' || size === 'strip' ? { kind: size, quantity: count } : posters(size, count);
        return (
          <li key={name}>
            <SizeStage wall={wall} size={size} posters={facts.posters} />
            <h3>{name}</h3>
            <p>{formatSizeCm(wall.size)}, {formatRupees(quoteBag([line], 'delivery', facts.rules).prints)}</p>
          </li>
        );
      })}
    </ul>
  );
}

export function Table({ head, rows }: { head: readonly string[]; rows: readonly (readonly ReactNode[])[] }) {
  return (
    // A wide table moves sideways on a phone, and the keyboard can move it too
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className={styles.table} tabIndex={0} role="region" aria-label={`Table: ${head.join(', ')}`}>
      <table>
        <thead><tr>{head.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
        <tbody>{rows.map((cells, row) => <tr key={row}>{cells.map((cell, at) => (at === 0 ? <th key={at} scope="row">{cell}</th> : <td key={at}>{cell}</td>))}</tr>)}</tbody>
      </table>
    </div>
  );
}
