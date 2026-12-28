// The illustration follows the accent selected on the landing page.
export default function ShopIllustration() {
  return (
    <svg className="mn-shop" viewBox="0 0 620 480" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="var(--accent)" stopOpacity=".16" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity=".03" />
        </linearGradient>
        <linearGradient id="glass" x2=".4" y2="1">
          <stop stopColor="#1e345b" />
          <stop offset="1" stopColor="#516a95" />
        </linearGradient>
        <linearGradient id="cloth" x2="0" y2="1">
          <stop stopColor="white" stopOpacity=".35" />
          <stop offset=".72" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="#001337" stopOpacity=".12" />
        </linearGradient>
        <linearGradient id="wall" x2="0" y2="1">
          <stop stopColor="#a3b0cc" />
          <stop offset=".46" stopColor="#f7f8fc" />
          <stop offset="1" stopColor="#e2e8f3" />
        </linearGradient>
        <filter id="shade" x="-.5" y="-.5" width="2" height="2">
          <feGaussianBlur stdDeviation="10" />
        </filter>
        <g id="leaf">
          <path d="M0 0Q-3-47-34-56Q-38-19 0 0" fill="#259d82" />
          <path d="M0 0L-28-49Q-17-10 0 0" fill="#126859" />
        </g>
        <g id="spark">
          <path d="M0-22Q2-2 19 0Q2 2 0 22Q-2 2-19 0Q-2-2 0-22" fill="currentColor" />
        </g>
      </defs>
      <circle cx="307" cy="240" r="221" fill="url(#sky)" />
      <path
        d="M25 300C-50 166 478-19 563 136S302 444 148 419"
        stroke="var(--accent)"
        strokeOpacity=".45"
        strokeDasharray="5 7"
        strokeWidth="1.5"
      />
      <use href="#spark" transform="translate(124 84)" color="var(--accent)" />
      <use href="#spark" transform="translate(152 59) scale(.48)" color="var(--accent)" />
      <use href="#spark" transform="translate(565 260) scale(.75)" color="#ffac35" />
      <ellipse cx="313" cy="425" rx="235" ry="18" fill="#142e60" opacity=".2" filter="url(#shade)" />
      <g transform="translate(6 0)">
        <rect x="103" y="127" width="393" height="279" rx="11" fill="#b7c6e0" />
        <rect x="103" y="127" width="366" height="279" rx="11" fill="url(#wall)" />
        <rect x="96" y="99" width="406" height="56" rx="13" fill="var(--ink)" />
        <rect x="96" y="99" width="380" height="56" rx="13" fill="var(--accent)" />
        <path d="M111 106H461" stroke="#fff" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" />
        <rect
          x="127"
          y="219"
          width="198"
          height="152"
          rx="5"
          fill="url(#glass)"
          stroke="#fff"
          strokeWidth="7"
        />
        <rect
          x="350"
          y="219"
          width="92"
          height="188"
          rx="4"
          fill="url(#glass)"
          stroke="#fff"
          strokeWidth="7"
        />
        <path
          d="M130 318L207 225H240L134 355H130ZM231 367L321 253V275L246 367ZM354 322L438 220V255L354 356"
          fill="white"
          opacity=".09"
        />
        <path d="M396 245L369 279H423Z" stroke="#ffe5a9" strokeWidth="2" />
        <g transform="rotate(-7 396 288)">
          <rect x="364" y="274" width="64" height="28" rx="5" fill="#ffd278" />
          <path d="M377 288H414" stroke="#ab5a1f" strokeWidth="4" strokeLinecap="round" />
        </g>
        <rect x="360" y="317" width="6" height="27" rx="3" fill="#ffd278" />
        <path d="M133 351H320V368H133Z" fill="#becce4" />
        <g transform="translate(150 280)">
          <path d="M0 70L6 11H65L72 70" fill="#ffb34e" />
          <path d="M65 11L72 70H88L77 11" fill="#d67a2d" />
          <path d="M20 25V9A15 15 0 0 1 50 9V25" stroke="#fff1c8" strokeWidth="5" strokeLinecap="round" />
        </g>
        <g transform="translate(225 302)">
          <path d="M0 48L4 4H51L56 48" fill="#fcfaf3" />
          <path d="M51 4L56 48H67L60 4" fill="#b7c8e7" />
          <path d="M15 15V1A12 12 0 0 1 39 1V15" stroke="#e1ecff" strokeWidth="4" strokeLinecap="round" />
          <circle cx="27" cy="28" r="7" fill="var(--accent)" />
        </g>
        <rect x="117" y="370" width="218" height="10" rx="4" fill="#fff" />
        <rect x="84" y="398" width="429" height="19" rx="7" fill="#94a8ca" />
        <rect x="84" y="398" width="404" height="10" rx="5" fill="#f6f9ff" />
        <path
          d="M88 207H486V238Q486 254 473 255H110Q93 255 88 232Z"
          fill="#0b1c44"
          opacity=".19"
          filter="url(#shade)"
        />
        {Array.from({ length: 9 }, (_, i) => {
          const x = 76 + i * 48,
            top = 100 + i * 42
          return (
            <g key={i}>
              <path d={`M${x} 199h48v20a24 24 0 0 1-48 0Z`} fill={i % 2 ? '#e1e7f5' : 'var(--ink)'} />
              <path d={`M${x} 198h48v14a24 24 0 0 1-48 0Z`} fill={i % 2 ? '#fff' : 'var(--accent)'} />
              <path d={`M${top} 139h42L${x + 48} 204h-48Z`} fill={i % 2 ? '#f9faff' : 'var(--accent)'} />
              <path d={`M${top} 139h42L${x + 48} 204h-48Z`} fill="url(#cloth)" />
            </g>
          )
        })}
        <g transform="translate(100 370)">
          <use href="#leaf" transform="rotate(-24)" />
          <use href="#leaf" transform="rotate(25) scale(1.32)" />
          <use href="#leaf" transform="scale(-1 1) rotate(9)" />
          <use href="#leaf" transform="rotate(-44) scale(.76)" />
          <path d="M-27-4H27L20 47Q0 53-20 47Z" fill="#e1834d" />
          <path d="M-27-4H11L6 49H-20Z" fill="#ffa871" />
          <rect x="-31" y="-7" width="62" height="13" rx="4" fill="#ffb584" />
        </g>
        <g transform="translate(439 343)">
          <path d="M0 8L31-5H116L85 8" fill="#ffdf9c" />
          <path d="M85 8L116-5V68L85 83" fill="#ce7937" />
          <path d="M0 8H85V83H0Z" fill="#ffb655" />
          <path d="M32 8L63-5H82L51 8V35L42 30L32 35" fill="#fff1c5" />
          <rect x="11" y="56" width="29" height="16" rx="2" fill="#fff9eb" />
          <path d="M16 62H35M16 66H29" stroke="#9c642b" strokeWidth="2" />
        </g>
      </g>
    </svg>
  )
}
