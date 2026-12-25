"use client";
import type { PagePicture } from "./PaperView.tsx";

type Area = [number, number, number, number];
const AROUND = 0.034;

/** A strip of the real page around one line, so the proof fits on a phone. */
export function Snippet({ picture, area, alt }: { picture: PagePicture; area: Area; alt: string }) {
  const [left, top, right, bottom] = area;
  const x = Math.max(0, Math.min(left - 0.02, 0.06));
  const width = Math.min(1, Math.max(right + 0.02, 0.94)) - x;
  const y = Math.max(0, top - AROUND);
  const height = Math.min(1, bottom + AROUND) - y;
  const share = (part: number, of: number) => `${(part / of) * 100}%`;
  return (
    <div className="snippet" style={{ aspectRatio: `${width * picture.width} / ${height * picture.height}` }}>
      <img src={picture.src} alt={alt} style={{ width: share(1, width), left: share(-x, width), top: share(-y, height) }} />
      <i style={{ left: share(left - x, width), top: share(top - y, height), width: share(right - left, width), height: share(bottom - top, height) }} />
    </div>
  );
}
