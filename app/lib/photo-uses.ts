import { sizesOf } from '~/domain/arrange';
import { CALENDAR_CARD } from '~/domain/calendar';
import { FIT, type PhotoSize } from '~/domain/crop';
import type { PhotoUse } from '~/domain/photo-upload';
import { FINISHED, STRIP_BORDERS, stripFrames, type PosterSize, type StripBorders } from '~/domain/sizes';
import type { BagGroup } from './bag';
import { cutOf, paperOf, type Cut } from './own-photos';

/** We draw a requested design ourselves, so its photos stay large enough for the paper it may become. */
const LARGE_REQUESTS = ['A3 poster', 'A whole wall', 'Something else'];

/** Every place where each photo is printed. It decides how large the photo has to be. */
export function photoUses(
  groups: readonly BagGroup[],
  cuts: readonly Pick<Cut, 'id' | 'photo' | 'crop' | 'wide'>[],
  photos: readonly (PhotoSize & { id: string })[],
  stripBorders: StripBorders = STRIP_BORDERS,
): Map<string, PhotoUse[]> {
  const uses = new Map<string, PhotoUse[]>();
  const add = (photo: string, use: PhotoUse) => uses.set(photo, [...(uses.get(photo) ?? []), use]);
  const addPoster = (design: string, size: PosterSize) => {
    const cut = cuts.find(({ id }) => id === cutOf(design));
    if (cut) add(cut.photo, { frame: paperOf(size, cut.wide), crop: cut.crop });
  };

  for (const group of groups) {
    if (group.kind === 'wall') {
      const sizes = sizesOf(group.template, group.item.free);
      group.item.designs.forEach((design, slot) => addPoster(design, sizes[slot]!));
      continue;
    }
    const { item } = group;
    switch (item.kind) {
      case 'poster':
        addPoster(item.design, item.size);
        break;
      case 'cards':
      case 'addOn':
        for (const { photo, crop } of item.cards) add(photo, { frame: FINISHED.cardPhoto, crop });
        break;
      case 'strip':
        for (const { photo, crop } of item.shots) add(photo, { frame: stripFrames(FINISHED.stripWide, stripBorders).photo, crop });
        break;
      case 'calendar':
        for (const { photo, crop } of item.shots) add(photo, { frame: CALENDAR_CARD.photo, crop });
        break;
      case 'request':
        for (const id of item.photos) {
          const photo = photos.find((one) => one.id === id);
          if (photo) add(id, { frame: paperOf(LARGE_REQUESTS.includes(item.format) ? 'a3' : 'a4', photo.width > photo.height), crop: FIT });
        }
    }
  }
  return uses;
}
