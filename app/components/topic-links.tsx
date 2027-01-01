import { Link } from 'react-router';
import type { TopicLink } from '~/data/topics';
import { topicPath } from '~/lib/shop-link';
import styles from './topic-links.module.css';

/** Names that lead to all posters of a person, a team or a style. */
export function TopicLinks({ topics, label }: { topics: readonly TopicLink[]; label: string }) {
  if (topics.length === 0) return null;
  return (
    <ul className={styles.topics} aria-label={label}>
      {topics.map(({ slug, name }) => (
        <li key={slug}>
          <Link to={topicPath(slug)}>{name}</Link>
        </li>
      ))}
    </ul>
  );
}
