import { slug } from "../data/rules";

export interface SearchTarget {
  id: string;
  name: string;
  // Extra words that also find the target.
  keywords?: string;
  // Higher first when the match quality is the same.
  weight: number;
}
const words = (text: string) => slug(text).replaceAll("-", " ").trim();

// 0: no match. Exact name, prefix, start of a word, anywhere, then keywords.
export function matchScore(target: SearchTarget, query: string) {
  const q = words(query);
  if (!q) return 0;
  const name = words(target.name);
  if (name === q) return 500;
  if (name.startsWith(q)) return 400;
  if (` ${name}`.includes(` ${q}`)) return 300;
  if (name.includes(q)) return 200;
  const all = `${name} ${words(target.keywords ?? "")}`;
  return q.split(" ").every((part) => ` ${all}`.includes(` ${part}`)) ? 100 : 0;
}
export function quickSearch<T extends SearchTarget>(
  targets: T[],
  query: string,
  limit = 12,
) {
  return targets
    .map((target) => ({ target, score: matchScore(target, query) }))
    .filter((r) => r.score > 0)
    .sort(
      (a, b) =>
        b.score + b.target.weight - (a.score + a.target.weight) ||
        a.target.name.localeCompare(b.target.name, "pt-BR"),
    )
    .slice(0, limit)
    .map((r) => r.target);
}
