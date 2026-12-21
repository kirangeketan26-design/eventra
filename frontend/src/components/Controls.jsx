import { useState } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { motion } from "framer-motion";

export function Heading({ title, subtitle }) {
  return (
    <header className="intro">
      <div className="ornament" aria-hidden="true">
        <svg viewBox="0 0 34 30" fill="currentColor">
          <path d="M17 0 Q18 14 28 15 Q18 16 17 30 Q16 16 6 15 Q16 14 17 0M4 10L6 15 4 20 2 15ZM30 10L32 15 30 20 28 15Z" />
        </svg>
      </div>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </header>
  );
}

export function Field({
  icon: Icon,
  label,
  name,
  type = "text",
  error,
  ...props
}) {
  const [visible, show] = useState(false);
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <div className={"input-shell" + (error ? " invalid" : "")}>
        <Icon aria-hidden="true" />
        <input
          name={name}
          id={name}
          required
          type={visible ? "text" : type}
          aria-invalid={!!error}
          aria-describedby={error ? name + "-error" : undefined}
          {...props}
        />
        {type === "password" && (
          <button
            type="button"
            className="reveal"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => show(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
      {error && (
        <small id={name + "-error"} role="alert">
          {error}
        </small>
      )}
    </div>
  );
}

export function Submit({ busy, children }) {
  return (
    <motion.button
      className="primary"
      type="submit"
      disabled={busy}
      whileTap={{ scale: 0.985 }}
    >
      {children}{" "}
      {busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
    </motion.button>
  );
}
