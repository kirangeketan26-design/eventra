import { createContext, useContext, useEffect, useState } from "react";
import { api, authorized, restore, setAccess } from "../services/api";

const Account = createContext(null);
export const useAccount = () => useContext(Account);

export function AccountProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("loading");
  const [notice, setNotice] = useState("");

  function clearSession() {
    setAccess(null);
    setUser(null);
    setNotice("Your session ended. Please sign in again.");
  }

  async function start() {
    setStatus("loading");
    try {
      const { data } = await api.get("auth/bootstrap/");
      if (!data.has_cookie) setAccess(null);
      setUser(data.has_cookie ? await restore() : null);
    } catch (error) {
      if (error.response?.status !== 401) {
        setStatus("offline");
        return;
      }
      setAccess(null);
      setUser(null);
    }
    setStatus("ready");
  }

  useEffect(() => {
    start();
    // Keep open tabs aligned without writing any account data to local storage.
    const onStorage = (event) => {
      if (event.key === "eventra-session") start();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("session-ended", clearSession);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("session-ended", clearSession);
    };
  }, []);

  function notifyTabs() {
    try {
      localStorage.setItem("eventra-session", Date.now().toString());
    } catch {
      // Some browsers disable local storage. The current tab still works.
    }
  }

  async function signIn(action, values) {
    const { data } = await api.post("auth/" + action + "/", values);
    setAccess(data.access);
    setUser(data.user);
    setNotice(action === "register" ? "Your account is ready." : "");
    notifyTabs();
  }
  async function signOut() {
    await api.post("auth/logout/");
    setAccess(null);
    setUser(null);
    setNotice("You’ve signed out.");
    notifyTabs();
  }
  async function editName(name) {
    const { data } = await authorized({
      method: "patch",
      url: "me/",
      data: { name },
    });
    setUser(data);
    notifyTabs();
  }
  function resetComplete() {
    setUser(null);
    setAccess(null);
    notifyTabs();
    setNotice("Password changed. Sign in with your new password.");
  }
  return (
    <Account.Provider
      value={{
        user,
        status,
        start,
        signIn,
        signOut,
        editName,
        resetComplete,
        notice,
        setNotice,
      }}
    >
      {children}
    </Account.Provider>
  );
}
