import React, { useState } from "react";

import {
  Clapperboard,
  ShieldCheck,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle
} from "lucide-react";

import { studioAuthAPI } from "../../services/api";

import "./StudioLogin.css";

export default function StudioLogin({ onAuthenticated }) {

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function login(event) {

    event.preventDefault();

    if (busy) return;

    setBusy(true);
    setError("");

    try {

      const response = await studioAuthAPI.login(
        email.trim(),
        password
      );

      setPassword("");

      await onAuthenticated(response.data.user);

    } catch (error) {

      setError(
        error.response?.data?.detail ||
        "Unable to sign in. Check your connection."
      );

    } finally {

      setBusy(false);

    }
  }

  return (

    <main className="studio-login-screen">

      <section className="studio-login-brand">

        <div className="studio-login-logo">

          <Clapperboard size={42}/>

          <div>
            <strong>AB TECH</strong>
            <small>MEDIA STUDIO</small>
          </div>

        </div>

        <div className="studio-login-intro">

          <span>PROFESSIONAL CREATIVE WORKSPACE</span>

          <h1>Create.<br/>Produce.<br/>Inspire.</h1>

          <p>
            Powerful media editing, intelligent content
            creation and educational production.
          </p>

        </div>

        <div className="studio-login-security">

          <ShieldCheck size={20}/>

          Private administrator workspace

        </div>

      </section>

      <section className="studio-login-content">

        <form onSubmit={login}>

          <span className="studio-login-eyebrow">
            SECURE ACCESS
          </span>

          <h2>Welcome back</h2>

          <p>Sign in to your production workspace.</p>

          <label htmlFor="studio-email">
            Email address
          </label>

          <div className="studio-login-input">

            <Mail size={19}/>

            <input
              id="studio-email"
              type="email"
              autoComplete="username"
              placeholder="Administrator email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />

          </div>

          <label htmlFor="studio-password">
            Password
          </label>

          <div className="studio-login-input">

            <LockKeyhole size={19}/>

            <input
              id="studio-password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />

            <button
              type="button"
              aria-label={
                visible ? "Hide password" : "Show password"
              }
              onClick={() => setVisible(!visible)}
            >
              {visible
                ? <EyeOff size={19}/>
                : <Eye size={19}/>
              }
            </button>

          </div>

          {error && (

            <div className="studio-login-error" role="alert">
              <AlertCircle size={19}/>
              {error}
            </div>

          )}

          <button
            type="submit"
            className="studio-login-submit"
            disabled={busy}
          >

            {busy ? "Signing in..." : "Sign in to Media Studio"}

            {busy
              ? <Loader2 size={19}/>
              : <ArrowRight size={19}/>
            }

          </button>

          <div className="studio-login-notice">

            <ShieldCheck size={18}/>

            Authorized administrators only.

          </div>

        </form>

        <footer>
          AB Tech Bridge · Media Studio
        </footer>

      </section>

    </main>
  );
}
