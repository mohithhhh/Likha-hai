"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Language } from "@/lib/answer.ts";
import type { Reply } from "@/lib/reply.ts";
import { SAMPLES, type PaperId, type Suggestion } from "@/lib/samples.ts";
import savedAnswers from "@/lib/saved.json";
import { AddPaper } from "./AddPaper.tsx";
import { Answer } from "./Answer.tsx";
import { PaperView } from "./PaperView.tsx";
import { useOwnPaper } from "./useOwnPaper.ts";
import { useRecorder } from "./useRecorder.ts";
import { useVoice } from "./useVoice.ts";
import { PROBLEMS, verdictOf } from "./words.ts";

const SAVED = savedAnswers as unknown as Record<string, Reply>;
const TIMEOUT = 25_000;

// Checked live, because we don't know what the visitor's paper says.
const ANY_PAPER: Suggestion[] = [
  { id: "own-once", text: "बस एक बार पैसा देना है।" },
  { id: "own-fd", text: "It's just like a fixed deposit." },
  { id: "own-anytime", text: "पैसा कभी भी निकाल सकते हैं।" },
  { id: "own-guaranteed", text: "The full amount is guaranteed." },
];

export function Checker() {
  const [paperId, setPaperId] = useState<PaperId | "own">("suraksha-bachat");
  const [language, setLanguage] = useState<Language>("hi");
  const [reply, setReply] = useState<Reply | null>(null);
  const [history, setHistory] = useState<Reply[]>([]);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const voice = useVoice();
  const request = useRef<AbortController | null>(null);
  const own = useOwnPaper();
  const sample = SAMPLES.find((item) => item.id === paperId);
  const ready = Boolean(sample) || own.stage === "ready";
  const ownBody = own.body;

  const { play, stop, unlock } = voice;
  const cancel = useCallback(() => {
    request.current?.abort();
    request.current = null;
    setChecking(false);
  }, []);
  useEffect(() => cancel, [cancel]);

  const show = useCallback((next: Reply) => {
    setReply(next);
    setHistory((past) => [next, ...past.filter((item) => item.said !== next.said)].slice(0, 12));
    void play(next.audio);
  }, [play]);

  const check = useCallback(async (input: { text: string } | { clip: Blob }) => {
    cancel();
    const mine = new AbortController();
    request.current = mine;
    setProblem(null);
    setReply(null);
    setChecking(true);
    const timer = setTimeout(() => mine.abort("timeout"), TIMEOUT);
    const form = new FormData();
    form.set("paper", paperId);
    if (paperId === "own" && ownBody) form.set("own", ownBody);
    form.set("language", language);
    if ("text" in input) form.set("text", input.text);
    else form.set("audio", input.clip, `promise.${input.clip.type.includes("mp4") ? "m4a" : input.clip.type.includes("ogg") ? "ogg" : "webm"}`);
    try {
      const response = await fetch("/api/check", { method: "POST", body: form, signal: mine.signal });
      const body = await response.json();
      if (request.current !== mine) return;
      if (response.ok) show(body as Reply);
      else setProblem(body.error in PROBLEMS ? body.error : "failed");
    } catch {
      if (request.current === mine) setProblem("failed");
    } finally {
      clearTimeout(timer);
      if (request.current === mine) cancel();
    }
  }, [cancel, language, ownBody, paperId, show]);

  const onClip = useCallback((clip: Blob) => void check({ clip }), [check]);
  const recorder = useRecorder(onClip, setProblem);

  const startTalking = () => {
    if (recorder.state === "idle") {
      unlock();
      cancel();
      setProblem(null);
    }
    void recorder.press();
  };
  const tryPromise = (suggestion: Suggestion) => {
    if (!sample) {
      unlock();
      return void check({ text: suggestion.text });
    }
    cancel();
    setProblem(null);
    show(SAVED[`${suggestion.id}-${language}`]);
  };
  const reset = () => {
    cancel();
    stop();
    setReply(null);
    setProblem(null);
  };
  const choosePaper = (id: PaperId | "own") => {
    if (id === paperId) return;
    reset();
    setHistory([]);
    setPaperId(id);
  };
  const chooseLanguage = (next: Language) => {
    if (next === language) return;
    reset();
    setHistory([]);
    setLanguage(next);
  };

  const listening = recorder.state !== "idle";
  const earlier = history.filter((item) => item !== reply);

  return (
    <main className="app">
      <header>
        <h1><span lang="hi">लिखा है?</span> <small>Likha Hai?</small></h1>
        <div className="switch" role="group" aria-label="Answer language">
          <button type="button" lang="hi" aria-pressed={language === "hi"} onClick={() => chooseLanguage("hi")}>हिन्दी</button>
          <button type="button" aria-pressed={language === "en"} onClick={() => chooseLanguage("en")}>English</button>
        </div>
      </header>

      <div className="papers" role="group" aria-label="Policy">
        {SAMPLES.map(({ id, name, kind }) => (
          <button key={id} type="button" aria-pressed={id === paperId} onClick={() => choosePaper(id)}>
            <b>{name}</b> <span>{kind}</span>
          </button>
        ))}
        <button type="button" aria-pressed={!sample} onClick={() => choosePaper("own")}>
          <b>Your policy</b> <span>{own.stage === "ready" ? `${own.pages.length} ${own.pages.length === 1 ? "page" : "pages"}` : own.stage === "reading" ? "Reading…" : "Add yours"}</span>
        </button>
      </div>

      {sample ? (
        <PaperView
          paper={sample.id} name={`${sample.name}, sample policy`} trim reply={reply}
          pages={Array.from({ length: sample.pages }, (_, index) => ({ src: `/papers/${sample.id}-${index + 1}.webp`, width: 1240, height: 1754 }))}
        />
      ) : own.stage === "ready" ? (
        <PaperView paper="own" name="Your policy" trim={false} pages={own.pages} reply={reply} />
      ) : (
        <AddPaper own={own} language={language} />
      )}

      {ready && <div className="dock">
        <div className="talkback">
          {problem && <p className="problem" role="alert" lang={language}>{PROBLEMS[problem][language]}</p>}
          {checking && <p className="checking" role="status">Checking the paper…</p>}
          {reply && (
            <Answer reply={reply} language={language} playing={voice.playing} blocked={voice.blocked} onPlay={() => void play(reply.audio)} onStop={stop} />
          )}
          {!reply && !checking && (
            <div className="intro">
              <h2>{sample ? "You be the agent. Get a lie past it." : "What were you told about this policy?"}</h2>
              <p>{sample ? "Say anything you like about this policy. The paper answers." : "Say it the way the agent said it. Your paper answers."}</p>
            </div>
          )}
          {!sample && !reply && !checking && own.noFacts && (
            <p className="caution">We couldn&apos;t find a premium or a payment period in these pages. Make sure this is the benefit illustration.</p>
          )}
          {!sample && !checking && own.left > 0 && (
            <p className="caution">{own.left} {own.left === 1 ? "page was" : "pages were"} left out, so an answer can miss what {own.left === 1 ? "it says" : "they say"}.</p>
          )}
          {!checking && (
            <div className="tries">
              <h3>{reply ? "Try another" : "Or tap something agents say"}</h3>
              <ul>
                {(sample?.suggestions ?? ANY_PAPER).filter((item) => item.text !== reply?.said).map((suggestion) => (
                  <li key={suggestion.id}><button type="button" onClick={() => tryPromise(suggestion)}>{suggestion.text}</button></li>
                ))}
              </ul>
            </div>
          )}
          {earlier.length > 0 && !checking && (
            <div className="earlier">
              <h3>Checked so far</h3>
              <ul>
                {earlier.map((item) => (
                  <li key={item.said}>
                    <button type="button" onClick={() => { setProblem(null); setReply(item); void play(item.audio); }}>
                      <i className={item.kind} aria-hidden /> <span>{item.said}</span> <em lang={language}>{verdictOf(item)[language]}</em>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!sample && !checking && <button type="button" className="quiet" onClick={() => { reset(); setHistory([]); own.clear(); }}>Use a different policy</button>}
          <p className="note">
            {sample ? "Fictional sample policies. " : ""}This checks what the paper says; it isn&apos;t financial advice. We don&apos;t keep your recording. Sarvam AI turns it into text.
          </p>
        </div>

        <div className="ask">
          <button
            type="button"
            className={`talk ${recorder.state}`}
            onPointerDown={(event) => { if (event.button === 0) { event.currentTarget.setPointerCapture(event.pointerId); startTalking(); } }}
            onPointerUp={recorder.release}
            onPointerCancel={recorder.release}
            onContextMenu={(event) => event.preventDefault()}
            onClick={(event) => { if (event.detail === 0) startTalking(); }}
          >
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
            <span>
              <b lang="hi">{listening ? "सुन रहे हैं…" : "दबाकर बोलिए"}</b>
              <small>{recorder.state === "starting" ? "Allow the microphone" : listening ? "Listening. Let go when done" : "Hold and say the promise"}</small>
            </span>
          </button>
          <form onSubmit={(event) => { event.preventDefault(); const text = typed.trim(); if (!text) return; unlock(); setTyped(""); void check({ text }); }}>
            <input value={typed} onChange={(event) => setTyped(event.target.value)} maxLength={300} placeholder="Or type it, in Hindi or English" aria-label="Type the promise" enterKeyHint="go" />
            <button type="submit" disabled={!typed.trim() || checking}>Check</button>
          </form>
        </div>
      </div>}
    </main>
  );
}
