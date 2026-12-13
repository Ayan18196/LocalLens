// Read-only star rating (1-5).
export default function Stars({ value, count }) {
  if (!value) return <span className="muted small">No reviews yet</span>;
  const rounded = Math.round(value);
  return (
    <span className="stars" aria-label={`Rated ${value} out of 5`}>
      <span aria-hidden="true">{"★".repeat(rounded)}{"☆".repeat(5 - rounded)}</span>{" "}
      <span className="small muted">{Number(value).toFixed(1)}{count !== undefined ? ` (${count})` : ""}</span>
    </span>
  );
}