import { Outlet } from "react-router-dom";
import Navbar from "./Navbar.jsx";

// Shared page frame: header, the current page, footer.
export default function Layout() {
  return (
    <>
      <a className="sr-only" href="#main">Skip to content</a>
      <Navbar />
      <main id="main" className="page">
        <div className="container">
          <Outlet />
        </div>
      </main>
      <footer className="site-footer">
        <div className="container">
          <span>LocalLens: local experiences in Baku</span>
          <span>CSCI 3509 · Team 10 · ADA University</span>
        </div>
      </footer>
    </>
  );
}