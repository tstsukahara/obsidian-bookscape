# Bookscape

Select a cover to explore its links, authors, and tags in Obsidian. Select an author or tag to see the books connected to it.

[日本語](#日本語)

![Selecting a tag and exploring the books connected to it](images/bookscape-demo.gif)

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

- Click a book to highlight its neighbors. Choose a related title to see the connection, or **Open reading note** to open the note in a new tab.
- Hover over a cover or select it to see the title. Select an author or a colored tag to list its books. Select the line between two books to see their link path.
- Use **Tags** to hide or restore individual tags and their lines. Bookscape assigns each tag a random color and saves it with your filters.
- Drag a book to pin it. Select it and choose **Unpin** to let it move again. Drag the background to pan. Use the wheel, pinch, or toolbar to zoom and fit the map.

Bookscape follows internal links in either direction through up to two intermediate books or author notes. It shows a shortest path. Author notes must be in the configured author folder and match an author name recorded on a book. A list of authors works for collaborations. Names are compared without spaces. A tag or link to an author note can also match an author name. The details distinguish a shared author from a mention.

## Images and network access

Bookscape tries the cover property and embedded images in the note. A linked remote image loads from its original host. If no image is available and a book is in view, Bookscape automatically sends its valid ISBN to [Open Library](https://openlibrary.org/dev/docs/api/covers) to request a cover. This lookup is on by default. Turn off **Look up missing covers** in settings to stop ISBN requests.

Requests are spaced at least 3.1 seconds apart. Results are temporarily cached in memory. If a cover is missing or the service is unavailable, the map displays a book icon. The map reads your notes and stores settings, tag colors, hidden tags, and pinned positions in the plugin's data file.

## 日本語

Bookscapeは、読書メモをもとに本と著者、タグのつながりをマップに表示します。著者名やタグを選ぶと、つながりのある本を一覧できます。

### マップを開く

1. 「設定」の「Bookscape」で、読書メモと著者ノートの保存先を指定します。初期値はそれぞれ `05_Books` と `01_Inbox` です。
2. 読書メモの書き方に合わせて、書名・著者・書影・ISBNのプロパティ名を指定します。初期値は `title`、`author`、`cover`、`isbn` です。
3. コマンドパレットで「Bookscape: 読書マップを開く」を実行するか、リボンの本のアイコンを選びます。

読書メモのフォルダ直下では、空でないMarkdownノートを1件につき1冊として表示します。サブフォルダでは、著者のプロパティに値があるノートを対象にします。書名を省略すると、ファイル名を使います。

### 本のつながりをたどる

- 本を選ぶと、関連する本と線が強調されます。関連する本の書名を選ぶと、つながりの理由を確認できます。「読書メモを開く」を押すと、元のノートが新しいタブで開きます。
- 書影にポインターを重ねるか、本を選ぶと書名を確認できます。著者名やタグを選ぶと、該当する本の一覧が表示されます。本どうしを結ぶ線を選ぶと、リンクの経路を確認できます。
- 「タグ」でタグごとに表示を切り替えられます。タグの色はランダムに決まり、次回も同じ色で表示されます。
- 本をドラッグすると位置が固定されます。本を選んで固定を解除すると、自動配置に戻ります。背景のドラッグでマップを移動し、ホイールやピンチ操作で拡大・縮小できます。固定した位置と非表示にしたタグは次回も引き継ぎます。

内部リンクは向きに関係なくたどります。経由する本や著者のノートは最大2件です。複数の経路がある場合は、最短の経路を1つ表示します。

著者ノートは、指定した著者フォルダ内で、ノート名がいずれかの本の著者名と一致するものを使います。名前の空白は無視します。共著の場合は、著者をリストで記録できます。著者名と一致するタグや著者ノートへのリンクも照合し、著者が共通する場合と区別して表示します。

### 書影と外部通信

書影は、読書メモの書影プロパティや本文の埋め込み画像を優先します。外部の画像はリンク先から読み込みます。画像がない本が画面に入ると、初期設定では有効なISBNを[Open Library](https://openlibrary.org/dev/docs/api/covers)に送って書影を探します。設定でISBNの自動検索をオフにできます。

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
