# 網頁提詞器

這個資料夾已經把原本的單一 HTML 整理成可維護的靜態網頁專案。

## 專案結構

```text
.
├── index.html
├── assets/
│   ├── css/styles.css
│   └── js/app.js
├── data/sample-script.txt
└── docs/original/code_artifact.html
```

## 使用方式

直接用瀏覽器開啟 `index.html` 即可使用。若要用本機伺服器預覽：

```bash
python3 -m http.server 4173
```

然後開啟：

```text
http://localhost:4173
```

## 目前補強

- 拆分 HTML、CSS、JavaScript，方便後續維護。
- 講稿會自動保存在瀏覽器 `localStorage`。
- 支援多段落新增、刪除、複製、排序、選段播放。
- 支援速度、字體大小、文字寬度、行高、提示線位置與字距調整。
- 支援左右鏡射、上下翻轉、提示線、自動下一段、播放倒數。
- 支援鍵盤控制：空白鍵播放/暫停、左右方向鍵切段、上下方向鍵調速度、`F` 全螢幕、`Esc` 關閉設定。
- 支援手機直式、手機橫式與寬螢幕短高度版面。
- 支援下排播放控制列自動隱藏，讓提詞文字維持最大可視區。

## 原始檔

下載來的原始版本已備份到：

```text
docs/original/code_artifact.html
```
