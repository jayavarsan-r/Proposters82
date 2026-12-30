import { env } from '~/config/env.server';
import { openShop } from './open-shop';

/** Chosen once, when the server starts, so a wrong setup stops it instead of a visitor's page. */
export const shopData = openShop(env);
