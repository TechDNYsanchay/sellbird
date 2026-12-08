import Shell from "@/components/Shell";
import Table from "@/components/Table";
import { supabaseServer } from "@/lib/supabase";
import { when, name } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function People({ searchParams }) {
  const q = (searchParams?.q || "").replace(/[,()*%\\]/g, " ").trim().slice(0, 80);
  let query = supabaseServer().from("sb_prospects").select("*").order("updated_at", { ascending: false }).limit(300);
  if (q) query = query.or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%,company.ilike.%${q}%`);
  const { data } = await query;
  return (
    <Shell>
      <h1>People</h1>
      <form className="search"><input name="q" defaultValue={q} placeholder="Search name, email or company" /><button>Search</button></form>
      <Table rows={data} cols={[
        ["Name", name], ["Title", (r) => r.title], ["Company", (r) => r.company],
        ["Email", (r) => r.email && <>{r.email} <span className="pill">{r.email_status || "unknown"}</span></>],
        ["Stage", (r) => <span className="pill">{r.stage}</span>], ["Score", (r) => r.score],
        ["Next step", (r) => r.next_step], ["Updated", (r) => when(r.updated_at)],
      ]} />
    </Shell>
  );
}
