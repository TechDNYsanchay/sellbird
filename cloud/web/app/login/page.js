"use client";
import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

export default function Login() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  async function send(e) {
    e.preventDefault();
    setState("sending"); setError("");
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
    const { error } = await sb.auth.signInWithOtp({
      email, options: { emailRedirectTo: `${window.location.origin}/auth/callback`, shouldCreateUser: false },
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
        <form onSubmit={send}>
          <label htmlFor="email">Work email</label>
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <button disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Email me a sign-in link"}</button>
          {error && <p className="error">{error}</p>}
        </form>
      )}
    </main>
  );
}
