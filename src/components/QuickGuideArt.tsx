// The Quick guide's small drawings (`.mockups/quick-guide-visuals.html`): theme
// colors only, so they follow light and dark.

/** An arrow head at (x, y), pointing the way (fromX, fromY) → (x, y) goes */
function head(fromX: number, fromY: number, x: number, y: number) {
  const angle = Math.atan2(y - fromY, x - fromX);
  const barb = (side: number) => `${x - 7 * Math.cos(angle + side)} ${y - 7 * Math.sin(angle + side)}`;
  return `M${barb(-0.5)}L${x} ${y}L${barb(0.5)}`;
}

export function GuideArrow({ from, bend, to }: { from: [number, number]; bend?: [number, number]; to: [number, number] }) {
  const line = bend ? `Q${bend[0]} ${bend[1]} ${to[0]} ${to[1]}` : `L${to[0]} ${to[1]}`;
  const [x, y] = bend ?? from;
  return (
    <path
      className="fill-none stroke-gold"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      d={`M${from[0]} ${from[1]}${line}${head(x, y, to[0], to[1])}`}
    />
  );
}

const BOX = "fill-card stroke-line";

export function GuideDrawing({
  label,
  width = 300,
  height,
  className,
  children,
}: {
  label: string;
  width?: number;
  height: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`mt-3 border border-line/55 bg-background p-2.5 ${className ?? ""}`}>
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${width} ${height}`}
        className="mx-auto block w-full max-w-[20rem] fill-foreground text-[13px] font-semibold"
      >
        {children}
      </svg>
    </div>
  );
}

export default function QuickGuideArt({ step }: { step: number }) {
  if (step === 0) {
    return (
      <GuideDrawing label="Genshin Impact on a PC is read by Inventory Kamera or Irminsul, which saves a .json file" height={62}>
        <rect className={BOX} x="1" y="6" width="74" height="50" />
        <text x="38" y="29" textAnchor="middle">Genshin</text>
        <text x="38" y="45" textAnchor="middle" className="fill-muted-foreground">on PC</text>
        <rect className={BOX} x="103" y="6" width="112" height="50" />
        <text x="159" y="29" textAnchor="middle">Kamera or</text>
        <text x="159" y="45" textAnchor="middle">Irminsul</text>
        <path className={BOX} d="M244 6h38l17 17v33h-55z" />
        <text x="271" y="42" textAnchor="middle">.json</text>
        <GuideArrow from={[79, 31]} to={[99, 31]} />
        <GuideArrow from={[219, 31]} to={[240, 31]} />
      </GuideDrawing>
    );
  }
  if (step === 1) {
    return (
      <GuideDrawing label="The .json file goes into the upload box on the Genshin overview" height={92}>
        <path className={BOX} d="M2 30h38l17 17v40H2z" />
        <text x="29" y="72" textAnchor="middle">.json</text>
        <rect className="fill-card stroke-input" strokeDasharray="4 3" x="112" y="22" width="186" height="66" />
        <text x="205" y="52" textAnchor="middle">Upload box on the</text>
        <text x="205" y="70" textAnchor="middle">Genshin overview</text>
        <GuideArrow from={[34, 22]} bend={[86, -10]} to={[136, 32]} />
      </GuideDrawing>
    );
  }
  return (
    // Phones skip this one: the list of pages already fills the screen.
    <GuideDrawing label="The Genshin pages are in the top bar" height={66} className="max-sm:hidden">
      <rect className="fill-rail" x="1" y="4" width="298" height="30" />
      {(
        [
          ["Overview", 10],
          ["Characters", 82],
          ["Weapons", 166],
          ["Endgame", 238],
        ] as const
      ).map(([page, x]) => (
        <text key={page} x={x} y="24" className="fill-rail-foreground">
          {page}
        </text>
      ))}
      <GuideArrow from={[92, 58]} bend={[50, 60]} to={[36, 38]} />
      <text x="100" y="62" className="fill-muted-foreground">Your pages are up here</text>
    </GuideDrawing>
  );
}
