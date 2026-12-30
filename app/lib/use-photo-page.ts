import { useLocation } from 'react-router';
import { useBag, type BagItem } from './bag';
import { usePhotoBox } from './photo-box';
import { useHydrated } from './use-hydrated';

/**
 * What every page for own photos needs: the photo box, and the item in the bag that is being changed.
 * Pages are pre-rendered, so the address and the bag count only once the page runs on the phone.
 */
export function usePhotoPage<Kind extends BagItem['kind']>(kind: Kind) {
  const { status, photos, cuts } = usePhotoBox();
  const hydrated = useHydrated();
  const { search } = useLocation();
  const { items } = useBag();
  const query = new URLSearchParams(hydrated ? search : '');
  const ready = hydrated && status !== 'opening';
  const item = items.find((one): one is Extract<BagItem, { kind: Kind }> => one.id === query.get('edit') && one.kind === kind);
  return {
    query,
    /** For the parts every editor takes. */
    common: { photos, ready, forgetful: status === 'forgetful', items: hydrated ? items : [], editing: ready ? item?.id : undefined },
    cuts,
    item: ready ? item : undefined,
    /** An editor starts anew when the box opens, or another item is changed. */
    key: `${ready} ${item?.id ?? ''} ${query.has('four')}`,
  };
}
