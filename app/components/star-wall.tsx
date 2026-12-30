import type { Collection } from '~/domain/catalogue';

interface StarWallProps {
  star: NonNullable<Collection['star']>;
  /** How wide it is drawn, for the browser to pick a file. */
  sizes: string;
  className?: string | undefined;
}

/** The wall of a star's posters. The picture is see-through between the posters. */
export function StarWall({ star, sizes, className }: StarWallProps) {
  return (
    <img
      src={star.wall}
      srcSet={`${star.wallSmall} 1000w, ${star.wall} 1982w`}
      sizes={sizes}
      alt={star.wallDescription}
      width="1982"
      height="1012"
      fetchPriority="high"
      className={className}
    />
  );
}
