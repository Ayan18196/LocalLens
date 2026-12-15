import { useEffect, useRef } from "react";

// A simple modal (instead of window.confirm, which blocks the page).
export default function Dialog({ title, children, onClose, actions }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabIndex={-1} ref={ref}>
        <h2 id="dialog-title">{title}</h2>
        <div className="stack">{children}</div>
        {actions && <div className="row" style={{ marginTop: "1.25rem", justifyContent: "flex-end" }}>{actions}</div>}
      </div>
    </div>
  );
}