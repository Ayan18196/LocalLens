import { useEffect, useState } from "react";
import { CATEGORIES, LANGUAGES } from "../utils/format.js";

const EMPTY = { category: "", date: "", maxPrice: "", language: "" };


export default function FilterBar({ value, onApply }) {
  const [draft, setDraft] = useState({ ...EMPTY, ...value });

  useEffect(() => setDraft({ ...EMPTY, ...value }), [value.category, value.date, value.maxPrice, value.language]);

  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  const hasFilters = Object.values(value).some(Boolean);

  return (
    <form
      className="filter-bar card"
      onSubmit={(e) => { e.preventDefault(); onApply(draft); }}
      aria-label="Filter experiences"
    >
      <div className="field">
        <label htmlFor="f-category">Category</label>
        <select id="f-category" value={draft.category} onChange={set("category")}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="f-date">Date</label>
        <input id="f-date" type="date" value={draft.date} onChange={set("date")} />
      </div>
      <div className="field">
        <label htmlFor="f-price">Max price (AZN)</label>
        <input id="f-price" type="number" min="0" step="1" inputMode="numeric" placeholder="Any" value={draft.maxPrice} onChange={set("maxPrice")} />
      </div>
      <div className="field">
        <label htmlFor="f-language">Language</label>
        <select id="f-language" value={draft.language} onChange={set("language")}>
          <option value="">Any language</option>
          {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>
      <div className="filter-actions">
        <button className="btn" type="submit">Apply</button>
        {hasFilters && (
          <button className="btn btn-ghost" type="button" onClick={() => { setDraft(EMPTY); onApply(EMPTY); }}>
            Clear
          </button>
        )}
      </div>
    </form>
  );
}