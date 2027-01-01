"use client";

import { ArrowUpRight, Check, CircleHelp, X } from "lucide-react";
import { useEffect, useState } from "react";
import { filmKey, filmResources, lookupFilm } from "../lib/catalogue";
import type { Movie } from "../lib/search";

const strengthLabels = { strong: "Strong match", possible: "Possible match", weak: "Weak match" };
type Actions = {
  busy: boolean;
  rejectDisabled: boolean;
  onConfirm: () => void;
  onReject: () => void;
};

export function MovieCard({ movie, actions }: { movie: Movie; actions?: Actions }) {
  const key = filmKey(movie);
  const [record, setRecord] = useState<{ key: string; info: Awaited<ReturnType<typeof lookupFilm>> }>();
  const [loaded, setLoaded] = useState("");
  useEffect(() => {
    let active = true;
    lookupFilm(key).then((info) => { if (active) setRecord({ key, info }); });
    return () => { active = false; };
  }, [key]);

  const { poster, links } = filmResources(movie.title, record?.key === key ? record.info : undefined);
  const metadata = [movie.year, ...movie.genres].filter(Boolean).join(" · ");

  return (
    <article className="ticket glass">
      <div className="poster">
        <div className="type-cover" aria-hidden="true">
          <span>{movie.title}</span>
          {movie.year && <small>{movie.year}</small>}
        </div>
        {poster && (
          <img key={poster} src={poster} loading="lazy" referrerPolicy="no-referrer" alt={movie.title + " poster"}
            width={342} height={513} style={{ opacity: loaded === poster ? 1 : 0 }}
            onLoad={() => setLoaded(poster)} onError={() => setLoaded("")} />
        )}
      </div>
      <div className="movie-body">
        <p className="eyebrow">{strengthLabels[movie.strength]}</p>
        <h3>{movie.title}</h3>
        {metadata && <p className="movie-meta">{metadata}</p>}
        <p className="reason">{movie.reason}</p>
        {movie.matchingClues.length > 0 && (
          <ul className="evidence" aria-label="Matching details">
            {movie.matchingClues.map((clue, index) => (
              <li key={index}><Check aria-hidden="true" size={15} /><span>{clue}</span></li>
            ))}
          </ul>
        )}
        {movie.conflicts.length > 0 && (
          <ul className="evidence conflicts" aria-label="Possible conflicts">
            {movie.conflicts.map((clue, index) => (
              <li key={index}><CircleHelp aria-hidden="true" size={15} /><span>{clue}</span></li>
            ))}
          </ul>
        )}
        <div className="film-links">
          {links.map(({ name, direct, href }) => (
            <a key={name} href={href} target="_blank" rel="noopener noreferrer"
              aria-label={direct ? movie.title + " on " + name : "Search " + name + " for " + movie.title}>
              {name} <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
      <div className="ticket-bottom">
        <p className="source-label">AI suggestion · Unverified</p>
        {actions && <div className="movie-actions">
          <button className="button primary" type="button" disabled={actions.busy} onClick={actions.onConfirm}>
            <Check aria-hidden="true" size={16} /> That’s it
          </button>
          <button className="button secondary" type="button" disabled={actions.busy || actions.rejectDisabled} onClick={actions.onReject}>
            <X aria-hidden="true" size={16} /> Not this one
          </button>
        </div>}
      </div>
    </article>
  );
}
