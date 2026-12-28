// Obsidian indexes vault embeds, but remote Markdown images are not in
// the metadata cache. Read these only for visible notes without a cover.
export function embeddedCover(markdown: string) {
  const content = markdown
    .replace(/^---\r?\n[\s\S]*?\n---(?:\r?\n|$)/, "")
    .replace(/^(?:```|~~~)[^\n]*\n[\s\S]*?^(?:```|~~~)\s*$/gm, "");
  return content.match(/!\[[^\]\n]*\]\(<?(https?:\/\/[^\s>)]+)>?(?:\s+"[^"]*")?\)/i)?.[1];
}

export function isbnKey(raw: string) {
  const code = raw.replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{9}[\dX]$/.test(code)) {
    const sum = [...code].reduce((n, digit, i) => n + (digit === "X" ? 10 : Number(digit)) * (10 - i), 0);
    if (sum % 11 === 0) return code;
  }
  if (/^97[89]\d{10}$/.test(code)) {
    const sum = [...code].reduce((n, digit, i) => n + Number(digit) * (i % 2 ? 3 : 1), 0);
    if (sum % 10 === 0) return code;
  }
}

// Share the queue across views. Only visible cards subscribe, and panning
// away removes pending work before it sends an ISBN.
export class CoverQueue {
  private waiting = new Map<string, Set<(url: string) => void>>();
  private cache = new Map<string, { url: string; expires: number }>();
  private timer?: number;
  private next = 0;
  private running = false;
  private stopped = false;

  subscribe(isbn: string, receive: (url: string) => void) {
    const hit = this.cache.get(isbn);
    if (hit && hit.expires > Date.now()) {
      receive(hit.url);
      return () => {};
    }
    const subscribers = this.waiting.get(isbn) ?? new Set();
    subscribers.add(receive);
    this.waiting.set(isbn, subscribers);
    this.schedule();
    return () => {
      subscribers.delete(receive);
      if (!subscribers.size && this.waiting.get(isbn) === subscribers) this.waiting.delete(isbn);
    };
  }

  private schedule() {
    if (this.stopped || this.running || this.timer !== undefined || !this.waiting.size) return;
    this.timer = window.setTimeout(
      () => {
        this.timer = undefined;
        void this.fetchNext();
      },
      Math.max(0, this.next - Date.now()),
    );
  }

  private async fetchNext() {
    const isbn = this.waiting.keys().next().value;
    if (!isbn) return;
    this.running = true;
    this.next = Date.now() + 3100;
    let url = "";
    try {
      const response = await fetch("https://covers.openlibrary.org/b/isbn/" + isbn + "-M.jpg?default=false", {
        signal: AbortSignal.timeout(12000),
        referrerPolicy: "no-referrer",
        credentials: "omit",
      });
      if (response.status === 403 || response.status === 429) this.next = Date.now() + 300000;
      if (response.ok && response.headers.get("content-type")?.startsWith("image/")) {
        const blob = await response.blob();
        if (!this.stopped) url = URL.createObjectURL(blob);
      }
    } catch {
      // Keep the title card offline or when the service is unavailable.
    }
    if (this.stopped) return;
    const old = this.cache.get(isbn);
    if (old?.url) URL.revokeObjectURL(old.url);
    this.cache.set(isbn, { url, expires: Date.now() + (url ? 3600000 : 300000) });
    const receivers = this.waiting.get(isbn);
    this.waiting.delete(isbn);
    this.running = false;
    this.schedule();
    receivers?.forEach((receive) => receive(url));
  }

  stop() {
    this.stopped = true;
    window.clearTimeout(this.timer);
    this.waiting.clear();
    for (const { url } of this.cache.values()) if (url) URL.revokeObjectURL(url);
    this.cache.clear();
  }
}
