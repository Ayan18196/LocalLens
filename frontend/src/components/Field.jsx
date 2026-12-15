import { useId } from "react";

// Label + input + hint + error message, wired up for screen readers.
export default function Field({ label, error, hint, as = "input", children, ...inputProps }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const Tag = as;
  return (
    <div className={`field${error ? " has-error" : ""}`}>
      <label htmlFor={id}>{label}</label>
      <Tag
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        {...inputProps}
      >
        {children}
      </Tag>
      {hint && <span id={hintId} className="hint">{hint}</span>}
      {error && <span id={errorId} className="error-text">{error}</span>}
    </div>
  );
}