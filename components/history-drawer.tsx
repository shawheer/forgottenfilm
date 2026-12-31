"use client";

import { ArrowUpRight, Clock3, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { readHistory, type Investigation } from "../lib/history";

export function HistoryDrawer({ busy, onRestore, onClear }: {
  busy: boolean;
  onRestore: (entry: Investigation) => void;
  onClear: () => boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [entries, setEntries] = useState<Investigation[]>([]);
  const [clearCheck, setClearCheck] = useState(false);
  const [clearError, setClearError] = useState(false);

  function show() {
    setEntries(readHistory());
    setClearCheck(false);
    setClearError(false);
    dialog.current?.showModal();
  }

  function clear() {
    if (onClear()) {
      setEntries([]);
      setClearCheck(false);
    } else {
      setClearError(true);
    }
  }

  return (
    <>
      <button className="button secondary header-button" type="button" onClick={show}>
        <Clock3 size={16} aria-hidden="true" /> History
      </button>
      <dialog ref={dialog} className="history-drawer" aria-labelledby="history-title"
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="drawer-inner">
          <div className="drawer-top">
            <h2 id="history-title">Search history</h2>
            <button className="button icon-button secondary" type="button" aria-label="Close history"
              onClick={() => dialog.current?.close()}><X size={19} aria-hidden="true" /></button>
          </div>
          <p className="muted">Up to 15 recent searches are saved in this browser.</p>
          {entries.length === 0 ? <p className="empty-history">Your searches will appear here.</p> : (
            <>
              <ul className="history-list">
                {entries.map((entry) => (
                  <li key={entry.id}>
                    <button type="button" className="history-entry" disabled={busy}
                      onClick={() => { dialog.current?.close(); onRestore(entry); }}>
                      <span>
                        <strong>{entry.confirmedTitle ?? "Unconfirmed search"}</strong>
                        <span className="history-excerpt">{entry.request.description}</span>
                        <time dateTime={entry.date}>{new Date(entry.date).toLocaleDateString(undefined, { dateStyle: "medium" })}</time>
                      </span>
                      <ArrowUpRight aria-hidden="true" size={17} />
                    </button>
                  </li>
                ))}
              </ul>
              {clearCheck ? (
                <div className="clear-actions">
                  <button className="button primary" type="button" onClick={clear}>Clear all searches</button>
                  <button className="button secondary" type="button" onClick={() => setClearCheck(false)}>Cancel</button>
                </div>
              ) : (
                <button className="button secondary" type="button" onClick={() => setClearCheck(true)}>
                  <Trash2 size={16} aria-hidden="true" /> Clear history
                </button>
              )}
              {clearError && <p role="alert" className="error-text">This browser could not clear search history.</p>}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
