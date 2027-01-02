import { useState } from 'react';
import { useLocation } from 'react-router';
import styles from './further.module.css';

/** More would be slow to draw and long to scroll. Searches and filters still look through all of them. */
const AT_FIRST = 60;
const MORE = 120;
/** How far a list was open, by visit. So Back leads to the same place in it. */
const opened = new Map<string, number>();

/** How many of a long list are shown, and what opens it further or starts it again. */
export function useFurther() {
  const { key } = useLocation();
  const [most, setMost] = useState(opened.get(key) ?? AT_FIRST);
  function open(number: number) {
    setMost(number);
    opened.set(key, number);
  }
  return { most, more: () => open(most + MORE), restart: () => open(AT_FIRST) };
}

/** Under the list, while there are more. `name` is what they are, such as "posters". */
export function Further({ most, all, name, onMore }: { most: number; all: number; name: string; onMore: () => void }) {
  if (all <= most) return null;
  return (
    <div className={styles.further}>
      <p>{most} of {all} {name}</p>
      <button type="button" className="button button-quiet" onClick={onMore}>Show {Math.min(MORE, all - most)} more</button>
    </div>
  );
}
