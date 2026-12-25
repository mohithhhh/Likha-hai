const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'", "#x27": "'" };

export function plain(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#?\w+);/g, (whole, name) => ENTITIES[name] ?? whole)
    .replace(/\s+/g, " ")
    .trim();
}

const LONGEST = 280;
const LIST_MARK = /^(?:[ivx]{1,4}|\d{1,2}|[a-z])[.)]\s/;

/** Splits a long paragraph into sentences, so an answer can quote one of them. Short text stays whole. */
export function sentences(text: string): string[] {
  const whole = plain(text);
  if (whole.length <= LONGEST) return whole ? [whole] : [];
  const pieces = text
    .split(/\n+/)
    .flatMap((part) => plain(part).split(/(?<=[.!?।;])(?<!\b(?:Rs|No|viz|Mr|Ms|Mrs|Dr|Sr|approx|p\.a|i\.e|e\.g|etc|[ivx]{1,4})\.)\s+(?=[\p{Lu}\p{Lo}\d"“(•₹])|\s+(?=[ivx]{1,4}[.)]\s)/u))
    .filter(Boolean);
  const joined: string[] = [];
  for (const piece of pieces) {
    const last = joined.at(-1);
    // A very short piece such as "However:" means nothing alone.
    if (last !== undefined && !LIST_MARK.test(piece) && (last.length < 60 || piece.length < 25) && last.length + piece.length < LONGEST) joined[joined.length - 1] = `${last} ${piece}`;
    else joined.push(piece);
  }
  return joined;
}
