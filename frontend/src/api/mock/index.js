// Registers every mock route, then exposes the request handler.
import "./routes/admin.js";
import "./routes/ai.js";
import "./routes/auth.js";
import "./routes/bookings.js";
import "./routes/experiences.js";
import "./routes/host.js";

export { mockRequest } from "./server.js";
export { resetDb } from "./db.js";