import { Check, CircleHelp, Clapperboard, X } from "lucide-react";
import type { Movie } from "../lib/search";

const strengthLabels = { strong: "Strong match", possible: "Possible match", weak: "Weak match" };

export function MovieCard({ movie, busy, onConfirm, onReject, rejectDisabled }: {
  movie: Movie;
  busy: boolean;
  rejectDisabled: boolean;
  onConfirm: () => void;
  onReject: () => void;
}) {
  const metadata = [movie.year, ...movie.genres].filter(Boolean).join(" · ");

  return (
    <article className="movie-card">
      <div className="movie-top">
        <Clapperboard aria-hidden="true" size={23} />
        <span className={"strength " + movie.strength}>{strengthLabels[movie.strength]}</span>
      </div>
      <div className="movie-body">
        <h3>{movie.title}</h3>
        {metadata && <p className="movie-meta">{metadata}</p>}
        <p>{movie.reason}</p>
        {movie.matchingClues.length > 0 && (
          <ul className="evidence" aria-label="Matching details">
            {movie.matchingClues.map((clue, index) => (
              <li key={index}><Check aria-hidden="true" size={15} />{clue}</li>
            ))}
          </ul>
        )}
        {movie.conflicts.length > 0 && (
          <ul className="evidence conflicts" aria-label="Possible conflicts">
            {movie.conflicts.map((clue, index) => (
              <li key={index}><CircleHelp aria-hidden="true" size={15} />{clue}</li>
            ))}
          </ul>
        )}
      </div>
      <p className="source-label">AI suggestion · Unverified</p>
      <div className="movie-actions">
        <button className="button primary" type="button" disabled={busy} onClick={onConfirm}>
          <Check aria-hidden="true" size={16} /> That’s it
        </button>
        <button className="button secondary" type="button" disabled={busy || rejectDisabled} onClick={onReject}>
          <X aria-hidden="true" size={16} /> Not this one
        </button>
      </div>
    </article>
  );
}
