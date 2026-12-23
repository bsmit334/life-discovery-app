import Link from "next/link";

// Some Wikimedia pages have licence wording where the photographer's name should be.
const NOT_A_NAME = /^You may select the license[^·]*?(?= ·)/i;

/** Who a photo came from, on the photo itself. Photos from a business's or venue's own site also get a
 * one-tap way for the owner to have them taken down. Wikimedia photos are free to use, so they only need the credit. */
export default function PhotoCredit({ label, url, page }: { label: string; url: string; page: string }) {
  const free = /(^|\.)wikimedia\.org$/.test(hostOf(url));
  return (
    <span className="photo-credit">
      <a href={url} target="_blank" rel="noopener noreferrer">Photo: {label.replace(NOT_A_NAME, "Wikimedia Commons contributor")}</a>
      {!free && <Link href={`/contact?about=listing&page=${encodeURIComponent(page)}`}>Request removal</Link>}
    </span>
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
