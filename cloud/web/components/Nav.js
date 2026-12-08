import Link from "next/link";
const tabs = [["/", "Overview"], ["/people", "People"], ["/companies", "Companies"], ["/outbox", "Outbox"], ["/conversations", "Conversations"]];
export default function Nav({ email }) {
  return (
    <header className="nav">
      <strong>Outreach</strong>
      <nav>{tabs.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</nav>
      <form action="/signout" method="post"><span>{email}</span><button>Sign out</button></form>
    </header>
  );
}
