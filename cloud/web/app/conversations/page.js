import Shell from "@/components/Shell";
import Table from "@/components/Table";
import { supabaseServer } from "@/lib/supabase";
import { when, name } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Conversations() {
  const sb = supabaseServer();
  const { data } = await sb.from("sb_conversations").select("*").order("updated_at", { ascending: false }).limit(200);
  const ids = [...new Set((data ?? []).map((r) => r.prospect_id).filter(Boolean))];
  const { data: ppl } = ids.length ? await sb.from("sb_prospects").select("id,first_name,last_name,email,company").in("id", ids) : { data: [] };
  const byId = Object.fromEntries((ppl ?? []).map((p) => [p.id, p]));
  return (
    <Shell>
      <h1>Conversations</h1>
      <Table rows={data} empty="No replies yet." cols={[
        ["Person", (r) => name(byId[r.prospect_id])], ["Company", (r) => byId[r.prospect_id]?.company],
        ["Intent", (r) => r.intent && <span className="pill">{r.intent}</span>], ["Stage", (r) => r.stage],
        ["Messages", (r) => r.message_count], ["Last message", (r) => r.last_message?.slice(0, 200)],
        ["Updated", (r) => when(r.updated_at)],
      ]} />
    </Shell>
  );
}
