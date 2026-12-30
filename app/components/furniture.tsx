/** The room behind every wall, in whole millimetres: 1000 wide, with a desk top at 860. */
export const ROOM = { width: 1000, height: 920, deskTop: 860, deskWidth: 900 } as const;

const LEAVES = [
  'M150 740C96 716 66 664 72 620C118 636 148 684 154 738z',
  'M152 738C124 676 128 612 152 572C182 616 184 682 160 738z',
  'M158 740C172 684 206 650 246 640C246 688 212 730 164 744z',
];
const DARK_LEAVES = [
  'M148 744C104 742 62 718 44 688C88 678 132 704 154 740z',
  'M162 744C190 712 230 704 268 716C250 746 204 760 164 748z',
];

/**
 * A desk, 90 cm wide unless told otherwise, with everyday things on it, lit from the lamp. Goes inside an SVG measured in
 * millimetres. The light fades out before the edges, so the wall colour carries on beside it.
 */
export function Furniture({ deskWidth = ROOM.deskWidth }: { deskWidth?: number }) {
  const top = ROOM.deskTop;
  const wider = deskWidth - ROOM.deskWidth;
  // On a narrow desk there is room for the screen, not for everything beside it
  const lamp = deskWidth >= 700;
  const plant = deskWidth >= 800;
  return (
    <>
      <defs>
        <radialGradient id="room-glow">
          <stop offset="0" stopColor="#fff3d6" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#fff3d6" stopOpacity="0.25" />
          <stop offset="1" stopColor="#fff3d6" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="room-shade">
          <stop offset="0" stopColor="#1c1712" stopOpacity="0.34" />
          <stop offset="1" stopColor="#1c1712" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="room-wood" x2="0" y2="1">
          <stop offset="0" stopColor="#a87950" />
          <stop offset="0.25" stopColor="#8d6040" />
          <stop offset="1" stopColor="#6c452b" />
        </linearGradient>
        <linearGradient id="room-screen" x2="0.3" y2="1">
          <stop offset="0" stopColor="#26364a" />
          <stop offset="0.6" stopColor="#5b7288" />
          <stop offset="1" stopColor="#c08f74" />
        </linearGradient>
        <linearGradient id="room-pot" x2="1" y2="0">
          <stop offset="0" stopColor="#e9e4da" />
          <stop offset="0.6" stopColor="#d3ccbf" />
          <stop offset="1" stopColor="#aaa294" />
        </linearGradient>
        <linearGradient id="room-metal" x2="1" y2="0">
          <stop offset="0" stopColor="#3a3a3c" />
          <stop offset="0.35" stopColor="#1d1d1f" />
          <stop offset="1" stopColor="#101012" />
        </linearGradient>
      </defs>

      {/* Light and shadow on the wall */}
      {lamp && <ellipse cx={845 + wider} cy="690" rx="150" ry="170" fill="url(#room-glow)" />}
      <ellipse cx={505 + wider / 2} cy="770" rx="270" ry="150" fill="url(#room-shade)" />
      {plant && <ellipse cx="170" cy="750" rx="150" ry="140" fill="url(#room-shade)" opacity="0.7" />}

      {/* Plant */}
      {plant && (
        <>
      <g fill="#3d5540">{DARK_LEAVES.map((leaf) => <path key={leaf} d={leaf} />)}</g>
      <g fill="#587556">{LEAVES.map((leaf) => <path key={leaf} d={leaf} />)}</g>
      <path d={`M112 742h92l-10 ${top - 742}h-72z`} fill="url(#room-pot)" />
        </>
      )}

      {/* Screen, stand and keyboard */}
      <g transform={`translate(${wider / 2} 0)`}>
      <path d={`M470 800h64l8 ${top - 806}h-80z`} fill="url(#room-metal)" />
      <rect x="420" y={top - 7} width="164" height="7" rx="3" fill="#1b1b1d" />
      <rect x="330" y="622" width="344" height="196" rx="8" fill="#141416" />
      <rect x="337" y="629" width="330" height="180" rx="3" fill="url(#room-screen)" />
      <path d="M337 768l62-46 44 30 66-62 74 66 40-28 44 34v44q0 3-3 3H340q-3 0-3-3z" fill="#1d2937" opacity="0.8" />
      </g>

      {/* Books and a mug */}
      {plant && (
        <g transform={`translate(${wider / 2} 0)`}>
      <rect x="226" y={top - 20} width="86" height="20" rx="2" fill="#7c3b32" />
      <rect x="232" y={top - 38} width="76" height="18" rx="2" fill="#e4dccb" />
      <rect x="229" y={top - 53} width="80" height="15" rx="2" fill="#2f4354" />
      <path d={`M706 ${top - 46}h42v38q0 8-8 8h-26q-8 0-8-8z`} fill="url(#room-pot)" />
      <path d={`M748 ${top - 38}q16 0 16 13t-18 13`} fill="none" stroke="#b9b1a3" strokeWidth="6" />
        </g>
      )}

      {/* Lamp */}
      {lamp && (
        <g transform={`translate(${wider} 0)`}>
      <rect x="841" y="650" width="8" height={top - 656} fill="url(#room-metal)" />
      <rect x="800" y={top - 9} width="90" height="9" rx="4" fill="url(#room-metal)" />
      <path d="M770 684C770 632 802 600 845 600S920 632 920 684z" fill="url(#room-metal)" />
      <ellipse cx="845" cy="684" rx="75" ry="6" fill="#ffe9b8" />
        </g>
      )}

      {/* Desk */}
      <rect x="50" y={top} width={deskWidth} height="24" rx="3" fill="url(#room-wood)" />
      <rect x="84" y={top + 24} width="22" height="36" fill="#1d1d1f" />
      <rect x={894 + wider} y={top + 24} width="22" height="36" fill="#1d1d1f" />
    </>
  );
}
