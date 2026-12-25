import { Promotions } from "../components/BookingExtras";
import { useEffect, useRef, useState, lazy, Suspense } from "react";
import {
  Link,
  NavLink,
  Routes,
  Route,
  useLocation,
  useNavigate,
  Navigate,
} from "react-router-dom";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  CalendarDays,
  Layers3,
  Ticket,
  UsersRound,
  ChartNoAxesCombined,
  Search,
  ArrowUpRight,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  LogOut,
  ChevronRight,
  Plus,
  UserRound,
  Globe,
} from "lucide-react";
import { useAccount } from "../context/Account";
import { errorText } from "../services/api";
import { Manage, Editor, CategoryPage } from "../pages/Manage";
import { OrderBrowser, Directory, PerformanceReport } from "./Records";
import "./operations.css";

const Overview = lazy(() => import("./Overview"));
const sections = [
  ["/admin", "Overview", LayoutDashboard],
  ["/manage", "Events", CalendarDays],
  ["/admin/categories", "Categories", Layers3],
  ["/admin/bookings", "Bookings", Ticket],
  ["/admin/customers", "Customers", UsersRound],
  ["/admin/promotions", "Promo codes", Ticket],
  ["/admin/reports", "Reports", ChartNoAxesCombined],
];

function QuickFind({ dialog }) {
  const [text, set] = useState("");
  const navigate = useNavigate();
  const options = [
    ...sections,
    ["/manage/new", "Create an event", Plus],
    ["/profile", "My profile", UserRound],
    ["/", "Public website", Globe],
  ];
  const matches = options.filter(([, label]) =>
    label.toLowerCase().includes(text.trim().toLowerCase()),
  );
  if (text.trim())
    for (const [path, label, Icon] of [sections[1], sections[3], sections[4]])
      matches.push([
        path + "?q=" + encodeURIComponent(text.trim()),
        "Search " + label.toLowerCase() + " for “" + text.trim() + "”",
        Icon,
      ]);
  function follow(to) {
    dialog.current.close();
    navigate(to);
  }
  return (
    <dialog
      className="quick-find"
      ref={dialog}
      onClose={() => set("")}
      onClick={(e) => {
        if (e.target === dialog.current) e.target.close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (matches[0]) follow(matches[0][0]);
        }}
      >
        <div>
          <Search />
          <input
            aria-label="Search admin"
            value={text}
            autoFocus
            maxLength={150}
            placeholder="Jump to a page or search records"
            onChange={(e) => set(e.target.value)}
          />
          <button
            aria-label="Close search"
            type="button"
            onClick={() => dialog.current.close()}
          >
            <X />
          </button>
        </div>
        {matches.map(([to, label, Icon]) => (
          <button type="button" key={to} onClick={() => follow(to)}>
            <Icon />
            {label}
            <ChevronRight />
          </button>
        ))}
      </form>
    </dialog>
  );
}

export default function Operations() {
  const { user, signOut, setNotice } = useAccount();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const dialog = useRef(null);
  const [mobile, open] = useState(false);
  const [compact, collapse] = useState(false);
  const active =
    sections.find(
      ([path]) =>
        pathname === path ||
        (path !== "/admin" && pathname.startsWith(path + "/")),
    )?.[1] || "Overview";
  function show() {
    dialog.current.showModal();
    dialog.current.querySelector("input").focus();
  }
  useEffect(() => {
    function shortcut(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show();
      }
      if (e.key === "Escape") open(false);
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    open(false);
    document.title = active + " · ÉVENTRA Admin";
  }, [pathname, active]);
  async function logout() {
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch (e) {
      setNotice(errorText(e));
    }
  }
  return (
    <div
      className={
        "ops" + (compact ? " compact" : "") + (mobile ? " sidebar-open" : "")
      }
    >
      {mobile && (
        <button
          className="scrim"
          aria-label="Dismiss menu"
          onClick={() => open(false)}
        />
      )}
      <aside className="rail" aria-label="Administration">
        <Link className="wordmark" to="/admin" aria-label="Admin home">
          <img src="/mark.svg" alt="" />
          <span>ÉVENTRA</span>
        </Link>
        <button
          className="close-rail"
          aria-label="Close menu"
          onClick={() => open(false)}
        >
          <X />
        </button>
        <nav aria-label="Admin navigation">
          {sections.map(([to, label, Icon], i) => (
            <div key={to}>
              {(i === 0 || i === 3) && (
                <p>{i === 0 ? "Workspace" : "Operations"}</p>
              )}
              <NavLink
                end={to === "/admin"}
                to={to}
                title={label}
                aria-label={label}
                onClick={() => open(false)}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.i
                        layoutId="current-page"
                        transition={{
                          type: "spring",
                          bounce: 0.12,
                          duration: 0.38,
                        }}
                      />
                    )}
                    <Icon />
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            </div>
          ))}
        </nav>
        <div className="rail-bottom">
          <Link to="/" title="View website" aria-label="View website">
            <Globe />
            <span>View website</span>
            <ArrowUpRight />
          </Link>
          <button onClick={logout} title="Sign out" aria-label="Sign out">
            <LogOut />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
      <div className="work">
        <header className="ops-header">
          <button
            className="mobile-trigger"
            aria-label="Open admin menu"
            onClick={() => open(true)}
          >
            <Menu />
          </button>
          <button
            className="collapse"
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => collapse(!compact)}
          >
            {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
          <span className="breadcrumb">
            Admin <ChevronRight /> <strong>{active}</strong>
          </span>
          <button
            className="find-trigger"
            aria-label="Quick search"
            onClick={show}
          >
            <Search />
            <span>Search</span>
            <kbd>Ctrl K</kbd>
          </button>
          <Link className="identity" to="/profile" aria-label="My profile">
            <i>
              {user.name
                .split(" ")
                .slice(0, 2)
                .map((s) => s[0])
                .join("")
                .toUpperCase()}
            </i>
            <span>
              {user.name}
              <small>Administrator</small>
            </span>
          </Link>
        </header>
        <main className="desk">
          <Suspense fallback={<div className="skeleton" />}>
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: [0.17, 0.8, 0.26, 1] }}
            >
              <Routes>
                <Route path="/admin/promotions" element={<Promotions />} />
                <Route path="/admin" element={<Overview />} />
                <Route path="/manage" element={<Manage />} />
                <Route path="/manage/new" element={<Editor />} />
                <Route path="/manage/:id" element={<Editor />} />
                <Route path="/admin/categories" element={<CategoryPage />} />
                <Route path="/admin/bookings" element={<OrderBrowser />} />
                <Route path="/admin/customers" element={<Directory />} />
                <Route path="/admin/reports" element={<PerformanceReport />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Routes>
            </motion.div>
          </Suspense>
        </main>
      </div>
      <QuickFind dialog={dialog} />
    </div>
  );
}
