import { useState } from "react";
import { CATEGORIES, LANGUAGES } from "../utils/format.js";
import Field from "./Field.jsx";
import { ErrorMessage } from "./Status.jsx";

const EMPTY = {
  title: "", description: "", category: "food", location: "", meetingPoint: "",
  price: "", durationMinutes: "", language: "English", imageUrl: "",
};

export function validateExperienceForm(f) {
  const e = {};
  if (f.title.trim().length < 3) e.title = "Use at least 3 characters.";
  else if (f.title.trim().length > 150) e.title = "Use at most 150 characters.";
  if (f.description.trim().length < 10) e.description = "Describe the experience in at least 10 characters.";
  if (!f.location.trim()) e.location = "Enter the area, e.g. Icherisheher.";
  if (!f.meetingPoint.trim()) e.meetingPoint = "Tell guests exactly where to meet.";
  if (f.price === "" || !(Number(f.price) >= 0)) e.price = "Enter a price of 0 or more.";
  const d = Number(f.durationMinutes);
  if (!Number.isInteger(d) || d <= 0) e.durationMinutes = "Enter the length in whole minutes.";
  if (f.imageUrl.trim() && !/^https?:\/\//.test(f.imageUrl.trim())) e.imageUrl = "Use a link starting with https://";
  return e;
}


const BACKEND_FIELDS = { meeting_point: "meetingPoint", duration_minutes: "durationMinutes", image_url: "imageUrl" };
function formErrors(err) {
  const out = {};
  for (const [field, message] of Object.entries(err.fieldErrors?.() || {})) out[BACKEND_FIELDS[field] || field] = message;
  return out;
}


export default function ExperienceForm({ initial, onSubmit, onCancel, submitLabel = "Save listing" }) {
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...(initial && {
      ...initial,
      price: String(initial.price ?? ""),
      durationMinutes: String(initial.durationMinutes ?? ""),
      imageUrl: initial.imageUrl || "",
    }),
  }));
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const next = validateExperienceForm(form);
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setApiError(null);
    try {
      await onSubmit(form);
    } catch (err) {
      setApiError(err);
      setErrors(formErrors(err));
      setBusy(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <ErrorMessage error={apiError} />
      <Field label="Title" value={form.title} onChange={set("title")} error={errors.title} maxLength={150} />
      <Field label="Description" as="textarea" value={form.description} onChange={set("description")} error={errors.description} />
      <div className="form-grid">
        <Field label="Category" as="select" value={form.category} onChange={set("category")} error={errors.category}>
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Field>
        <Field label="Language" as="select" value={form.language} onChange={set("language")} error={errors.language}>
          {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
        </Field>
        <Field label="Price per person (AZN)" type="number" min="0" step="0.01" value={form.price} onChange={set("price")} error={errors.price} />
        <Field label="Duration (minutes)" type="number" min="1" step="1" value={form.durationMinutes} onChange={set("durationMinutes")} error={errors.durationMinutes} />
      </div>
      <div className="form-grid">
        <Field label="Area" value={form.location} onChange={set("location")} error={errors.location} placeholder="e.g. Icherisheher" />
        <Field label="Meeting point" value={form.meetingPoint} onChange={set("meetingPoint")} error={errors.meetingPoint} placeholder="e.g. Maiden Tower entrance" />
      </div>
      <Field label="Image link (optional)" type="url" value={form.imageUrl} onChange={set("imageUrl")} error={errors.imageUrl} placeholder="https://…" hint="Leave empty to use a coloured category image." />
      <div className="row">
        <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
        {onCancel && <button className="btn btn-ghost" type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}