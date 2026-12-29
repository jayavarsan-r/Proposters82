/** The room behind every wall, in whole millimetres: 1000 wide, with a desk top at 860. */
export const ROOM = { width: 1000, height: 920, deskTop: 860, deskWidth: 900 } as const;

/** A desk 90 cm wide with everyday things on it. Goes inside an SVG measured in millimetres. */
export function Furniture() {
  const top = ROOM.deskTop;
  return (
    <>
      <g fill="var(--shade)">
        <path d={`M340 ${top - 12}v-176q0-12 12-12h276q12 0 12 12v176z`} />
        <path d={`M296 ${top - 12}h388v5q0 7-7 7H303q-7 0-7-7z`} />
        <path d={`M100 ${top}v-24h150v24zM112 ${top - 24}v-20h128v20zM96 ${top - 44}v-26h140v26z`} />
        <path d={`M804 ${top}l-10-86h92l-10 86z`} />
        <path d={`M838 ${top - 86}C780 ${top - 120} 776 ${top - 190} 790 ${top - 214}C826 ${top - 196} 842 ${top - 150} 840 ${top - 92}C842 ${top - 160} 862 ${top - 220} 900 ${top - 232}C908 ${top - 180} 890 ${top - 116} 846 ${top - 86}z`} />
      </g>
      <g fill="var(--desk)">
        <rect x="50" y={top} width={ROOM.deskWidth} height="20" rx="3" />
        <rect x="80" y={top + 20} width="20" height="60" />
        <rect x="900" y={top + 20} width="20" height="60" />
      </g>
    </>
  );
}
