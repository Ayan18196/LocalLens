import { bakuDateKey, formatDate, formatTime } from "../utils/format.js";

// Lists upcoming time_slots grouped by day. Full slots are shown but disabled.
export default function SlotPicker({ slots, selectedId, onSelect }) {
  if (!slots.length) {
    return <p className="muted">No upcoming dates yet. Check back soon.</p>;
  }

  const days = [];
  for (const slot of slots) {
    const key = bakuDateKey(slot.startTime);
    let day = days.find((d) => d.key === key);
    if (!day) days.push((day = { key, label: formatDate(slot.startTime), slots: [] }));
    day.slots.push(slot);
  }

  return (
    <div className="slot-days" role="radiogroup" aria-label="Choose a date and time">
      {days.map((day) => (
        <div key={day.key} className="slot-day">
          <div className="slot-day-label">{day.label}</div>
          <div className="slot-list">
            {day.slots.map((slot) => {
              const full = slot.remainingPlaces <= 0;
              const selected = slot.id === selectedId;
              return (
                <button
                  key={slot.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={full}
                  className={`slot${selected ? " slot-selected" : ""}`}
                  onClick={() => onSelect(slot)}
                >
                  <strong>{formatTime(slot.startTime)}–{formatTime(slot.endTime)}</strong>
                  <span className="small">
                    {full ? "Full" : `${slot.remainingPlaces} of ${slot.capacity} places left`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}