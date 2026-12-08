import Shell from "@/components/Shell";
import Table from "@/components/Table";
import { supabaseServer } from "@/lib/supabase";
import { when } from "@/lib/format";

export const dynamic = "force-dynamic";
const FILTERS = [["pending_review", "Waiting for approval"], ["approved", "Approved"], ["sent", "Sent"], ["", "All"]];

export default async function Outbox({ searchParams }) {
  const status = searchParams?.status ?? "pending_review";
  let query = supabaseServer().from("sb_outbox").select("*").order("send_at", { ascending: false, nullsFirst: false }).limit(300);
  if (status) query = query.eq("status", status);
  const { data } = await query;
  return (
    <Shell>
      <h1>Outbox</h1>
      <p className="muted">View only. Approve or reject emails in Sellbird's own dashboard.</p>
      <p>{FILTERS.map(([s, l]) => <a key={l} href={`?status=${s}`} className="pill" style={{ marginRight: 6, fontWeight: s === status ? 650 : 400 }}>{l}</a>)}</p>
      <Table rows={data} cols={[
        ["To", (r) => r.to_email], ["Step", (r) => r.step],
        ["Email", (r) => <details><summary>{r.subject || "(no subject)"}</summary><pre style={{ whiteSpace: "pre-wrap", font: "inherit" }}>{r.body}</pre></details>],
        ["Status", (r) => <span className="pill">{r.status}</span>],
        ["Send at", (r) => when(r.send_at)], ["Sent", (r) => when(r.sent_at)], ["Error", (r) => r.error],
      ]} />
    </Shell>
  );
}
