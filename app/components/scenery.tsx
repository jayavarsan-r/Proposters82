import type { Over, Space } from '~/domain/space';
import { Furniture, ROOM } from './furniture';

/** How much of the furniture shows under the space, in millimetres. */
export const BELOW: Record<Over, number> = { desk: 60, bed: 330, sofa: 480, door: 40, wall: 40 };

/** What stands under a wall, or behind it for a door. In millimetres from the top left of the space. */
export function Scenery({ space }: { space: Space }) {
  const width = space.width / 100;
  const height = space.height / 100;
  switch (space.over) {
    case 'desk':
      return (
        <g transform={`translate(-50 ${height - ROOM.deskTop})`}>
          <Furniture deskWidth={width} />
        </g>
      );
    case 'bed':
      return <Bed width={width} top={height} />;
    case 'sofa':
      return <Sofa width={width} top={height} />;
    case 'door':
      return <Door width={width} height={height} />;
    case 'wall':
      return null;
  }
}

const Shade = ({ width, top }: { width: number; top: number }) => (
  <>
    <defs>
      <radialGradient id="scenery-shade">
        <stop offset="0" stopColor="#1c1712" stopOpacity="0.3" />
        <stop offset="1" stopColor="#1c1712" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx={width / 2} cy={top + 60} rx={width * 0.56} ry="150" fill="url(#scenery-shade)" />
  </>
);

function Bed({ width, top }: { width: number; top: number }) {
  return (
    <>
      <Shade width={width} top={top} />
      <rect y={top} width={width} height="330" rx="14" fill="#8d6040" />
      <rect x="16" y={top + 16} width={width - 32} height="300" rx="8" fill="#a07351" />
      <rect x={width * 0.17} y={top + 78} width={width * 0.66} height="118" rx="44" fill="#fbfaf7" />
      <rect x={width * 0.21} y={top + 150} width={width * 0.58} height="40" rx="20" fill="#e6e2da" />
      <path d={`M10 ${top + 330}v-104q0-46 46-46h${width - 112}q46 0 46 46v104z`} fill="#5f7382" />
      <path d={`M10 ${top + 236}v-10q0-46 46-46h${width - 112}q46 0 46 46v10z`} fill="#f1eee8" />
    </>
  );
}

function Sofa({ width, top }: { width: number; top: number }) {
  const seats = Math.max(1, Math.round((width - 240) / 620));
  const seat = (width - 240) / seats;
  return (
    <>
      <Shade width={width} top={top} />
      <rect x="60" y={top} width={width - 120} height="380" rx="44" fill="#7d877b" />
      {Array.from({ length: seats }, (_, index) => (
        <g key={index}>
          <rect x={124 + index * seat} y={top + 26} width={seat - 8} height="230" rx="30" fill="#8a9488" />
          <rect x={124 + index * seat} y={top + 236} width={seat - 8} height="104" rx="24" fill="#96a094" />
        </g>
      ))}
      <rect x="150" y={top + 88} width="190" height="170" rx="26" fill="#c9b18f" transform={`rotate(-8 245 ${top + 170})`} />
      <rect y={top + 120} width="124" height="306" rx="42" fill="#747e72" />
      <rect x={width - 124} y={top + 120} width="124" height="306" rx="42" fill="#747e72" />
      <rect x="60" y={top + 336} width={width - 120} height="90" rx="10" fill="#747e72" />
      <rect x="90" y={top + 426} width="26" height="54" fill="#5b3d28" />
      <rect x={width - 116} y={top + 426} width="26" height="54" fill="#5b3d28" />
    </>
  );
}

function Door({ width, height }: { width: number; height: number }) {
  return (
    <>
      <rect x="-36" y="-36" width={width + 72} height={height + 36} fill="#fdfcfa" stroke="#c9c5bc" strokeWidth="2" />
      <rect width={width} height={height} fill="#b98e66" />
      <rect x="14" y="14" width={width - 28} height={height - 28} fill="none" stroke="#a57a54" strokeWidth="3" />
      <rect x={width - 62} y={height * 0.53} width="26" height="150" rx="13" fill="#d8d6d1" />
      <rect x={width - 118} y={height * 0.53 + 34} width="78" height="18" rx="9" fill="#a8a59e" />
    </>
  );
}
