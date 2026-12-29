import type { Config } from '@react-router/dev/config';
import { vercelPreset } from '@vercel/react-router/vite';

/** Vercel sets VERCEL=1 on its own builds. Every other build stays a plain Node server. */
export function vercelPresets(): NonNullable<Config['presets']> {
  return process.env.VERCEL ? [vercelPreset()] : [];
}
