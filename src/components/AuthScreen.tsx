"use client";

import { useSignInWithUsernamePassword, useSignUpWithUsernamePassword } from "@convex-dev/auth/methods/username-password/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { ACCESS_EMAIL, REPO_URL } from "@/lib/meta";
import { Wordmark } from "./Wordmark";

type Mode = "signin" | "signup";

/** Maps every sign-in or sign-up failure the auth component can return to one plain sentence. */
function explain(err: { error: string; minimumLength?: number; maximumLength?: number; retryAfterMs?: number }) {
  switch (err.error) {
    case "USER_NOT_FOUND":
      return "No account uses that email. Create one instead.";
    case "INVALID_CREDENTIALS":
      return "That email and password do not match.";
    case "USERNAME_TAKEN":
      return "An account already uses that email. Sign in instead.";
    case "PASSWORD_TOO_SHORT":
      return `Use at least ${err.minimumLength} characters for the password.`;
    case "PASSWORD_TOO_LONG":
      return `Use at most ${err.maximumLength} characters for the password.`;
    case "PASSWORD_TOO_COMMON":
      return "That password is one of the most common ones. Pick another.";
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "The password cannot start or end with a space.";
    case "RATE_LIMITED":
      return `Too many attempts. Try again in ${Math.ceil((err.retryAfterMs ?? 30_000) / 1000)} seconds.`;
    case "USERNAME_TOO_LONG":
    case "USERNAME_TOO_SHORT":
    case "USERNAME_HAS_INVALID_CHARACTERS":
    case "USERNAME_HAS_SURROUNDING_WHITESPACE":
      return "Enter a valid email address.";
    default:
      return "Something went wrong. Try again.";
  }
}

function AuthForm() {
  const [mode, setMode] = useState<Mode>("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth);
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth);
  const pending = signingIn || signingUp;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const username = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username)) {
      setError("Enter a valid email address.");
      return;
    }
    const result = mode === "signup" ? await signUp({ username, password }) : await signIn({ username, password });
    if (result.status !== "complete") {
      setError(explain(result.userError as Parameters<typeof explain>[0]));
    }
  }

  return (
    <form onSubmit={submit} className="panel grid gap-4 p-5" aria-label={mode === "signup" ? "Create account" : "Sign in"}>
      <div className="flex gap-1">
        {(
          [
            ["signup", "Create account"],
            ["signin", "Sign in"],
          ] as const
        ).map(([m, label]) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setError(null); }} className="chip">
            {label}
          </button>
        ))}
      </div>
      <div>
        <label htmlFor="username" className="label">Email</label>
        <input
          id="username"
          name="username"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={pending}
          placeholder="you@studio.com"
          className="field"
          aria-invalid={error ? true : undefined}
        />
      </div>
      <div>
        <label htmlFor="password" className="label">Password, 10 characters or more</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          required
          minLength={10}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={pending}
          className="field"
          aria-invalid={error ? true : undefined}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn--primary">
        {pending ? (mode === "signup" ? "Creating account" : "Signing in") : mode === "signup" ? "Create account" : "Sign in"}
      </button>
      <p className="text-sm text-muted">
        Every account gets one free hunt. For more, email{" "}
        <a className="link" href={`mailto:${ACCESS_EMAIL}?subject=${encodeURIComponent("BAGI access")}`}>
          {ACCESS_EMAIL}
        </a>
        .
      </p>
    </form>
  );
}

/** The signature: one lead record as BAGI shows it, with the reading it measured. Marked as an example. */
function ExampleLead() {
  return (
    <figure className="m-0">
      <div className="panels">
        <div className="flex items-center justify-between gap-3 px-5 py-3">
          <span className="text-sm text-ink-2">Example lead</span>
          <span className="text-sm text-muted">Reddit, r/bangalore</span>
        </div>
        <div className="grid gap-5 px-5 py-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <div className="min-w-0">
            <p className="text-lg font-medium leading-snug text-ink">Need an architect for a 3BHK villa in Whitefield</p>
            <p className="mt-2 text-ink-2">
              Plot is 40x60, we want plans and interiors by March. Can anyone recommend a firm that has done villas here?
            </p>
          </div>
          <div className="sm:text-right">
            <div className="measured text-[3.5rem] leading-none tracking-tight text-cool">92</div>
            <div className="mt-1 text-sm text-muted">buying intent</div>
          </div>
        </div>
        <div className="grid grid-cols-3">
          <div className="px-5 py-3">
            <div className="text-sm text-muted">Who</div>
            <div className="text-sm text-accent">a homeowner</div>
          </div>
          <div className="border-l border-rule px-5 py-3">
            <div className="text-sm text-muted">Posted</div>
            <div className="measured text-sm text-cool">3h ago</div>
          </div>
          <div className="border-l border-rule px-5 py-3">
            <div className="text-sm text-muted">Budget</div>
            <div className="measured text-sm text-cool">not stated</div>
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-sm text-muted">Why</div>
          <p className="mt-1 text-ink">Asks for an architect outright, in your city, with a deadline.</p>
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-muted">
        For “I am an architecture firm in Bengaluru”. An illustration of a lead, not a real post.
      </figcaption>
    </figure>
  );
}

export function AuthScreen() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-rule">
        <div className="container flex h-14 items-center justify-between">
          <Wordmark />
          <a className="link text-sm" href={REPO_URL} target="_blank" rel="noopener noreferrer">
            Source on GitHub
          </a>
        </div>
      </header>
      <main className="container grid gap-10 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-16 lg:py-20">
        <div className="grid max-w-md gap-6">
          <div className="grid gap-3">
            <h1 className="text-[clamp(2.25rem,4.4vw,3.5rem)]">Find people already asking for you.</h1>
            <p className="lead text-ink-2">Describe your business once. BAGI reads public posts and scores who wants to buy.</p>
          </div>
          <AuthForm />
        </div>
        <ExampleLead />
      </main>
    </div>
  );
}
