export function HeroArt() {
  return (
    <svg viewBox="0 0 600 490" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="glass" x1=".93" y1=".94" x2=".13" y2=".12">
          <stop stopColor="#8db8ff" stopOpacity=".7"/>
          <stop offset=".47" stopColor="#dfefff" stopOpacity=".66"/>
          <stop offset=".92" stopColor="#fff" stopOpacity=".95"/>
        </linearGradient>
        <linearGradient id="edge" x2=".66" y2=".94">
          <stop stopColor="white"/>
          <stop offset=".3" stopColor="#8dabe4"/>
          <stop offset=".7" stopColor="white"/>
          <stop offset="1" stopColor="#7aacf8"/>
        </linearGradient>
        <linearGradient id="blue" x1=".9" y1=".8" x2=".05" y2=".2">
          <stop stopColor="#062880"/>
          <stop offset=".17" stopColor="#1445d9"/>
          <stop offset=".32" stopColor="#5f9fff"/>
          <stop offset=".47" stopColor="#e7ffff"/>
          <stop offset=".53" stopColor="#83d0ff"/>
          <stop offset=".78" stopColor="#3c82ff"/>
          <stop offset="1" stopColor="#1241c4"/>
        </linearGradient>
        <linearGradient id="rim" x1=".17" y1=".96" x2=".73" y2=".02">
          <stop stopColor="#0734a7"/>
          <stop offset=".15" stopColor="#86beff"/>
          <stop offset=".35" stopColor="#1379f9"/>
          <stop offset=".53" stopColor="#daeaff"/>
          <stop offset=".8" stopColor="#1766f5"/>
          <stop offset=".96" stopColor="#003eb6"/>
          <stop offset="1" stopColor="#79c2ff"/>
        </linearGradient>
        <radialGradient id="light" cx=".35" cy=".27" r=".86">
          <stop stopColor="#fff" stopOpacity=".9"/>
          <stop offset=".48" stopColor="#bde3ff" stopOpacity=".45"/>
          <stop offset=".86" stopColor="#6ca4ee" stopOpacity=".61"/>
          <stop offset="1" stopColor="#1743ad" stopOpacity=".81"/>
        </radialGradient>
        <linearGradient id="tick" x1=".06" y1=".05" x2=".36" y2="1">
          <stop stopColor="#65d7ff"/>
          <stop offset=".27" stopColor="#1570ff"/>
          <stop offset=".7" stopColor="#0043de"/>
          <stop offset="1" stopColor="#0d2c91"/>
        </linearGradient>
        <filter id="shadow" x="-35%" y="-35%" width="180%" height="190%">
          <feDropShadow dx="8" dy="20" stdDeviation="14" floodColor="#144791" floodOpacity=".23"/>
        </filter>
        <filter id="small" x="-50%" y="-50%" width="200%" height="220%">
          <feDropShadow dx="2" dy="7" stdDeviation="4" floodColor="#093b9f" floodOpacity=".3"/>
        </filter>
        <g id="paper">
          <rect width="255" height="328" rx="27" fill="url(#glass)" stroke="url(#edge)" strokeWidth="4"/>
          <path d="M8 289V29Q8 8 29 8H225" fill="none" stroke="white" strokeOpacity=".8" strokeWidth="3"/>
          <rect x="29" y="32" width="57" height="57" rx="15" fill="#6fa7fa"/>
          <circle cx="57" cy="51" r="10" fill="#eff8ff"/>
          <path d="M39 76q1-14 18-14t18 14Z" fill="#eff8ff"/>
          <g strokeLinecap="round" stroke="#7199d6" opacity=".66">
            <path d="M109 48h91" strokeWidth="12"/>
            <path d="M109 70h55" strokeWidth="9"/>
            <path d="M38 128h174M38 160h144M38 192h173M38 224h123" strokeWidth="10"/>
          </g>
          <rect x="30" y="264" width="97" height="33" rx="16.5" fill="#f1f9ff" stroke="#c7d9f3"/>
          <path d="M47 280h59" stroke="#4583df" strokeLinecap="round" strokeWidth="6"/>
        </g>
      </defs>
      <ellipse cx="341" cy="416" rx="195" ry="25" fill="#5685ca" opacity=".2" className="glow"/>
      <g filter="url(#shadow)">
        <use href="#paper" transform="translate(30 137) rotate(-17) scale(.86)" opacity=".76"/>
        <use href="#paper" transform="translate(340 48) rotate(15) scale(.94)" opacity=".85"/>
        <use href="#paper" transform="translate(129 60) rotate(-7) scale(1.07)"/>
      </g>
      <g className="lens" filter="url(#shadow)">
        <g transform="translate(370 303) rotate(-46)">
          <rect x="-19" y="0" width="38" height="78" rx="10" fill="url(#blue)"/>
          <rect x="-30" y="48" width="60" height="197" rx="27" fill="url(#blue)" stroke="#134bbb" strokeWidth="3"/>
          <path d="M-15 68v154" stroke="#d9ffff" strokeLinecap="round" strokeWidth="5" opacity=".8"/>
          <path d="M22 72v148" stroke="#0538c9" strokeLinecap="round" strokeWidth="6" opacity=".8"/>
          <ellipse cy="228" rx="26" ry="16" fill="url(#rim)" stroke="#1140bd" strokeWidth="3"/>
          <ellipse cy="228" rx="19" ry="10" fill="#08329b" opacity=".7"/>
        </g>
        <circle cx="291" cy="226" r="150" fill="url(#light)" stroke="#2558ca" strokeWidth="15"/>
        <circle cx="291" cy="220" r="148" fill="none" stroke="url(#rim)" strokeWidth="21"/>
        <circle cx="291" cy="220" r="155" fill="none" stroke="#e8fcff" strokeWidth="2.8"/>
        <circle cx="291" cy="220" r="140" fill="none" stroke="#174ab7" strokeWidth="3"/>
        <circle cx="291" cy="221" r="134" fill="none" stroke="#fff" strokeOpacity=".87" strokeWidth="4"/>
        <path d="M166 202A128 128 0 0 1 309 96Q186 141 166 202" fill="#fff" opacity=".95"/>
        <g filter="url(#small)">
          <path d="m219 225 49 49 92-108" fill="none" stroke="#0039ac" strokeLinejoin="round" strokeLinecap="round" strokeWidth="33"/>
          <path d="m219 220 49 49 92-108" fill="none" stroke="url(#tick)" strokeLinejoin="round" strokeLinecap="round" strokeWidth="29"/>
          <path d="m216 213 52 48 88-108" fill="none" stroke="#91dfff" strokeOpacity=".8" strokeLinejoin="round" strokeLinecap="round" strokeWidth="3"/>
        </g>
        <path d="M329 342a126 126 0 0 0 86-101" stroke="white" strokeLinecap="round" strokeWidth="5" fill="none"/>
      </g>
    </svg>
  );
}
