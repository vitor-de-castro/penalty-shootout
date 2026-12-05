import type { Score } from "../game/types";

export function ScoreTable({ list }: { list: Score[] }) {
  return (
    <ol className="table">
      {list.length === 0 && <li className="empty">No scores yet</li>}
      {list.map((r, i) => (
        <li key={i}><b>{r.s}</b> <span>{r.t}</span> <em>{r.d}</em></li>
      ))}
    </ol>
  );
}
