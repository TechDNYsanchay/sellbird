"use client";
import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const supabase = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export default function Login() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const callback = () => `${window.location.origin}/auth/callback`;

  async function google() {
    setError(""); setState("google");
    const { error } = await supabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback(), queryParams: { prompt: "select_account" } },
    });
    if (error) { setError(error.message); setState("idle"); }
  }

  async function send(e) {
    e.preventDefault();
    setState("sending"); setError("");
    const { error } = await supabase().auth.signInWithOtp({
      email, options: { emailRedirectTo: callback(), shouldCreateUser: false },
    });
    if (error) {
      const noUser = /signup|not allowed|not found/i.test(error.message);
      setError(noUser ? "This email has no account yet. Ask an admin to invite it in Supabase (Authentication -> Users -> Invite) and add it to the team list." : error.message);
      setState("idle");
    } else setState("sent");
  }

  return (
    <main className="login">
      <h1>Outreach dashboard</h1>
      {state === "sent" ? (
        <p>Check <b>{email}</b> for a sign-in link.</p>
      ) : (
        <>
          <button className="google" onClick={google} disabled={state === "google"}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.4 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.7-4.1-13.6-9.9l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>
            {state === "google" ? "Opening Google…" : "Continue with Google"}
          </button>
          <p className="or">or</p>
          <form onSubmit={send}>
            <label htmlFor="email">Work email</label>
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <button disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Email me a sign-in link"}</button>
          </form>
        </>
      )}
      {error && <p className="error">{error}</p>}
    </main>
  );
}
