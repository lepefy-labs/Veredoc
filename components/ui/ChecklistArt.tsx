// Decorative stationery for the CAF card. No external images or fonts.
export default function ChecklistArt() {
  return <svg aria-hidden="true" viewBox="0 0 250 168" className="pointer-events-none absolute -right-2 top-1 w-28 sm:w-40 lg:static lg:mx-auto lg:-mt-3 lg:w-56">
    <defs>
      <linearGradient id="paper" x2="0.8" y2="1">
        <stop stopColor="#fff"/><stop offset="1" stopColor="#dce8ff"/>
      </linearGradient>
      <linearGradient id="clip" x2="0" y2="1">
        <stop stopColor="#83fde2"/><stop offset="1" stopColor="#27c4a0"/>
      </linearGradient>
    </defs>
    <circle cx="128" cy="85" r="77" fill="#fff" opacity=".08"/>
    <path d="M25 92C-6 54 87 28 165 44S271 94 221 116 51 130 25 92Z" stroke="#fff" strokeDasharray="3 5" fill="none" opacity=".55"/>
    <g transform="rotate(13 143 84)">
      <rect x="101" y="24" width="97" height="126" rx="12" fill="#0b2788"/>
      <rect x="100" y="19" width="97" height="126" rx="12" fill="#98baff"/>
      <rect x="113" y="34" width="70" height="26" rx="6" fill="#c6daff"/>
    </g>
    <g transform="rotate(-10 110 86)">
      <rect x="54" y="25" width="109" height="130" rx="12" fill="#102c8f" opacity=".7"/>
      <rect x="54" y="19" width="109" height="130" rx="12" fill="url(#paper)"/>
      <path d="M87 31V21q0-5 5-5h8a9 9 0 0 1 18 0h8q5 0 5 5v10Z" fill="url(#clip)"/>
      <circle cx="109" cy="16" r="3" fill="#127d76"/>
      {[49,78,107].map((y,i) => <g key={y} transform={`translate(69 ${y})`}>
        <rect width="17" height="17" rx="4" fill={i === 2 ? "#fff" : "#2554dc"} stroke="#2554dc" strokeWidth="1.5"/>
        {i !== 2 && <path d="m4 8 3 3 6-6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>}
        <rect x="26" y="2" width="50" height="5" rx="2.5" fill="#4565b1"/>
        <rect x="26" y="12" width="31" height="4" rx="2" fill="#b9c9ed"/>
      </g>)}
    </g>
    <g transform="rotate(36 178 98)">
      <rect x="168" y="38" width="18" height="93" rx="4" fill="#ffb632"/>
      <path fill="#ffe59e" d="M168 130h18l-9 22Z"/><path fill="#102854" d="m173 142 4 10 4-10Z"/>
      <rect x="169" y="55" width="6" height="75" fill="#ffdf71"/><rect x="168" y="48" width="18" height="8" fill="#fff"/>
    </g>
    <path fill="#ffdc70" d="m33 25 3 10 10 3-10 3-3 10-3-10-10-3 10-3zm179 96 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/>
    <circle cx="212" cy="25" r="5" fill="#6ff3d8"/><circle cx="32" cy="119" r="4" fill="#aec9ff"/>
  </svg>;
}
