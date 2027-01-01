import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { SearchIcon } from './icons';
import styles from './search-field.module.css';

/** Searches from any page: the shop opens with what was typed. Works without JavaScript too. */
export function SearchField({ id, tone = 'light', onSearch }: { id: string; tone?: 'light' | 'dark'; onSearch?: () => void }) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  function submit(event: FormEvent) {
    event.preventDefault();
    const words = query.trim();
    onSearch?.();
    setQuery('');
    navigate(words ? `/shop?${new URLSearchParams({ q: words })}` : '/shop', words ? undefined : { state: { focusSearch: true } });
  }

  return (
    <search className={styles.search} data-tone={tone}>
      <form action="/shop" onSubmit={submit}>
        <label htmlFor={id} className="visually-hidden">Search the shop</label>
        <input
          id={id}
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={80}
          placeholder="Search posters"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button type="submit" aria-label="Search"><SearchIcon /></button>
      </form>
    </search>
  );
}
