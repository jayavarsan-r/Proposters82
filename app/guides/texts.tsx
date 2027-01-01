import type { ComponentType, ReactNode } from 'react';
import { Link } from 'react-router';
import { HelpPart } from '~/components/help-page';
import { LEAST_PPI } from '~/domain/crop';
import { formatRupees } from '~/domain/money';
import { FINISHED, POSTER_LABEL, POSTER_SIZES, PRINT_DPI, PRINT_PIXELS } from '~/domain/sizes';
import { formatCm, formatSizeCm, formatSizeInches, mm } from '~/domain/units';
import { posters, Sketches, Table, To, totalOf, type GuideFacts } from './parts';

type Text = ComponentType<{ facts: GuideFacts }>;

interface GuideText {
  /** The answer in two or three sentences, at the top. */
  answer: (facts: GuideFacts) => ReactNode;
  Body: Text;
}

const price = ({ rules }: GuideFacts, size: 'a3' | 'a4' | 'a6') => formatRupees(rules.poster[size]);
const desk = mm(900);
const sofa = mm(1800);
const pixels = (count: number) => count.toLocaleString('en-IN');

const sizes: GuideText = {
  answer: (facts) => <>Take A3 for the one poster everybody should see, A4 for a row or a group, and A6 for small corners and large collages. If you can only buy one poster, buy it in A3. It costs {price(facts, 'a3')} here, and an A4 costs {price(facts, 'a4')}.</>,
  Body: ({ facts }) => (
    <>
      <HelpPart title="The sizes">
        <Table
          head={['Size', 'Centimetres', 'Inches', 'Price', 'Good for']}
          rows={POSTER_SIZES.map((size) => [POSTER_LABEL[size], formatSizeCm(FINISHED[size]), formatSizeInches(FINISHED[size]), price(facts, size), { a3: 'The middle of a wall', a4: 'Rows, groups, above a desk', a6: 'Collages, mirrors, shelves' }[size]])}
        />
        <p>Two A4 sheets side by side make one A3, and four A6 make one A4. That is why these three look good together on one wall. An A6 is as big as a postcard.</p>
      </HelpPart>
      <HelpPart title="How far away do you stand?">
        <ul>
          <li>Across the room, two metres and more: A3. Small text and faces get lost in anything smaller.</li>
          <li>At a desk or beside a bed, about one metre: A4.</li>
          <li>At arm’s length, such as a mirror, a cupboard door or a shelf: A6.</li>
        </ul>
      </HelpPart>
      <HelpPart title="What it looks like">
        <Sketches facts={facts} sketches={[
          { size: 'a3', count: 1, over: 'desk', width: desk, gap: 4000, name: 'One A3 above a desk' },
          { size: 'a4', count: 3, over: 'desk', width: desk, gap: 4000, name: 'Three A4 above a desk' },
        ]} />
        <p>Try your own wall in the <Link to="/tools/poster-size">poster size tool</Link>. It draws every size to scale.</p>
      </HelpPart>
      <HelpPart title="Do they fit a frame?">
        <p>Yes. We print the true paper sizes, so an A3 poster fits a frame that is sold for A3. Frames that are only marked in inches, such as 12 × 18, are larger than A3: the poster then needs a paper border around it. We do not sell frames.</p>
      </HelpPart>
    </>
  ),
};

const count: GuideText = {
  answer: () => <>Leave about a third of the wall free. Above a study desk of 90 cm that is three A4 posters in a row. Above a sofa of 180 cm it is six A4 in two rows, or three A3. Keep the same gap everywhere: 2 cm for a tight set, 4 cm for most walls.</>,
  Body: ({ facts }) => (
    <>
      <HelpPart title="Four walls that work">
        <Sketches facts={facts} sketches={[
          { size: 'a4', count: 3, over: 'desk', width: desk, gap: 4000, name: 'Desk, 90 cm: three A4' },
          { size: 'a3', count: 2, over: 'bed', width: desk, gap: 4000, name: 'Single bed, 90 cm: two A3' },
          { size: 'a4', count: 6, over: 'sofa', width: sofa, gap: 4000, name: 'Sofa, 180 cm: six A4' },
          { size: 'a4', count: 4, over: 'door', width: mm(750), gap: 4000, name: 'Door, 75 cm: four A4' },
        ]} />
      </HelpPart>
      <HelpPart title="Work it out yourself">
        <ol>
          <li>Measure what stands under the wall. The posters should be a little narrower than that, never wider.</li>
          <li>Add up the widths and the gaps. Three A4 with two gaps of 4 cm are {formatCm(3 * FINISHED.a4.width + 2 * 4000)} cm.</li>
          <li>Hang the middle of the set at eye level, about 145 to 150 cm from the floor. Above a desk or a sofa, leave 20 to 25 cm free under it.</li>
        </ol>
        <p>The <Link to="/tools/poster-size">poster size tool</Link> does the sums, and the <Link to="/wall/empty">wall builder</Link> lets you hang real posters and prints a guide with every distance on it.</p>
      </HelpPart>
      <HelpPart title="One big one or many small ones?">
        <p>One A3 looks calm and costs {price(facts, 'a3')}. Eight A6 take about the same wall and cost {formatRupees(facts.rules.poster.a6 * 8)}, but they ask people to come closer. In a small room, start with one size. Mixed sizes need a big one in the middle and the small ones around it.</p>
        <p>Do you want it ready made? See the <Link to="/wall">ready walls</Link> and the <Link to="/sets">wall collections</Link>, which come with a picture that says where each poster goes.</p>
      </HelpPart>
    </>
  ),
};

const budget: GuideText = {
  answer: ({ rules }) => {
    const small = totalOf([posters('a3', 1), posters('a4', 3)], rules);
    return <>One A3 and three A4 posters fill the wall above a desk or a bed for {small.total}, with delivery in Tamil Nadu. From {formatRupees(rules.delivery.freeFrom)} the delivery is free, so a slightly bigger set often costs about the same.</>;
  },
  Body: ({ facts }) => {
    const { rules } = facts;
    const rows = ([
      ['One big, three small', [posters('a3', 1), posters('a4', 3)], '1 A3 and 3 A4', 'Above a desk or a single bed'],
      ['A row of five', [posters('a4', 5)], '5 A4', 'A long wall or the side of a bunk bed'],
      ['A collage', [posters('a6', 12), posters('a4', 2)], '12 A6 and 2 A4', 'A cupboard door or a corner'],
      ['The whole wall', [posters('a3', 3), posters('a4', 4), posters('a6', 12)], '3 A3, 4 A4 and 12 A6', 'One full wall of a hostel room'],
    ] as const).map(([name, lines, what, where]) => {
      const { total, delivery } = totalOf(lines, rules);
      return [name, what, where, `${total}, ${delivery}`];
    });
    return (
      <>
        <HelpPart title="Four sets and what they cost">
          <Table head={['Set', 'What is in it', 'Where', 'Total']} rows={rows} />
          <p>The totals are today’s prices for delivery in Tamil Nadu. A6 posters start at {rules.minimumPieces.a6} pieces, and you can mix any designs.{rules.offers.a6.free > 0 && ` Of every ${rules.offers.a6.of}, ${rules.offers.a6.free} are free.`}</p>
        </HelpPart>
        <HelpPart title="Make it look planned">
          <ul>
            <li>Choose one theme or one colour, not both at random. Five posters with a little red in each belong together.</li>
            <li>Put the biggest one up first and work around it.</li>
            <li>Leave one wall empty. A small room with posters on all four sides feels smaller.</li>
          </ul>
        </HelpPart>
        <HelpPart title="In a hostel or a rented room">
          <p>Ask the warden or the owner first. If tape on paint is not allowed, use the cupboard door, or a string with clips between two hooks that are there already. <Link to="/guides/hang-posters-without-damaging-the-wall">How to hang posters without damaging the wall</Link></p>
        </HelpPart>
        <HelpPart title="Good themes for a small budget">
          <p>
            <To page="motivational" facts={facts}>Motivational posters</To> over the desk, <To page="anime" facts={facts}>anime</To> over the bed, <To page="music" facts={facts}>music</To> beside the speaker, or the <To page="cinema" facts={facts}>Tamil films</To> everybody in the room knows. The <Link to="/packs">combo packs</Link> are ready sets at one price, and you can swap any poster in them.
          </p>
        </HelpPart>
      </>
    );
  },
};

const hanging: GuideText = {
  answer: () => <>Use removable tape or poster putty behind all four corners, on a clean and dry wall. Test a small piece on a hidden spot for a day first. If paint or whitewash comes off with it, do not stick anything: hang the posters from a string with clips.</>,
  Body: ({ facts }) => (
    <>
      <HelpPart title="What holds on which wall">
        <Table head={['Wall', 'Use', 'Be careful with']} rows={[
          ['Smooth oil or plastic paint', 'Removable tape or putty', 'Paint that is younger than a month'],
          ['Distemper or whitewash', 'A string with clips, or a board that leans on the wall', 'Any tape: it takes the colour with it'],
          ['Tiles, glass, steel cupboard', 'Removable tape, or magnets on steel', 'Steam in a bathroom: paper waves'],
          ['Wood, doors', 'Putty or removable tape', 'Brown packing tape and glue: both leave marks'],
          ['Rough or damp wall', 'A string with clips', 'Everything that sticks. Damp also ruins the print'],
        ]} />
      </HelpPart>
      <HelpPart title="Step by step">
        <ol>
          <li>Wipe the wall with a dry cloth. Dust is why most posters fall down.</li>
          <li>Lay the poster face down on something clean, and put tape or putty on all four corners. An A3 gets one more piece in the middle of each long side.</li>
          <li>Mark the two top corners on the wall with a pencil. Use the edge of a phone or a book to see that they are level.</li>
          <li>Press the top corners on, then smooth the paper down with a soft cloth.</li>
        </ol>
      </HelpPart>
      <HelpPart title="How to take it off again">
        <p>Pull slowly, and along the wall, not towards yourself. Warm old tape with a hair dryer for half a minute first. Roll putty over what is left of it, and it comes off.</p>
      </HelpPart>
      <HelpPart title="Keep the colours">
        <p>Direct sun fades every print. A wall beside the window is better than the one across from it. Keep paper away from the kitchen stove and from walls that get wet in the monsoon.</p>
        <p>More than three posters? Lay them on the floor first and take a photo. Or plan the wall in the <Link to="/wall/empty">wall builder</Link>: it prints a guide with all distances. Quiet designs to start with: <To page="minimalist" facts={facts}>minimalist posters</To>.</p>
      </HelpPart>
    </>
  ),
};

const split: GuideText = {
  answer: () => <>A split poster is one big picture that is printed on several sheets, mostly four to eight. They hang side by side, so the picture gets far larger than any single sheet: four A3 sheets make a poster of {formatSizeCm({ width: FINISHED.a3.width * 2, height: FINISHED.a3.height * 2 })}.</>,
  Body: () => {
    const sheets = ([['a4', 2, 2], ['a4', 3, 2], ['a4', 4, 2], ['a3', 2, 2]] as const).map(([size, across, down]) => [
      `${across * down} × ${POSTER_LABEL[size]}`, `${across} across, ${down} down`, formatSizeCm({ width: FINISHED[size].width * across, height: FINISHED[size].height * down }), formatSizeInches({ width: FINISHED[size].width * across, height: FINISHED[size].height * down }),
    ]);
    return (
      <>
        <HelpPart title="How large does it get?">
          <Table head={['Sheets', 'Layout', 'Centimetres', 'Inches']} rows={sheets} />
          <p>These are the sizes with the edges together. With a gap of 5 mm between the sheets it gets a little larger. The page of every split poster names its own size.</p>
        </HelpPart>
        <HelpPart title="Why not one large print?">
          <ul>
            <li>It is cheaper, because it is printed on normal sheets.</li>
            <li>It arrives flat or in a small parcel, and moves with you to the next room.</li>
            <li>If one sheet is torn, only that sheet has to be printed again.</li>
          </ul>
          <p>You will see thin lines where the sheets meet. Most people like them: they look like a window.</p>
        </HelpPart>
        <HelpPart title="How to hang it straight">
          <ol>
            <li>Lay all sheets on the floor in the right order.</li>
            <li>Hang the top left sheet first, and check with a phone that it is level. All others follow it.</li>
            <li>Go from left to right, then the next row. Put the edges together, or leave the same small gap everywhere, up to 5 mm.</li>
            <li>Look at it from two metres away before you press the last corners on.</li>
          </ol>
        </HelpPart>
        <HelpPart title="Which pictures work?">
          <p>Wide ones with one clear subject: a car, a mountain, a face. Avoid pictures with small text, because a line of it may fall on an edge. <Link to="/splits">See all split posters</Link></p>
        </HelpPart>
      </>
    );
  },
};

const resolution: GuideText = {
  answer: () => <>For a sharp A3 poster your photo needs about {pixels(PRINT_PIXELS.a3[0])} × {pixels(PRINT_PIXELS.a3[1])} pixels, which is {PRINT_DPI} dots per inch. Half of that, {pixels(Math.round(PRINT_PIXELS.a3[0] / 2))} × {pixels(Math.round(PRINT_PIXELS.a3[1] / 2))}, still looks good from one or two metres. Most phone photos have enough, if you use the original.</>,
  Body: () => (
    <>
      <HelpPart title="Pixels for every size">
        <Table
          head={['Print', `Sharp, ${PRINT_DPI} DPI`, `Good enough, ${LEAST_PPI} DPI`]}
          rows={([['A3', 'a3'], ['A4', 'a4'], ['A6', 'a6'], ['Polaroid-style print', 'cardPhoto']] as const).map(([name, size]) => {
            const [width, height] = PRINT_PIXELS[size];
            return [name, `${pixels(width)} × ${pixels(height)}`, `${pixels(Math.ceil(width / 2))} × ${pixels(Math.ceil(height / 2))}`];
          })}
        />
        <p>Do not want to count? Pick your photo in the <Link to="/tools/photo-check">photo checker</Link>. It says for every size how sharp it will be, and the photo stays on your phone.</p>
      </HelpPart>
      <HelpPart title="Why some photos turn out soft">
        <ul>
          <li><strong>It came through WhatsApp or Instagram.</strong> Both make photos smaller. Ask for the original, or have it sent as a document.</li>
          <li><strong>It is a screenshot.</strong> It only has the pixels of the screen, not those of the photo.</li>
          <li><strong>It was zoomed or cut.</strong> If you keep a quarter of the photo, you keep a quarter of its pixels.</li>
          <li><strong>It was dark or moved.</strong> More pixels do not help then. Look at the eyes at full size: if they are soft there, they will be soft on paper.</li>
        </ul>
      </HelpPart>
      <HelpPart title="What if it has too few?">
        <p>Choose a smaller print. A photo that is soft in A3 is often sharp in A4, and nearly every photo is sharp as a Polaroid-style print. Software that adds pixels makes edges smoother, but it cannot bring back what was never there.</p>
        <p><Link to="/customize/poster">Make a poster from your photo</Link></p>
      </HelpPart>
    </>
  ),
};

const polaroid: GuideText = {
  answer: ({ rules }) => <>Twenty small prints are enough for a real photo wall. In four rows of five with 2 cm between them they take about {formatCm(5 * FINISHED.card.width + 4 * 2000)} × {formatCm(4 * FINISHED.card.height + 3 * 2000)} cm, and cost {formatRupees(rules.card * 20)}. Choose photos with one colour or one trip in common, and hang them with the same gap.</>,
  Body: ({ facts }) => (
    <>
      <HelpPart title="How much wall do they need?">
        <Table
          head={['Prints', 'Grid', 'Size with 2 cm gaps', 'Price']}
          rows={([[10, 5, 2], [20, 5, 4], [30, 6, 5]] as const).map(([many, across, down]) => [
            `${many}`, `${across} across, ${down} down`, formatSizeCm({ width: across * FINISHED.card.width + (across - 1) * 2000, height: down * FINISHED.card.height + (down - 1) * 2000 }), formatRupees(facts.rules.card * many),
          ])}
        />
        <p>One print is {formatSizeCm(FINISHED.card)}, a little smaller than a phone. You can order from {facts.rules.minimumPieces.card} pieces.</p>
      </HelpPart>
      <HelpPart title="Three ways to hang them">
        <ul>
          <li><strong>A grid.</strong> The neatest, and the easiest above a desk. Start with the middle row.</li>
          <li><strong>A string with clips.</strong> Two metres of string carry ten to twelve prints. Nothing touches the paint, and you can change photos at any time.</li>
          <li><strong>A heart or a letter.</strong> Draw it on the floor with tape first. A heart needs about twenty prints.</li>
        </ul>
      </HelpPart>
      <HelpPart title="Which photos to choose">
        <ul>
          <li>Faces near the middle. The print is upright, so the sides of a wide photo are cut off.</li>
          <li>Two or three photos without people: the sea, the food, the road. They give the eye a rest.</li>
          <li>Bright ones. Dark photos look darker on paper than on a phone.</li>
        </ul>
        <p>You can write a few words under each one. <Link to="/customize/prints">Make prints from your photos</Link></p>
      </HelpPart>
      <HelpPart title="As a gift">
        <p>Ten prints of one year with a friend, each with its month under it, cost {formatRupees(facts.rules.card * 10)}. Or put four photos and a date on a <Link to="/customize/strip">photo strip</Link>. Order them together with something else if you want them delivered: we deliver from {formatRupees(facts.rules.delivery.minimumOrder)}.</p>
      </HelpPart>
    </>
  ),
};

const formula: GuideText = {
  answer: () => <>Pick one rule and keep it: one team, one driver or one era. Three A4 posters of the same team in a row above the desk already look like a pit wall. Then add one A3 of the car you love most.</>,
  Body: ({ facts }) => (
    <>
      <HelpPart title="By team">
        <p>A team has its own colour, and that holds the wall together. Red for <To page="ferrari" facts={facts}>Ferrari</To>, orange for <To page="mclaren" facts={facts}>McLaren</To>, dark blue for <To page="red-bull-racing" facts={facts}>Red Bull</To>. Repeat the colour once in the room, with a cap on a hook or a lamp.</p>
        <Sketches facts={facts} sketches={[{ size: 'a4', count: 3, over: 'desk', width: desk, gap: 2000, name: 'A pit wall: three A4, 2 cm apart' }]} />
      </HelpPart>
      <HelpPart title="By driver">
        <p>One A3 portrait in the middle, and the races around it in A4. <To page="ayrton-senna" facts={facts}>Ayrton Senna</To> is a good start: the yellow helmet stands out from across the room.</p>
      </HelpPart>
      <HelpPart title="By era">
        <p>Old racing posters have calm colours and large letters, and mix badly with today’s neon. Keep each era on its own wall. Classic cars from Le Mans or the street go well beside them: see <To page="porsche" facts={facts}>Porsche</To> and <To page="jdm" facts={facts}>JDM cars</To>.</p>
      </HelpPart>
      <HelpPart title="Where to hang them">
        <p>Behind a racing seat or a screen, hang them so that the lowest edge is 10 cm above the screen. Cars should drive into the room, not out of the window. <To page="formula-1" facts={facts}>All Formula 1 posters</To></p>
      </HelpPart>
    </>
  ),
};

const tamil: GuideText = {
  answer: () => <>Choose one star or one kind of picture, hang the largest poster in the middle, and leave 4 cm between all of them. A wall of title posters in ten colours looks like a bus stand. Five posters that share one mood look like a cinema.</>,
  Body: ({ facts }) => (
    <>
      <HelpPart title="One star through the years">
        <p>Three to five posters of one actor, from the first hits to the latest film, tell a story. We have most of <To page="vijay" facts={facts}>Vijay</To>, and some of <To page="rajinikanth" facts={facts}>Rajinikanth</To> and <To page="suriya" facts={facts}>Suriya</To>. Put the oldest on the left.</p>
        <Sketches facts={facts} sketches={[{ size: 'a3', count: 3, over: 'sofa', width: sofa, gap: 4000, name: 'Three A3 above a sofa' }]} />
      </HelpPart>
      <HelpPart title="Songs and lines you know by heart">
        <p>A line from a song in large letters breaks up a wall of faces. Put it beside the speaker, with the <To page="ilaiyaraaja" facts={facts}>Ilaiyaraaja</To> posters and the rest of our <To page="music" facts={facts}>music posters</To>.</p>
      </HelpPart>
      <HelpPart title="Dark and bright">
        <p>Many film posters are dark. Hang a bright one between two dark ones, and keep a lamp near them. On a yellow or green wall, take posters with a lot of black and white.</p>
      </HelpPart>
      <HelpPart title="For the hall">
        <p>Everybody has a favourite, so let the family choose one each, all in A4, and hang them in one row at eye level. <To page="tamil-comedy" facts={facts}>Comedy posters</To> do well beside the door. <To page="cinema" facts={facts}>All Tamil cinema posters</To></p>
      </HelpPart>
    </>
  ),
};

const anime: GuideText = {
  answer: () => <>Small rooms look best with one series or one colour. Above a desk, hang three A4. On a door, four. Keep the posters with the most detail at eye level, and the simple ones higher.</>,
  Body: ({ facts }) => (
    <>
      <HelpPart title="One series">
        <p>The heroes of one series are drawn by one hand, so they always fit together. There is enough for a whole wall of <To page="naruto" facts={facts}>Naruto</To>, <To page="one-piece" facts={facts}>One Piece</To>, <To page="demon-slayer" facts={facts}>Demon Slayer</To>, <To page="jujutsu-kaisen" facts={facts}>Jujutsu Kaisen</To>, <To page="dragon-ball" facts={facts}>Dragon Ball</To> and <To page="attack-on-titan" facts={facts}>Attack on Titan</To>.</p>
        <Sketches facts={facts} sketches={[
          { size: 'a4', count: 4, over: 'door', width: mm(750), gap: 2000, name: 'On the door: four A4' },
          { size: 'a6', count: 12, over: 'desk', width: desk, gap: 2000, name: 'Above the desk: twelve A6' },
        ]} />
      </HelpPart>
      <HelpPart title="One colour">
        <p>Cannot decide on a series? Choose by colour. Red, black and white posters of five series look like one set. Add one of the <To page="samurai" facts={facts}>samurai</To> or <To page="japanese-art" facts={facts}>Japanese art</To> posters as a quiet neighbour.</p>
      </HelpPart>
      <HelpPart title="With a screen">
        <p>If you play or watch there, hang the darker posters behind the screen and the bright ones at the side. LED strips behind the desk colour the posters too: white light shows them best. Game fans find <To page="gta" facts={facts}>GTA</To> and more under <To page="gaming" facts={facts}>gaming</To>.</p>
        <p><To page="anime" facts={facts}>All anime and game posters</To></p>
      </HelpPart>
    </>
  ),
};

/** By the slugs in app/data/guides.ts. A test checks that none is missing. */
export const TEXTS: Readonly<Record<string, GuideText>> = {
  'a3-a4-a6-poster-size': sizes,
  'how-many-posters-for-a-wall': count,
  'decorate-a-room-under-500': budget,
  'hang-posters-without-damaging-the-wall': hanging,
  'what-is-a-split-poster': split,
  'photo-resolution-for-posters': resolution,
  'polaroid-photo-wall': polaroid,
  'formula-1-room': formula,
  'tamil-movie-poster-wall': tamil,
  'anime-room': anime,
};
