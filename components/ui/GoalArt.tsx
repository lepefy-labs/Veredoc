// Original vector illustrations. The adjacent heading and links carry all the information.
export default function GoalArt({ bill = false }: { bill?: boolean }) {
  return (
    <svg viewBox="0 0 196 168" className="goal-art" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={bill ? "coin39" : "folder39"} x2=".35" y2="1">
          <stop stopColor={bill ? "#ffed93" : "#91c3ff"} />
          <stop offset="1" stopColor={bill ? "#ffb22e" : "#4d86ff"} />
        </linearGradient>
      </defs>
      <ellipse cx="99" cy="148" rx="74" ry="9" fill="#16275e" opacity=".12" />
      {bill ? (
        <g>
          <g transform="rotate(10 100 80)">
            <path d="M56 21h88v125l-11-6-11 6-11-6-11 6-11-6-11 6-11-6-11 6Z" fill="#4ab7a2" />
            <path d="M51 15h88v125l-11-6-11 6-11-6-11 6-11-6-11 6-11-6-11 6Z" fill="white" />
            <path
              d="M70 46h17m10 0h24M70 59h51M70 72h29"
              stroke="#7197c4"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path d="M70 87h51" stroke="#96b8dc" strokeWidth="2" strokeDasharray="4 3" />
            <path d="M71 105h31" stroke="#16418e" strokeWidth="7" strokeLinecap="round" />
          </g>
          <g transform="rotate(-12 48 53)">
            <circle cx="47" cy="49" r="26" fill="#123d92" />
            <circle cx="47" cy="46" r="25" fill="#2859e5" />
            <path d="M52 27 33 49h12l-4 16 20-24H49Z" fill="#fff19c" />
          </g>
          <g transform="rotate(13 140 116)">
            <circle cx="142" cy="119" r="32" fill="#e58c28" />
            <circle cx="138" cy="116" r="32" fill="url(#coin39)" />
            <circle cx="138" cy="116" r="25" stroke="#df8e24" strokeWidth="2" />
            <path
              d="M148 104c-16-9-24 10-17 21q6 8 17 2m-23-15h17m-17 7h15"
              stroke="#9e5707"
              strokeLinecap="round"
              strokeWidth="4"
            />
          </g>
        </g>
      ) : (
        <g>
          <g transform="rotate(-7 91 93)">
            <path d="M24 49q0-9 10-9h36l13 13h68q10 0 10 10v68q0 12-10 12H36q-12 0-12-12Z" fill="#a2c9ff" />
            <rect x="49" y="24" rx="6" width="90" height="96" fill="#dbeaff" />
            <g transform="rotate(14 100 72)">
              <rect x="62" y="16" width="87" height="104" rx="7" fill="white" />
              <path d="M79 34h35" stroke="#19459f" strokeWidth="6" strokeLinecap="round" />
              <path
                d="M77 52l4 4 7-9m-11 22 4 4 7-9"
                stroke="#009c81"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M98 52h34M98 69h28" stroke="#94b5ef" strokeWidth="5" strokeLinecap="round" />
            </g>
            <path
              d="M25 131 35 84q2-9 12-9h119q12 0 9 10l-11 47q-2 12-14 12H36q-13 0-11-13Z"
              fill="url(#folder39)"
              stroke="#b3d5ff"
              strokeWidth="2"
            />
            <path d="M50 95h34" stroke="#e9f4ff" strokeWidth="6" strokeLinecap="round" />
          </g>
          <circle cx="142" cy="121" r="28" fill="#076c72" />
          <circle cx="142" cy="116" r="28" fill="#57efbe" />
          <path
            d="m129 116 9 9 17-19"
            stroke="#094a53"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
      <path
        d="m163 19 3 10 10 3-10 3-3 10-3-10-10-3 10-3Zm-138 78 2 7 7 2-7 2-2 7-2-7-7-2 7-2Z"
        fill={bill ? "#05846a" : "#fff6b8"}
      />
    </svg>
  );
}
