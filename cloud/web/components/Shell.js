import Nav from "./Nav";
import { requireTeam } from "@/lib/supabase";

export default async function Shell({ children }) {
  const { user, member } = await requireTeam();
  if (!member) {
    return (
      <main className="login">
        <h1>No access yet</h1>
        <p>{user?.email} is signed in but not on the team list. Ask an admin to add it to <code>cloud_team</code> in Supabase.</p>
        <form action="/signout" method="post"><button>Sign out</button></form>
      </main>
    );
  }
  return (<><Nav email={user.email} /><main className="page">{children}</main></>);
}
