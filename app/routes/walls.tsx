import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { biggestFirst, WallCards } from '~/components/wall-cards';
import { DraftList } from '~/components/draft-list';
import { shopData } from '~/data/index.server';
import { findWallByCode } from '~/domain/search';
import type { WallTemplate } from '~/domain/walls';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { listFacts } from '~/lib/structured-data';
import type { Route } from './+types/walls';
import styles from './walls.module.css';

export async function loader() {
  const [walls, products, rules] = await Promise.all([
    shopData.walls(),
    shopData.products(),
    shopData.rules(),
  ]);
  return { walls, products: products.filter(({ slug }) => walls.some(({ defaultDesigns }) => defaultDesigns.includes(slug))), rules };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  const walls = (loaderData?.walls ?? []).filter(({ pack }) => !pack);
  const description = 'Poster wall layouts drawn to scale above a desk or a sofa, with their size in centimetres and their price. Add, swap or remove any print.';
  return pageMeta({
    title: 'Poster wall layouts, ready to hang',
    description,
    image: walls[0]?.shareImage,
    siteUrl: findSiteUrl(matches),
    trail: [{ name: 'Walls', to: '/wall' }],
    about: (siteUrl) => [listFacts('Ready poster walls', description, '/wall', walls.map(({ slug, name }) => ({ name, to: `/wall/${slug}` })), siteUrl)],
  });
};

export default function Walls({ loaderData: { walls, products, rules } }: Route.ComponentProps) {
  return (
    <main className={styles.page}>
      <div className={styles.top}>
        <div>
          <h1>Pick your wall</h1>
          <p>
            Nothing on it is fixed. Add posters, take some off or change their size, and the wall lines up again by
            itself.
          </p>
        </div>
        <CodeForm walls={walls} />
      </div>
      <DraftList title="Your saved walls" />
      <WallCards walls={biggestFirst(walls.filter(({ pack }) => !pack))} products={products} rules={rules} />
      <div className={`panel ${styles.own}`}>
        <h2>Start with an empty wall</h2>
        <p>Add the posters you want, one at a time. The wall arranges them for you.</p>
        <Link to="/wall/empty" className="button">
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
