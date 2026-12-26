"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Language } from "@/lib/answer.ts";
import type { Reply } from "@/lib/reply.ts";
import { SAMPLES, type PaperId, type Suggestion } from "@/lib/samples.ts";
import savedAnswers from "@/lib/saved.json";
import savedPitches from "@/lib/saved-pitches.json";
import { AddPaper } from "./AddPaper.tsx";
import { Answer } from "./Answer.tsx";
import { PaperView } from "./PaperView.tsx";
import { finished, type Pitch, repliesOf, Scorecard } from "./Scorecard.tsx";
import { useOwnPaper } from "./useOwnPaper.ts";
import { useRecorder } from "./useRecorder.ts";
import { useVoice } from "./useVoice.ts";
import { PROBLEMS, UI, verdictOf } from "./words.ts";

const SAVED = savedAnswers as unknown as Record<string, Reply>;
const SAVED_PITCHES = savedPitches as Record<string, { answer: string; audio: string }>;
const TIMEOUT = 40_000;
const PITCH_TIMEOUT = 90_000;
const AT_ONCE = 3;
const BUSY_WAIT = 5_000;
const REMEMBER = "likha-hai-language";

type Input = { text: string } | { clip: Blob };
/** One answer on screen. `sample` is set when it came from a ready-made promise. */
type Entry = { reply: Reply; language: Language; sample?: string };
const savedEntry = (sample: string, language: Language): Entry => ({ reply: SAVED[`${sample}-${language}`], language, sample });

const pause = (time: number) => new Promise((done) => setTimeout(done, time));

/** Asks the server. If Sarvam is getting too many requests at once, waits a little and tries once more. */
async function askServer(form: FormData, signal: AbortSignal, onBusy?: () => void) {
  const ask = async () => {
    const response = await fetch("/api/check", { method: "POST", body: form, signal });
    // Vercel's own limit answers without JSON.
    return { ok: response.ok, body: await response.json().catch(() => ({ error: response.status === 429 ? "slow_down" : "failed" })) };
  };
  const first = await ask();
  if (first.body.error !== "busy") return first;
  onBusy?.();
  await pause(BUSY_WAIT);
  signal.throwIfAborted();
  return ask();
}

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
  const [pitch, setPitch] = useState<Pitch | null>(null);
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
  }, [shown, checking, paperId, pitch === null]);

  const show = useCallback((next: Entry) => {
    setPitch(null);
    setShown(next);
    // The same promise asked in the other language replaces the earlier one.
    const same = (item: Entry) => (next.sample ? item.sample === next.sample : item.reply.said === next.reply.said);
    setHistory((past) => [next, ...past.filter((item) => !same(item))].slice(0, 12));
    void play(next.reply.audio);
  }, [play]);

  const formFor = useCallback((answerIn: Language) => {
    const form = new FormData();
    form.set("paper", paperId);
    if (paperId === "own" && ownBody) form.set("own", ownBody);
    form.set("language", answerIn);
    return form;
  }, [ownBody, paperId]);

  /** Checks each promise of a pitch, fills in the scorecard as answers arrive, then speaks the summary. */
  const checkPitch = useCallback(async (start: Pitch) => {
    request.current?.abort();
    const mine = new AbortController();
    request.current = mine;
    setProblem(null);
    setShown(null);
    setChecking(false);
    setWaiting(false);
    setPitch(start);
    const timer = setTimeout(() => mine.abort("timeout"), PITCH_TIMEOUT);
    const parts = [...start.parts];
    const waitingFor = parts.flatMap((part, index) => (part.reply ? [] : [index]));
    const update = () => {
      if (request.current === mine) setPitch({ ...start, parts: [...parts] });
    };
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let index = waitingFor.shift(); index !== undefined; index = waitingFor.shift()) {
        const form = formFor(start.language);
        form.set("text", parts[index].text);
        form.set("one", "1");
        try {
          const { ok, body } = await askServer(form, mine.signal);
          parts[index] = ok ? { text: parts[index].text, reply: body as Reply } : { ...parts[index], failed: true };
        } catch {
          parts[index] = { ...parts[index], failed: true };
        }
        update();
      }
    }));
    clearTimeout(timer);
    if (request.current !== mine) return;
    const tickets = parts.flatMap((part) => (part.reply ? [new URL(part.reply.audio, location.href).searchParams.get("t")] : []));
    if (tickets.length < 2) return;
    try {
      const response = await fetch("/api/summary", { method: "POST", body: JSON.stringify({ tickets }), signal: mine.signal });
      if (!response.ok || request.current !== mine) return;
      const summary = await response.json();
      if (request.current !== mine) return;
      setPitch({ ...start, parts, summary });
      void play(summary.audio);
    } catch {
      // The scorecard is on screen either way.
    }
  }, [formFor, play]);

  const check = useCallback(async (input: Input, answerIn: Language) => {
    cancel();
    lastInput.current = input;
    const mine = new AbortController();
    request.current = mine;
    setProblem(null);
    setShown(null);
    setPitch(null);
    setChecking(true);
    const timer = setTimeout(() => mine.abort("timeout"), TIMEOUT);
    const form = formFor(answerIn);
    if ("text" in input) form.set("text", input.text);
    else form.set("audio", input.clip, `promise.${input.clip.type.includes("mp4") ? "m4a" : input.clip.type.includes("ogg") ? "ogg" : "webm"}`);
    try {
      const { ok, body } = await askServer(form, mine.signal, () => setWaiting(true));
      if (request.current !== mine) return;
      if (ok && body.promises) {
        const { promises, left } = body as { promises: string[]; left: number };
        void checkPitch({ parts: promises.map((text) => ({ text, reply: null })), left, language: answerIn, summary: null });
      } else if (ok) show({ reply: body as Reply, language: answerIn });
      else setProblem(body.error in PROBLEMS ? body.error : "failed");
    } catch {
      if (request.current === mine) setProblem("failed");
    } finally {
      clearTimeout(timer);
      if (request.current === mine) cancel();
    }
  }, [cancel, checkPitch, formFor, show]);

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
  const trySamplePitch = (wanted: Language) => {
    if (!sample) return;
    cancel();
    setProblem(null);
    setShown(null);
    const summary = SAVED_PITCHES[`${sample.pitch.id}-${wanted}`];
    setPitch({ parts: sample.pitch.parts.map((part) => ({ text: part.text[wanted], reply: SAVED[`${part.id}-${wanted}`] })), left: 0, language: wanted, summary, sample: sample.pitch.id });
    void play(summary.audio);
  };
  const pickPart = (index: number) => {
    const part = pitch?.parts[index];
    if (!pitch || !part) return;
    unlock();
    if (!part.reply) return void checkPitch({ ...pitch, parts: pitch.parts.map((item) => ({ text: item.text, reply: item.reply })), summary: null });
    if (!finished(pitch)) return;
    setShown({ reply: part.reply, language: pitch.language });
    void play(part.reply.audio);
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
    setPitch(null);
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
    if (pitch) {
      stop();
      if (pitch.sample) trySamplePitch(next);
      else {
        unlock();
        void checkPitch({ ...pitch, parts: pitch.parts.map(({ text }) => ({ text, reply: null })), language: next, summary: null });
      }
    } else if (shown) openEntry(shown, next);
    else if (checking && lastInput.current) {
      unlock();
      void check(lastInput.current, next);
    }
  };
  const closePaper = useCallback(() => setPaperOpen(false), []);

  const listening = recorder.state !== "idle";
  const earlier = history.filter((item) => item !== shown);

  const scored = pitch && !shown && finished(pitch) ? repliesOf(pitch) : [];
  const worst = (["conflict", "conditional", "not_found", "agree"] as const).find((kind) => scored.some((item) => item.kind === kind));
  const tone = reply?.kind ?? worst ?? "idle";
  const flood = reply?.audio ?? (worst && `pitch-${pitch?.language}`);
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
      {flood && <div className="flood" key={flood} aria-hidden />}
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
            {pitch && !shown && (
              <Scorecard
                pitch={pitch} language={language} playing={voice.playing} blocked={voice.blocked}
                onPlay={() => void play(pitch.summary!.audio)} onStop={stop} onPick={pickPart}
              />
            )}
            {pitch && shown && (
              <button type="button" className="back" onClick={() => { stop(); setShown(null); }}>← {ui.backToAll(pitch.parts.length)}</button>
            )}
            {reply && (
              <Answer
                key={reply.audio + reply.said} reply={reply} language={language} picture={reply.line ? pictures[reply.line.page - 1] : undefined}
                playing={voice.playing} blocked={voice.blocked} onPlay={() => void play(reply.audio)} onStop={stop} onOpen={() => setPaperOpen(true)}
              />
            )}
            {!reply && !checking && !pitch && (
              <div className="intro">
                <h2>{sample ? ui.headline : ui.ownHeadline}</h2>
                <p>{sample ? ui.subline : ui.ownSubline}</p>
              </div>
            )}
            {!sample && !reply && !checking && !pitch && own.noFacts && <p className="caution">{ui.noFacts}</p>}
            {!sample && !checking && own.left > 0 && <p className="caution">{ui.missed(own.left)}</p>}
            {!checking && !(pitch && !finished(pitch)) && (
              <div className="tries">
                <h3>{reply || pitch ? ui.another : ui.pick}</h3>
                <ul>
                  {sample && !pitch && (
                    <li className="whole"><button type="button" onClick={() => trySamplePitch(language)}><small>{ui.wholePitch}</small>{sample.pitch.text[language]}</button></li>
                  )}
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
            {!reply && !checking && !pitch && pictures[0] && (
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
            <textarea
              value={typed} rows={1} onChange={(event) => setTyped(event.target.value)} maxLength={1200} placeholder={ui.type} aria-label={ui.typeLabel} enterKeyHint="go"
              onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }}
            />
            <button type="submit" disabled={!typed.trim() || checking}>{ui.check}</button>
          </form>
        </div>
      )}
    </main>
  );
}
