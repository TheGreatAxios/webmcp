interface ObjectIllustrationProps {
  slug: string;
  className?: string;
}

/**
 * Bespoke architectural line-and-plane SVG illustrations for each Kanso object.
 * Uses only the gallery palette (espresso ink, warm stone, muted umber, burnished rust).
 */
export function ObjectIllustration({ slug, className }: ObjectIllustrationProps) {
  switch (slug) {
    case "cast-iron-kettle":
      return (
        <svg
          viewBox="0 0 280 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* Ground datum */}
          <line x1="48" y1="196" x2="232" y2="196" stroke="#c8c0b4" strokeWidth="1" />
          {/* Overhead forged handle */}
          <path
            d="M84 128 C84 54, 196 54, 196 128"
            stroke="#1a1816"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="84" cy="128" r="3" fill="#1a1816" />
          <circle cx="196" cy="128" r="3" fill="#1a1816" />
          {/* Spout */}
          <path
            d="M188 136 L224 114 L228 122 L193 152"
            fill="#2b2724"
            stroke="#1a1816"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Kettle body */}
          <path
            d="M72 140 C72 114, 208 114, 208 140 L202 184 C198 192, 82 192, 78 184 Z"
            fill="#2b2724"
            stroke="#1a1816"
            strokeWidth="1.5"
          />
          {/* Lid & finial */}
          <ellipse cx="140" cy="120" rx="34" ry="7" fill="#3a3531" stroke="#1a1816" strokeWidth="1.25" />
          <rect x="134" y="109" width="12" height="9" rx="2" fill="#9c4221" stroke="#1a1816" strokeWidth="1.25" />
          {/* Cast iron hobnail texture ticks */}
          <g stroke="#6e675f" strokeWidth="1" strokeLinecap="round">
            <line x1="94" y1="152" x2="94" y2="154" />
            <line x1="112" y1="152" x2="112" y2="154" />
            <line x1="130" y1="152" x2="130" y2="154" />
            <line x1="148" y1="152" x2="148" y2="154" />
            <line x1="166" y1="152" x2="166" y2="154" />
            <line x1="184" y1="152" x2="184" y2="154" />
            <line x1="103" y1="166" x2="103" y2="168" />
            <line x1="121" y1="166" x2="121" y2="168" />
            <line x1="139" y1="166" x2="139" y2="168" />
            <line x1="157" y1="166" x2="157" y2="168" />
            <line x1="175" y1="166" x2="175" y2="168" />
          </g>
        </svg>
      );

    case "hinoki-incense-burner":
      return (
        <svg
          viewBox="0 0 280 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <line x1="48" y1="196" x2="232" y2="196" stroke="#c8c0b4" strokeWidth="1" />
          {/* Subtle rising smoke line */}
          <path
            d="M196 106 C198 88, 184 82, 188 64 C191 52, 198 46, 194 34"
            stroke="#9c4221"
            strokeWidth="1.25"
            strokeDasharray="2 4"
            strokeLinecap="round"
          />
          {/* Incense stick */}
          <line x1="128" y1="166" x2="196" y2="108" stroke="#4a433d" strokeWidth="2" strokeLinecap="round" />
          <circle cx="196" cy="108" r="2.5" fill="#9c4221" />
          {/* Turned hinoki dish */}
          <path
            d="M66 164 L214 164 L202 190 C198 195, 82 195, 78 190 Z"
            fill="#ded4c2"
            stroke="#1a1816"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <ellipse cx="140" cy="164" rx="74" ry="12" fill="#e7dfd0" stroke="#1a1816" strokeWidth="1.5" />
          <ellipse cx="140" cy="165" rx="60" ry="7.5" stroke="#b4a896" strokeWidth="1" />
          {/* Milled brass holder */}
          <rect x="116" y="157" width="22" height="12" rx="2" fill="#b88e44" stroke="#1a1816" strokeWidth="1.25" />
          <circle cx="127" cy="163" r="2" fill="#1a1816" />
        </svg>
      );

    case "anodized-desk-lamp":
      return (
        <svg
          viewBox="0 0 280 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <line x1="48" y1="196" x2="232" y2="196" stroke="#c8c0b4" strokeWidth="1" />
          {/* Architectural light cone lines */}
          <line x1="146" y1="90" x2="112" y2="194" stroke="#d5cbb9" strokeWidth="1" strokeDasharray="3 4" />
          <line x1="204" y1="90" x2="226" y2="194" stroke="#d5cbb9" strokeWidth="1" strokeDasharray="3 4" />
          {/* Weighted plinth */}
          <rect x="74" y="182" width="76" height="14" rx="1.5" fill="#d4cfc7" stroke="#1a1816" strokeWidth="1.5" />
          {/* Brass rotary dimmer */}
          <rect x="128" y="176" width="12" height="6" rx="1" fill="#9c4221" stroke="#1a1816" strokeWidth="1.2" />
          {/* Vertical stem */}
          <rect x="92" y="72" width="7" height="110" fill="#dedad2" stroke="#1a1816" strokeWidth="1.5" />
          {/* Cantilever arm & head */}
          <path
            d="M88 68 L208 68 L208 86 L136 86 L136 78 L88 78 Z"
            fill="#d4cfc7"
            stroke="#1a1816"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Warm diffuser strip */}
          <line x1="142" y1="86" x2="202" y2="86" stroke="#9c4221" strokeWidth="2.5" />
        </svg>
      );

    case "stoneware-pour-over":
      return (
        <svg
          viewBox="0 0 280 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <line x1="48" y1="196" x2="232" y2="196" stroke="#c8c0b4" strokeWidth="1" />
          {/* Base flange */}
          <ellipse cx="140" cy="186" rx="60" ry="9" fill="#d9d0c1" stroke="#1a1816" strokeWidth="1.5" />
          {/* Conical dripper body */}
          <path
            d="M78 88 L202 88 L164 182 C156 188, 124 188, 116 182 Z"
            fill="#e5ded1"
            stroke="#1a1816"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Rim */}
          <ellipse cx="140" cy="88" rx="62" ry="12" fill="#efeae0" stroke="#1a1816" strokeWidth="1.5" />
          {/* Internal spiral ribs */}
          <path d="M104 94 C112 122, 126 144, 134 170" stroke="#a79c8c" strokeWidth="1.1" />
          <path d="M140 99 C140 124, 142 146, 142 172" stroke="#a79c8c" strokeWidth="1.1" />
          <path d="M176 94 C168 122, 154 144, 146 170" stroke="#a79c8c" strokeWidth="1.1" />
          {/* Ear handle */}
          <path
            d="M196 106 C222 106, 224 152, 184 156"
            stroke="#1a1816"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Clay iron flecks */}
          <circle cx="116" cy="134" r="1.2" fill="#6e675f" />
          <circle cx="156" cy="122" r="1.2" fill="#6e675f" />
          <circle cx="148" cy="154" r="1.2" fill="#9c4221" />
        </svg>
      );

    case "solid-brass-ruler":
      return (
        <svg
          viewBox="0 0 280 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <line x1="48" y1="196" x2="232" y2="196" stroke="#c8c0b4" strokeWidth="1" />
          {/* Angled solid brass bar */}
          <g transform="rotate(-14 140 128)">
            <rect
              x="36"
              y="108"
              width="208"
              height="34"
              rx="1.5"
              fill="#c9a55b"
              stroke="#1a1816"
              strokeWidth="1.5"
            />
            {/* Chamfered top edge */}
            <line x1="37" y1="115" x2="243" y2="115" stroke="#8a6c2f" strokeWidth="1" />
            {/* Metric graduations */}
            {Array.from({ length: 19 }).map((_, idx) => {
              const x = 50 + idx * 10;
              const isMajor = idx % 5 === 0;
              return (
                <line
                  key={x}
                  x1={x}
                  y1={108}
                  x2={x}
                  y2={isMajor ? 123 : 118}
                  stroke="#1a1816"
                  strokeWidth={isMajor ? "1.3" : "0.9"}
                />
              );
            })}
            {/* Hanging hole */}
            <circle cx="228" cy="128" r="4" fill="#ece7dd" stroke="#1a1816" strokeWidth="1.25" />
          </g>
          {/* Drafting dimension mark */}
          <line x1="66" y1="178" x2="214" y2="178" stroke="#9c4221" strokeWidth="1" />
          <line x1="66" y1="174" x2="66" y2="182" stroke="#9c4221" strokeWidth="1" />
          <line x1="214" y1="174" x2="214" y2="182" stroke="#9c4221" strokeWidth="1" />
        </svg>
      );

    case "heavy-linen-apron":
    default:
      return (
        <svg
          viewBox="0 0 280 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <line x1="48" y1="196" x2="232" y2="196" stroke="#c8c0b4" strokeWidth="1" />
          {/* Cross-back shoulder straps */}
          <path d="M108 48 L108 78" stroke="#1a1816" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M172 48 L172 78" stroke="#1a1816" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M108 48 C108 38, 172 38, 172 48" stroke="#b4a896" strokeWidth="1.25" strokeDasharray="3 3" />
          {/* Apron bib & skirt */}
          <path
            d="M104 76 L176 76 L176 112 L202 126 L196 194 L84 194 L78 126 L104 112 Z"
            fill="#dfd7c8"
            stroke="#1a1816"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Waist seam */}
          <line x1="82" y1="126" x2="198" y2="126" stroke="#b4a896" strokeWidth="1" />
          {/* Mitered atelier pockets */}
          <rect x="98" y="138" width="38" height="34" fill="#e7dfd0" stroke="#1a1816" strokeWidth="1.25" />
          <rect x="144" y="138" width="38" height="34" fill="#e7dfd0" stroke="#1a1816" strokeWidth="1.25" />
          {/* Rust bar-tack detail */}
          <line x1="136" y1="142" x2="144" y2="142" stroke="#9c4221" strokeWidth="2" />
        </svg>
      );
  }
}
