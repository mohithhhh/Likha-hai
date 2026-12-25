"use client";
import { useEffect, useRef } from "react";
import type { Reply } from "@/lib/reply.ts";

type Props = { paper: string; name: string; pages: number; reply: Reply | null };

export function PaperView({ paper, name, pages, reply }: Props) {
  const desk = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const line = reply?.line ?? null;

  useEffect(() => {
    const box = desk.current;
    if (!box) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = () => {
      const target = mark.current;
      if (!target) return;
      const gap = target.getBoundingClientRect().top - box.getBoundingClientRect().top;
      void box.scrollTo({ top: box.scrollTop + gap - box.clientHeight * 0.4, behavior: still ? "auto" : "smooth" });
    };
    // Wait for the answer to take its space, then bring the line into view.
    const timer = setTimeout(show, 60);
    return () => clearTimeout(timer);
  }, [reply]);

  useEffect(() => {
    // Newer browsers return a promise from scrollTo, which must not be returned from an effect.
    void desk.current?.scrollTo({ top: 0 });
  }, [paper]);

  return (
    <div className="desk" ref={desk} tabIndex={0} role="region" aria-label={`${name}, sample policy, ${pages} pages`}>
      {Array.from({ length: pages }, (_, index) => index + 1).map((page) => (
        <figure className="sheet" key={`${paper}-${page}`}>
          <div className="print">
            <img src={`/papers/${paper}-${page}.webp`} width={1240} height={1754} alt={`${name}, page ${page}`} loading={page === 1 ? "eager" : "lazy"} />
            {line?.page === page && line.area && (
              <div
                key={`${reply!.said}-${line.id}`}
                ref={mark}
                className={`mark ${reply!.kind}`}
                style={{
                  left: `${line.area[0] * 100}%`,
                  top: `${line.area[1] * 100}%`,
                  width: `${(line.area[2] - line.area[0]) * 100}%`,
                  height: `${(line.area[3] - line.area[1]) * 100}%`,
                }}
              />
            )}
          </div>
        </figure>
      ))}
    </div>
  );
}
