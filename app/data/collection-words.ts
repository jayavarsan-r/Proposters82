import type { Collection } from '../domain/catalogue';

interface Words {
  /** How people ask for it, before the word "posters". Left out when its name does. */
  search?: string;
  /** One useful thing to know before hanging these. */
  tip: string;
}

/**
 * For titles in search results and the end of a collection's page. A collection without a line here still gets a
 * title and a text from its name and its posters.
 */
const WORDS: Record<string, Words> = {
  vijay: { search: 'Vijay', tip: 'One A3 of the film you love most, with two A4 beside it, fills the wall above a study desk.' },
  avengers: { tip: 'Give every hero the same size and the wall reads as one team. Four A4 posters side by side are about 90 cm wide.' },
  'dhoni-kohli': { search: 'Dhoni and Kohli', tip: 'Yellow on one side, red on the other: two A3 posters with a small gap between them keep the peace.' },
  cinema: { search: 'Tamil movie', tip: 'Mix one dark portrait with one bright title poster. Two dark ones next to each other get lost in the evening.' },
  'spider-man': { tip: 'A door is a good place: it is narrow and tall, like one A3 over two A4.' },
  anime: { search: 'Anime and game', tip: 'Keep one series together, or one colour. A wall of five series in five colours looks smaller than it is.' },
  cricket: { tip: 'Hang a team in its own colours, with the captain in A3 and the others in A4 around him.' },
  superheroes: { search: 'Superhero', tip: 'Small A6 posters are made for this: eight faces take as much wall as two A4.' },
  music: { tip: 'Above a desk or a keyboard, one row at eye level is enough.' },
  hollywood: { search: 'Movie and series', tip: 'Film posters are mostly upright and dark. A white gap of 4 cm lets each one breathe.' },
  football: { tip: 'Club rivals hang best on two sides of a window or a shelf, not frame to frame.' },
  motorsport: { search: 'Car and bike', tip: 'Cars look best a little below eye level, as if they stood in front of you.' },
  devotional: { tip: 'Hang these at eye level or higher, and away from shoes and the floor.' },
  quotes: { search: 'Quote', tip: 'Put a quote where you look in the morning: beside the mirror or above the alarm clock.' },
  marvel: { tip: 'Comic covers and film pictures mix well when they share one colour, such as red.' },
  'japanese-art': { search: 'Japanese art', tip: 'These have quiet edges, so they can hang close together: 2 cm between them is enough.' },
  travel: { tip: 'Pick places you have been to, and hang them in the order of the trip.' },
  'indian-actresses': { search: 'Indian actress', tip: 'Portraits look at somebody. Hang them so that they look into the room, not out of the window.' },
  'formula-1': { search: 'Formula 1 (F1)', tip: 'One team, one colour: three A4 posters of the same team make a pit wall above a desk.' },
  cars: { search: 'Car', tip: 'A wide car needs a wide space. Look for the landscape designs: they hang alone above a bed or a shelf.' },
  'portrait-art': { search: 'Portrait', tip: 'In A3 a face is larger than a real one. Give it a wall of its own.' },
  typography: { tip: 'Letters must be read, so go one size up when the poster hangs across the room.' },
  'web-series': { tip: 'Three posters of one series in a row tell its story from left to right.' },
  'fine-art': { search: 'Fine art', tip: 'Warm white light in the evening is kinder to old paintings than a blue tube light.' },
  aesthetic: { tip: 'Choose three posters that share one colour, and repeat that colour once in the room: a pillow or a mug will do.' },
  nature: { tip: 'Green and blue calm a small room. One A3 opposite the bed works like a window.' },
  gaming: { tip: 'Behind a screen, hang posters darker than the screen, so they do not pull at your eyes.' },
  space: { tip: 'Black skies need light. Hang them beside a lamp, not in a dark corner.' },
  fantasy: { tip: 'Full of detail, so choose A3 if you can: in A6 the small figures are hard to see.' },
  bikes: { search: 'Bike', tip: 'Two bikes should ride in the same direction, or they seem to crash in the corner.' },
  dc: { tip: 'Batman is dark and Superman is bright: put a lighter poster between two dark ones.' },
  motivation: { search: 'Motivational', tip: 'One is stronger than five. Hang it above the desk, where you need it.' },
  cartoons: { search: 'Cartoon', tip: 'For a child’s room, hang them at the height of the child’s eyes, not of yours.' },
  'cute-art': { search: 'Cute art', tip: 'Six A6 posters in two rows fit beside a mirror or over a bedside table.' },
  fitness: { search: 'Gym and fitness', tip: 'In a home gym they hang higher than usual: you look up at them from the floor.' },
  'k-pop-and-k-drama': { search: 'K-pop and K-drama', tip: 'Small prints around one A3 make a fan wall that you can add to after every comeback.' },
  'luxury-lifestyle': { search: 'Luxury', tip: 'Less is more here: one poster, straight, with free wall around it.' },
  'tamil-comedy': { search: 'Tamil comedy', tip: 'Everybody smiles at these, so hang one where guests wait: the hall or the door of your room.' },
};

/** "Tamil movie" for the collection "Tamil cinema". */
export const searchName = ({ slug, name }: Pick<Collection, 'slug' | 'name'>): string => WORDS[slug]?.search ?? name;
export const tipOf = (slug: string): string | null => WORDS[slug]?.tip ?? null;
