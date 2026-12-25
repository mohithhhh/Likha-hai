"use client";
import { useState } from "react";
import type { Language } from "@/lib/answer.ts";
import { MOST_PAGES } from "./pages.ts";
import type { useOwnPaper } from "./useOwnPaper.ts";
import { PROBLEMS } from "./words.ts";

type Props = { own: ReturnType<typeof useOwnPaper>; language: Language };

export function AddPaper({ own, language }: Props) {
  const [password, setPassword] = useState("");
  const { stage, pages, locked, left } = own;
  const busy = stage !== "adding";
  const done = pages.filter((page) => page.lines).length;
  const pick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    void own.add(files);
  };
  const full = pages.length >= MOST_PAGES;

  return (
    <div className="desk">
      <section className="add" aria-label="Add your policy">
        <h2>{pages.length === 0 ? "Check your own policy" : stage === "reading" ? `Reading your policy: ${done} of ${pages.length} done` : `${pages.length} ${pages.length === 1 ? "page" : "pages"} added`}</h2>
        {pages.length === 0 && (
          <p>Add the <b>benefit illustration</b>: the pages that show your premium, years and amounts. Ask the agent for it before you sign. English papers work best for now.</p>
        )}
        {own.problem && <p className="problem" role="alert" lang={language}>{(PROBLEMS[own.problem] ?? PROBLEMS.unreadable)[language]}</p>}
        {left > 0 && <p className="caution">We can read {MOST_PAGES} pages at a time, so {left} {left === 1 ? "page was" : "pages were"} left out. An answer can miss what those pages say.</p>}

        {locked ? (
          <form className="unlock" onSubmit={(event) => { event.preventDefault(); void own.add(locked, password); setPassword(""); }}>
            <label htmlFor="pdf-password">This PDF has a password. Insurers often use your date of birth or phone number. It stays on this device.</label>
            <div>
              <input id="pdf-password" type="password" autoComplete="off" value={password} onChange={(event) => setPassword(event.target.value)} />
              <button type="submit" disabled={!password || busy}>Open</button>
            </div>
          </form>
        ) : (
          <>
            {pages.length > 0 && (
              <ol className="pages">
                {pages.map((page, index) => (
                  <li key={page.id} className={page.lines ? "read" : stage === "reading" ? "reading" : ""}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={page.src} width={page.width} height={page.height} alt={`Page ${index + 1}`} />
                    <span>{index + 1}</span>
                    {!busy && <button type="button" onClick={() => own.remove(page.id)} aria-label={`Remove page ${index + 1}`}>×</button>}
                  </li>
                ))}
              </ol>
            )}
            {stage === "opening" && <p className="checking" role="status">Opening…</p>}
            {stage === "reading" && <button type="button" className="quiet" onClick={own.clear}>Cancel</button>}
            {!busy && (
              <div className="choices">
                {pages.length > 0 && <button type="button" className="main" onClick={() => void own.read()}>{own.problem && done > 0 ? "Try the rest again" : "Read my policy"}</button>}
                {!full && (
                  <>
                    <label className={pages.length === 0 ? "main" : ""}>
                      {pages.length === 0 ? "Take a photo" : "Take another photo"}
                      <input type="file" accept="image/*" capture="environment" onChange={pick} />
                    </label>
                    <label>
                      {pages.length === 0 ? "Choose a PDF or photos" : "Add more files"}
                      <input type="file" accept="application/pdf,image/*" multiple onChange={pick} />
                    </label>
                  </>
                )}
              </div>
            )}
          </>
        )}
        <div className="privacy">
          <p>Cover names and policy numbers first if you can. Your pages go to Sarvam AI to be read, and it keeps them for up to 8 days. This app doesn&apos;t save them: close this tab and they&apos;re gone from here.</p>
          <p lang="hi">हो सके तो नाम और पॉलिसी नंबर ढक दीजिए। पन्ने पढ़ने के लिए Sarvam AI को भेजे जाते हैं, जो उन्हें 8 दिन तक रखता है। यह ऐप उन्हें सेव नहीं करता।</p>
        </div>
      </section>
    </div>
  );
}
