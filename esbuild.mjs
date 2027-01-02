import { readFile } from "node:fs/promises";
import { build, context } from "esbuild";

const licenses = new Set();
for (const name of ["d3-force", "d3-dispatch", "d3-quadtree", "d3-timer"]) {
  licenses.add(await readFile("node_modules/" + name + "/LICENSE", "utf8"));
}

const options = {
  entryPoints: ["src/main.ts"],
  bundle: true,
  external: ["obsidian"],
  platform: "browser",
  format: "cjs",
  target: "es2020",
  outfile: "main.js",
  banner: { js: "/* d3-force, d3-dispatch, d3-quadtree, d3-timer\n" + [...licenses].join("\n") + "*/" },
};

if (process.argv.includes("--watch")) {
  const buildContext = await context(options);
  await buildContext.watch();
} else {
  await build(options);
}
