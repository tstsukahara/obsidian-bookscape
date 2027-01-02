import assert from "node:assert/strict";
import test from "node:test";
import { Book, connect, isBook } from "../src/graph";
import { isbnKey } from "../src/covers";
import { distanceToLine, fit, arrange, Card } from "../src/layout";

function book(id: string, props: Partial<Book> = {}): Book {
  return { path: id, title: id, tags: [], authors: [], links: [], ...props };
}

test("folder boundaries, empty files and nested excerpts", () => {
  assert.ok(isBook("Books/A.md", "Books", true, []));
  assert.ok(!isBook("Books/A.md", "Books", false, []));
  assert.ok(!isBook("Books/Clips/A.md", "Books", true, []));
  assert.ok(isBook("Books/2024/Memo/A.md", "Books", true, ["夏目漱石"]));
  assert.ok(!isBook("Bookshelf/A.md", "Books", true, ["夏目漱石"]));
});

test("one undirected line retains the shortest path, coauthor and visible tags", () => {
  const books = [
    book("B", { authors: ["夏目 漱石", "A"], links: ["A"], tags: ["小説", "近代"] }),
    book("A", { authors: ["夏目漱石"], tags: ["小説", "近代"], links: ["C"] }),
    book("C", { links: ["B"] }),
  ];
  const lines = connect(books, new Map(), new Set(["近代"]));
  assert.equal(lines.length, 3);
  const ab = lines.find((line) => line.a === "A" && line.b === "B")!;
  assert.equal(ab.authors.length, 1);
  assert.deepEqual(ab.tags, ["小説"]);
  assert.deepEqual(ab.route, ["A", "B"]);
});

test("traverse up to two books or identified author notes in either direction", () => {
  const books = [
    book("A", { authors: ["X"], links: ["People/X.md", "People/Topic.md"] }),
    book("B", { authors: ["Y"], links: ["People/Y.md"] }),
    book("C", { links: ["B"] }),
    book("D", { links: ["People/Topic.md"] }),
  ];
  const people = new Map([
    ["People/X.md", []],
    ["People/Y.md", ["People/X.md"]],
    ["People/Topic.md", []],
  ]);
  const lines = connect(books, people, new Set());
  assert.deepEqual(lines.find((l) => l.a === "A" && l.b === "B")?.route, [
    "A",
    "People/X.md",
    "People/Y.md",
    "B",
  ]);
  assert.equal(lines.length, 2);
  assert.deepEqual(
    connect(
      ["A", "B", "C", "D", "E"].map((key, i, all) => book(key, { links: all.slice(i + 1, i + 2) })),
      new Map(),
      new Set(),
    )
      .map((l) => l.route?.length)
      .sort(),
    [2, 2, 2, 2, 3, 3, 3, 4, 4],
  );
});

test("author, tag and note evidence stays distinct when tags are hidden", () => {
  const books = [
    book("A", { authors: ["Rae Birch"] }),
    book("B", { tags: ["RaeBirch"] }),
    book("C", { links: ["People/Rae Birch.md"] }),
  ];
  const people = new Map([["People/Rae Birch.md", []]]);
  const lines = connect(books, people, new Set());
  assert.equal(lines.length, 3);
  assert.ok(lines.every((line) => !line.authors.length));
  assert.deepEqual([...lines.find((l) => l.a === "B" && l.b === "C")!.mentions[0]!.kinds].sort(), [
    "link",
    "tag",
  ]);
  const filtered = connect(books, people, new Set(["RaeBirch"]));
  assert.deepEqual(
    filtered.map((line) => [line.a, line.b]),
    [["A", "C"]],
  );
});

test("hide the common tag across 38 books while keeping the author match", () => {
  const books = Array.from({ length: 38 }, (_, i) =>
    book(String(i), { authors: i < 2 ? ["X"] : [], tags: ["novel"] }),
  );
  assert.equal(connect(books, new Map(), new Set()).length, 703);
  assert.equal(connect(books, new Map(), new Set(["novel"])).length, 1);
});

test("only a valid ISBN-10 or ISBN-13 can be sent to the cover service", () => {
  assert.equal(isbnKey("978-4-10-101001-4"), "9784101010014");
  assert.equal(isbnKey("0-8044-2957-x"), "080442957X");
  for (const invalid of ["", "9784101010015", "1234567890", "080442957X?note=abc"]) {
    assert.equal(isbnKey(invalid), undefined);
  }
});

test("layout preserves pins and fits cards, including disconnected books", () => {
  const cards = Array.from({ length: 126 }, (_, i) => ({ book: book(String(i)), x: NaN, y: NaN }) as Card);
  Object.assign(cards[0]!, { fx: 44, fy: -20, x: 44, y: -20 });
  const edges = connect(
    cards.map((card) => ({ ...card.book, tags: ["all"] })),
    new Map(),
    new Set(),
  );
  const lines = edges.map((edge) => ({
    source: cards[Number(edge.a)]!,
    target: cards[Number(edge.b)]!,
    edge,
  }));
  arrange(cards, lines);
  assert.equal(cards[0]!.x, 44);
  assert.equal(cards[0]!.y, -20);
  const { zoom, x, y } = fit(cards, 900, 600);
  for (const card of cards) {
    assert.ok(Math.abs(card.x * zoom + x - 450) + 58 * zoom <= 450);
    assert.ok(Math.abs(card.y * zoom + y - 300) + 75 * zoom <= 300);
  }
  assert.equal(distanceToLine({ x: 2, y: 1 }, { x: 0, y: 0 }, { x: 4, y: 0 }), 1);
  assert.equal(distanceToLine({ x: 7, y: 0 }, { x: 0, y: 0 }, { x: 4, y: 0 }), 3);
});
