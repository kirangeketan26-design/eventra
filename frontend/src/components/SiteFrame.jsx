import { PageTransition } from "./InteractionMotion";
import { useState, useEffect } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Heart, UserRound, Menu, X, ArrowUpRight } from "lucide-react";
import { useAccount } from "../context/Account";
import { useSaved } from "./Catalogue";
import { motion, AnimatePresence } from "framer-motion";

export const support = import.meta.env.VITE_SUPPORT_EMAIL;

export function Wordmark() {
  return (
    <Link className="wordmark" to="/" aria-label="ÉVENTRA home">
      <img src="/mark.svg" alt="" />
      ÉVENTRA
    </Link>
  );
}
function MenuLinks() {
  const { user } = useAccount();
  return (
    <>
      <NavLink to="/">Home</NavLink>
      <NavLink to="/events">Explore events</NavLink>
      <NavLink to="/about">About</NavLink>
      <NavLink to="/contact">Contact</NavLink>
      {user && <NavLink to="/bookings">My bookings</NavLink>}
      {user?.role === "Admin" && <NavLink to="/admin">Admin</NavLink>}
    </>
  );
}
export default function SiteFrame({ children }) {
  const { user } = useAccount();
  const { ids } = useSaved();
  const [open, toggle] = useState(false);
  const location = useLocation();
  useEffect(() => {
    toggle(false);
  }, [location]);
  useEffect(() => {
    const exit = (e) => {
      if (e.key === "Escape") toggle(false);
    };
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, []);
  return (
    <div className={"site" + (location.pathname === "/" ? " home" : "")}>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header className="topbar">
        <div className="wrap top-row">
          <Wordmark />
          <nav className="wide-links" aria-label="Main">
            <MenuLinks />
          </nav>
          <div className="top-actions">
            <Link to="/saved" aria-label="Saved events" className="saved-link">
              <Heart />
              {ids.length > 0 && <i />}
            </Link>
            <Link
              to={user ? "/dashboard" : "/login"}
              state={{ from: location.pathname + location.search }}
              className="profile-link"
            >
              <UserRound />
              <span>{user ? "Dashboard" : "Sign in"}</span>
            </Link>
            <button
              className="menu-btn"
              aria-expanded={open}
              aria-label="Menu"
              onClick={() => toggle(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <AnimatePresence>
          {open && (
            <motion.nav
              aria-label="Mobile"
              className="small-nav"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              onClick={() => toggle(false)}
            >
              <MenuLinks />
              <NavLink to="/saved">Saved events</NavLink>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      <PageTransition>
        <main id="main">{children}</main>
      </PageTransition>
      <footer className="site-footer">
        <div className="wrap">
          <div className="foot-row">
            <Wordmark />
            <div className="foot-links">
              <MenuLinks />
              <Link to="/saved">Saved events</Link>
            </div>
          </div>
          <div className="foot-row">
            <span>© {new Date().getFullYear()} ÉVENTRA</span>
            {support ? (
              <a href={"mailto:" + support}>
                {support}
                <ArrowUpRight />
              </a>
            ) : (
              <Link to="/contact">
                Contact support <ArrowUpRight />
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
