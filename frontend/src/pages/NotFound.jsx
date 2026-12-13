import { Link } from "react-router-dom";

export default function NotFound({ message = "We could not find that page." }) {
  return (
    <div className="state">
      <h1>Not found</h1>
      <p>{message}</p>
      <Link className="btn" to="/experiences">Browse experiences</Link>
    </div>
  );
}