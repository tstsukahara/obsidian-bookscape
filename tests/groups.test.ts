import assert from "node:assert/strict";
import test from "node:test";
import { assignColors, groupBooks } from "../src/groups";
import { Book } from "../src/graph";

function sample(path: string, authors: string[], tags: string[]): Book {
  return { path, title: path, authors, tags, links: [] };
}

test("group shared and single-use tags separately from author nodes", () => {
  const groups = groupBooks([
    sample("A", ["夏目 漱石", "共著者"], ["小説", "小説", "夏目漱石"]),
    sample("B", ["夏目漱石"], ["小説", "近代"]),
  ]);
  assert.equal(groups.length, 5);
  assert.deepEqual(
    [...groups.find((g) => g.kind === "author" && g.label === "夏目 漱石")!.members],
    ["A", "B"],
  );
  assert.deepEqual([...groups.find((g) => g.kind === "tag" && g.label === "夏目漱石")!.members], ["A"]);
  assert.deepEqual([...groups.find((g) => g.label === "小説")!.members], ["A", "B"]);
});

test("tag colors are distinct and survive filtering, reloading and adding books", () => {
  const groups = groupBooks([sample("A", ["Author"], ["history", "city", "constructor", "new"])]);
  const colors: Record<string, number> = {};
  assert.equal(assignColors(groups, colors), true);
  assert.equal(new Set(Object.values(colors)).size, 4);
  const saved = { ...colors };
  const restored = JSON.parse(JSON.stringify(saved));
  assert.equal(assignColors(groups.slice(1).reverse(), restored), false);
  assert.deepEqual(restored, saved);
  assert.equal(assignColors(groupBooks([sample("B", [], ["garden"])]), restored), true);
  for (const [key, hue] of Object.entries(saved)) assert.equal(restored[key], hue);
});
