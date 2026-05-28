"use client";
// shared auth screen (login + signup) — landing-style split layout, email+password and google oauth via better-auth

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Field, TextInput } from "@/components/field";
import { authClient } from "@/lib/auth-client";

const TAGS = ["PRODUCT", "ENGINEERING", "DESIGN", "AI"];

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8a12 12 0 1 1 7.9-21l5.7-5.7A20 20 0 1 0 24 44a20 20 0 0 0 19.6-23.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8A12 12 0 0 1 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7A20 20 0 0 0 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A12 12 0 0 1 12.7 28l-6.6 5.1A20 20 0 0 0 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C39.9 35.6 44 30.4 44 24c0-1.2-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function AuthScreen({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const isSignup = mode === "signup";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const google = async () => {
    setError("");
    try {
      await authClient.signIn.social({ provider: "google", callbackURL: "/subscribe" });
    } catch {
      setError("Couldn't start Google sign-in. Is the dev server running?");
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = isSignup
        ? await authClient.signUp.email({ name, email, password })
        : await authClient.signIn.email({ email, password });
      if (res.error) {
        setError(res.error.message || "Something went wrong. Please try again.");
        return;
      }
      router.push("/subscribe");
    } catch {
      setError("Couldn't reach the auth server. Is the dev server running?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="landing-shell">
      <section className="auth-board">
        
        <aside className="auth-aside">
          <Link href="/" className="auth-brand">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3 L4 7 L12 11 L20 7 Z" />
              <path d="M4 7 V17 L12 21 M20 7 V17 L12 21" />
              <path d="M12 15 V21" opacity="0.5" />
              <path d="M12 8 L8 15 H16 Z" fill="currentColor" fillOpacity="0.15" />
              <circle cx="12" cy="12.6" r="1.5" fill="currentColor" />
            </svg>
            <span>TeamOS</span>
          </Link>

          <div className="auth-aside-copy">
            <h1>
              {isSignup ? (
                <>
                  Start shipping
                  <br />
                  async.
                </>
              ) : (
                <>
                  Welcome
                  <br />
                  back.
                </>
              )}
            </h1>
            <p>
              {isSignup
                ? "One async workspace for your whole product squad — standups, a research vault, an evidence-linked backlog, and the weekly AI digest."
                : "Pick up where your squad left off. No sync meetings, just the feed, the backlog, and Monday's digest."}
            </p>
          </div>

          <div className="auth-tags" aria-label="Built for these disciplines">
            {TAGS.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        </aside>

        
        <div className="auth-panel">
          <div className="auth-form">
            <p className="auth-eyebrow">{isSignup ? "Get started free" : "Log in"}</p>
            <h2 className="auth-title">{isSignup ? "Create your account" : "Welcome back"}</h2>

            <button type="button" onClick={google} className="auth-google">
              <GoogleG />
              Continue with Google
            </button>

            <div className="auth-divider">
              <span>or</span>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              {isSignup && (
                <Field label="Full name">
                  <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Priya Nair" required />
                </Field>
              )}
              <Field label="Work email">
                <TextInput
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  required
                />
              </Field>
              <Field label="Password">
                <TextInput
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignup ? "At least 8 characters" : "••••••••"}
                  minLength={8}
                  required
                />
              </Field>

              {!isSignup && (
                <div className="text-right">
                  <span className="auth-link-muted">Forgot password?</span>
                </div>
              )}

              {error && <p className="auth-error">{error}</p>}

              <button type="submit" disabled={loading} className="soothing-btn-brand auth-submit">
                {loading ? "Please wait…" : isSignup ? "Create account" : "Log in"}
              </button>
            </form>

            <p className="auth-switch">
              {isSignup ? (
                <>
                  Already have an account? <Link href="/login">Log in</Link>
                </>
              ) : (
                <>
                  New here? <Link href="/signup">Get started free</Link>
                </>
              )}
            </p>

            <p className="auth-fine">
              By continuing you agree to our Terms &amp; Privacy Policy. You&apos;ll pick a plan next — or{" "}
              <Link href="/workspace">explore the live demo</Link> with no account.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
