export function DeliveryTruckHero() {
  return (
    <svg
      viewBox="0 0 540 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-auto w-full max-w-[520px]"
      role="img"
      aria-label="Friendly illustrated delivery truck carrying packages along a green route"
    >
      {/* Subtle contour rings behind scene */}
      <ellipse
        cx="275"
        cy="205"
        rx="222"
        ry="152"
        fill="#EEF6EE"
        fillOpacity="0.85"
      />
      <ellipse
        cx="275"
        cy="205"
        rx="184"
        ry="120"
        stroke="#064E3B"
        strokeOpacity="0.08"
        strokeWidth="1.5"
        strokeDasharray="6 8"
      />

      {/* Soft landscape hills */}
      <path
        d="M52 292C112 232 198 228 268 256C338 284 422 252 488 284V316H52V292Z"
        fill="#DFF0D8"
      />
      <path
        d="M72 308C144 268 242 276 322 288C392 298 446 286 488 302V322H72V308Z"
        fill="#A3D941"
        fillOpacity="0.32"
      />

      {/* Dotted delivery route path & location pins */}
      <path
        d="M96 164C144 106 232 82 324 108C394 128 432 142 456 178"
        stroke="#064E3B"
        strokeOpacity="0.35"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="7 8"
      />

      {/* Origin pin (tangerine) */}
      <g transform="translate(82 132)">
        <path
          d="M16 0C7.163 0 0 7.163 0 16c0 11 16 26 16 26s16-15 16-26C32 7.163 24.837 0 16 0z"
          fill="#F59E0B"
        />
        <circle cx="16" cy="15.5" r="6" fill="#FFFCF5" />
      </g>

      {/* Destination pin (vibrant green) */}
      <g transform="translate(432 136)">
        <path
          d="M17 0C7.611 0 0 7.611 0 17c0 11.8 17 28 17 28s17-16.2 17-28C34 7.611 26.389 0 17 0z"
          fill="#078344"
        />
        <path
          d="M11 17.5l4 4 8-8.5"
          stroke="#FFFCF5"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Botanical accents (left & right) */}
      <g transform="translate(56 226)">
        <path
          d="M20 74C20 48 16 28 6 12"
          stroke="#064E3B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M16 48C4 46 0 34 4 24C14 26 20 36 16 48Z"
          fill="#A3D941"
        />
        <path
          d="M14 34C26 28 36 34 36 44C26 48 16 42 14 34Z"
          fill="#078344"
        />
        <path
          d="M19 60C30 56 40 60 40 68C30 72 22 68 19 60Z"
          fill="#A3D941"
          fillOpacity="0.85"
        />
      </g>

      <g transform="translate(442 220)">
        <path
          d="M18 82C18 52 24 30 34 10"
          stroke="#064E3B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M23 48C34 44 42 32 38 22C28 24 20 34 23 48Z"
          fill="#A3D941"
        />
        <path
          d="M24 34C12 28 4 34 4 44C14 48 22 42 24 34Z"
          fill="#078344"
        />
      </g>

      {/* Small floating clouds / wind strokes */}
      <path
        d="M168 78h24a10 10 0 1 0-2-19.8A13 13 0 0 0 165 62a8 8 0 0 0 3 16Z"
        fill="#FFFFFF"
        stroke="#064E3B"
        strokeOpacity="0.1"
        strokeWidth="1.2"
      />
      <path
        d="M342 84h30a9 9 0 0 0 1-17.9A12 12 0 0 0 350 63a8 8 0 0 0-8 21Z"
        fill="#FFFFFF"
        stroke="#064E3B"
        strokeOpacity="0.1"
        strokeWidth="1.2"
      />

      {/* Road strip & shadow under truck */}
      <rect x="64" y="310" width="412" height="10" rx="5" fill="#064E3B" fillOpacity="0.1" />
      <rect x="116" y="302" width="298" height="14" rx="7" fill="#064E3B" fillOpacity="0.14" />

      {/* Speed dashes behind truck */}
      <line x1="94" y1="246" x2="118" y2="246" stroke="#A3D941" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="82" y1="262" x2="112" y2="262" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />

      {/* === Delivery Truck === */}
      {/* Open cargo bed packages peeking above roof */}
      <rect
        x="156"
        y="148"
        width="62"
        height="48"
        rx="6"
        fill="#F59E0B"
        stroke="#064E3B"
        strokeWidth="2.5"
      />
      <rect x="180" y="148" width="14" height="48" fill="#FDE68A" />
      <line x1="156" y1="148" x2="218" y2="148" stroke="#064E3B" strokeWidth="2.5" />

      <rect
        x="212"
        y="130"
        width="68"
        height="66"
        rx="6"
        fill="#FFFFFF"
        stroke="#064E3B"
        strokeWidth="2.5"
      />
      <rect x="238" y="130" width="16" height="66" fill="#A3D941" fillOpacity="0.65" />
      <path d="M225 148h10M225 157h8" stroke="#064E3B" strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />

      {/* Truck cargo box */}
      <rect
        x="130"
        y="174"
        width="174"
        height="112"
        rx="14"
        fill="#FFFFFF"
        stroke="#064E3B"
        strokeWidth="3"
      />
      {/* Leaf green stripe across cargo box */}
      <rect x="132" y="242" width="170" height="22" fill="#A3D941" />
      {/* Mini brand badge on truck side */}
      <circle cx="217" cy="210" r="22" fill="#064E3B" />
      <path
        d="M207 217c5-1.5 9-5 10.5-10 1-3.5 3.5-5 7.5-5-1.2 7.5-6 13.5-13.5 15"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="208" cy="217" r="2.2" fill="#A3D941" />
      <circle cx="224" cy="203" r="2.2" fill="#F59E0B" />

      {/* Truck cab */}
      <path
        d="M304 198h54c10 0 19 6 24 15l18 32c3 5 4 11 4 17v24H304V198Z"
        fill="#078344"
        stroke="#064E3B"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Cab window */}
      <path
        d="M322 212h32c6 0 11 3.5 14 9l10 18h-56v-27Z"
        fill="#FFFCF5"
        stroke="#064E3B"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Windshield gleam */}
      <line x1="336" y1="219" x2="328" y2="233" stroke="#A3D941" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.8" />
      {/* Door handle */}
      <rect x="322" y="252" width="14" height="4.5" rx="2.25" fill="#064E3B" />
      {/* Headlight */}
      <rect x="394" y="256" width="10" height="14" rx="4" fill="#F59E0B" stroke="#064E3B" strokeWidth="2" />
      {/* Bumper */}
      <rect x="386" y="274" width="24" height="12" rx="5" fill="#064E3B" />

      {/* Chassis bar */}
      <rect x="126" y="280" width="276" height="10" rx="5" fill="#064E3B" />

      {/* Rear wheel */}
      <circle cx="186" cy="292" r="24" fill="#202B29" stroke="#064E3B" strokeWidth="3" />
      <circle cx="186" cy="292" r="11" fill="#FFFCF5" />
      <circle cx="186" cy="292" r="4.5" fill="#A3D941" />

      {/* Front wheel */}
      <circle cx="352" cy="292" r="24" fill="#202B29" stroke="#064E3B" strokeWidth="3" />
      <circle cx="352" cy="292" r="11" fill="#FFFCF5" />
      <circle cx="352" cy="292" r="4.5" fill="#F59E0B" />

      {/* Small decorative floating check badge */}
      <g transform="translate(302 98)">
        <rect
          width="54"
          height="32"
          rx="10"
          fill="#FFFFFF"
          stroke="#064E3B"
          strokeWidth="2"
        />
        <circle cx="17" cy="16" r="7" fill="#A3D941" />
        <path
          d="M14 16l2.2 2.2 4-4.2"
          stroke="#064E3B"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="30" y1="13" x2="44" y2="13" stroke="#064E3B" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="30" y1="19" x2="40" y2="19" stroke="#064E3B" strokeOpacity="0.25" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function ClipboardRouteSpot() {
  return (
    <svg
      viewBox="0 0 280 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-auto w-full max-w-[260px]"
      aria-hidden="true"
    >
      <ellipse cx="140" cy="100" rx="116" ry="64" fill="#EEF6EE" />
      {/* Small botanical leaves */}
      <path d="M52 136C48 112 42 96 34 84" stroke="#064E3B" strokeWidth="2" strokeLinecap="round" />
      <path d="M46 112C34 110 28 98 34 90C44 92 48 102 46 112Z" fill="#A3D941" />
      <path d="M49 124C60 118 68 122 68 130C58 134 51 130 49 124Z" fill="#078344" />

      {/* Clipboard */}
      <rect x="86" y="34" width="96" height="122" rx="12" fill="#FFFFFF" stroke="#064E3B" strokeWidth="2.5" />
      <rect x="114" y="24" width="40" height="18" rx="6" fill="#064E3B" />
      <circle cx="134" cy="33" r="3" fill="#A3D941" />
      <line x1="106" y1="68" x2="162" y2="68" stroke="#064E3B" strokeOpacity="0.2" strokeWidth="4" strokeLinecap="round" />
      <line x1="106" y1="86" x2="156" y2="86" stroke="#064E3B" strokeOpacity="0.2" strokeWidth="4" strokeLinecap="round" />
      <line x1="106" y1="104" x2="146" y2="104" stroke="#064E3B" strokeOpacity="0.2" strokeWidth="4" strokeLinecap="round" />

      {/* Package box beside clipboard */}
      <rect x="166" y="96" width="54" height="50" rx="7" fill="#F59E0B" stroke="#064E3B" strokeWidth="2.5" />
      <rect x="187" y="96" width="12" height="50" fill="#FDE68A" />
      <line x1="166" y1="118" x2="220" y2="118" stroke="#064E3B" strokeWidth="2" strokeOpacity="0.25" />

      {/* Check pin */}
      <circle cx="114" cy="132" r="11" fill="#078344" />
      <path d="M109.5 132l3 3 6-6" stroke="#FFFCF5" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Route arc */}
      <path
        d="M196 86C202 64 218 52 238 52"
        stroke="#064E3B"
        strokeOpacity="0.35"
        strokeWidth="2"
        strokeDasharray="4 5"
        strokeLinecap="round"
      />
      <circle cx="242" cy="52" r="6" fill="#A3D941" stroke="#064E3B" strokeWidth="2" />
    </svg>
  );
}

export function BotanicalSprig({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M48 112C48 76 40 46 22 18"
        stroke="#064E3B"
        strokeOpacity="0.22"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M39 74C20 72 10 56 14 42C30 44 40 58 39 74Z"
        fill="#A3D941"
        fillOpacity="0.55"
      />
      <path
        d="M35 50C52 42 66 48 68 62C52 68 38 62 35 50Z"
        fill="#078344"
        fillOpacity="0.28"
      />
      <path
        d="M45 92C64 84 80 88 82 102C64 108 50 102 45 92Z"
        fill="#A3D941"
        fillOpacity="0.4"
      />
    </svg>
  );
}
