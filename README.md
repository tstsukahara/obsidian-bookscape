# Bookscape

Explore your Obsidian reading notes as a graph. Zoom in to see covers, authors and tags. Click a book to open its note.

[日本語](#日本語)

![Zooming in and following a tag to related books](images/bookscape-demo.gif)

## Open your map

1. In **Settings → Bookscape**, choose the folders for reading notes and author notes. The defaults are `05_Books` and `01_Inbox`.
2. Match the property names to your notes. The defaults are `title`, `author`, `cover`, and `isbn`.
3. Select **Bookscape: Open reading map** in the command palette or use the open-book ribbon icon.

Bookscape shows each nonempty Markdown note directly in the reading folder as one book. In subfolders it includes only notes with a nonempty author property, so you can keep excerpts alongside your books. The file name supplies a missing title.

```yaml
---
title: River Almanac
author:
  - Rae Birch
tags: [rivers, fiction]
cover: "[[Covers/River Almanac.jpg]]"
---
```

## Explore connections

- Hover over a point to highlight its immediate connections. Zoom in to reveal book covers and the names of authors and tags. Click or tap a book to open its reading note.
- Right-click or long-press a book to see related titles, inspect connections, or pin its position. Select an author or tag to list its books. Select a line between books to trace the link path.
- Open the gear in the upper right to adjust node size, line thickness, spacing and the zoom levels at which covers and names appear. Expand **Tags** to filter the map. Each tag keeps its randomly assigned color.
- Drag a book and release it to let nearby books settle around it. Pinned books stay in place until you unpin them. Drag the background to pan. Zoom with the wheel or a pinch gesture.

Bookscape follows internal links in either direction through up to two intermediate books or author notes. It shows a shortest path. Author notes must be in the configured author folder and match an author name recorded on a book. A list of authors works for collaborations. Names are compared without spaces. A tag or link to an author note can also match an author name. The details distinguish a shared author from a mention.

## Images and network access

Bookscape tries the cover property and embedded images in the note. A linked remote image loads from its original host. When a visible book reaches the cover zoom level and has no image, Bookscape automatically sends its valid ISBN to [Open Library](https://openlibrary.org/dev/docs/api/covers) to request a cover. This lookup is on by default. Turn off **Look up missing covers** in settings to stop ISBN requests.

Requests are spaced at least 3.1 seconds apart. Results are temporarily cached in memory. If a cover is missing or the service is unavailable, the map displays a book icon. The map reads your notes and stores settings, tag colors, hidden tags, and pinned positions in the plugin's data file.

## 日本語

Bookscapeは、読書メモをもとに本と著者、タグのつながりをマップに表示します。著者名やタグを選ぶと、つながりのある本を一覧できます。

### マップを開く

1. 「設定」の「Bookscape」で、読書メモと著者ノートの保存先を指定します。初期値はそれぞれ `05_Books` と `01_Inbox` です。
2. 読書メモの書き方に合わせて、書名・著者・書影・ISBNのプロパティ名を指定します。初期値は `title`、`author`、`cover`、`isbn` です。
3. コマンドパレットで「Bookscape: 読書マップを開く」を実行するか、リボンの本のアイコンを選びます。

読書メモのフォルダ直下では、空でないMarkdownノートを1件につき1冊として表示します。サブフォルダでは、著者のプロパティに値があるノートを対象にします。書名を省略すると、ファイル名を使います。

### 本のつながりをたどる

- 点にポインターを重ねると、直接つながる点と線が強調されます。拡大すると書影や著者名、タグ名が現れます。本をクリックまたはタップすると読書メモが開きます。
- 本を右クリックまたは長押しすると、関連する本を調べたり、位置を固定したりできます。著者やタグを選ぶと該当する本の一覧が開きます。本どうしを結ぶ線を選ぶと、リンクの経路を確認できます。
- 右上の歯車から、点の大きさ、線の太さ、本どうしの間隔、書影や名前を表示する倍率を調整できます。「タグ」で表示するタグを選べます。ランダムに決まったタグの色は次回も引き継ぎます。
- 本をドラッグして離すと周囲の本と一緒に並び直します。固定した本は固定を解除するまで位置を保ちます。背景のドラッグで移動し、ホイールやピンチ操作で拡大・縮小できます。

内部リンクは向きに関係なくたどります。経由する本や著者のノートは最大2件です。複数の経路がある場合は、最短の経路を1つ表示します。

著者ノートは、指定した著者フォルダ内で、ノート名がいずれかの本の著者名と一致するものを使います。名前の空白は無視します。共著の場合は、著者をリストで記録できます。著者名と一致するタグや著者ノートへのリンクも照合し、著者が共通する場合と区別して表示します。

### 書影と外部通信

書影は、読書メモの書影プロパティや本文の埋め込み画像を優先します。外部の画像はリンク先から読み込みます。書影を表示する倍率に達すると、画面内の画像がない本について、初期設定では有効なISBNを[Open Library](https://openlibrary.org/dev/docs/api/covers)に送って書影を探します。設定でISBNの自動検索をオフにできます。

問い合わせの間隔は3.1秒以上空け、結果を一時的にメモリに保存します。書影が見つからない場合や通信できない場合は、本のアイコンを表示します。設定、タグの色と表示状態、固定した位置はプラグインのデータファイルに保存します。

## Build and install locally / ビルドと手動インストール

Use Node.js 22.6 or later. / Node.js 22.6以降を使用します。

```sh
npm ci
npm test
npm run build
```

Copy `main.js`, `manifest.json`, and `styles.css` into `.obsidian/plugins/bookscape/` in a test vault. Restart Obsidian and enable Bookscape under **Community plugins**.

テスト用Vaultの `.obsidian/plugins/bookscape/` に `main.js`、`manifest.json`、`styles.css` をコピーします。Obsidianを再起動し、「コミュニティプラグイン」でBookscapeを有効にします。
