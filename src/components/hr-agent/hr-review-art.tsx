export function HrReviewArt({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 294 187" className={className} aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" fill="none">
    <defs>
      <linearGradient id="hr-review-page" x1="0" y1=".18" x2="1" y2="1"><stop stopColor="var(--paperA)"/><stop offset="1" stopColor="var(--paperB)"/></linearGradient>
      <linearGradient id="hr-review-lens" x1="0" y1="0" x2=".8" y2="1"><stop stopColor="#fff" stopOpacity=".95"/><stop offset=".77" stopColor="#c1f3e5" stopOpacity=".9"/><stop offset="1" stopColor="#7bdbd1"/></linearGradient>
      <linearGradient id="hr-review-accent" x1="0" y1="1" x2=".88" y2=".14"><stop stopColor="#2136ca"/><stop offset=".57" stopColor="#356ffc"/><stop offset="1" stopColor="#87b8ff"/></linearGradient>
      <linearGradient id="hr-review-line" x1="0" y1=".15" x2="1" y2=".9"><stop stopColor="#85c8fb"/><stop offset="1" stopColor="#4868e9"/></linearGradient>
      <filter id="hr-review-drop" x="-50%" width="200%" y="-50%" height="220%" colorInterpolationFilters="sRGB"><feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#2347ac" floodOpacity=".16"/></filter>
    </defs>
    <g stroke="var(--orbit)" strokeLinecap="round">
    <path d="M19 118c-13-17 13-40 58-59M228 35c32-2 53 3 55 16 2 18-29 39-66 55M115 139c-32 9-77 11-88-3" strokeDasharray="4 6" strokeWidth="1.4"/>
    <circle cx="56" cy="124" r="4" fill="var(--paperA)" strokeWidth="2"/><circle cx="239" cy="48" r="3.5" fill="var(--paperA)" strokeWidth="2"/>
    </g>
    <g transform="translate(107 34) rotate(-14 49 61)" filter="url(#hr-review-drop)">
    <rect width="95" height="115" x="-17" y="-7" rx="12" fill="url(#hr-review-accent)"/><rect width="92" height="112" x="-15.5" y="-5.5" rx="11" stroke="#fff" stroke-opacity=".3"/>
    <path d="M0 10h42M0 25h38M0 41h41M0 55h36M0 70h30M0 85h20" stroke="#fff" opacity=".72" strokeLinecap="round" strokeWidth="5"/>
    </g>
    <g transform="translate(127 29) rotate(10 45 51)" filter="url(#hr-review-drop)">
    <rect width="91" height="113" rx="12" fill="url(#hr-review-page)" stroke="var(--pageEdge)" strokeWidth="1.3"/>
    <rect x="12" y="13" width="26" height="26" rx="7.5" fill="var(--avatar)"/>
    <circle cx="25" cy="22" r="4.5" fill="#648bf4"/><path d="M17 33q0-6 8-6t8 6" fill="#648bf4"/>
    <g strokeLinecap="round"><path d="M48 21h26" stroke="var(--paperInk)" strokeWidth="5"/><path d="M48 30h16M16 53h57M16 65h42M16 77h57M16 89h48" stroke="var(--paperLine)" strokeWidth="4.5"/></g></g>
    <g transform="rotate(-7 177 118)" filter="url(#hr-review-drop)">
    <path d="M199 136l23 27" stroke="#192f77" strokeWidth="12" strokeLinecap="round"/><path d="M199 134l23 27" stroke="url(#hr-review-accent)" strokeWidth="10" strokeLinecap="round"/>
    <circle cx="179" cy="112" r="35" fill="#1e3397"/><circle cx="179" cy="110" r="35" fill="url(#hr-review-accent)"/><circle cx="179" cy="110" r="28" fill="url(#hr-review-lens)" stroke="#f6fbff" strokeWidth="2"/><path d="M160 109c0-8 7-16 13-17" stroke="#fff" strokeWidth="3.4" strokeLinecap="round"/>
    <path d="M166 111l8 8 17-17" stroke="#008369" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/></g>
    <path d="M66 22c1 10 4 13 13 14-9 1-12 5-13 14-1-9-4-13-13-14 9-1 12-4 13-14Z" fill="url(#hr-review-line)"/>
    <path d="M245 92c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9Z" fill="#38b397"/>
    <circle cx="45" cy="58" r="2.8" fill="#33bc9a"/><circle cx="107" cy="163" r="3.2" fill="#7b9eff"/>
    </svg>
  );
}
