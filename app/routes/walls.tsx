import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { WallScene } from '~/components/wall-scene';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { priceWall } from '~/domain/pricing';
import { findWallByCode } from '~/domain/search';
import { formatSizeCm } from '~/domain/units';
import { countSizes, layoutWall, slotSizes, type WallTemplate } from '~/domain/walls';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import type { Route } from './+types/walls';
import styles from './walls.module.css';

export async function loader() {
  const [walls, products, rules] = await Promise.all([
    shopData.walls(),
    shopData.products(),
    shopData.rules(),
  ]);
  return { walls, products, rules };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: 'Ready poster walls',
    description: 'Poster sets drawn to scale above a 90 cm desk, with their size in centimetres. Swap any print.',
    image: loaderData?.walls[0]?.shareImage,
    siteUrl: findSiteUrl(matches),
  });

export default function Walls({ loaderData: { walls, products, rules } }: Route.ComponentProps) {
  return (
    <main className={styles.page}>
      <div className={styles.top}>
        <div>
          <h1>Ready walls</h1>
          <p>All drawn to one scale, above a 90 cm desk.</p>
        </div>
        <CodeForm walls={walls} />
      </div>
      <ul className={styles.walls}>
        {walls.map((wall) => (
          <li key={wall.slug}>
            <Link to={`/wall/${wall.slug}`}>
              <WallScene
                wall={wall}
                prints={wall.defaultDesigns.flatMap((slug) => products.find((product) => product.slug === slug) ?? [])}
              />
              <span className={styles.about}>
                <span className={styles.name}>{wall.name}</span>
                <span className={styles.price}>{formatRupees(priceWall(wall, slotSizes(wall), rules).total)}</span>
                <span className={styles.facts}>
                  {formatSizeCm(layoutWall(wall.rows, wall.defaultGap).size)}
                  <br />
                  {countSizes(slotSizes(wall))}
                  <br />
                  Code {wall.code}
                </span>
                <span className={styles.open}>Open this wall</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className={styles.own}>
        <h2>Start with an empty wall</h2>
        <p>Hang one poster at a time.</p>
        <Link to="/wall/empty" className="button button-quiet">
          Start empty
        </Link>
      </div>
    </main>
  );
}

function CodeForm({ walls }: { walls: WallTemplate[] }) {
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  function open(event: FormEvent) {
    event.preventDefault();
    const wall = findWallByCode(code, walls);
    if (wall) {
      navigate(`/wall/${wall.slug}`);
    } else {
      setWrong(true);
      field.current?.focus();
    }
  }

  return (
    <form onSubmit={open} className={styles.code} noValidate>
      <label htmlFor="code">Have a code from a Reel?</label>
      <div>
        <input
          ref={field}
          id="code"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setWrong(false);
          }}
          maxLength={40}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          enterKeyHint="go"
          aria-invalid={wrong}
          aria-describedby={wrong ? 'code-error' : undefined}
        />
        <button type="submit" className="button button-quiet">Open</button>
      </div>
      {wrong && (
        <p id="code-error" className={styles.error}>
          {code.trim() ? `We have no wall with the code “${code.trim()}”. Check the spelling in the Reel.` : 'Type the code from the Reel, such as PITLANE.'}
        </p>
      )}
    </form>
  );
}
