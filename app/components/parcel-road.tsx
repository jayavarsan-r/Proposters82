import styles from './parcel-road.module.css';

/** A parcel on its way to a house. */
export function ParcelRoad({ className }: { className?: string | undefined }) {
  return (
    <svg viewBox="0 0 280 120" aria-hidden="true" className={`${styles.road} ${className ?? ''}`}>
      <path d="M8 96C60 96 62 40 112 40s54 50 104 50 20-40 48-52" pathLength="1" className={styles.way} />
      <path d="M8 96C60 96 62 40 112 40s54 50 104 50 20-40 48-52" pathLength="1" className={styles.driven} />
      <circle cx="8" cy="96" r="7" />
      <g transform="translate(246 2)">
        <path d="M0 17 18 1l18 16v21H0z" className={styles.home} />
        <path d="M13 38V24h10v14z" className={styles.door} />
      </g>
      <g className={styles.parcel}>
        <rect x="-15" y="-13" width="30" height="26" rx="3" />
        <path d="M-15-3h30M0-13v26" />
      </g>
    </svg>
  );
}
