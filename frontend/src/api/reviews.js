import { api } from "./client.js";
import { normalizeReview } from "./normalize.js";


export async function createReview({ bookingId, rating, comment }) {
  const json = await api("/reviews", {
    method: "POST",
    body: { booking_id: Number(bookingId), rating: Number(rating), comment: comment.trim() || null },
  });
  return normalizeReview(json.data);
}