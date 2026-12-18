/** Decorative illustration. The palette and motion follow the portfolio settings. */
export function ContactOrbit({ delivered }: { delivered: boolean }) {
  return (
    <svg className="contact-orbit" viewBox="0 -70 340 260" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="signal-halo">
          <stop stopColor="var(--accent)" stopOpacity=".43" />
          <stop offset=".54" stopColor="var(--ice)" stopOpacity=".14" />
          <stop offset="1" stopColor="var(--ice)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="signal-world" cx=".69" cy=".79" r=".84">
          <stop stopColor="#030716" />
          <stop offset=".53" stopColor="#091427" />
          <stop offset=".76" stopColor="var(--ice)" stopOpacity=".36" />
          <stop offset=".91" stopColor="var(--accent)" stopOpacity=".8" />
          <stop offset=".98" stopColor="#f5ffff" />
          <stop offset="1" stopColor="var(--accent)" />
        </radialGradient>
        <linearGradient id="signal-ring">
          <stop stopColor="var(--ice)" stopOpacity=".1" />
          <stop offset=".27" stopColor="var(--accent)" />
          <stop offset=".54" stopColor="white" />
          <stop offset=".82" stopColor="var(--ice)" stopOpacity=".6" />
          <stop offset="1" stopColor="var(--ice)" stopOpacity=".12" />
        </linearGradient>
        <clipPath id="signal-disc">
          <circle r="38" />
        </clipPath>
        <g id="signal-beacon">
          <circle r="15" fill="url(#signal-halo)" />
          <circle r="3" fill="var(--accent)" />
          <circle r="2" fill="white" />
        </g>
      </defs>
      <g fill="none" strokeLinecap="round" stroke="var(--ice)">
        <path
          strokeWidth="1.5"
          d="M48 85h.1M97 31h.1M115 102h.1M149 10h.1M151 61h.1M242 13h.1M279 90h.1M322 65h.1M208 109h.1M267 53h.1"
        />
        <path
          strokeDasharray=".1 15 1 34 .2 57"
          d="M44 38l174 76 105-34-187-58-80 71 230-78 40 76-230-51"
        />
        <path
          className="signal-stars"
          stroke="white"
          d="M123 31v8m-4-4h8m125 39v7m-3.5-3.5h7M77 67v4m-2-2h4"
        />
      </g>
      <g transform="translate(197 60) rotate(-19)">
        <circle cx="-18" cy="-26" r="92" fill="url(#signal-halo)" />
        <g fill="none" stroke="var(--ice)" strokeWidth=".65">
          <ellipse rx="160" ry="32" opacity=".3" />
          <ellipse rx="121" ry="25" opacity=".44" strokeDasharray="2 5" />
          <ellipse rx="96" ry="19" opacity=".65" />
        </g>
        <circle r="38" fill="#061125" />
        <circle r="38" fill="url(#signal-world)" />
        <g clipPath="url(#signal-disc)" fill="none" stroke="var(--ice)" opacity=".23">
          <path d="M-42-30Q0-4 43-29M-42-27Q0-2 43-26M-43-10Q0 13 43-10M-42 18Q0 37 42 18" />
          <path strokeWidth="4" opacity=".45" d="M-42-21Q0 3 43-20M-43-2Q0 21 43-1" />
        </g>
        <path
          fill="none"
          stroke="url(#signal-ring)"
          strokeWidth="1.5"
          d="M-96 0a96 19 0 1 0 192 0"
        />
        {delivered && (
          <path
            className="signal-trace"
            fill="none"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="1 220"
            d="M-96 0a96 19 0 1 0 192 0"
          />
        )}
        <use href="#signal-beacon" x="-78" y="11" />
        <use href="#signal-beacon" x="94" y="-16" />
        <circle cx="65" cy="27" r="3.5" fill="var(--ice)" />
      </g>
    </svg>
  );
}
