import Icon from "./Icon";

/** Read-only stars, filled to the nearest half. */
export default function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="stars" aria-label={`${value} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = value >= n ? 100 : value >= n - 0.5 ? 50 : 0;
        return (
          <span key={n} className="star" style={{ width: size, height: size }}>
            <Icon name="star" size={size} />
            {fill > 0 && <span className="star-fill" style={{ width: `${fill}%` }}><Icon name="star" size={size} /></span>}
          </span>
        );
      })}
    </span>
  );
}

/** "4.6 (12)" with stars, for cards and headers. Nothing when nobody has rated it. */
export function RatingBadge({ avg, count, size = 14 }: { avg: number; count: number; size?: number }) {
  if (!count) return null;
  return (
    <span className="rating-badge">
      <Stars value={avg} size={size} />
      <b>{avg.toFixed(1)}</b>
      <span className="muted">({count})</span>
    </span>
  );
}
