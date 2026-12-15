export function Arrow() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 19 19 5M5 5h14v14" />
    </svg>
  );
}

const glyphs = {
  search: <><circle cx="10.5" cy="10.5" r="5.5" /><path d="m15 15 5 5M8 10.5h5" /></>,
  file: <>
    <path d="M6 20h12a1 1 0 0 0 1-1V8l-5-5H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1z" />
    <path d="M14 3v5h5M8 13h8m-8 3h6" />
  </>,
  english: <path d="M3 5h11M8 3v2M12 5C11 11 8 14 3 16M5 9c1 2 3 4 5 5m2 7 4.5-12L21 21m-7.5-4h6" />,
  practice: <path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16" />,
  track: <><rect x="4" y="6" width="16" height="14" rx="2" /><path d="M8 6V3m8 3V3m-9 9 2 2 4-4m-6 8h9" /></>,
  chat: <path d="M5 17l-2 3v-5a3 3 0 0 1-1-2V7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5zM7 9h10m-10 4h7" />,
  contact: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  privacy: <path d="M12 3l8 3v5c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3zM8 12l3 3 5-6" />,
};

export function Icon({ name }: { name: keyof typeof glyphs | "about" | "terms" }) {
  return (
    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      {glyphs[name === "about" || name === "terms" ? "file" : name]}
    </svg>
  );
}
