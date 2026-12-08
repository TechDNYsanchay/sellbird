import Shell from "@/components/Shell";
import Table from "@/components/Table";
import { supabaseServer } from "@/lib/supabase";
import { ago, when, name } from "@/lib/format";

export const dynamic = "force-dynamic";
const STAGES = ["new", "talking", "meeting_booked", "proposal", "won", "lost"];

async function count(sb, table, filter) {
  let q = sb.from(table).select("id", { count: "exact", head: true });
  if (filter) q = filter(q);
  const { count } = await q;
  return count ?? 0;
}

export default async function Overview() {
  const sb = supabaseServer();
  const [sync, companies, people, waiting, sent, replies, meetings] = await Promise.all([
    sb.from("sb_sync_status").select("*").eq("id", "sellbird").maybeSingle(),
    count(sb, "sb_companies"),
    count(sb, "sb_prospects"),
    count(sb, "sb_outbox", (q) => q.eq("status", "pending_review")),
    count(sb, "sb_outbox", (q) => q.eq("status", "sent")),
    count(sb, "sb_conversations"),
    count(sb, "sb_meetings"),
  ]);
  const stageCounts = await Promise.all(STAGES.map((s) => count(sb, "sb_prospects", (q) => q.eq("stage", s))));
  const { data: recent } = await sb.from("sb_conversations").select("id,prospect_id,intent,stage,last_message,updated_at").order("updated_at", { ascending: false }).limit(8);
  const ids = [...new Set((recent ?? []).map((r) => r.prospect_id).filter(Boolean))];
  const { data: ppl } = ids.length ? await sb.from("sb_prospects").select("id,first_name,last_name,email,company").in("id", ids) : { data: [] };
  const byId = Object.fromEntries((ppl ?? []).map((p) => [p.id, p]));
  const total = stageCounts.reduce((a, b) => a + b, 0) || 1;

  return (
    <Shell>
      <h1>Overview</h1>
      <p className="muted">Last sync from Sellbird: {ago(sync.data?.synced_at)}{sync.data?.host ? ` (${sync.data.host})` : ""}</p>
      <div className="cards">
        {[["Companies found", companies], ["People", people], ["Waiting for approval", waiting], ["Emails sent", sent], ["Conversations", replies], ["Meetings", meetings]].map(([l, n]) => (
          <div className="card" key={l}><div className="n">{n}</div><div className="l">{l}</div></div>
        ))}
      </div>
      <h2>Pipeline</h2>
      <div className="cards">
        {STAGES.map((s, i) => (
          <div className="card" key={s}><div className="n">{stageCounts[i]}</div><div className="l">{s.replace("_", " ")}</div>
            <div className="bar"><span style={{ width: `${(stageCounts[i] / total) * 100}%` }} /></div></div>
        ))}
      </div>
      <h2>Latest conversations</h2>
      <Table rows={recent} empty="No replies yet." cols={[
        ["Person", (r) => name(byId[r.prospect_id])],
        ["Company", (r) => byId[r.prospect_id]?.company],
        ["Intent", (r) => r.intent && <span className="pill">{r.intent}</span>],
        ["Last message", (r) => r.last_message?.slice(0, 140)],
        ["Updated", (r) => when(r.updated_at)],
      ]} />
    </Shell>
  );
}
