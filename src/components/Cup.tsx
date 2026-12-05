import { CUP_ARMS, CUP_BASE, CUP_BLOBS, CUP_BODY } from "../canvas/cup";

export function Cup({ size = 40 }: { size?: number }) {
  return (
    <svg className="cup" width={(size * 48) / 124} height={size} viewBox="6 3 48 124" aria-hidden="true">
      <defs>
        <linearGradient id="wcGold" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#a86a0c" /><stop offset=".3" stopColor="#fde68a" /><stop offset=".6" stopColor="#f5b301" /><stop offset="1" stopColor="#8a540a" />
        </linearGradient>
        <radialGradient id="wcGlobe" cx=".35" cy=".3" r=".85">
          <stop offset="0" stopColor="#fff6c2" /><stop offset=".45" stopColor="#f5b301" /><stop offset="1" stopColor="#8a540a" />
        </radialGradient>
        <linearGradient id="wcGreen" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#07452a" /><stop offset=".4" stopColor="#1aa26a" /><stop offset="1" stopColor="#06402a" />
        </linearGradient>
      </defs>
      <circle cx="30" cy="24" r="21" fill="url(#wcGlobe)" stroke="#6b4204" strokeWidth="1.3" />
      {CUP_BLOBS.map((d) => <path key={d} d={d} fill="#9a5f08" opacity=".55" />)}
      <ellipse cx="22" cy="14" rx="5" ry="3" fill="#fffbe0" opacity=".65" transform="rotate(-30 22 14)" />
      <path d={CUP_BODY} fill="url(#wcGold)" stroke="#6b4204" strokeWidth="1.3" strokeLinejoin="round" />
      <circle cx="30" cy="48" r="3.6" fill="url(#wcGold)" stroke="#6b4204" strokeWidth="1" />
      <path d={CUP_ARMS} fill="none" stroke="#6b4204" strokeWidth="1" opacity=".6" strokeLinecap="round" />
      <path d="M26 82 C24 72 18 66 16 54" fill="none" stroke="#fff3b0" strokeWidth="1.4" opacity=".6" strokeLinecap="round" />
      {CUP_BASE.map((p) => <path key={p.d} d={p.d} fill={p.green ? "url(#wcGreen)" : "url(#wcGold)"} stroke={p.green ? "#07452a" : "#6b4204"} strokeWidth=".9" strokeLinejoin="round" />)}
    </svg>
  );
}
