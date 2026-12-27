/** Flat illustration for the landing page: two roommates with coffee on the sofa. Original artwork in the app's colours. */
function Leaf({ x, y, r, c = '#3f8f6b', s = 1 }: { x: number; y: number; r: number; c?: string; s?: number }) {
  return <path d="M0 0C-7-8-7-20 0-28C7-20 7-8 0 0Z" fill={c} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} />;
}

function Pot({ x, y, w = 24, h = 22 }: { x: number; y: number; w?: number; h?: number }) {
  return <path d={`M${x - w / 2} ${y}h${w}l-${w * 0.14} ${h}h-${w * 0.72}Z`} fill="#e58f6b" />;
}

export default function LivingRoom({ label, className }: { label: string; className?: string }) {
  return (
    <svg viewBox="0 0 320 230" role="img" aria-label={label} className={className}>
      <rect width="320" height="230" fill="#f4efff" />
      <rect y="188" width="320" height="42" fill="#eadfd6" />

      {/* window */}
      <rect x="18" y="22" width="64" height="86" rx="32" fill="#cfe9ff" stroke="#ffffff" strokeWidth="6" />
      <path d="M50 24v84M20 70h60" stroke="#ffffff" strokeWidth="4" />

      {/* frames */}
      <rect x="128" y="34" width="34" height="44" rx="4" fill="#ffffff" />
      <circle cx="145" cy="50" r="8" fill="#f4a261" />
      <path d="M132 72l12-14 14 14Z" fill="#6b3fa0" />
      <rect x="170" y="26" width="28" height="34" rx="4" fill="#ffffff" />
      <path d="M176 52c2-18 12-20 16-18-2 12-8 18-16 18Z" fill="#3f8f6b" />
      <rect x="174" y="66" width="22" height="18" rx="4" fill="#ffd9c7" />

      {/* shelf */}
      <rect x="226" y="70" width="72" height="5" rx="2.5" fill="#b98a6a" />
      <rect x="232" y="46" width="8" height="24" rx="2" fill="#6b3fa0" />
      <rect x="242" y="50" width="7" height="20" rx="2" fill="#f4a261" />
      <rect x="251" y="44" width="9" height="26" rx="2" fill="#3f8f6b" />
      <Leaf x={282} y={56} r={-40} s={0.7} />
      <Leaf x={282} y={56} r={0} s={0.8} c="#57a881" />
      <Leaf x={282} y={56} r={40} s={0.7} />
      <Pot x={282} y={55} w={18} h={15} />

      {/* rug */}
      <ellipse cx="160" cy="207" rx="128" ry="15" fill="#d9cbf5" />

      {/* sofa */}
      <rect x="54" y="104" width="212" height="72" rx="26" fill="#7a4bb8" />
      <rect x="42" y="134" width="32" height="58" rx="15" fill="#6b3fa0" />
      <rect x="246" y="134" width="32" height="58" rx="15" fill="#6b3fa0" />
      <rect x="62" y="154" width="196" height="34" rx="12" fill="#8a5cc7" />
      <path d="M72 188v11M248 188v11" stroke="#4a2a70" strokeWidth="6" strokeLinecap="round" />
      <rect x="66" y="128" width="30" height="30" rx="9" fill="#f6c177" transform="rotate(-12 81 143)" />
      <rect x="226" y="128" width="30" height="30" rx="9" fill="#8fd3b6" transform="rotate(12 241 143)" />

      {/* roommate on the left */}
      <path d="M98 92c-4 26-6 40-12 52h52c-6-14-6-30-8-52Z" fill="#a8553a" />
      <path d="M95 156c0-22 7-36 19-36s19 14 19 36Z" fill="#ffffff" />
      <circle cx="114" cy="103" r="14" fill="#f2bd98" />
      <path d="M99 103c0-23 30-23 30-2-9 0-17-4-21-11-2 7-5 11-9 13Z" fill="#a8553a" />
      <path d="M110 109q4 3 8 0" fill="none" stroke="#7c3f2c" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M90 166c6-14 24-16 40-10l22 8c6 3 4 12-3 12l-24-2-28 4c-8 1-10-4-7-12Z" fill="#2f4b7c" />
      <path d="M101 132c-4 14 4 20 22 14" fill="none" stroke="#f2bd98" strokeWidth="7" strokeLinecap="round" />
      <rect x="122" y="136" width="12" height="13" rx="3" fill="#f4a261" />

      {/* roommate on the right */}
      <circle cx="207" cy="101" r="23" fill="#2b1c18" />
      <path d="M188 156c0-22 7-36 19-36s19 14 19 36Z" fill="#f4a261" />
      <circle cx="206" cy="105" r="13" fill="#9a6244" />
      <path d="M193 101c2-16 24-18 27-1-9 1-19-2-21-6-1 4-3 6-6 7Z" fill="#2b1c18" />
      <path d="M202 111q4 3 8 0" fill="none" stroke="#4a2a1c" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M230 166c-6-14-24-16-40-10l-22 8c-6 3-4 12 3 12l24-2 28 4c8 1 10-4 7-12Z" fill="#2c6e68" />
      <path d="M219 132c4 14-4 20-22 14" fill="none" stroke="#9a6244" strokeWidth="7" strokeLinecap="round" />
      <rect x="186" y="136" width="12" height="13" rx="3" fill="#ffffff" />

      {/* coffee table */}
      <rect x="112" y="184" width="96" height="8" rx="4" fill="#c99572" />
      <path d="M124 192l-5 20M196 192l5 20" stroke="#a8765a" strokeWidth="5" strokeLinecap="round" />
      <rect x="132" y="178" width="30" height="6" rx="2" fill="#6b3fa0" />
      <rect x="178" y="174" width="10" height="10" rx="3" fill="#8fd3b6" />

      {/* floor plants */}
      <Leaf x={30} y={170} r={-35} s={1.4} />
      <Leaf x={30} y={170} r={0} s={1.9} c="#57a881" />
      <Leaf x={30} y={170} r={35} s={1.4} />
      <Pot x={30} y={169} w={30} h={34} />
      <Leaf x={296} y={176} r={-30} s={1.2} c="#57a881" />
      <Leaf x={296} y={176} r={8} s={1.5} />
      <Leaf x={296} y={176} r={42} s={1} c="#57a881" />
      <Pot x={296} y={175} w={26} h={30} />
    </svg>
  );
}
