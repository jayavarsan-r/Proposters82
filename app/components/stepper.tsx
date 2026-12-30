import { MOST_OF_ONE } from '~/lib/photo-items';
import styles from './stepper.module.css';

interface StepperProps {
  /** What is counted, for people who cannot see it. */
  label: string;
  value: number;
  onChange: (value: number) => void;
}

export function Stepper({ label, value, onChange }: StepperProps) {
  return (
    <div className={styles.stepper} role="group" aria-label={label}>
      <button type="button" aria-label="One less" disabled={value <= 1} onClick={() => onChange(value - 1)}>
        −
      </button>
      <output>{value}</output>
      <button type="button" aria-label="One more" disabled={value >= MOST_OF_ONE} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}
