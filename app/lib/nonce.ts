import { createContext } from 'react';

/** Marks our own inline scripts on pages with a strict content policy. Only the server knows it. */
export const NonceContext = createContext<string | undefined>(undefined);
