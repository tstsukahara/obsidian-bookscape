import { displayDefaults } from "./layout";
import { Notice, Plugin, PluginSettingTab, Setting, normalizePath } from "obsidian";
import { defaults, Settings } from "./library";
import { Point } from "./graph";
import { CoverQueue } from "./covers";
import { ui } from "./i18n";
import { MapView, VIEW } from "./view";

interface Data {
  display: typeof displayDefaults;
  settings: Settings;
  hidden: string[];
  pins: Record<string, Point>;
  tagColors: Record<string, number>;
}

export default class Bookscape extends Plugin {
  data: Data = {
    display: { ...displayDefaults },
    settings: { ...defaults },
    hidden: [],
    pins: {},
    tagColors: {},
  };
  covers = new CoverQueue();
  private pending = Promise.resolve();
  private refreshTimer?: number;

  async onload() {
    const data: Partial<Data> = (await this.loadData()) ?? {};
    this.data = {
      ...this.data,
      ...data,
      display: { ...displayDefaults, ...data.display },
      settings: { ...defaults, ...data.settings },
    };
    this.registerView(VIEW, (leaf) => new MapView(leaf, this));
    this.addCommand({ id: "open-map", name: ui.open, callback: () => this.openMap() });
    this.addRibbonIcon("book-open", ui.open, () => this.openMap());
    this.addSettingTab(new BookSettings(this));
    const cache = this.app.metadataCache;
    this.registerEvent(
      cache.on("changed", (file) => {
        const { books, people } = this.data.settings;
        if ([books, people].some((folder) => file.path.startsWith(folder + "/"))) this.refresh();
      }),
    );
    this.registerEvent(cache.on("resolved", () => this.refresh()));
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        if (this.data.pins[file.path]) {
          delete this.data.pins[file.path];
          this.save();
        }
        this.refresh();
      }),
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        const pins = this.data.pins;
        let moved = false;
        for (const [path, position] of Object.entries(pins)) {
          if (path === oldPath || path.startsWith(oldPath + "/")) {
            pins[file.path + path.slice(oldPath.length)] = position;
            delete pins[path];
            moved = true;
          }
        }
        if (moved) this.save();
        this.refresh();
      }),
    );
    this.app.workspace.onLayoutReady(() => this.refresh());
    this.register(() => {
      window.clearTimeout(this.refreshTimer);
      this.covers.stop();
    });
  }

  private async openMap() {
    const workspace = this.app.workspace;
    let leaf = workspace.getLeavesOfType(VIEW)[0];
    if (!leaf) {
      leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW, active: true });
    }
    await workspace.revealLeaf(leaf);
  }

  save() {
    this.pending = this.pending
      .then(() => this.saveData(this.data))
      .catch(() => {
        new Notice(ui.failed);
      });
  }

  refresh() {
    window.clearTimeout(this.refreshTimer);
    this.refreshTimer = window.setTimeout(() => {
      for (const leaf of this.app.workspace.getLeavesOfType(VIEW)) {
        if (leaf.view instanceof MapView) leaf.view.reload();
      }
    }, 320);
  }
}

class BookSettings extends PluginSettingTab {
  constructor(private plugin: Bookscape) {
    super(plugin.app, plugin);
  }

  display() {
    this.containerEl.empty();
    const { settings } = this.plugin.data;
    for (const field of ["books", "people", "title", "author", "image", "isbn"] as const) {
      const folder = field === "books" || field === "people";
      const row = new Setting(this.containerEl).setName(ui[field]);
      if (folder) row.setDesc(ui.folder);
      row.addText((text) => {
        text.setValue(settings[field]).setPlaceholder(defaults[field]);
        text.inputEl.onchange = () => {
          const value = text.getValue().trim() || defaults[field];
          settings[field] = folder ? normalizePath(value) : value;
          text.setValue(settings[field]);
          this.plugin.save();
          this.plugin.refresh();
        };
      });
    }
    new Setting(this.containerEl)
      .setName(ui.lookup)
      .setDesc(ui.privacy)
      .addToggle((toggle) =>
        toggle.setValue(settings.lookup).onChange((value) => {
          settings.lookup = value;
          this.plugin.save();
          this.plugin.refresh();
        }),
      );
  }
}
