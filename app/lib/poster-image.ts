interface Pictures {
  /** 750 px wide. */
  image: string;
  /** 400 px wide. */
  imageSmall: string;
}

/** Lets the browser take the small copy where that is sharp enough. Most phones never need the large one. */
export const posterSet = ({ image, imageSmall }: Pictures) => (image === imageSmall ? undefined : `${imageSmall} 400w, ${image} 750w`);
