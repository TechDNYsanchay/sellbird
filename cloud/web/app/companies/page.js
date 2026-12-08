import Shell from "@/components/Shell";
import Table from "@/components/Table";
import { supabaseServer } from "@/lib/supabase";
import { when } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Companies({ searchParams }) {
  const q = (searchParams?.q || "").replace(/[,()*%\\]/g, " ").trim().slice(0, 80);
  let query = supabaseServer().from("sb_companies").select("*").order("created_at", { ascending: false }).limit(300);
  if (q) query = query.or(`name.ilike.%${q}%,domain.ilike.%${q}%,location.ilike.%${q}%`);
  const { data } = await query;
  return (
    <Shell>
      <h1>Companies</h1>
      <form className="search"><input name="q" defaultValue={q} placeholder="Search name, website or location" /><button>Search</button></form>
      <Table rows={data} cols={[
        ["Company", (r) => r.name], ["Website", (r) => r.website ? <a href={r.website} target="_blank" rel="noreferrer">{r.domain || r.website}</a> : r.domain],
        ["Industry", (r) => r.industry], ["Location", (r) => r.location], ["Phone", (r) => r.phone],
        ["Signals", (r) => r.signals && Object.keys(r.signals).slice(0, 6).map((s) => <span key={s} className="pill">{s}</span>)],
        ["Found", (r) => when(r.created_at)],
      ]} />
    </Shell>
  );
}
