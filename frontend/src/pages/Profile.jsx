import { Link } from "react-router-dom";
import { useState } from "react";
import { LogOut, Pencil, UserRound } from "lucide-react";
import { Heading, Field, Submit } from "../components/Controls";
import { useAccount } from "../context/Account";
import { errorText } from "../services/api";

export default function Profile() {
  const { user, signOut, editName, setNotice } = useAccount();
  const [editing, edit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    setError("");
    const name = new FormData(event.currentTarget).get("name").trim();
    if (!name) return setError("Enter your name.");
    setBusy(true);
    try {
      await editName(name);
      edit(false);
      setNotice("Profile updated.");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    try {
      await signOut();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading title="Your profile" subtitle="Manage your ÉVENTRA account." />
      {editing ? (
        <form onSubmit={save}>
          <Field
            name="name"
            label="Full name"
            icon={UserRound}
            defaultValue={user.name}
            maxLength={100}
            autoFocus
          />
          <Submit busy={busy}>Save changes</Submit>
          <button
            type="button"
            className="cancel"
            disabled={busy}
            onClick={() => {
              edit(false);
              setError("");
            }}
          >
            Cancel
          </button>
        </form>
      ) : (
        <>
          <div className="profile-links">
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/bookings">My bookings</Link>
            <Link to="/events">Explore events</Link>
            {user.role === "Admin" && <Link to="/admin">Admin dashboard</Link>}
          </div>
          <dl className="profile">
            <div>
              <dt>Full name</dt>
              <dd>{user.name}</dd>
            </div>
            <div>
              <dt>Email address</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Account type</dt>
              <dd>{user.role}</dd>
            </div>
            <div>
              <dt>Joined</dt>
              <dd>
                {new Date(user.date_joined).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </dd>
            </div>
          </dl>
          <button
            className="primary"
            disabled={busy}
            onClick={() => edit(true)}
          >
            Edit name <Pencil />
          </button>
          <button className="cancel" disabled={busy} onClick={logout}>
            Sign out <LogOut />
          </button>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
