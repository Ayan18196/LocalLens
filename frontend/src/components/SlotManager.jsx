import { useState } from "react";
import { createSlot, deleteSlot, updateSlot } from "../api/host.js";
import { formatDateTime, isoToLocalInput, localInputToIso } from "../utils/format.js";
import Field from "./Field.jsx";
import { ErrorMessage } from "./Status.jsx";

export function validateSlotForm(f, now = new Date()) {
  const e = {};
  if (!f.start) e.startTime = "Choose a start time.";
  if (!f.end) e.endTime = "Choose an end time.";
  if (f.start && f.end && new Date(localInputToIso(f.end)) <= new Date(localInputToIso(f.start))) e.endTime = "End must be after start.";
  if (f.start && new Date(localInputToIso(f.start)) <= now) e.startTime = "Start must be in the future.";
  const c = Number(f.capacity);
  if (!Number.isInteger(c) || c <= 0) e.capacity = "Enter at least 1 place.";
  return e;
}


export default function SlotManager({ experience, onChanged }) {
  const [editing, setEditing] = useState(null); 
  const [error, setError] = useState(null);
  const slots = experience.slots || [];
  const now = new Date();

  async function remove(slot) {
    setError(null);
    try { await deleteSlot(slot.id); onChanged("Time removed."); } catch (err) { setError(err); }
  }

  return (
    <div className="slot-manager">
      <ErrorMessage error={error} />
      {slots.length === 0 && <p className="small muted">No times yet. Add the first one so guests can book.</p>}
      {slots.length > 0 && (
        <table className="table table-compact">
          <thead><tr><th>Start (Baku)</th><th>End</th><th>Booked</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {slots.map((s) => {
              const booked = s.capacity - s.remainingPlaces;
              const past = new Date(s.startTime) <= now;
              return (
                <tr key={s.id} className={past ? "is-past" : ""}>
                  <td data-label="Start">{formatDateTime(s.startTime)}</td>
                  <td data-label="End">{formatDateTime(s.endTime)}</td>
                  <td data-label="Booked">{booked} / {s.capacity}</td>
                  <td className="actions">
                    {!past && (
                      <>
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditing(s)}>Edit</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => remove(s)} disabled={booked > 0} title={booked > 0 ? "Times with bookings cannot be removed" : undefined}>Remove</button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {editing ? (
        <SlotForm
          experience={experience}
          slot={editing === "new" ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={(msg) => { setEditing(null); onChanged(msg); }}
        />
      ) : (
        <button className="btn btn-secondary btn-sm" onClick={() => setEditing("new")}>+ Add a time</button>
      )}
    </div>
  );
}

function SlotForm({ experience, slot, onCancel, onSaved }) {
  const [form, setForm] = useState(() => ({
    start: slot ? isoToLocalInput(slot.startTime) : "",
    end: slot ? isoToLocalInput(slot.endTime) : "",
    capacity: slot ? String(slot.capacity) : "8",
  }));
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [busy, setBusy] = useState(false);

  
  function setStart(e) {
    const start = e.target.value;
    setForm((f) => {
      let end = f.end;
      if (start && experience.durationMinutes && (!f.end || !slot)) {
        const endIso = new Date(new Date(localInputToIso(start)).getTime() + experience.durationMinutes * 60000).toISOString();
        end = isoToLocalInput(endIso);
      }
      return { ...f, start, end };
    });
  }

  async function submit(e) {
    e.preventDefault();
    const next = validateSlotForm(form);
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setApiError(null);
    const body = { startTime: localInputToIso(form.start), endTime: localInputToIso(form.end), capacity: Number(form.capacity) };
    try {
      if (slot) await updateSlot(slot.id, body);
      else await createSlot(experience.id, body);
      onSaved(slot ? "Time updated." : "Time added.");
    } catch (err) {
      setApiError(err);
      const fields = err.fieldErrors?.() || {};
      setErrors({ startTime: fields.start_time, endTime: fields.end_time, capacity: fields.capacity });
      setBusy(false);
    }
  }

  return (
    <form className="form card slot-form" onSubmit={submit} noValidate>
      <strong>{slot ? "Edit time" : "Add a time"}</strong>
      <ErrorMessage error={apiError} />
      <div className="form-grid">
        <Field label="Start (Baku time)" type="datetime-local" value={form.start} onChange={setStart} error={errors.startTime} />
        <Field label="End" type="datetime-local" value={form.end} onChange={(e) => setForm((f) => ({ ...f, end: e.target.value }))} error={errors.endTime} />
        <Field label="Places" type="number" min="1" step="1" value={form.capacity} onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))} error={errors.capacity} />
      </div>
      <div className="row">
        <button className="btn btn-sm" type="submit" disabled={busy}>{busy ? "Saving…" : "Save time"}</button>
        <button className="btn btn-ghost btn-sm" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}