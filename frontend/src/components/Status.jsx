// Shared loading, error and empty states.
export function Loading({ label = "Loading…" }) {
  return (
    <div className="state" role="status">
      <div className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function ErrorMessage({ error, onRetry }) {
  if (!error) return null;
  const details = error.details?.filter((d) => d.message) || [];
  return (
    <div className="alert alert-error" role="alert">
      <strong>{error.message || "Something went wrong."}</strong>
      {details.length > 0 && (
        <ul>
          {details.map((d, i) => (
            <li key={i}>{d.field ? `${d.field}: ` : ""}{d.message}</li>
          ))}
        </ul>
      )}
      {onRetry && (
        <div style={{ marginTop: "0.5rem" }}>
          <button className="btn btn-sm btn-ghost" onClick={onRetry}>Try again</button>
        </div>
      )}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="state">
      <h3>{title}</h3>
      {children}
    </div>
  );
}