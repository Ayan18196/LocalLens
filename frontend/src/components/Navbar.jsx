import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";


function linksFor(user) {
  const links = [
    { to: "/experiences", label: "Experiences" },
    { to: "/planner", label: "AI planner" },
  ];
  if (!user) return links;
  if (user.role === "customer") links.push({ to: "/dashboard", label: "My bookings" });
  if (user.role === "host") links.push({ to: "/host", label: "Host dashboard" });
  if (user.role === "admin") links.push({ to: "/admin", label: "Approvals" }, { to: "/dashboard", label: "All bookings" });
  links.push({ to: "/profile", label: "Profile" });
  return links;
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  
  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="site-header">
      <nav className="container nav" aria-label="Main">
        <Link to="/" className="brand">
          <img src="/favicon.svg" alt="" /> LocalLens
        </Link>
        <button
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="nav-links"
          onClick={() => setOpen((o) => !o)}
        >
          <span aria-hidden="true">☰</span>
          <span className="sr-only">Menu</span>
        </button>
        <ul id="nav-links" className={`nav-links${open ? " open" : ""}`}>
          {linksFor(user).map((link) => (
            <li key={link.to}>
              <NavLink to={link.to}>{link.label}</NavLink>
            </li>
          ))}
          {user ? (
            <>
              <li className="nav-user">{user.name}</li>
              <li>
                <button className="linklike" onClick={() => { logout(); navigate("/"); }}>Log out</button>
              </li>
            </>
          ) : (
            <>
              <li><NavLink to="/login">Log in</NavLink></li>
              <li><Link className="btn btn-sm" to="/register">Sign up</Link></li>
            </>
          )}
        </ul>
      </nav>
    </header>
  );
}