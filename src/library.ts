import { App, getAllTags, getLinkpath, TFile } from "obsidian";
import { Book, isBook, noteName } from "./graph";

export const defaults = {
  books: "05_Books",
  people: "01_Inbox",
  title: "title",
  author: "author",
  image: "cover",
  isbn: "isbn",
  lookup: true,
};

export type Settings = typeof defaults;

function strings(value: unknown): string[] {
  const items = Array.isArray(value) ? value : [value];
  return items.flatMap((item) => {
    if (typeof item !== "string" && typeof item !== "number") return [];
    const text = String(item).trim();
    return text ? [text] : [];
  });
}

function imageUrl(app: App, source: string, path: string) {
  const link =
    source.match(/^!?\[\[([^\]|]+).*?\]\]$/)?.[1] ?? source.match(/^!\[[^\]]*\]\((.+)\)$/)?.[1] ?? source;
  if (/^https?:\/\//i.test(link)) return link;
  let decoded = link;
  try {
    decoded = decodeURIComponent(link);
  } catch {
    /* A literal % in a file name. */
  }
  const file = app.metadataCache.getFirstLinkpathDest(getLinkpath(decoded), path);
  if (file && /^(png|jpe?g|webp|gif|avif|bmp|svg)$/i.test(file.extension)) {
    return app.vault.getResourcePath(file);
  }
}

export function library(app: App, settings: Settings) {
  const books: Book[] = [];
  const authorLinks = new Map<string, string[]>();
  const folder = settings.books.trim().replace(/^\/+|\/+$/g, "");
  const people = settings.people.trim().replace(/^\/+|\/+$/g, "");
  const cache = app.metadataCache;
  function targets(file: TFile) {
    const metadata = cache.getFileCache(file);
    const paths = new Set<string>();
    for (const ref of [
      ...(metadata?.links ?? []),
      ...(metadata?.frontmatterLinks ?? []),
      ...(metadata?.embeds ?? []),
    ]) {
      const target = cache.getFirstLinkpathDest(getLinkpath(ref.link), file.path);
      if (target?.extension === "md" && target.path !== file.path) paths.add(target.path);
    }
    return [...paths];
  }
  for (const file of app.vault.getMarkdownFiles()) {
    const path = file.path;
    if (people && path.startsWith(people + "/")) authorLinks.set(path, targets(file));
    if (!folder || !path.startsWith(folder + "/")) continue;
    const meta = cache.getFileCache(file);
    if (!meta) continue;
    const values = (field: string) => strings(meta.frontmatter?.[field]);
    const authors = values(settings.author)
      .map((value) => {
        const target = value.match(/^\[\[([^\]|]+)/)?.[1];
        return target ? noteName(getLinkpath(target)) : value;
      })
      .filter(Boolean);
    const nonEmpty = file.stat.size > 0 && Boolean(meta.frontmatter || meta.sections?.length);
    if (!isBook(path, folder, nonEmpty, authors)) continue;
    const sources = [...values(settings.image), ...(meta.embeds?.map((embed) => embed.link) ?? [])];
    let cover: string | undefined;
    for (const source of sources) {
      cover = imageUrl(app, source, path);
      if (cover) break;
    }
    books.push({
      path,
      authors,
      cover,
      title: values(settings.title)[0] || file.basename,
      isbn: values(settings.isbn)[0],
      tags: [...new Set((getAllTags(meta) ?? []).map((tag) => tag.slice(1).normalize("NFC")))],
      links: targets(file),
    });
  }
  books.sort((a, b) => a.path.localeCompare(b.path));
  return { books, authorLinks };
}
