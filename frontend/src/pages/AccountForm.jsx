import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Check, LockKeyhole, Mail, UserRound } from "lucide-react";
import { useAccount } from "../context/Account";
import { api, errorText } from "../services/api";
import { Field, Heading, Submit } from "../components/Controls";

const copy = {
  login: ["Welcome back", "Sign in to your ÉVENTRA account", "Sign in"],
  register: [
    "Create account",
    "Join ÉVENTRA to plan your next evening.",
    "Create account",
  ],
  forgot: [
    "Forgot password?",
    "Enter your email to request a password reset link.",
    "Send reset link",
  ],
  reset: [
    "New password",
    "Choose a new password for your account.",
    "Update password",
  ],
};

export default function AccountForm({ mode }) {
  const [title, subtitle, button] = copy[mode];
  const { signIn, resetComplete } = useAccount();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState({});
  const location = useLocation();
  const navigate = useNavigate();
  const login = mode === "login";
  const register = mode === "register";

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setErrors({});
    if (register && !values.name.trim())
      return setErrors({ name: "Enter your name." });
    setBusy(true);
    try {
      if (login || register) {
        await signIn(mode, { ...values, remember: !!values.remember });
      } else if (mode === "forgot") {
        const response = await api.post("auth/forgot/", values);
        setSent(response.headers["x-local-mail"] ? "local" : "email");
      } else {
        const [uid, token] = location.hash.slice(1).split("/");
        if (!uid || !token)
          return setErrors({
            message: "Invalid link. Request a new reset link.",
          });
        await api.post("auth/reset/", { ...values, uid, token });
        resetComplete();
        navigate("/login", { replace: true });
      }
    } catch (error) {
      const data = error.response?.data;
      const field = ["name", "email", "password"].find((key) =>
        Array.isArray(data?.[key]),
      );
      if (field) setErrors({ [field]: data[field][0] });
      else setErrors({ message: errorText(error) });
    } finally {
      setBusy(false);
    }
  }
  if (sent)
    return (
      <>
        <Heading
          title={sent === "local" ? "Local inbox" : "Check your inbox"}
          subtitle={
            sent === "local"
              ? "In development, reset links for registered accounts are saved in the project’s .local/mail folder. Open the newest message within 30 minutes."
              : "If your address is registered, a link will arrive shortly. It expires in 30 minutes."
          }
        />
        <div className="switch">
          <Link to="/login">Back to sign in</Link>
        </div>
      </>
    );
  return (
    <>
      <Heading title={title} subtitle={subtitle} />
      <form onSubmit={submit} onChange={() => setErrors({})}>
        {register && (
          <Field
            icon={UserRound}
            name="name"
            label="Full name"
            placeholder="Your full name"
            autoComplete="name"
            maxLength={100}
            error={errors.name}
          />
        )}
        {mode !== "reset" && (
          <Field
            icon={Mail}
            name="email"
            type="email"
            label="Email address"
            placeholder="you@example.com"
            autoComplete="email"
            maxLength={254}
            error={errors.email}
          />
        )}
        {mode !== "forgot" && (
          <Field
            icon={LockKeyhole}
            name="password"
            type="password"
            label={mode === "reset" ? "New password" : "Password"}
            placeholder={
              login ? "Enter your password" : "At least 8 characters"
            }
            autoComplete={login ? "current-password" : "new-password"}
            maxLength={256}
            minLength={login ? 1 : 8}
            error={errors.password}
          />
        )}
        {login && (
          <div className="options">
            <label className="remember">
              <input type="checkbox" name="remember" />
              <span>
                <Check size={13} />
              </span>
              Remember me
            </label>
            <Link to="/forgot">Forgot password?</Link>
          </div>
        )}
        {errors.message && (
          <p role="alert" className="error">
            {errors.message}
          </p>
        )}
        <Submit busy={busy}>{button}</Submit>
      </form>
      <div className="switch">
        {login ? (
          <>
            New to ÉVENTRA?{" "}
            <Link to="/register" state={location.state}>
              Create account
            </Link>
          </>
        ) : mode === "reset" ? (
          <Link to="/forgot">Request another link</Link>
        ) : (
          <>
            {register ? "Already have an account? " : ""}
            <Link to="/login" state={location.state}>
              {register ? "Sign in" : "Back to sign in"}
            </Link>
          </>
        )}
      </div>
    </>
  );
}
