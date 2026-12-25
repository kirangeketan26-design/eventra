import { useState, useEffect, useLayoutEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "framer-motion";
import { CircleHelp, X } from "lucide-react";
import { AccountProvider, useAccount } from "./context/Account";
import Showcase from "./components/Showcase";
import InfoDialog from "./components/InfoDialog";
import { Heading } from "./components/Controls";
import "@fontsource-variable/inter";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "./styles/main.css";
import "./styles/site.css";
import "./styles/motion.css";
import {
  InteractionMotion,
  PageTransition,
} from "./components/InteractionMotion";
import SiteFrame from "./components/SiteFrame";
import { SavedProvider, Empty } from "./components/Catalogue";

// Load the pages on demand, so browsing does not download the staff editor.
const AccountForm = lazy(() => import("./pages/AccountForm"));
const Operations = lazy(() => import("./admin/Operations"));
const Profile = lazy(() => import("./pages/Profile"));
const Home = lazy(() =>
  import("./pages/Discover").then((m) => ({ default: m.Home })),
);
const Explore = lazy(() =>
  import("./pages/Discover").then((m) => ({ default: m.Explore })),
);
const Details = lazy(() =>
  import("./pages/Details").then((m) => ({ default: m.Details })),
);
const Information = lazy(() =>
  import("./pages/Details").then((m) => ({ default: m.Information })),
);
const NotFound = lazy(() =>
  import("./pages/Details").then((m) => ({ default: m.NotFound })),
);

const Checkout = lazy(() => import("./pages/Checkout"));
const Dashboard = lazy(() =>
  import("./pages/Bookings").then((m) => ({ default: m.Dashboard })),
);
const Bookings = lazy(() =>
  import("./pages/Bookings").then((m) => ({ default: m.Bookings })),
);
const Admission = lazy(() =>
  import("./pages/Bookings").then((m) => ({ default: m.Admission })),
);

function Protected({ staff = false, children }) {
  const { user, status, start } = useAccount();
  const location = useLocation();
  if (status === "loading") return <div className="skeleton" />;
  if (status === "offline")
    return (
      <Empty title="Connection lost">
        <button className="pill" onClick={start}>
          Try again
        </button>
      </Empty>
    );
  if (!user)
    return (
      <Navigate
        replace
        to="/login"
        state={{ from: location.pathname + location.search }}
      />
    );
  if (staff && user.role !== "Admin")
    return <Empty title="Staff access required" />;
  return children;
}

function Website() {
  return (
    <SavedProvider>
      <SiteFrame>
        <Suspense fallback={<div className="skeleton" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/events" element={<Explore />} />
            <Route path="/saved" element={<Explore saved />} />
            <Route path="/events/:id" element={<Details />} />
            <Route path="/events/:id/seats" element={<Checkout />} />
            <Route
              path="/events/:id/book"
              element={
                <Protected>
                  <Checkout />
                </Protected>
              }
            />
            <Route
              path="/dashboard"
              element={
                <Protected>
                  <Dashboard />
                </Protected>
              }
            />
            <Route
              path="/bookings"
              element={
                <Protected>
                  <Bookings />
                </Protected>
              }
            />
            <Route
              path="/bookings/history"
              element={
                <Protected>
                  <Bookings history />
                </Protected>
              }
            />
            <Route
              path="/bookings/:id"
              element={
                <Protected>
                  <Admission />
                </Protected>
              }
            />
            <Route
              path="/bookings/:id/confirmed"
              element={
                <Protected>
                  <Admission confirmation />
                </Protected>
              }
            />
            <Route path="/about" element={<Information />} />
            <Route path="/contact" element={<Information contact />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </SiteFrame>
    </SavedProvider>
  );
}

// The sample card and ticket are only available to designers in local development.
const Preview = import.meta.env.DEV
  ? lazy(() => import("./components/EventPreview"))
  : null;

function App() {
  const location = useLocation();
  const { status, start, user, notice, setNotice } = useAccount();
  const [topic, open] = useState(null);
  const reduced = useReducedMotion();
  const path = location.pathname;
  // One redirect handles both registration and login. Keep the original destination.
  const from = location.state?.from;
  const returnPath =
    typeof from === "string" && /^\/(?![\/\\])/.test(from) ? from : "/profile";
  useLayoutEffect(() => {
    const titles = {
      "/": "Live experiences",
      "/events": "Explore events",
      "/about": "About",
      "/contact": "Contact",
      "/saved": "Saved events",
      "/login": "Sign in",
      "/profile": "Your profile",
      "/dashboard": "Dashboard",
      "/bookings": "My bookings",
      "/bookings/history": "Booking history",
      "/register": "Create account",
      "/forgot": "Reset password",
      "/reset": "New password",
    };
    document.title =
      (titles[path] ||
        (path.startsWith("/admin")
          ? "Administration"
          : path.startsWith("/manage")
            ? "Manage events"
            : "Events")) + " | ÉVENTRA";
    window.scrollTo(0, 0);
  }, [path, location.search]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  if (Preview && path === "/design")
    return (
      <Suspense fallback={null}>
        <Preview />
      </Suspense>
    );
  return (
    <>
      {/^\/(admin|manage)(\/|$)/.test(path) ? (
        <PageTransition scene="staff">
          <div className="site">
            <Protected staff>
              <Operations />
            </Protected>
          </div>
        </PageTransition>
      ) : !["/profile", "/login", "/register", "/forgot", "/reset"].includes(
          path,
        ) ? (
        <Website />
      ) : (
        <PageTransition scene="account">
          <div className="layout">
            <Showcase />
            <main>
              <nav>
                <Link to="/" className="back-home">
                  ← Home
                </Link>
                <button onClick={() => open("Need help?")}>
                  <CircleHelp />
                  Need help?
                </button>
              </nav>
              <div className="content">
                {status === "loading" ? (
                  <div
                    role="status"
                    aria-label="Loading account"
                    className="skeleton"
                  />
                ) : status === "offline" ? (
                  <>
                    <Heading
                      title="Connection lost"
                      subtitle="We couldn’t reach the account service."
                    />
                    <button className="primary" onClick={start}>
                      Try again
                    </button>
                  </>
                ) : (
                  <AnimatePresence mode="wait" initial={true}>
                    <motion.div
                      key={path}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{
                        duration: reduced ? 0 : 0.32,
                        ease: [0.2, 0.8, 0.2, 1],
                      }}
                    >
                      <Routes location={location}>
                        {["login", "register", "forgot", "reset"].map(
                          (mode) => (
                            <Route
                              key={mode}
                              path={"/" + mode}
                              element={
                                user && mode !== "reset" ? (
                                  <Navigate to={returnPath} replace />
                                ) : (
                                  <AccountForm mode={mode} />
                                )
                              }
                            />
                          ),
                        )}
                        <Route
                          path="/profile"
                          element={
                            user ? (
                              <Profile />
                            ) : (
                              <Navigate
                                to="/login"
                                state={{ from: path }}
                                replace
                              />
                            )
                          }
                        />
                        <Route
                          path="*"
                          element={
                            <Navigate
                              replace
                              to={user ? "/profile" : "/login"}
                            />
                          }
                        />
                      </Routes>
                    </motion.div>
                  </AnimatePresence>
                )}
              </div>
              <footer>
                <span>© {new Date().getFullYear()} ÉVENTRA</span>
                <div className="flex gap-6">
                  {["Privacy", "Terms"].map((t) => (
                    <button key={t} onClick={() => open(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              </footer>
            </main>
            {topic && <InfoDialog topic={topic} close={() => open(null)} />}
          </div>
        </PageTransition>
      )}
      {notice && (
        <div role="status" className="notice">
          {notice}
          <button aria-label="Dismiss" onClick={() => setNotice("")}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <MotionConfig reducedMotion="user">
      <AccountProvider>
        <InteractionMotion />
        <Suspense fallback={<div className="skeleton" />}>
          <App />
        </Suspense>
      </AccountProvider>
    </MotionConfig>
  </BrowserRouter>,
);
