"use client";
import { useState } from "react";
import type { Language } from "@/lib/answer.ts";
import { MOST_PAGES } from "./pages.ts";
import type { useOwnPaper } from "./useOwnPaper.ts";
import { PROBLEMS, UI } from "./words.ts";

type Props = { own: ReturnType<typeof useOwnPaper>; language: Language };

export function AddPaper({ own, language }: Props) {
  const [password, setPassword] = useState("");
  const { stage, pages, locked, left } = own;
  const ui = UI[language];
  const busy = stage !== "adding";
  const done = pages.filter((page) => page.lines).length;
  const pick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    void own.add(files);
  };
  const full = pages.length >= MOST_PAGES;

  return (
    <section className="add" aria-label={ui.addTitle}>
      <h2>{pages.length === 0 ? ui.addTitle : stage === "reading" ? ui.reading(done, pages.length) : ui.added(pages.length)}</h2>
      {pages.length === 0 && <p>{ui.addText}</p>}
      {own.problem && <p className="problem" role="alert">{(PROBLEMS[own.problem] ?? PROBLEMS.unreadable)[language]}</p>}
      {left > 0 && <p className="caution">{ui.limit(MOST_PAGES, left)}</p>}

      {locked ? (
        <form className="unlock" onSubmit={(event) => { event.preventDefault(); void own.add(locked, password); setPassword(""); }}>
          <label htmlFor="pdf-password">{ui.password}</label>
          <div>
            <input id="pdf-password" type="password" autoComplete="off" value={password} onChange={(event) => setPassword(event.target.value)} />
            <button type="submit" disabled={!password || busy}>{ui.unlock}</button>
          </div>
        </form>
      ) : (
        <>
          {pages.length > 0 && (
            <ol className="pages">
              {pages.map((page, index) => (
                <li key={page.id} className={page.lines ? "read" : stage === "reading" ? "reading" : ""}>
                  <img src={page.src} width={page.width} height={page.height} alt={ui.page(index + 1)} />
                  <span>{index + 1}</span>
                  {!busy && <button type="button" onClick={() => own.remove(page.id)} aria-label={ui.remove(index + 1)}>×</button>}
                </li>
              ))}
            </ol>
          )}
          {stage === "opening" && <p className="checking" role="status">{ui.opening}</p>}
          {stage === "reading" && <button type="button" className="quiet" onClick={own.clear}>{ui.cancel}</button>}
          {!busy && (
            <div className="choices">
              {pages.length > 0 && <button type="button" className="main" onClick={() => void own.read()}>{own.problem && done > 0 ? ui.retry : ui.read}</button>}
              {!full && (
                <>
                  <label className={pages.length === 0 ? "main" : ""}>
                    {pages.length === 0 ? ui.photo : ui.morePhoto}
                    <input type="file" accept="image/*" capture="environment" onChange={pick} />
                  </label>
                  <label>
                    {pages.length === 0 ? ui.files : ui.moreFiles}
                    <input type="file" accept="application/pdf,image/*" multiple onChange={pick} />
                  </label>
                </>
              )}
            </div>
          )}
        </>
      )}
      <p className="privacy">{ui.privacy}</p>
    </section>
  );
}
