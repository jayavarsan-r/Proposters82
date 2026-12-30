import type { ReactNode } from 'react';
import { Link, NavLink, useRouteLoaderData } from 'react-router';
import { BLANK, readText, type TextBlock } from '~/domain/policies';
import styles from './help-page.module.css';

const PAGES = [
  { to: '/shipping', label: 'Delivery' },
  { to: '/returns', label: 'Returns' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/contact', label: 'Contact' },
];

interface HelpPageProps {
  title: string;
  lead: ReactNode;
  /** Says the most important thing without words. Decorative. */
  picture: ReactNode;
  /** The one thing to do here. Without it the page ends with the way to the contact page. */
  action?: ReactNode;
  children: ReactNode;
}

/** Delivery, returns, privacy and contact: a dark panel with the answer, and the details below. */
export function HelpPage({ title, lead, picture, action, children }: HelpPageProps) {
  const demo = (useRouteLoaderData('root') as { demo: boolean } | undefined)?.demo;
  return (
    <main>
      <header className={`panel ${styles.top}`}>
        <div className={styles.words}>
          <h1>{title}</h1>
          <p>{lead}</p>
          {action}
        </div>
        <div className={styles.picture} aria-hidden="true">{picture}</div>
      </header>
      <div className={styles.page}>
        <nav aria-label="Help pages" className={styles.tabs}>
          {PAGES.map(({ to, label }) => <NavLink key={to} to={to}>{label}</NavLink>)}
        </nav>
        {demo && <p className="notice">This is sample text. The shop fills in the gaps before it opens.</p>}
        {children}
        {!action && (
          <p className={styles.ask}>
            <span>Is your question not here?</span>
            <Link to="/contact" className="button">Ask us</Link>
          </p>
        )}
      </div>
    </main>
  );
}

/** One question and its answer. */
export const HelpPart = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className={styles.part}>
    <h2>{title}</h2>
    <div>{children}</div>
  </section>
);

/** A gap in a sample text is drawn as a line. */
const withGaps = (text: string) =>
  text.split(BLANK).flatMap((words, at) => (at === 0 ? [words] : [<span key={at} className={styles.gap}><span className="visually-hidden">(to be filled in)</span></span>, words]));

const Block = ({ block }: { block: TextBlock }) =>
  block.kind === 'list' ? <ul>{block.items.map((item) => <li key={item}>{withGaps(item)}</li>)}</ul> : <p>{withGaps(block.text)}</p>;

/** The owner's own text. Its titles become parts of the page. `title` stands over what comes before the first one. */
export function OwnText({ text, title }: { text: string | undefined; title: string }) {
  if (!text) return <HelpPart title={title}><p>We have not written this down yet. Ask us before you order.</p></HelpPart>;
  const parts: { title: string; blocks: TextBlock[] }[] = [];
  for (const block of readText(text)) {
    if (block.kind === 'title') parts.push({ title: block.text, blocks: [] });
    else if (parts.length === 0) parts.push({ title, blocks: [block] });
    else parts.at(-1)!.blocks.push(block);
  }
  return parts.map((part, at) => <HelpPart key={at} title={part.title}>{part.blocks.map((block, index) => <Block key={index} block={block} />)}</HelpPart>);
}
