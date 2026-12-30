/** Vercel writes this line itself, so a visitor cannot fake it. Another host may use another name. */
export const visitorAddress = (request: Request): string =>
  request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
