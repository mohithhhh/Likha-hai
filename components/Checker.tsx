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
import { PROBLEMS, UI, verdictOf } from "./words.ts";

const SAVED = savedAnswers as unknown as Record<string, Reply>;
const TIMEOUT = 40_000;
const BUSY_WAIT = 5_000;
const REMEMBER = "likha-hai-language";

type Input = { text: string } | { clip: Blob };
/** One answer on screen. `sample` is set when it came from a ready-made promise. */
type Entry = { reply: Reply; language: Language; sample?: string };
const savedEntry = (sample: string, language: Language): Entry => ({ reply: SAVED[`${sample}-${language}`], language, sample });

// Checked live, because we don't know what the visitor's paper says.
const ANY_PAPER: Suggestion[] = [
  { id: "own-once", text: { hi: "बस एक बार पैसा देना है।", en: "You only pay once." } },
  { id: "own-fd", text: { hi: "यह बिल्कुल FD जैसा है।", en: "It's just like a fixed deposit." } },
  { id: "own-anytime", text: { hi: "पैसा कभी भी निकाल सकते हैं।", en: "You can withdraw your money anytime." } },
  { id: "own-guaranteed", text: { hi: "पूरी रक़म की गारंटी है।", en: "The full amount is guaranteed." } },
];

export function Checker() {
  const [paperId, setPaperId] = useState<PaperId | "own">("suraksha-bachat");
  const [language, setLanguage] = useState<Language>("hi");
  const [shown, setShown] = useState<Entry | null>(null);
  const [history, setHistory] = useState<Entry[]>([]);
  const [paperOpen, setPaperOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const voice = useVoice();
  const stage = useRef<HTMLDivElement>(null);
  const lastInput = useRef<Input | null>(null);
  const request = useRef<AbortController | null>(null);
  const own = useOwnPaper();
  const sample = SAMPLES.find((item) => item.id === paperId);
  const ready = Boolean(sample) || own.stage === "ready";
  const ownBody = own.body;
  const ui = UI[language];
  const reply = shown?.reply ?? null;

  const { play, stop, unlock } = voice;
  const cancel = useCallback(() => {
    request.current?.abort();
    request.current = null;
    setChecking(false);
    setWaiting(false);
  }, []);
  useEffect(() => cancel, [cancel]);

  useEffect(() => {
    try {
      if (localStorage.getItem(REMEMBER) === "en") setLanguage("en");
    } catch {
      // Private windows may refuse storage. Hindi is fine.
    }
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    // Each answer starts at its headline, wherever the last one was scrolled to.
    void stage.current?.scrollTo({ top: 0 });
  }, [shown, checking, paperId]);

  const show = useCallback((next: Entry) => {
    setShown(next);
    // The same promise asked in the other language replaces the earlier one.
    const same = (item: Entry) => (next.sample ? item.sample === next.sample : item.reply.said === next.reply.said);
    setHistory((past) => [next, ...past.filter((item) => !same(item))].slice(0, 12));
    void play(next.reply.audio);
  }, [play]);

  const check = useCallback(async (input: Input, answerIn: Language) => {
    cancel();
    lastInput.current = input;
    const mine = new AbortController();
    request.current = mine;
    setProblem(null);
    setShown(null);
    setChecking(true);
    const timer = setTimeout(() => mine.abort("timeout"), TIMEOUT);
    const form = new FormData();
    form.set("paper", paperId);
    if (paperId === "own" && ownBody) form.set("own", ownBody);
    form.set("language", answerIn);
    if ("text" in input) form.set("text", input.text);
    else form.set("audio", input.clip, `promise.${input.clip.type.includes("mp4") ? "m4a" : input.clip.type.includes("ogg") ? "ogg" : "webm"}`);
    try {
      const ask = async () => {
        const response = await fetch("/api/check", { method: "POST", body: form, signal: mine.signal });
        // Vercel's own limit answers without JSON.
        return { response, body: await response.json().catch(() => ({ error: response.status === 429 ? "slow_down" : "failed" })) };
      };
      let { response, body } = await ask();
      if (body.error === "busy" && request.current === mine) {
        // Sarvam is getting too many requests at once. Wait a little and try once more before giving up.
        setWaiting(true);
        await new Promise((done) => setTimeout(done, BUSY_WAIT));
        if (request.current !== mine) return;
        ({ response, body } = await ask());
      }
      if (request.current !== mine) return;
      if (response.ok) show({ reply: body as Reply, language: answerIn });
      else setProblem(body.error in PROBLEMS ? body.error : "failed");
    } catch {
      if (request.current === mine) setProblem("failed");
    } finally {
      clearTimeout(timer);
      if (request.current === mine) cancel();
    }
  }, [cancel, ownBody, paperId, show]);

  const onClip = useCallback((clip: Blob) => void check({ clip }, language), [check, language]);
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
      return void check({ text: suggestion.text[language] }, language);
    }
    cancel();
    setProblem(null);
    show(savedEntry(suggestion.id, language));
  };
  /** Shows an answer in the chosen language, asking again if we only have it in the other one. */
  const openEntry = (entry: Entry, wanted: Language) => {
    cancel();
    setProblem(null);
    if (entry.language === wanted) show(entry);
    else if (entry.sample) show(savedEntry(entry.sample, wanted));
    else {
      unlock();
      void check({ text: entry.reply.said }, wanted);
    }
  };
  const reset = () => {
    cancel();
    stop();
    setShown(null);
    setProblem(null);
    setPaperOpen(false);
  };
  const choosePaper = (id: PaperId | "own") => {
    if (id === paperId) return;
    reset();
    setHistory([]);
    setPaperId(id);
  };
  const chooseLanguage = (next: Language) => {
    if (next === language) return;
    setLanguage(next);
    try {
      localStorage.setItem(REMEMBER, next);
    } catch {
      // Not remembered, but it still switches.
    }
    if (shown) openEntry(shown, next);
    else if (checking && lastInput.current) {
      unlock();
      void check(lastInput.current, next);
    }
  };
  const closePaper = useCallback(() => setPaperOpen(false), []);

  const listening = recorder.state !== "idle";
  const earlier = history.filter((item) => item !== shown);

  const tone = !reply ? "idle" : reply.kind;
  const pictures = sample
    ? Array.from({ length: sample.pages }, (_, index) => ({ src: `/papers/${sample.id}-${index + 1}.webp`, width: 1240, height: 1754 }))
    : own.stage === "ready" ? own.pages : [];

  return (
    <main
      className={`app ${tone}`}
      onPointerDownCapture={({ currentTarget, clientX, clientY }) => {
        // The answer's colour spreads from the last place that was touched.
        currentTarget.style.setProperty("--x", `${clientX}px`);
        currentTarget.style.setProperty("--y", `${clientY}px`);
      }}
    >
      {reply && <div className="flood" key={reply.audio} aria-hidden />}
      <header>
        <h1><span>{ui.brand}</span></h1>
        <div className="switch" role="group" aria-label={ui.language}>
          <button type="button" lang="hi" aria-pressed={language === "hi"} onClick={() => chooseLanguage("hi")}>हिन्दी</button>
          <button type="button" lang="en" aria-pressed={language === "en"} onClick={() => chooseLanguage("en")}>English</button>
        </div>
      </header>

      <nav className="papers" aria-label={ui.policy}>
        {SAMPLES.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={id === paperId} onClick={() => choosePaper(id)}>{name[language]}</button>
        ))}
        <button type="button" className="yours" aria-pressed={!sample} onClick={() => choosePaper("own")}>{ui.yours}</button>
      </nav>

      <div className="stage" ref={stage}>
        {!ready ? <AddPaper own={own} language={language} /> : (
          <div className="talkback">
            {problem && <p className="problem" role="alert">{PROBLEMS[problem][language]}</p>}
            {checking && <p className="checking" role="status"><span>{waiting ? ui.waiting : ui.checking}</span></p>}
            {reply && (
              <Answer
                key={reply.audio + reply.said} reply={reply} language={language} picture={reply.line ? pictures[reply.line.page - 1] : undefined}
                playing={voice.playing} blocked={voice.blocked} onPlay={() => void play(reply.audio)} onStop={stop} onOpen={() => setPaperOpen(true)}
              />
            )}
            {!reply && !checking && (
              <div className="intro">
                <h2>{sample ? ui.headline : ui.ownHeadline}</h2>
                <p>{sample ? ui.subline : ui.ownSubline}</p>
              </div>
            )}
            {!sample && !reply && !checking && own.noFacts && <p className="caution">{ui.noFacts}</p>}
            {!sample && !checking && own.left > 0 && <p className="caution">{ui.missed(own.left)}</p>}
            {!checking && (
              <div className="tries">
                <h3>{reply ? ui.another : ui.pick}</h3>
                <ul>
                  {(sample?.suggestions ?? ANY_PAPER).filter((item) => item.id !== shown?.sample && item.text[language] !== reply?.said).map((suggestion) => (
                    <li key={suggestion.id}><button type="button" onClick={() => tryPromise(suggestion)}>{suggestion.text[language]}</button></li>
                  ))}
                </ul>
              </div>
            )}
            {earlier.length > 0 && !checking && (
              <div className="earlier">
                <h3>{ui.checked}</h3>
                <ul>
                  {earlier.map((item) => (
                    <li key={item.reply.said}>
                      <button type="button" onClick={() => openEntry(item, language)}>
                        <i className={item.reply.kind} aria-hidden /> <span>{item.sample ? SAVED[`${item.sample}-${language}`].said : item.reply.said}</span> <em>{verdictOf(item.reply)[language]}</em>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!sample && !checking && <button type="button" className="quiet" onClick={() => { reset(); setHistory([]); own.clear(); }}>{ui.different}</button>}
            {!reply && !checking && pictures[0] && (
              <button type="button" className="peek" onClick={() => setPaperOpen(true)}>
                <img src={pictures[0].src} width={pictures[0].width} height={pictures[0].height} alt="" /><span>{ui.open}</span>
              </button>
            )}
            <p className="note">{sample ? `${ui.samples} ` : ""}{ui.note}</p>
          </div>
        )}
      </div>

      {pictures.length > 0 && (
        <PaperView paper={paperId} name={sample ? sample.name[language] : ui.yours} pages={pictures} reply={reply} open={paperOpen} close={ui.close} onClose={closePaper} />
      )}

      {ready && (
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
            {recorder.state === "recording" ? <span className="wave" aria-hidden><i /><i /><i /><i /><i /></span> : (
              <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
              </svg>
            )}
            <b>{recorder.state === "starting" ? ui.allow : listening ? ui.listening : ui.hold}</b>
          </button>
          <form onSubmit={(event) => { event.preventDefault(); const text = typed.trim(); if (!text) return; unlock(); setTyped(""); void check({ text }, language); }}>
            <input value={typed} onChange={(event) => setTyped(event.target.value)} maxLength={300} placeholder={ui.type} aria-label={ui.typeLabel} enterKeyHint="go" />
            <button type="submit" disabled={!typed.trim() || checking}>{ui.check}</button>
          </form>
        </div>
      )}
    </main>
  );
}
