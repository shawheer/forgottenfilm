"use client";

import { ArrowRight, Check, Info, LoaderCircle, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { HistoryDrawer } from "../components/history-drawer";
import { MovieCard } from "../components/movie-card";
import { readHistory, writeHistory, type Investigation } from "../lib/history";
import { searchLimits, titleKey, type SearchRequest, type SearchResult } from "../lib/search";

type SearchAttempt = { request: SearchRequest; id: string };

export default function Home() {
  const [description, setDescription] = useState("");
  const [investigation, setInvestigation] = useState<Investigation | null>(null);
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState<SearchAttempt | null>(null);
  const [storageNotice, setStorageNotice] = useState("");
  const locked = useRef(false);
  const descriptionInput = useRef<HTMLTextAreaElement>(null);
  const outcome = useRef<HTMLDivElement>(null);
  const moveToOutcome = useRef(false);

  useEffect(() => {
    if (!busy && moveToOutcome.current) {
      moveToOutcome.current = false;
      outcome.current?.focus({ preventScroll: true });
      outcome.current?.scrollIntoView({ block: "start" });
    }
  }, [busy, investigation, error]);

  function save(entry: Investigation) {
    const entries = [entry, ...readHistory().filter((item) => item.id !== entry.id)].slice(0, 15);
    setStorageNotice(writeHistory(entries) ? "" : "This browser could not save search history.");
  }

  async function runSearch(attempt: SearchAttempt) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setRetry(null);
    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(attempt.request),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload) {
        setError(typeof payload?.error === "string" ? payload.error : "The search could not be completed. Please try again.");
        setRetry(attempt);
        return;
      }

      const result = payload as SearchResult;
      const entry = {
        id: attempt.id,
        date: new Date().toISOString(),
        request: attempt.request,
        result,
        confirmedTitle: null,
      };
      setInvestigation(entry);
      setDetail("");
      save(entry);
    } catch {
      setError("The connection dropped. Try again with the same clues.");
      setRetry(attempt);
    } finally {
      moveToOutcome.current = true;
      locked.current = false;
      setBusy(false);
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    const text = description.trim();
    if (text.length < 8) {
      setError("Add at least eight characters about the movie.");
      setRetry(null);
      descriptionInput.current?.focus();
      return;
    }

    setInvestigation(null);
    setDetail("");
    setStorageNotice("");
    void runSearch({ request: { description: text, answers: [], excludedTitles: [] }, id: crypto.randomUUID() });
  }

  function refine(answer: string) {
    if (!investigation) return;
    const { id, request, result } = investigation;
    const trimmed = answer.trim();
    if (trimmed && request.answers.length >= searchLimits.answers) return;
    if (!trimmed && !request.excludedTitles.length) return;
    const answers = trimmed ? [...request.answers, {
      question: result.followUp?.question ?? "What else do you remember?",
      answer: trimmed,
    }] : request.answers;
    void runSearch({ id, request: { ...request, answers } });
  }

  function reject(title: string) {
    if (!investigation || investigation.request.excludedTitles.length >= searchLimits.exclusions) return;
    const matches = investigation.result.matches.filter((movie) => titleKey(movie.title) !== titleKey(title));
    const entry: Investigation = {
      ...investigation,
      date: new Date().toISOString(),
      request: { ...investigation.request, excludedTitles: [...investigation.request.excludedTitles, title] },
      result: {
        ...investigation.result,
        matches,
        status: matches.length ? "matches_found" : investigation.result.followUp ? "needs_more_details" : "no_match",
      },
    };
    setInvestigation(entry);
    setRetry(null);
    setError("");
    save(entry);
  }

  function confirm(title: string) {
    if (!investigation) return;
    const entry = { ...investigation, date: new Date().toISOString(), confirmedTitle: title };
    setInvestigation(entry);
    setRetry(null);
    setError("");
    moveToOutcome.current = true;
    save(entry);
  }

  function startOver(entry?: Investigation) {
    setInvestigation(entry ?? null);
    setDescription(entry?.request.description ?? "");
    setDetail("");
    setError("");
    setRetry(null);
    setStorageNotice("");
    if (entry) moveToOutcome.current = true;
    else {
      descriptionInput.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }

  const request = investigation?.request;
  const result = investigation?.result;
  const followUp = result?.followUp;
  const confirmed = result?.matches.find((movie) => movie.title === investigation?.confirmedTitle);
  const validationError = error && !retry ? error : "";
  const detailLimit = (request?.answers.length ?? 0) >= searchLimits.answers;
  const exclusionLimit = (request?.excludedTitles.length ?? 0) >= searchLimits.exclusions;

  return (
    <>
      <div className="art" aria-hidden="true" />
      <header className="site-header page-width">
        <a className="wordmark" href="/" aria-label="Forgotten Film home">Forgotten Film</a>
        <HistoryDrawer busy={busy} onRestore={startOver} onClear={() => writeHistory([])} />
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <h1 id="hero-title">What was that movie?</h1>
          <p className="lead">Describe a scene, a line, or a detail you remember.</p>

          <form className="composer glass" onSubmit={submitSearch} aria-busy={busy}>
            <label htmlFor="movie-memory">What do you remember?</label>
            <textarea id="movie-memory" ref={descriptionInput} value={description} disabled={busy}
              maxLength={searchLimits.description} rows={3}
              placeholder="There was a scene where…"
              aria-invalid={Boolean(validationError)}
              aria-describedby={validationError ? "memory-error" : undefined}
              onChange={(event) => { setDescription(event.target.value); setRetry(null); setError(""); }} />
            {validationError && <p id="memory-error" className="error-text" role="alert">{validationError}</p>}
            <div className="composer-footer">
              <span className="counter">{description.length.toLocaleString("en-US")} / 2,000</span>
              <button type="submit" className="button primary search-button" disabled={busy}>
                {busy ? "Searching…" : "Find my film"}
                {busy ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <span aria-hidden="true">→</span>}
              </button>
            </div>
          </form>

          <p className="example">Try a clue
            <button type="button" disabled={busy} onClick={() => {
              setDescription("People enter dreams within dreams. In one scene, a city street folds over itself.");
              setError("");
              setRetry(null);
              descriptionInput.current?.focus();
            }}>
              A city folds in half <span aria-hidden="true">↗</span>
            </button>
          </p>
        </section>

        <div ref={outcome} tabIndex={-1} className="outcome">
          {busy && <div role="status" className="notice glass"><LoaderCircle className="spin" size={19} aria-hidden="true" /> Looking for films that fit your clues…</div>}
          {error && retry && (
            <div role="alert" className="notice glass error">
              <Info size={19} aria-hidden="true" />
              <span>{error}</span>
              <button type="button" className="button secondary" onClick={() => void runSearch(retry)}>Try again</button>
            </div>
          )}
          {confirmed ? (
            <section aria-labelledby="confirmed-title" className="results">
              <div className="results-heading">
                <h2 id="confirmed-title"><Check size={22} aria-hidden="true" /> Confirmed by you</h2>
                <button className="button secondary" type="button" disabled={busy} onClick={() => startOver()}>
                  <RotateCcw size={16} aria-hidden="true" /> New search
                </button>
              </div>
              <MovieCard movie={confirmed} />
              <p className="muted">{storageNotice || "This search is saved in your history."}</p>
            </section>
          ) : result && request && (
            <section aria-labelledby="results-title" className="results">
              <div className="results-heading">
                <h2 id="results-title">Possible films</h2>
                <button className="button secondary" type="button" disabled={busy} onClick={() => startOver()}>
                  <RotateCcw size={16} aria-hidden="true" /> New search
                </button>
              </div>
              {description.trim() !== request.description && <p className="notice glass">These results are for your last search. Select Find my film to search the edited description.</p>}
              {result.clues.length > 0 && (
                <div className="clue-row"><h3>Your clues</h3>
                  <ul className="chips">{result.clues.map((clue, index) => <li key={index}>{clue}</li>)}</ul>
                </div>
              )}
              {result.matches.length ? (
                <div className="movie-grid">
                  {result.matches.map((movie) => (
                    <MovieCard key={titleKey(movie.title)} movie={movie} actions={{
                      busy, rejectDisabled: exclusionLimit,
                      onConfirm: () => confirm(movie.title), onReject: () => reject(movie.title),
                    }} />
                  ))}
                </div>
              ) : (
                <p className="notice glass">
                  {request.excludedTitles.length ? "No candidates left. Refine the search to look for other films."
                    : result.status === "needs_more_details" ? "A little more detail could help narrow this down."
                      : "No plausible films came up. Try adding another detail."}
                </p>
              )}
              {request.excludedTitles.length > 0 && (
                <p className="exclusions"><strong>Ruled out</strong> {request.excludedTitles.join(" · ")}</p>
              )}
              {request.answers.length > 0 && (
                <details className="previous-details">
                  <summary>Previous details ({request.answers.length})</summary>
                  <ul>{request.answers.map(({ question, answer }, index) => <li key={index}>{question} <strong>{answer}</strong></li>)}</ul>
                </details>
              )}

              <section className="refinement-card glass" aria-labelledby="refinement-title">
                <p className="eyebrow">Refine your search</p>
                <h3 id="refinement-title">{followUp?.question ?? "What else do you remember?"}</h3>
                {detailLimit ? (
                  <p className="muted">You’ve added eight details. Start a new search to try a different description.</p>
                ) : (
                  <>
                    {followUp && followUp.options.length > 0 && <div className="refinement-options">
                      {followUp.options.map((option, index) => (
                        <button key={index} type="button" className="button secondary" disabled={busy} onClick={() => refine(option)}>{option}</button>
                      ))}
                    </div>}
                    <form className="refinement-form" onSubmit={(event) => { event.preventDefault(); refine(detail); }}>
                      <label className="sr-only" htmlFor="extra-detail">Another detail</label>
                      <input id="extra-detail" value={detail} disabled={busy} placeholder="Add a detail you remember…"
                        maxLength={searchLimits.detail} onChange={(event) => setDetail(event.target.value)} />
                      <button className="button primary" type="submit" disabled={busy || (!detail.trim() && !request.excludedTitles.length)}>
                        Refine search <ArrowRight size={17} aria-hidden="true" />
                      </button>
                    </form>
                  </>
                )}
                {detailLimit && request.excludedTitles.length > 0 && (
                  <button type="button" className="button secondary" disabled={busy} onClick={() => refine("")}>Search without ruled-out films</button>
                )}
                {exclusionLimit && <p className="muted">Start a new search to rule out more films.</p>}
              </section>
              {storageNotice && <p className="muted" role="status">{storageNotice}</p>}
            </section>
          )}
        </div>
      </main>

      <footer className="site-footer">
        <p>Clues are sent to Gemini. Avoid personal information.</p>
        {Boolean(result?.matches.length) && (
          <details className="credits">
            <summary>Poster credits</summary>
            <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">
              <img src="/tmdb.svg" width="100" height="13" alt="TMDB" />
            </a>
            <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
            <p>Poster paths and IDs adapted from <a href="https://www.kaggle.com/datasets/alanvourch/tmdb-movies-daily-updates">Alan Vourc’h’s TMDB dataset</a> (<a href="/films/LICENSE.txt">Apache 2.0</a>). Rotten Tomatoes IDs via Wikidata.</p>
          </details>
        )}
      </footer>
    </>
  );
}
