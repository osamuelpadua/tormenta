// Catalog descriptions were extracted from print columns. Keep paragraph
// boundaries, but let the browser wrap the lines at the available width.
export function readingText(value: string) {
  return value
    .trim()
    .split(/\r?\n[\t ]*\r?\n+/)
    .map((paragraph) =>
      paragraph
        .replace(/\s+/g, " ")
        .trim()
        .replace(/(\d) (PM|PV|XP|T\$)(?![\p{L}\d])/gu, "$1\u00a0$2"),
    )
    .join("\n\n");
}

export function readingPreview(value: string, limit: number) {
  const text = readingText(value).replace(/\n\n/g, " ");
  if (text.length <= limit) return text;
  const boundary = text.lastIndexOf(" ", limit);
  return `${text.slice(0, boundary > 0 ? boundary : limit).trimEnd()}…`;
}
