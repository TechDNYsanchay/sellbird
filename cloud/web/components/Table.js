export default function Table({ cols, rows, empty = "Nothing here yet." }) {
  if (!rows?.length) return <p className="muted">{empty}</p>;
  return (
    <div className="tablewrap"><table>
      <thead><tr>{cols.map(([label]) => <th key={label}>{label}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}>{cols.map(([label, f]) => <td key={label}>{f(r) ?? "—"}</td>)}</tr>)}</tbody>
    </table></div>
  );
}
