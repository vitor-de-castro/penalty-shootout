import type { Team } from "../game/types";

export function Star() {
  return (
    <svg className="star" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26" />
    </svg>
  );
}

// Real flags: the detailed SVGs from the open-source flag-icons set (MIT), stored in public/flags
export const FLAG_CODES: Record<string, string> = {
  Brazil: "br", Germany: "de", Italy: "it", Argentina: "ar", France: "fr", Spain: "es", England: "gb-eng", Netherlands: "nl",
  Portugal: "pt", Japan: "jp", Morocco: "ma", Mexico: "mx", Senegal: "sn", Uruguay: "uy", Croatia: "hr", Colombia: "co",
};

export function Flag({ name }: { name: string }) {
  return <img className="flag" src={`/flags/${FLAG_CODES[name]}.svg`} width={60} height={45} alt="" draggable={false} />;
}

// The shirt and the shorts are drawn in boxes of exactly the same size
export function KitPiece({ t, part }: { t: Team; part: "shirt" | "shorts" }) {
  const id = `stripe-${t.name}`;
  const shirt = part === "shirt";
  return (
    <svg className="kitpiece" viewBox="0 0 44 38" aria-hidden="true">
      {shirt && t.stripe && (
        <defs>
          <pattern id={id} width="8" height="4" patternUnits="userSpaceOnUse">
            <rect width="4" height="4" fill={t.shirt} />
            <rect x="4" width="4" height="4" fill={t.stripe} />
          </pattern>
        </defs>
      )}
      {shirt && t.check && (
        <defs>
          <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill={t.shirt} />
            <rect width="4" height="4" fill={t.check} />
            <rect x="4" y="4" width="4" height="4" fill={t.check} />
          </pattern>
        </defs>
      )}
      <path
        d={shirt ? "M14 1 L22 7 L30 1 L43 9 L38 19 L33 16 L33 37 L11 37 L11 16 L6 19 L1 9 Z" : "M5 1 H39 L43 37 H25.5 L22 20 L18.5 37 H1 Z"}
        fill={shirt ? (t.stripe || t.check ? `url(#${id})` : t.shirt) : t.shorts}
        stroke="rgba(0,0,0,.45)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
