import type { Collection, Product } from '~/domain/catalogue';
import type { FindPinState } from '~/domain/delivery';
import type { Policies } from '~/domain/policies';
import type { ShopRules } from '~/domain/pricing';
import type { ShopSet } from '~/domain/sets';
import type { WallTemplate } from '~/domain/walls';

export interface StallDetails {
  /** Null until the owner fills it in. The page then says so instead of showing made-up details. */
  address: string | null;
  hours: string | null;
}

/** Everything the shop reads. Demo data and Supabase both sit behind this. */
export interface ShopData {
  collections(): Promise<Collection[]>;
  products(): Promise<Product[]>;
  walls(): Promise<WallTemplate[]>;
  /** What published walls were before their last change. Shared links and bags may still hold one. */
  olderWalls(): Promise<WallTemplate[]>;
  /** Split posters and wall collections from the owner's catalogue. */
  sets(): Promise<ShopSet[]>;
  rules(): Promise<ShopRules>;
  stall(): Promise<StallDetails>;
  /** The owner's own words on the help pages. A page says so when its text is missing. */
  policies(): Promise<Policies>;
  findPinState: FindPinState;
  /** Country code and digits only, such as 919876543210. Null until the owner sets it. */
  whatsappNumber(): Promise<string | null>;
}
