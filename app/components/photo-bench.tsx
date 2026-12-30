import { useState, type CSSProperties, type DragEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { Size } from '~/domain/units';
import type { AddPhotos } from '~/lib/use-add-photos';
import styles from './photo-bench.module.css';
import { AddingNews, PickButton } from './photo-tray';

/** The size of a print on the bench. CSS makes it as large as fits. */
export const paperStyle = ({ width, height }: Size) => ({ '--ratio': width / height, aspectRatio: `${width} / ${height}` }) as CSSProperties;

interface PhotoBenchProps {
  heading: string;
  lead: ReactNode;
  adding?: AddPhotos | undefined;
  /** The light on the bench comes from this photo. */
  light?: string | null | undefined;
  /** What lies on the bench. */
  stage: ReactNode;
  children: ReactNode;
}

/** A dark bench with the print on it, and everything that changes it beside or below. */
export function PhotoBench({ heading, lead, adding, light, stage, children }: PhotoBenchProps) {
  const [over, setOver] = useState(false);
  const hasFiles = (event: DragEvent) => adding !== undefined && event.dataTransfer.types.includes('Files');
  return (
    <main
      className={styles.bench}
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setOver(false);
        void adding?.add(event.dataTransfer.files);
      }}
    >
      <div className={styles.intro}>
        <Link to="/customize" className={styles.back}>Your photos</Link>
        <h1>{heading}</h1>
        <p>{lead}</p>
      </div>
      <div className={styles.stage} data-over={over || undefined}>
        {light && <img key={light} className={styles.light} src={light} alt="" />}
        {stage}
        {over && <p className={styles.drop}>Let go to add these photos</p>}
      </div>
      <div className={styles.panel}>{children}</div>
    </main>
  );
}

interface EmptyBenchProps {
  heading: string;
  lead: ReactNode;
  adding: AddPhotos;
  forgetful: boolean;
  /** The product with sample photos on it. */
  example: ReactNode;
  light: string;
  /** Null while the photo box still opens. */
  button: string | null;
  children?: ReactNode;
}

/** Before the first photo: what it will be, and one button. */
export function EmptyBench({ heading, lead, adding, forgetful, example, light, button, children }: EmptyBenchProps) {
  return (
    <PhotoBench heading={heading} lead={lead} adding={adding} light={light} stage={<div className={styles.example} aria-hidden="true">{example}</div>}>
      <div className={styles.start}>
        {button ? (
          <PickButton adding={adding} className="button">{button}</PickButton>
        ) : (
          <p>Opening your photos…</p>
        )}
        <AddingNews adding={adding} forgetful={forgetful} />
        <p className={styles.hint}>JPEG, PNG or WebP, up to 10 MB each. They stay on this phone until you order.</p>
        {children}
      </div>
    </PhotoBench>
  );
}

interface SoftNoteProps {
  ppi: number;
  /** A size in which this photo is sharp enough, and how to choose it. */
  smaller?: { name: string; choose: () => void } | null;
  onAccept: () => void;
}

/** Said before a photo is printed that has too few pixels for its paper. */
export function SoftNote({ ppi, smaller, onAccept }: SoftNoteProps) {
  return (
    <div className={styles.soft} role="group" aria-labelledby="soft-title">
      <p id="soft-title">
        <strong>This will look soft.</strong> The part you chose has {ppi} dots an inch. From 150 it looks fine. Zoom out
        or pick another photo{smaller ? ', or take a smaller size' : ''}.
      </p>
      <div>
        {smaller && (
          <button type="button" className={styles.action} onClick={smaller.choose}>Make it {smaller.name}</button>
        )}
        <button type="button" className={styles.action} onClick={onAccept}>Print anyway</button>
      </div>
    </div>
  );
}
