import { useEffect, useRef, type ReactNode } from 'react';
import { useFetcher } from 'react-router';
import styles from './act.module.css';

interface Outcome {
  problem: string | null;
}

interface ActProps {
  /** Which of the page's actions this is. */
  what: string;
  className?: string;
  /** Said for a moment after it worked, for forms that stay as they are. */
  done?: string;
  onDone?: () => void;
  children: ReactNode | ((busy: boolean) => ReactNode);
}

/** A form of the portal. It sends itself, says what went wrong, and leaves the rest of the page alone. */
export function Act({ what, className, done, onDone, children }: ActProps) {
  const fetcher = useFetcher<Outcome>();
  const busy = fetcher.state !== 'idle';
  const answer = busy ? undefined : fetcher.data;
  const told = useRef<Outcome | undefined>(undefined);
  useEffect(() => {
    if (!answer || answer === told.current) return;
    told.current = answer;
    if (answer.problem === null) onDone?.();
  }, [answer, onDone]);
  return (
    <fetcher.Form method="post" className={className}>
      <input type="hidden" name="do" value={what} />
      {typeof children === 'function' ? children(busy) : children}
      <p role="alert" className={styles.problem}>{answer?.problem}</p>
      {done && <p role="status" className={styles.done}>{answer?.problem === null ? done : ''}</p>}
    </fetcher.Form>
  );
}

interface FieldProps {
  label: string;
  /** Shown under the field, and read with it. */
  help?: string;
  children: (id: string, help: string | undefined) => ReactNode;
  id: string;
}

/** A label, a field and a line of help. */
export function Field({ label, help, id, children }: FieldProps) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {children(id, help ? `${id}-help` : undefined)}
      {help && <p id={`${id}-help`} className={styles.help}>{help}</p>}
    </div>
  );
}

interface RupeesProps {
  id: string;
  name: string;
  label: string;
  help?: string;
  /** In paise. Null leaves it empty. */
  value: number | null;
}

/** Money is typed in whole rupees and kept in paise. */
export const Rupees = ({ id, name, label, help, value }: RupeesProps) => (
  <Field id={id} label={label} help={help}>
    {(field, about) => (
      <span className={styles.rupees}>
        <input id={field} name={name} inputMode="numeric" autoComplete="off" defaultValue={value === null ? '' : value / 100} aria-describedby={about} maxLength={9} />
      </span>
    )}
  </Field>
);
