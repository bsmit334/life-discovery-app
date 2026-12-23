import { isDark } from "@/lib/boardTheme";

/** A dark page gives the phone top bar its own colour, so a pale bar never fades over it. Light pages keep the white bar. */
export default function BarTint({ bg }: { bg?: string }) {
  if (!bg || !/^#[0-9a-f]{6}$/i.test(bg) || !isDark(bg)) return null;
  return <style>{`:root { --bar-bg: ${bg}; --bar-ink: #ffffff; --bar-logo: brightness(0) invert(1); }`}</style>;
}
