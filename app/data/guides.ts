/** The guides in the order of the list. Their texts are in app/guides/texts.tsx, by the same slug. */
export interface Guide {
  slug: string;
  /** The question as people ask it. */
  title: string;
  /** For search results and the list of guides. */
  description: string;
  /** When it was written, or last changed in what it says. */
  written: string;
  /** What hangs in its picture and is shown at its end: topics first, then collections. */
  posters: readonly string[];
}

export const GUIDES: readonly Guide[] = [
  {
    slug: 'a3-a4-a6-poster-size',
    title: 'A3, A4 or A6: which poster size should you buy?',
    description: 'How big A3, A4 and A6 posters really are in centimetres and inches, where each one works, and what each one costs.',
    written: '2027-01-01',
    posters: ['batman', 'iron-man', 'vijay'],
  },
  {
    slug: 'how-many-posters-for-a-wall',
    title: 'How many posters do you need for a wall?',
    description: 'Poster wall layouts for a desk, a single bed, a sofa and a door, with their exact size in centimetres, the gaps and the price.',
    written: '2027-01-01',
    posters: ['samurai', 'japanese-art', 'cinema'],
  },
  {
    slug: 'decorate-a-room-under-500',
    title: 'Decorate a room with posters for under ₹500 or ₹1,000',
    description: 'Four poster sets for a bedroom or a hostel room, with the full price including delivery, and how to hang them without a drill.',
    written: '2027-01-01',
    posters: ['aesthetic', 'motivational', 'quotes'],
  },
  {
    slug: 'hang-posters-without-damaging-the-wall',
    title: 'How to hang posters without damaging the wall',
    description: 'Removable tape, putty or a string with clips: what to use on paint, whitewash, tiles and wood, and how to take a poster off again.',
    written: '2027-01-01',
    posters: ['minimalist', 'music', 'nature'],
  },
  {
    slug: 'what-is-a-split-poster',
    title: 'What is a split poster, and how do you hang one?',
    description: 'One big picture on several A4 or A3 sheets. What sizes there are, how large they get on the wall, and how to keep the lines straight.',
    written: '2027-01-01',
    posters: ['ferrari', 'motorsport'],
  },
  {
    slug: 'photo-resolution-for-posters',
    title: 'How many pixels does a photo need for an A3 poster?',
    description: 'The pixels for a sharp A3, A4, A6 or Polaroid-style print, why WhatsApp photos turn out soft, and a free check for your own photo.',
    written: '2027-01-01',
    posters: ['black-and-white', 'portrait-art', 'music'],
  },
  {
    slug: 'polaroid-photo-wall',
    title: 'How to make a photo wall with Polaroid-style prints',
    description: 'How much wall 10, 20 or 30 small photo prints take, which photos to choose, and how to hang them in a grid, on a string or as a heart.',
    written: '2027-01-01',
    posters: ['aesthetic', 'travel', 'quotes'],
  },
  {
    slug: 'formula-1-room',
    title: 'Ideas for a Formula 1 room',
    description: 'Three ways to build an F1 wall in a bedroom: by team, by driver or by era, with sizes and the posters for each.',
    written: '2027-01-01',
    posters: ['ferrari', 'ayrton-senna', 'formula-1', 'motorsport'],
  },
  {
    slug: 'tamil-movie-poster-wall',
    title: 'Ideas for a Tamil movie poster wall',
    description: 'How to mix stars, title posters and songs on one wall without it looking like a bus stand, with sizes and posters for each idea.',
    written: '2027-01-01',
    posters: ['vijay', 'rajinikanth', 'cinema'],
  },
  {
    slug: 'anime-room',
    title: 'Ideas for an anime room',
    description: 'Anime poster walls for small rooms: one series, one colour or one hero, with what fits above a desk, a bed and on a door.',
    written: '2027-01-01',
    posters: ['naruto', 'one-piece', 'anime'],
  },
];

export const TOOLS = [
  { to: '/tools/poster-size', name: 'Poster size tool', about: 'See A3, A4 and A6 to scale, and try how many fit over your desk, bed or sofa.' },
  { to: '/tools/photo-check', name: 'Photo checker', about: 'Is your photo sharp enough for a poster? Pick it and see. It never leaves your device.' },
  { to: '/wall/empty', name: 'Wall builder', about: 'Hang real posters on an empty wall, move them about, and see the size and the price.' },
] as const;
