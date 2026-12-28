import { strict as assert } from "node:assert";
import test from "node:test";
import { CoverQueue, embeddedCover } from "../src/covers";

test("only visible subscribers receive results, and one ISBN uses one request", async (t) => {
  const requests: string[] = [];
  const timers: { run: () => Promise<void>; delay: number }[] = [];
  const clock = {
    setTimeout: (fn: () => void, delay: number) => {
      timers.push({
        run: async () => {
          fn();
          await new Promise((resolve) => setImmediate(resolve));
        },
        delay,
      });
      return timers.length;
    },
    clearTimeout: () => {},
  };
  Object.defineProperty(globalThis, "window", { value: clock, configurable: true });

  t.mock.method(globalThis, "fetch", async (url: string) => {
    requests.push(url);
    return new Response("sample", { headers: { "content-type": "image/jpeg" } });
  });
  const queue = new CoverQueue();
  t.after(() => {
    queue.stop();
    Reflect.deleteProperty(globalThis, "window");
  });
  const result: string[] = [];
  const stop = queue.subscribe("080442957X", () => assert.fail("Off screen"));
  stop();
  const collect = (url: string) => result.push(url);
  queue.subscribe("9784101010014", collect);
  queue.subscribe("9784101010014", (url) => collect(url));
  await timers.shift()!.run();
  assert.deepEqual(requests, ["https://covers.openlibrary.org/b/isbn/9784101010014-M.jpg?default=false"]);
  assert.match(result[0]!, /^blob:/);
  queue.subscribe("9784101010014", collect);
  assert.deepEqual(result, [result[0], result[0], result[0]]);
  assert.equal(timers.length, 0);
  queue.subscribe("080442957X", collect);
  assert.ok(timers[0]!.delay > 2500);
});

test("take the first external cover in the note, skipping YAML and fenced examples", () => {
  const markdown = [
    "---",
    'example: "![Title](https://example.org/ignored.jpg)"',
    "---",
    "```md",
    "![Example](https://example.org/snippet.jpg)",
    "```",
    "![Cover](https://example.org/cover.jpg)",
    "![Photo](https://example.org/photo.jpg)",
  ].join("\n");
  assert.equal(embeddedCover(markdown), "https://example.org/cover.jpg");
  assert.equal(embeddedCover("![Clip](file:///tmp/local.jpg)"), undefined);
});
