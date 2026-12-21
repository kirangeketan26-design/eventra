import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { useAccount } from "../context/Account";

const text = {
  "Need help?": [
    [
      "Signing in",
      "Use the email you registered with. Passwords are case-sensitive. The eye icon lets you check your entry.",
    ],
    [
      "Staying signed in",
      "Remember me keeps this device signed in for up to 14 days. Leave it unchecked on a shared device.",
    ],
    [
      "Trouble with your password?",
      "Request a new link if your reset email is older than 30 minutes.",
    ],
  ],
  Privacy: [
    [
      "Account information",
      "ÉVENTRA stores your name, email address, account type and a password hash. These details identify your account and control access.",
    ],
    [
      "Browser storage",
      "We use an essential session cookie and a security cookie. A timestamp keeps sign-in changes in sync between tabs.",
    ],
  ],
  Terms: [
    [
      "Account use",
      "Use an email address you control and keep your sign-in details private. Sign out when using a shared device.",
    ],
    [
      "Access",
      "Your account gives you access to your profile. The photographs in this gallery are illustrations and do not represent a confirmed reservation.",
    ],
  ],
};

export default function InfoDialog({ topic, close }) {
  const dialog = useRef(null);
  const { user } = useAccount();
  // A native dialog keeps keyboard focus inside and supports the Escape key.
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="dialog-heading"
      onClose={close}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close();
      }}
    >
      <div className="info">
        <button
          aria-label="Close"
          className="close"
          onClick={() => dialog.current.close()}
        >
          <X />
        </button>
        <h2 id="dialog-heading">{topic}</h2>
        {text[topic].map(([title, body]) => (
          <section key={title}>
            <h3>{title}</h3>
            <p>{body}</p>
          </section>
        ))}
        {topic === "Need help?" && !user && (
          <Link to="/forgot" onClick={close}>
            Reset password
          </Link>
        )}
      </div>
    </dialog>
  );
}
