import { Book, normalize } from "./graph";

export interface Group {
  kind: "author" | "tag";
  label: string;
  members: Set<string>;
}

export function groupBooks(books: Book[]) {
  const groups = new Map<string, Group>();
  function add(kind: Group["kind"], label: string, path: string) {
    const key = kind + ":" + (kind === "author" ? normalize(label) : label);
    if (!groups.has(key)) groups.set(key, { kind, label, members: new Set() });
    groups.get(key)!.members.add(path);
  }
  for (const book of books) {
    for (const author of book.authors) add("author", author, book.path);
    for (const tag of book.tags) add("tag", tag, book.path);
  }
  return [...groups.values()];
}

// Randomize the first hue, then prefer unused, well-separated hues.
// Prefixing the key also allows tags such as "constructor".
export function assignColors(groups: Group[], colors: Record<string, number>) {
  const used = new Set(Object.values(colors));
  let changed = false;
  for (const { kind, label } of groups) {
    const key = "#" + label;
    if (kind !== "tag" || colors[key] !== undefined) continue;
    const start = Math.floor(Math.random() * 360);
    let hue = start;
    let best = -1;
    for (let i = 0; i < 360; i++) {
      const candidate = (start + 137 * i) % 360;
      let distance = 180;
      for (const other of used) {
        const gap = Math.abs(other - candidate);
        distance = Math.min(distance, gap, 360 - gap);
        if (distance <= best) break;
      }
      if (distance > best) {
        hue = candidate;
        best = distance;
      }
      if (best >= 42 || used.size === 360) break;
    }
    colors[key] = hue;
    used.add(hue);
    changed = true;
  }
  return changed;
}
