import { assignColors, Group, groupBooks } from "./groups";
import { ItemView, Notice, setIcon, TFile, WorkspaceLeaf } from "obsidian";
import type Bookscape from "./main";
import { ui } from "./i18n";
import { library } from "./library";
import { connect, noteName, Point, Relation } from "./graph";
import {
  releaseBook,
  setSpacing,
  appearance,
  displayDefaults,
  arrange,
  Card,
  MapNode,
  distanceToLine,
  fit,
  Line,
} from "./layout";
import { isbnKey, embeddedCover } from "./covers";

interface Hub extends MapNode {
  group: Group;
  books: Card[];
  color?: string;
}

export const VIEW = "bookscape-map";

function button(parent: HTMLElement, name: string, action: () => void, icon?: string) {
  const el = parent.createEl("button", { text: name, attr: { "aria-label": name, title: name } });
  if (icon) {
    el.addClass("clickable-icon");
    setIcon(el, icon);
  }
  el.onclick = action;
  return el;
}

export class MapView extends ItemView {
  private stage!: HTMLElement;
  private layer!: HTMLElement;
  private panel!: HTMLElement;
  private count = "";
  private gear!: HTMLButtonElement;
  private simulation?: ReturnType<typeof arrange>;
  private hovering?: MapNode;
  private canvas!: HTMLCanvasElement;
  private cards = new Map<string, Card>();
  private lines: Line[] = [];
  private direct: Line[] = [];
  private groups: Group[] = [];
  private hubs: Hub[] = [];
  private activeHub?: Hub;
  private current?: Card;
  private chosen?: Line;
  private neighbors = new Set<Card>();
  private origin = { x: 0, y: 0, zoom: 1 };
  private pending = new Map<Card, () => void>();
  private observer?: ResizeObserver;
  private autoFit = true;
  private frame?: number;

  constructor(
    leaf: WorkspaceLeaf,
    private plugin: Bookscape,
  ) {
    super(leaf);
  }

  getViewType() {
    return VIEW;
  }
  getDisplayText() {
    return "Bookscape";
  }
  getIcon() {
    return "book-open";
  }

  async onOpen() {
    const root = this.contentEl;
    root.empty();
    root.addClass("bookscape");
    this.gear = button(
      root,
      ui.settings,
      () => {
        if (this.gear.getAttribute("aria-expanded") === "true") this.clearSelection();
        else this.settings();
      },
      "settings",
    );
    this.gear.addClass("bs-gear");
    this.gear.setAttribute("aria-expanded", "false");
    this.stage = root.createDiv("bs-stage");
    this.canvas = this.stage.createEl("canvas");
    this.layer = this.stage.createDiv("bs-layer");
    this.panel = root.createDiv("bs-panel");
    this.gear.setAttribute("aria-controls", (this.panel.id = "bookscape-" + crypto.randomUUID()));
    this.panel.hide();
    root.onkeydown = (event) => {
      if (event.key === "Escape") this.clearSelection();
    };
    this.gestures();
    this.observer = new ResizeObserver(() => {
      if (this.autoFit) this.fitAll();
      else this.draw();
    });
    this.observer.observe(this.stage);
    this.reload();
  }

  async onClose() {
    this.simulation?.stop();
    this.observer?.disconnect();
    this.releaseCovers();
    if (this.frame !== undefined) this.contentEl.win.cancelAnimationFrame(this.frame);
    this.frame = undefined;
    this.contentEl.onkeydown = null;
    this.contentEl.empty();
  }

  reload() {
    if (!this.stage) return;
    const { books, authorLinks } = library(this.app, this.plugin.data.settings);
    const edges = connect(books, authorLinks, new Set(this.plugin.data.hidden));
    this.releaseCovers();
    this.simulation?.stop();
    this.layer.empty();
    this.clearSelection();
    const previous = this.cards;
    const oldGroups = new Map(this.hubs.map((hub) => [hub.group.kind + ":" + hub.group.label, hub]));
    this.cards = new Map();
    if (!books.length) {
      this.layer.createDiv({ cls: "bs-empty", text: ui.empty });
      this.autoFit = true;
    }
    const pins = this.plugin.data.pins;
    for (const book of books) {
      const el = this.layer.createEl("button", {
        cls: "bs-card",
        attr: { title: book.title, "aria-label": book.title },
      });
      const cover = el.createSpan("bs-cover");
      setIcon(cover, "book-open");
      const key = book.authors[0] || book.title;
      const hue = [...key].reduce((n, ch) => (n * 31 + ch.codePointAt(0)!) % 360, 0);
      cover.setCssProps({ "--bs-hue": String(hue) });
      const pin = pins[book.path];
      const old = previous.get(book.path);
      const card: Card = {
        book,
        el,
        x: pin?.x ?? old?.x ?? NaN,
        y: pin?.y ?? old?.y ?? NaN,
        fx: pin?.x,
        fy: pin?.y,
      };
      el.toggleClass("is-pinned", !!pin);
      el.onclick = () => {
        this.clearSelection();
        this.openNote(card);
      };
      el.oncontextmenu = (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.selectBook(card);
      };
      this.trackHover(card);
      this.cards.set(book.path, card);
    }
    this.lines = edges.map((edge) => ({
      source: this.cards.get(edge.a)!,
      target: this.cards.get(edge.b)!,
      edge,
    }));
    // Keep the full relation index for pair details. Only draw book-to-book
    // links or inferred mentions here; shared metadata has its own nodes.
    this.direct = this.lines.filter(({ edge }) => edge.route || edge.mentions.length);
    const { hidden, tagColors } = this.plugin.data;
    this.groups = groupBooks(books);
    if (assignColors(this.groups, tagColors)) this.plugin.save();
    this.hubs = this.groups
      .filter((g) => g.kind === "author" || !hidden.includes(g.label))
      .map((group) => this.createHub(group, oldGroups));
    const spokes = this.hubs.flatMap((target) => target.books.map((source) => ({ source, target })));
    this.count = ui.count(books.length, this.direct.length + spokes.length);
    this.simulation = arrange(this.nodes(), [...this.direct, ...spokes], this.plugin.data.display.spacing);
    this.simulation
      .on("tick", () => this.draw())
      .on("end", () => {
        if (this.autoFit) this.fitAll();
      });
    if (this.autoFit || !previous.size) this.fitAll();
    else this.draw();
  }

  private nodes() {
    return [...this.cards.values(), ...this.hubs];
  }

  private createHub(group: Group, previous: Map<string, Hub>): Hub {
    const tag = group.kind === "tag";
    const title = (tag ? "#" : "") + group.label;
    const el = this.layer.createEl("button", {
      cls: "bs-hub " + (tag ? "bs-topic" : "bs-author"),
      attr: { title, "aria-label": title },
    });

    el.createSpan({ cls: "bs-name", text: title });
    const books = [...group.members].map((path) => this.cards.get(path)!);
    const hue = this.plugin.data.tagColors["#" + group.label];
    const color = tag ? "hsl(" + hue + ", 70%, 48%)" : undefined;
    if (color) el.setCssProps({ "--bs-color": color });
    const old = previous.get(group.kind + ":" + group.label);
    const hub: Hub = { el, group, books, color, x: old?.x ?? NaN, y: old?.y ?? NaN };
    this.trackHover(hub);
    el.onclick = () => this.selectHub(hub);
    return hub;
  }

  private selectHub(hub: Hub) {
    this.clearSelection();
    this.activeHub = hub;
    const body = this.details(hub.el.title);
    for (const card of hub.books) {
      this.neighbors.add(card);
      button(body, card.book.title, () => this.selectBook(card)).addClass("bs-row");
    }
    this.emphasize();
  }

  private releaseCovers() {
    this.pending.forEach((cancel) => cancel());
    this.pending.clear();
  }

  private loadVisible(card: Card, visible: boolean) {
    if (!visible) {
      this.pending.get(card)?.();
      this.pending.delete(card);
      return;
    }
    if (this.pending.has(card)) return;
    const { isbn, cover } = card.book;
    const holder = card.el.querySelector<HTMLElement>(".bs-cover")!;
    let cancelled = false;
    const image = (src: string, fallback?: () => void) => {
      if (!src || cancelled) return;
      const img = holder.createEl("img", { attr: { alt: "", referrerpolicy: "no-referrer" } });
      img.onerror = () => {
        img.remove();
        if (!cancelled) fallback?.();
      };
      img.src = src;
    };
    const search = () => {
      const code = isbn && isbnKey(isbn);
      if (code && this.plugin.data.settings.lookup) {
        this.pending.set(
          card,
          this.plugin.covers.subscribe(code, (url) => image(url)),
        );
      }
    };
    this.pending.set(card, () => {
      cancelled = true;
    });
    if (holder.querySelector("img")) return;
    if (cover) {
      image(cover, search);
      return;
    }
    const file = this.app.vault.getAbstractFileByPath(card.book.path);
    if (!(file instanceof TFile)) return;
    void this.app.vault
      .cachedRead(file)
      .then((markdown) => {
        if (cancelled) return;
        const remote = embeddedCover(markdown);
        if (remote) image(remote, search);
        else search();
      })
      .catch(() => {
        if (!cancelled) search();
      });
  }

  private fitAll() {
    this.autoFit = true;
    const { clientWidth: w, clientHeight: h } = this.stage;
    if (w && h && this.cards.size) this.origin = fit(this.nodes(), w, h);
    this.draw();
  }

  private zoom(factor: number, x = this.stage.clientWidth / 2, y = this.stage.clientHeight / 2) {
    this.autoFit = false;
    const o = this.origin;
    const zoom = Math.min(3, Math.max(Math.min(0.04, o.zoom), o.zoom * factor));
    o.x = x - ((x - o.x) * zoom) / o.zoom;
    o.y = y - ((y - o.y) * zoom) / o.zoom;
    o.zoom = zoom;
    this.draw();
  }

  private draw() {
    if (this.frame !== undefined) return;
    this.frame = this.contentEl.win.requestAnimationFrame(() => {
      this.frame = undefined;
      const w = this.stage.clientWidth,
        h = this.stage.clientHeight;
      if (!w || !h) return;
      const { x, y, zoom } = this.origin;
      const display = this.plugin.data.display;
      const mode = appearance(zoom, display);
      this.layer.toggleClass("show-covers", mode.covers);
      this.layer.toggleClass("show-names", mode.labels);
      this.layer.setCssProps({
        "--bs-size": mode.diameter / zoom + "px",
        "--bs-label-size": Math.min(18, 13 * Math.sqrt(zoom)) / zoom + "px",
        transform: "translate(" + x + "px," + y + "px) scale(" + zoom + ")",
      });
      for (const card of this.cards.values()) {
        const cx = x + card.x * zoom,
          cy = y + card.y * zoom;
        card.el.setCssProps({
          transform: "translate(" + card.x + "px," + card.y + "px) translate(-50%,-50%)",
        });
        this.loadVisible(
          card,
          mode.covers && cx >= -60 * zoom && cy >= -75 * zoom && cx <= w + 60 * zoom && cy <= h + 75 * zoom,
        );
      }
      for (const hub of this.hubs) {
        hub.el.setCssProps({ transform: "translate(" + hub.x + "px," + hub.y + "px) translate(-50%,-50%)" });
      }
      const ratio = this.contentEl.win.devicePixelRatio;
      const ctx = this.canvas.getContext("2d")!;
      if (this.canvas.width !== Math.round(w * ratio) || this.canvas.height !== Math.round(h * ratio)) {
        this.canvas.width = Math.round(w * ratio);
        this.canvas.height = Math.round(h * ratio);
      }
      ctx.resetTransform();
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(ratio * zoom, 0, 0, ratio * zoom, x * ratio, y * ratio);
      const style = this.contentEl.win.getComputedStyle(this.stage);
      const active = this.hovering || this.current || this.chosen || this.activeHub;
      const muted =
        style.getPropertyValue("--graph-line").trim() || style.getPropertyValue("--text-muted").trim();
      const accent =
        style.getPropertyValue("--graph-line-highlight").trim() ||
        style.getPropertyValue("--interactive-accent").trim();
      for (const highlight of [false, true]) {
        if (highlight && !active) break;
        ctx.beginPath();
        for (const line of this.direct) {
          if ((this.hovering ? this.touches(line) : this.highlighted(line)) !== highlight) continue;
          ctx.moveTo(line.source.x, line.source.y);
          ctx.lineTo(line.target.x, line.target.y);
        }
        ctx.strokeStyle = highlight ? accent : muted;
        ctx.globalAlpha = highlight ? 1 : active ? 0.065 : 0.36;
        ctx.lineWidth = ((highlight ? 2.2 : 1) * display.width) / zoom;
        ctx.stroke();
        for (const hub of this.hubs) {
          ctx.beginPath();
          for (const card of hub.books) {
            if (
              (this.hovering
                ? hub === this.hovering || card === this.hovering
                : this.spotlight(hub, card)) !== highlight
            )
              continue;
            ctx.moveTo(card.x, card.y);
            ctx.lineTo(hub.x, hub.y);
          }
          ctx.strokeStyle = hub.color ?? (highlight ? accent : muted);
          ctx.globalAlpha = highlight ? 1 : active ? 0.08 : 0.68;
          ctx.lineWidth = ((highlight ? 2.2 : 1) * display.width) / zoom;
          ctx.stroke();
        }
      }
    });
  }

  private spotlight(hub: Hub, card: Card) {
    if (this.activeHub) return hub === this.activeHub;
    if (this.current) return card === this.current;
    return (
      !!this.chosen &&
      this.neighbors.has(card) &&
      hub.group.members.has(this.chosen.edge.a) &&
      hub.group.members.has(this.chosen.edge.b)
    );
  }

  private highlighted(line: Line) {
    return this.chosen === line || line.source === this.current || line.target === this.current;
  }

  private clearSelection() {
    this.hovering = undefined;
    this.gear.setAttribute("aria-expanded", "false");
    this.panel.removeClass("bs-controls");
    this.panel.empty();
    this.panel.hide();
    this.chosen = this.current = undefined;
    this.activeHub = undefined;
    this.hubs.forEach(({ el }) => el.removeClass("is-selected", "is-muted"));
    this.neighbors.clear();
    this.cards.forEach(({ el }) => el.removeClass("is-selected", "is-related", "is-muted"));
    this.draw();
  }

  private details(title: string) {
    this.panel.empty();
    this.panel.show();
    const focused = this.current ?? this.chosen?.source ?? this.activeHub;
    const left = focused && this.origin.x + focused.x * this.origin.zoom > this.stage.clientWidth / 2;
    this.panel.toggleClass("on-left", Boolean(left));
    const header = this.panel.createDiv("bs-heading");
    header.createEl("strong", { text: title });
    button(header, ui.close, () => this.clearSelection(), "x");
    const body = this.panel.createDiv("bs-body");
    body.scrollTop = 0;
    return body;
  }

  private settings(expandTags = false) {
    this.clearSelection();
    this.gear.setAttribute("aria-expanded", "true");
    const body = this.details(ui.settings);
    this.panel.addClass("bs-controls");
    body.createDiv({ cls: "bs-count", text: this.count });
    const actions = body.createDiv("bs-actions");
    button(actions, ui.zoomOut, () => this.zoom(1 / 1.25), "minus");
    button(actions, ui.zoomIn, () => this.zoom(1.25), "plus");
    button(actions, ui.fit, () => this.fitAll(), "maximize");
    button(actions, ui.refresh, () => this.reload(), "refresh-cw");
    const { display } = this.plugin.data;
    const controls = {
      size: [0.5, 2],
      width: [0.5, 3],
      spacing: [0.7, 2],
      covers: [0.25, 2.75],
      labels: [0.25, 2.75],
    } as const;
    for (const key of Object.keys(controls) as (keyof typeof controls)[]) {
      const row = body.createEl("label", { cls: "bs-range" });
      row.createSpan({ text: ui[key] });
      const value = row.createEl("output");
      const [min, max] = controls[key];
      const input = row.createEl("input", {
        type: "range",
        attr: { min: String(min), max: String(max), step: "0.05", "aria-label": ui[key] },
      });
      input.value = String(display[key]);
      const render = () => value.setText(Number(input.value).toFixed(2) + "×");
      render();
      input.oninput = () => {
        display[key] = Number(input.value);
        render();
        if (key === "spacing") {
          if (this.simulation) setSpacing(this.simulation, display.spacing);
          this.settle();
        } else this.draw();
      };
      input.onchange = () => this.plugin.save();
    }
    button(body, ui.resetDisplay, () => {
      Object.assign(display, displayDefaults);
      this.plugin.save();
      this.reload();
      this.settings();
    }).addClass("bs-row");
    const filters = body.createEl("details");
    filters.open = expandTags;
    filters.createEl("summary", { text: ui.tags });
    this.tags(filters);
  }

  private tags(body: HTMLElement) {
    const { data } = this.plugin;
    const tags = this.groups.filter((g) => g.kind === "tag").sort((a, b) => b.members.size - a.members.size);
    if (!tags.length) body.createEl("p", { text: ui.noTags });
    if (data.hidden.length)
      button(body, ui.reset, () => {
        data.hidden = [];
        this.updateTags();
      });
    for (const { label: tag, members } of tags) {
      const label = body.createEl("label", { cls: "bs-tag" });
      const input = label.createEl("input", { type: "checkbox" });
      input.checked = !data.hidden.includes(tag);
      const dot = label.createSpan("bs-dot");
      dot.setCssProps({ "--bs-color": "hsl(" + data.tagColors["#" + tag] + ", 70%, 48%)" });
      label.createSpan({ text: "#" + tag });
      label.createEl("small", { text: String(members.size) });
      input.onchange = () => {
        data.hidden = input.checked ? data.hidden.filter((t) => t !== tag) : [...data.hidden, tag];
        const offset = body.parentElement!.scrollTop;
        this.updateTags();
        this.panel.querySelector(".bs-body")!.scrollTop = offset;
      };
    }
  }

  private updateTags() {
    this.plugin.save();
    this.reload();
    this.settings(true);
  }

  private selectBook(card: Card) {
    this.clearSelection();
    this.current = card;
    const body = this.details(card.book.title);
    if (card.book.authors.length) body.createEl("p", { text: card.book.authors.join(", ") });
    this.openNoteButton(body, card, ui.read);
    const pinned = !!this.plugin.data.pins[card.book.path];
    button(body, pinned ? ui.unpin : ui.pin, () => {
      if (pinned) {
        delete this.plugin.data.pins[card.book.path];
        this.plugin.save();
        this.reload();
      } else {
        this.pin(card);
        this.selectBook(card);
      }
    });
    const chips = body.createDiv("bs-chips");
    for (const hub of this.hubs) {
      if (hub.group.members.has(card.book.path)) {
        button(chips, hub.el.title, () => this.selectHub(hub)).addClass("bs-chip");
      }
    }
    const related = this.lines.filter((line) => this.highlighted(line));
    body.createEl("h5", { text: related.length ? ui.nearby : ui.none });
    for (const line of related) {
      const other = card === line.source ? line.target : line.source;
      this.neighbors.add(other);
      button(body, other.book.title, () => this.selectLine(line)).addClass("bs-row");
    }
    this.emphasize();
  }

  private pin(card: Card) {
    this.plugin.data.pins[card.book.path] = { x: card.x, y: card.y };
    releaseBook(card, true);
    card.el.addClass("is-pinned");
    this.plugin.save();
  }

  private openNote(card: Card) {
    const file = this.app.vault.getAbstractFileByPath(card.book.path);
    if (file instanceof TFile) void this.app.workspace.getLeaf("tab").openFile(file);
    else new Notice(ui.missing);
  }

  private openNoteButton(body: HTMLElement, card: Card, label: string) {
    button(body, label, () => this.openNote(card)).addClass("bs-row");
  }

  private selectLine(line: Line) {
    this.clearSelection();
    this.chosen = line;
    const body = this.details(ui.reasons);
    for (const card of [line.source, line.target]) {
      this.neighbors.add(card);
      this.openNoteButton(body, card, card.book.title);
    }
    const edge = line.edge;
    function reason(label: string, text: string) {
      body.createEl("h5", { text: label });
      body.createDiv({ text });
    }
    if (edge.route)
      reason(
        ui.path,
        edge.route.map((path) => this.cards.get(path)?.book.title ?? noteName(path)).join(" ─ "),
      );
    if (edge.authors.length) reason(ui.shared, edge.authors.join(", "));
    for (const item of edge.mentions) {
      for (const kind of item.kinds) reason(ui[kind], item.name);
    }
    if (edge.tags.length) reason(ui.common, edge.tags.map((t) => "#" + t).join("  "));
    this.emphasize();
  }

  private emphasize() {
    for (const hub of this.hubs) {
      const active = hub.books.some((card) => this.spotlight(hub, card));
      hub.el.toggleClass("is-selected", active);
      hub.el.toggleClass("is-muted", !active);
    }
    for (const card of this.cards.values()) {
      card.el.toggleClass(
        "is-selected",
        card === this.current || (!!this.chosen && this.neighbors.has(card)),
      );
      card.el.toggleClass("is-related", this.neighbors.has(card));
      card.el.toggleClass("is-muted", !this.neighbors.has(card) && card !== this.current);
    }
    this.draw();
  }

  private touches(line: Line) {
    return this.hovering === line.source || this.hovering === line.target;
  }

  private trackHover(node: MapNode) {
    node.el.onpointerenter = (e) => {
      if (e.pointerType === "touch" || e.buttons || this.panel.isShown()) return;
      this.hovering = node;
      this.current = this.activeHub = undefined;
      this.neighbors.clear();
      if ("book" in node) {
        this.current = node as Card;
        for (const line of this.direct) {
          if (this.touches(line)) this.neighbors.add(line.source === node ? line.target : line.source);
        }
      } else {
        this.activeHub = node as Hub;
        this.activeHub.books.forEach((c) => this.neighbors.add(c));
      }
      this.emphasize();
    };
    node.el.onpointerleave = () => {
      if (this.hovering === node) this.clearSelection();
    };
  }

  private settle() {
    this.simulation?.alpha(0.42).alphaTarget(0).restart();
  }

  private gestures() {
    const stage = this.stage;
    const pointers = new Map<number, Point>();
    let hold: number | undefined;
    const cancelHold = () => this.contentEl.win.clearTimeout(hold);
    this.register(cancelHold);
    let drag: { start: Point; offset: Point; card?: Card; moved: boolean } | undefined;
    let suppressClick = false;
    function local(e: MouseEvent) {
      const rect = stage.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
    const span = () => {
      const [a, b] = [...pointers.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    stage.onwheel = (event) => {
      event.preventDefault();
      const p = local(event);
      this.zoom(Math.exp(-event.deltaY * 0.002), p.x, p.y);
    };
    stage.onpointerdown = (event) => {
      if (event.button !== 0) return;
      if ((event.target as HTMLElement).closest(".bs-hub")) {
        suppressClick = false;
        return;
      }
      cancelHold();
      if (this.hovering || this.panel.isShown()) this.clearSelection();
      const start = local(event);
      pointers.set(event.pointerId, start);
      suppressClick = pointers.size > 1;
      if (suppressClick && drag?.moved && drag.card) {
        drag.card.fx = this.plugin.data.pins[drag.card.book.path]?.x;
        drag.card.fy = this.plugin.data.pins[drag.card.book.path]?.y;
        this.settle();
      }
      const el = (event.target as HTMLElement).closest(".bs-card");
      const card = el ? [...this.cards.values()].find((c) => c.el === el) : undefined;
      if (card && event.pointerType === "touch" && !suppressClick) {
        hold = this.contentEl.win.setTimeout(() => {
          suppressClick = true;
          drag = undefined;
          this.selectBook(card);
        }, 550);
      }
      const offset = card ? { x: card.x, y: card.y } : { ...this.origin };
      drag = suppressClick ? undefined : { start, offset, card, moved: false };
      (el ?? stage).setPointerCapture(event.pointerId);
    };
    stage.onpointermove = (event) => {
      if (!pointers.has(event.pointerId)) return;
      const p = local(event);
      const previous = span();
      pointers.set(event.pointerId, p);
      if (pointers.size === 2 && previous) {
        const [a, b] = [...pointers.values()];
        this.zoom(span() / previous, (a!.x + b!.x) / 2, (a!.y + b!.y) / 2);
        return;
      }
      if (!drag) return;
      const dx = p.x - drag.start.x,
        dy = p.y - drag.start.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      cancelHold();
      drag.moved = suppressClick = true;
      this.autoFit = false;
      const target = drag.card ?? this.origin;
      const scale = drag.card ? this.origin.zoom : 1;
      target.x = drag.offset.x + dx / scale;
      target.y = drag.offset.y + dy / scale;
      if (drag.card) {
        drag.card.fx = target.x;
        drag.card.fy = target.y;
        this.simulation?.alphaTarget(0.25).restart();
      }
      this.draw();
    };
    stage.onpointerup = stage.onpointercancel = (event) => {
      cancelHold();
      pointers.delete(event.pointerId);
      if (drag?.moved && drag.card) {
        const card = drag.card;
        if (this.plugin.data.pins[card.book.path]) this.pin(card);
        else releaseBook(card, false);
        this.settle();
      }
      drag = undefined;
    };
    stage.addEventListener(
      "click",
      (event) => {
        if (
          suppressClick &&
          (event.detail || (event instanceof PointerEvent && event.pointerType === "touch"))
        ) {
          suppressClick = false;
          event.stopPropagation();
          return;
        }
        if ((event.target as HTMLElement).closest(".bs-card, .bs-hub")) return;
        const p = local(event);
        const { x, y, zoom } = this.origin;
        const point = { x: (p.x - x) / zoom, y: (p.y - y) / zoom };
        let best = 6 / zoom;
        let hit: Line | undefined;
        for (const line of this.direct) {
          if (this.activeHub || (this.current && !this.highlighted(line))) continue;
          const d = distanceToLine(point, line.source, line.target);
          if (d < best) {
            best = d;
            hit = line;
          }
        }
        let group: Hub | undefined;
        for (const hub of this.hubs) {
          for (const book of hub.books) {
            if (!this.spotlight(hub, book) && (this.current || this.chosen || this.activeHub)) continue;
            const distance = distanceToLine(point, book, hub);
            if (distance < best) {
              best = distance;
              group = hub;
            }
          }
        }
        if (group) this.selectHub(group);
        else if (hit) this.selectLine(hit);
        else this.clearSelection();
      },
      true,
    );
  }
}
