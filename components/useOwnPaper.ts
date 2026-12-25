"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Facts } from "@/lib/facts.ts";
import type { Line } from "@/lib/paper.ts";
import { MOST_PAGES, NeedsPassword, openFiles, type Picture } from "./pages.ts";

type PageLine = Omit<Line, "id">;
export type OwnPage = Picture & { lines: PageLine[] | null };
export type OwnStage = "adding" | "opening" | "reading" | "ready";

const AT_ONCE = 4;
const FEWEST_LINES = 4;

export function useOwnPaper() {
  const [stage, setStage] = useState<OwnStage>("adding");
  const [pages, setPages] = useState<OwnPage[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [locked, setLocked] = useState<File[] | null>(null);
  const [left, setLeft] = useState(0);
  const [noFacts, setNoFacts] = useState(false);
  /** What is sent along with each check. */
  const [body, setBody] = useState<string | null>(null);
  const stop = useRef<AbortController | null>(null);
  const shown = useRef<OwnPage[]>([]);
  shown.current = pages;

  useEffect(() => () => {
    stop.current?.abort();
    shown.current.forEach((page) => URL.revokeObjectURL(page.src));
  }, []);

  const add = useCallback(async (files: File[], password?: string) => {
    if (files.length === 0) return;
    setProblem(null);
    setStage("opening");
    try {
      const { pictures, left: over } = await openFiles(files, MOST_PAGES - shown.current.length, password);
      setPages((now) => [...now, ...pictures.map((picture) => ({ ...picture, lines: null }))]);
      setLeft((now) => now + over);
      setLocked(null);
    } catch (error) {
      if (error instanceof NeedsPassword) {
        setLocked(files);
        if (password !== undefined) setProblem("wrong_password");
      } else setProblem("cannot_open");
    }
    setStage("adding");
  }, []);

  const remove = useCallback((id: string) => {
    setPages((now) => now.filter((page) => {
      if (page.id === id) URL.revokeObjectURL(page.src);
      return page.id !== id;
    }));
  }, []);

  const clear = useCallback(() => {
    stop.current?.abort();
    shown.current.forEach((page) => URL.revokeObjectURL(page.src));
    setPages([]);
    setBody(null);
    setLeft(0);
    setLocked(null);
    setNoFacts(false);
    setProblem(null);
    setStage("adding");
  }, []);

  const read = useCallback(async () => {
    const mine = new AbortController();
    stop.current = mine;
    setProblem(null);
    setStage("reading");
    const all = shown.current;
    const found = new Map(all.flatMap((page) => (page.lines ? [[page.id, page.lines] as const] : [])));
    const waiting = all.filter((page) => !page.lines);
    let failed: string | null = null;
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let page = waiting.shift(); page && !failed; page = waiting.shift()) {
        const { id, blob } = page;
        const form = new FormData();
        form.set("image", blob, "page.jpg");
        try {
          const response = await fetch("/api/page", { method: "POST", body: form, signal: mine.signal });
          const reply = await response.json();
          if (!response.ok) failed ??= reply.error;
          else {
            found.set(id, reply.lines);
            setPages((now) => now.map((item) => (item.id === id ? { ...item, lines: reply.lines } : item)));
          }
        } catch {
          failed ??= "unreadable";
        }
      }
    }));
    if (mine.signal.aborted) return;
    // Never carry on with a page missing: it could hold the line that matters.
    if (failed) {
      setProblem(failed);
      return setStage("adding");
    }
    const lines = all.flatMap((page, index) => found.get(page.id)!.map((line) => ({ ...line, page: index + 1 })));
    if (lines.length < FEWEST_LINES) {
      setProblem("no_text");
      return setStage("adding");
    }
    let facts: Facts = { numbers: [], frequency: null };
    try {
      const response = await fetch("/api/facts", { method: "POST", body: JSON.stringify(lines), signal: mine.signal });
      if (response.ok) facts = (await response.json()).facts;
    } catch {
      // Checks still work without the key facts.
    }
    if (mine.signal.aborted) return;
    setNoFacts(facts.numbers.length === 0 && !facts.frequency);
    setBody(JSON.stringify({ lines, facts }));
    setStage("ready");
  }, []);

  return { stage, pages, problem, locked, left, noFacts, body, add, remove, clear, read };
}
