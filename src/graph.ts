export interface Book {
  path: string;
  title: string;
  authors: string[];
  tags: string[];
  links: string[];
  cover?: string;
  isbn?: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface Relation {
  a: string;
  b: string;
  route?: string[];
  authors: string[];
  mentions: { name: string; kinds: Set<"tag" | "link"> }[];
  tags: string[];
}

export function isBook(path: string, folder: string, nonEmpty: boolean, authors: string[]) {
  const prefix = folder ? folder + "/" : "";
  if (!path.startsWith(prefix)) return false;
  return path.slice(prefix.length).includes("/") ? authors.length > 0 : nonEmpty;
}

export function normalize(name: string) {
  return name.normalize("NFC").replace(/\s/g, "");
}

export function noteName(path: string) {
  return path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/i, "");
}

function addToIndex(index: Map<string, Set<string>>, key: string, value: string) {
  if (!index.has(key)) index.set(key, new Set());
  index.get(key)!.add(value);
}

export function connect(books: Book[], authorLinks: Map<string, string[]>, hidden: Set<string>) {
  const names = new Map<string, string>();
  for (const book of books) {
    for (const name of book.authors) names.set(normalize(name), name);
  }
  const bookPaths = new Set(books.map((book) => book.path));
  const authors = new Set(
    [...authorLinks.keys()].filter((path) => !bookPaths.has(path) && names.has(normalize(noteName(path)))),
  );
  const adjacent = new Map<string, Set<string>>();
  const edges = new Map<string, Relation>();

  function relation(a: string, b: string) {
    if (a > b) [a, b] = [b, a];
    const key = a + "\0" + b;
    let edge = edges.get(key);
    if (!edge) {
      edge = { a, b, authors: [], mentions: [], tags: [] };
      edges.set(key, edge);
    }
    return edge;
  }

  function link(source: string, targets: string[]) {
    for (const target of targets) {
      if (!bookPaths.has(target) && !authors.has(target)) continue;
      addToIndex(adjacent, source, target);
      addToIndex(adjacent, target, source);
    }
  }
  for (const book of books) link(book.path, book.links);
  for (const path of authors) link(path, authorLinks.get(path)!);

  // A breadth-first walk keeps one shortest witness per book pair.
  for (const { path } of books) {
    const seen = new Set([path]);
    let paths = [[path]];
    for (let distance = 1; distance <= 3 && paths.length; distance++) {
      const next: string[][] = [];
      for (const route of paths) {
        for (const target of adjacent.get(route[route.length - 1]!) ?? []) {
          if (seen.has(target)) continue;
          seen.add(target);
          const extended = [...route, target];
          if (bookPaths.has(target) && path < target) relation(path, target).route = extended;
          if (distance < 3) next.push(extended);
        }
      }
      paths = next;
    }
  }

  const tagged = new Map<string, Set<string>>();
  const evidence = new Map<string, Map<string, Set<"author" | "tag" | "link">>>();
  for (const book of books) {
    function record(value: string, kind: "author" | "tag" | "link") {
      const key = normalize(value);
      if (!key || !names.has(key)) return;
      if (!evidence.has(key)) evidence.set(key, new Map());
      const matches = evidence.get(key)!;
      if (!matches.has(book.path)) matches.set(book.path, new Set());
      matches.get(book.path)!.add(kind);
    }
    for (const author of book.authors) record(author, "author");
    for (const target of book.links) {
      if (authors.has(target)) record(noteName(target), "link");
    }
    for (const tag of book.tags) {
      if (hidden.has(tag)) continue;
      addToIndex(tagged, tag, book.path);
      record(tag, "tag");
    }
  }

  for (const [tag, group] of tagged) {
    const members = [...group];
    members.forEach((a, i) => {
      for (let j = i + 1; j < members.length; j++) relation(a, members[j]!).tags.push(tag);
    });
  }
  for (const [key, group] of evidence) {
    const members = [...group];
    members.forEach(([a, left], i) => {
      for (let j = i + 1; j < members.length; j++) {
        const [b, right] = members[j]!;
        const name = names.get(key)!;
        if (left.has("author") && right.has("author")) {
          relation(a, b).authors.push(name);
        } else if (left.has("author") || right.has("author") || left.has("link") || right.has("link")) {
          const kinds = new Set<"tag" | "link">();
          for (const kind of [...left, ...right]) if (kind !== "author") kinds.add(kind);
          relation(a, b).mentions.push({ name, kinds });
        }
      }
    });
  }
  return [...edges.values()];
}
