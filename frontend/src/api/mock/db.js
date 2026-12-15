import { bakuDateKey } from "../../utils/format.js";

const STORAGE_KEY = "locallens.mockDb.v1";
export const DEMO_PASSWORD = "baku-demo-password";
const TEAM_DEMO_ACCOUNTS = {
  1: {
    name: "Nabati", email: "nabati@locallens.az", password: "nabati123",
    previousName: "Admin", previousEmail: "admin@locallens.az",
  },
  2: {
    name: "Ayan", email: "ayan@locallens.az", password: "ayan123",
    previousName: "Rashad Aliyev", previousEmail: "rashad@locallens.az",
  },
  5: {
    name: "Fatima", email: "fatima@locallens.az", password: "fatima123",
    previousName: "Demo Customer", previousEmail: "customer@locallens.az",
  },
};

function bakuIso(dayOffset, hhmm, now) {
  const day = bakuDateKey(new Date(now.getTime() + dayOffset * 86400000).toISOString());
  return `${day}T${hhmm}:00+04:00`;
}

function addMinutes(iso, minutes) {
  return new Date(new Date(iso).getTime() + minutes * 60000).toISOString();
}

export function seedDb(now = new Date()) {
  const created = now.toISOString();
  const user = (id, name, email, role, approval_status, password = DEMO_PASSWORD) => ({
    id, name, email, role, approval_status, password_hash: `mock:${password}`, created_at: created,
  });
  const teamUser = (id, role) => {
    const { name, email, password } = TEAM_DEMO_ACCOUNTS[id];
    return user(id, name, email, role, "approved", password);
  };
  const users = [
    teamUser(1, "admin"),
    teamUser(2, "host"),
    user(3, "Nigar Mammadova", "nigar@locallens.az", "host", "approved"),
    user(4, "Elvin Guliyev", "elvin@locallens.az", "host", "pending"),
    teamUser(5, "customer"),
    user(6, "Aysel Karimova", "aysel@locallens.az", "customer", "approved"),
  ];

  const exp = (id, host_id, title, category, location, meeting_point, duration_minutes, price, language, approval_status, description) => ({
    id, host_id, title, description, category, location, meeting_point, duration_minutes, price: price.toFixed(2),
    language, image_url: null, approval_status, created_at: created,
  });
  const experiences = [
    exp(1, 2, "Old City Walking Tour", "walking", "Icherisheher", "Maiden Tower entrance", 120, 25, "English", "approved",
      "Walk the narrow lanes of Icherisheher with a local guide. Visit caravanserais, hidden courtyards and the Palace of the Shirvanshahs, and hear the stories behind them."),
    exp(2, 3, "Dolma and Qutab Cooking Class", "food", "Yasamal", "Nizami metro station, exit 1", 180, 60, "English", "approved",
      "Cook three classic Azerbaijani dishes in a family kitchen: grape-leaf dolma, herb qutab and saffron plov. You eat everything you make, with tea and jam."),
    exp(3, 2, "Carpet Weaving Workshop", "workshop", "Seaside Boulevard", "Azerbaijan Carpet Museum, main door", 150, 45, "Azerbaijani", "approved",
      "Learn how Azerbaijani carpets are designed and knotted, then weave a small piece on a hand loom to take home."),
    exp(4, 3, "Mugham Evening", "culture", "Icherisheher", "Mugham Club courtyard", 90, 35, "English", "approved",
      "An intimate evening of live mugham music with a short introduction to the instruments, the modes and their history."),
    exp(5, 2, "Baku Street Food Crawl", "food", "City centre", "Fountain Square, by the fountain", 150, 40, "Russian", "approved",
      "Taste lavash rolls, kutabs, pakhlava and local cheeses at five favourite spots between Fountain Square and Nizami Street."),
    exp(6, 3, "Boulevard Sunset Walk", "walking", "Seaside Boulevard", "Baku Eye ticket office", 90, 15, "English", "approved",
      "An easy evening walk along the Caspian with views of the Flame Towers lighting up after sunset."),
    exp(7, 2, "Pottery Workshop", "workshop", "Narimanov", "Ganjlik Mall, main entrance", 120, 50, "English", "pending",
      "Shape and glaze your own bowl using traditional techniques."),
    exp(8, 4, "Ateshgah Fire Temple Trip", "culture", "Surakhani", "Koroglu metro station", 240, 55, "English", "approved",
      "A half-day trip to the Ateshgah fire temple. (Hidden until the host account is approved.)"),
  ];

  const time_slots = [];
  let slotId = 1;
  const addSlot = (experience_id, dayOffset, hhmm, capacity) => {
    const e = experiences.find((x) => x.id === experience_id);
    const start_time = bakuIso(dayOffset, hhmm, now);
    const slot = { id: slotId++, experience_id, start_time, end_time: addMinutes(start_time, e.duration_minutes), capacity, remaining_places: capacity };
    time_slots.push(slot);
    return slot;
  };
  const plan = { 1: ["10:00", 8], 2: ["12:00", 6], 3: ["11:00", 5], 4: ["19:00", 12], 5: ["16:00", 8], 6: ["18:00", 15], 7: ["15:00", 6], 8: ["09:00", 10] };
  for (const [id, [hhmm, cap]] of Object.entries(plan)) {
    for (const offset of [1, 3, 6, 9, 13]) addSlot(Number(id), offset + (Number(id) % 2), hhmm, cap);
  }

  const past1 = addSlot(1, -3, "10:00", 8);
  const past2 = addSlot(2, -5, "12:00", 6);
  
  const almostFull = addSlot(4, 2, "21:00", 2);
  const full = addSlot(6, 4, "20:00", 1);

  const bookings = [];
  let bookingId = 1;
  const book = (customer_id, slot, status = "confirmed") => {
    bookings.push({ id: bookingId++, customer_id, slot_id: slot.id, status, created_at: created });
    if (status === "confirmed") slot.remaining_places -= 1;
  };
  const upcoming2 = time_slots.find((s) => s.experience_id === 2 && new Date(s.start_time) > now);
  book(5, past1);
  book(5, upcoming2);
  book(6, past1);
  book(6, past2);
  book(6, almostFull);
  book(6, full);

  const reviews = [
    { id: 1, booking_id: 3, rating: 5, comment: "Our guide knew every corner of the Old City. Highly recommended!", created_at: created },
    { id: 2, booking_id: 4, rating: 4, comment: "Delicious food and a very warm host.", created_at: created },
  ];

  return { users, experiences, time_slots, bookings, reviews, itineraries: [] };
}

let db = null;

export function getDb() {
  if (db) return db;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      db = JSON.parse(saved);
      let changed = false;
      for (const user of db?.users ?? []) {
        const account = TEAM_DEMO_ACCOUNTS[user.id];
        if (!account) continue;
        if (user.name === account.previousName) {
          user.name = account.name;
          changed = true;
        }
        if (user.email === account.previousEmail) {
          user.email = account.email;
          changed = true;
        }
        const previousAdminPassword = user.id === 1 && user.password_hash === "mock:admin123";
        if (user.password_hash === `mock:${DEMO_PASSWORD}` || previousAdminPassword) {
          user.password_hash = `mock:${account.password}`;
          changed = true;
        }
      }
      if (changed) saveDb();
    }
  } catch { db = null; }
  if (!db) { db = seedDb(); saveDb(); }
  return db;
}

export function saveDb() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(db)); } catch { /* ignore */ }
}


export function resetDb(now) {
  db = seedDb(now);
  saveDb();
  return db;
}

export function nextId(rows) {
  return rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
}