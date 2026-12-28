import { moment } from "obsidian";

const en = {
  open: "Open reading map",
  books: "Reading notes folder",
  people: "Author notes folder",
  title: "Title property",
  author: "Author property",
  isbn: "ISBN property",
  image: "Cover property",
  lookup: "Look up missing covers",
  privacy:
    "When a visible book has no cover, send its ISBN to Open Library. Images linked in notes load from their original locations.",
  folder: "Choose a folder in settings. Include the full path from the vault root.",
  fit: "Fit all books",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  tags: "Tags",
  reset: "Show all tags",
  empty: "No books found. Check the reading notes folder in settings.",
  settings: "Settings",
  read: "Open reading note",
  close: "Close",
  pin: "Pin position",
  unpin: "Unpin",
  shared: "Same author",
  tag: "Author tag",
  link: "Author note link",
  path: "Link path",
  common: "Shared tags",
  reasons: "Connections",
  nearby: "Related books",
  none: "No related books",
  noTags: "No tags",
  failed: "Could not save Bookscape settings.",
  missing: "Reading note not found.",
  refresh: "Reload map",
  count: (books: number, lines: number) =>
    books +
    (books === 1 ? " book" : " books") +
    " · " +
    lines +
    (lines === 1 ? " connection" : " connections"),
};

const ja: typeof en = {
  open: "読書マップを開く",
  books: "読書メモのフォルダ",
  people: "著者ノートのフォルダ",
  title: "書名のプロパティ",
  author: "著者のプロパティ",
  isbn: "ISBNのプロパティ",
  image: "書影のプロパティ",
  lookup: "書影がない本を自動で検索",
  privacy:
    "画面内の本に書影がない場合は、ISBNをOpen Libraryに送ります。読書メモ内の画像はリンク先から読み込みます。",
  folder: "Vaultのルートからのパスを指定してください。",
  fit: "全体を表示",
  zoomIn: "拡大",
  zoomOut: "縮小",
  tags: "タグ",
  reset: "すべてのタグを表示",
  empty: "本が見つかりません。設定で読書メモのフォルダを確認してください。",
  settings: "設定",
  read: "読書メモを開く",
  close: "閉じる",
  pin: "位置を固定",
  unpin: "固定を解除",
  shared: "同じ著者",
  tag: "著者名のタグ",
  link: "著者ノートへのリンク",
  path: "リンクの経路",
  common: "共通タグ",
  reasons: "つながりの理由",
  nearby: "関連する本",
  none: "関連する本はありません",
  noTags: "タグはありません",
  failed: "Bookscapeの設定を保存できませんでした。",
  missing: "読書メモが見つかりません。",
  refresh: "マップを再読み込み",
  count: (books, lines) => books + "冊 · " + lines + "本の線",
};

export const ui = moment.locale() === "ja" ? ja : en;
