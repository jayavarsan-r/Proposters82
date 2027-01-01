import { useEffect, useRef, type CSSProperties } from 'react';
import { Link } from 'react-router';
import strip from '/assets/rooms/poster-strip.webp';
import { INSTAGRAM } from '~/lib/shop-words';
import styles from './site-footer.module.css';

const LINKS = [
  {
    title: 'Shop',
    links: [
      { to: '/shop', label: 'All posters' },
      { to: '/posters', label: 'Posters by name' },
      { to: '/collections', label: 'Collections' },
      { to: '/packs', label: 'Combo packs' },
      { to: '/splits', label: 'Split posters' },
      { to: '/sets', label: 'Wall collections' },
      { to: '/wall', label: 'Walls' },
      { to: '/customize', label: 'Your photos' },
    ],
  },
  {
    title: 'Help',
    links: [
      { to: '/about', label: 'About us' },
      { to: '/guides', label: 'Guides and tools' },
      { to: '/shipping', label: 'Delivery' },
      { to: '/returns', label: 'Returns' },
      { to: '/privacy', label: 'Privacy' },
      { to: '/contact', label: 'Contact' },
    ],
  },
];

export function SiteFooter({ demo }: { demo: boolean }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.top}>
        <p>
          Posters printed in Tamil Nadu. You order on WhatsApp and pay by UPI after we confirm.
          {demo && <span className={styles.demo}>This is a demo. Orders are not saved.</span>}
        </p>
        {LINKS.map(({ title, links }) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            {links.map(({ to, label }) => (
              <Link key={to} to={to}>
                {label}
              </Link>
            ))}
            {title === 'Help' && <a href={INSTAGRAM.url}>Instagram</a>}
          </nav>
        ))}
      </div>
      <ShopName />
    </footer>
  );
}

/** The name of the shop, with posters running past inside the letters. They jump up one by one, and under the mouse. */
function ShopName() {
  const name = useRef<HTMLParagraphElement>(null);

  // The picture and the movement wait until someone scrolls down here
  useEffect(() => {
    const element = name.current!;
    const watcher = new IntersectionObserver(([entry]) => (element.dataset.seen = String(entry!.isIntersecting)), { rootMargin: '0px 0px 80px' });
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);

  return (
    <p ref={name} className={styles.name} style={{ '--strip': `url(${strip})` } as CSSProperties} aria-hidden="true">
      {[...'Pro Posters'].map((letter, at) =>
        letter === ' ' ? ' ' : (
          <span key={at} style={{ '--at': at } as CSSProperties}>
            {letter}
          </span>
        ),
      )}
    </p>
  );
}
