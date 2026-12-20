const P: Record<string, string> = {
  home: "M12 3 2 11h3v9h5v-6h4v6h5v-9h3z",
  search: "M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12z",
  compass: "M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm4 4-2.5 5.5L8 16l2.5-5.5z",
  board: "M4 3h7v8H4zm9 0h7v5h-7zM4 13h7v8H4zm9-3h7v11h-7z",
  user: "M12 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 12c5 0 9 2.2 9 5v3H3v-3c0-2.8 4-5 9-5z",
  plus: "M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z",
  x: "m5.6 4.2 6.4 6.4 6.4-6.4 1.4 1.4-6.4 6.4 6.4 6.4-1.4 1.4-6.4-6.4-6.4 6.4-1.4-1.4 6.4-6.4-6.4-6.4z",
  heart: "M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z",
  check: "m9 16.2-4.2-4.2-1.4 1.4L9 19 21 7l-1.4-1.4z",
  flag: "M5 2h2v1h12l-2 5 2 5H7v9H5z",
  back: "M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z",
  tools: "M22 19.6 12.6 10.2a6 6 0 0 0-7.8-7.6l4 4-2.2 2.2-4-4a6 6 0 0 0 7.6 7.8l9.4 9.4z",
  journey: "M5 3h2v18H5zm4 1h11l-2 4 2 4H9z",
};
export default function Icon({ name, size = 24 }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d={P[name] ?? P.plus} />
    </svg>
  );
}
