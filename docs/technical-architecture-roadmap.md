# 網頁提詞器 App 技術架構與 Roadmap

## 1. 產品目標

把現有網頁提詞器整理成一個完整、可長時間使用的工具型 App 介面。第一屏必須直接是可操作的提詞器工作台，不做 landing page、不做行銷 hero。

設計方向採用 Light Blue iOS Soft-Card Utility UI：

- 淺藍白背景
- 藍紫主色
- 白色 soft cards
- 淡藍邊框
- 深藍文字
- pill tabs
- icon buttons
- 狀態 chips
- 工具型資訊層級
- 像 iOS 原生工具 App，安靜、清楚、可長時間使用

明確避免：

- 黑色系主視覺
- 科技霓虹
- 過重玻璃擬態
- 行銷 hero
- 裝飾背景球
- 過度漸層
- 卡片套卡片
- 文字溢出

## 2. 目前基礎

現有專案是靜態網頁架構：

```text
.
├── index.html
├── assets/
│   ├── css/styles.css
│   └── js/app.js
├── data/sample-script.txt
└── docs/original/code_artifact.html
```

現有能力：

- 多段落講稿
- 播放、暫停、重播、上下段
- 自動下一段
- 速度、字體、寬度、行高、提示線、字距調整
- 左右鏡射、上下翻轉
- TXT/Markdown 匯入
- TXT 匯出
- JSON 專案備份
- `localStorage` 自動保存

建議短期維持 vanilla HTML/CSS/JS，不立刻導入框架。理由是目前功能規模仍適合靜態 App，保留直接開啟 `index.html` 的優點。若後續加入雲端同步、複雜專案庫、多人腳本管理，再評估 Vite + React 或 Svelte。

## 3. 核心介面資訊架構

App 應拆成五個穩定區域，對應需求中的核心畫面。

### 3.1 App Shell

全域外框，負責背景、主 grid、header、安全區與 responsive 行為。

內容：

- App 名稱與圖示
- pill tabs：提詞 / 段落 / 設定
- 目前講稿名稱
- 自動保存狀態
- 設定入口 icon button
- 全螢幕 icon button

### 3.2 主要功能區

提詞畫面本身，是 App 的主視覺與主工作區。

內容：

- Soft-card prompter panel
- 淺色提詞舞台
- 深藍大字講稿
- 藍紫提示線
- 播放進度條
- 目前段落與速度狀態

UX 原則：

- 不使用黑底作為預設畫面
- 文字區需要 `overflow-wrap` 與固定寬度限制
- 舞台區高度在桌面與手機都要穩定，不因控制列變動跳動

### 3.3 主要操作按鈕

播放控制以 iOS 工具列形式呈現。

按鈕：

- 回到第一段
- 上一段
- 重播本段
- 播放 / 暫停
- 下一段
- 段落計數

UX 原則：

- 使用 icon buttons
- 播放主按鈕用藍紫主色
- 禁用狀態清楚但不刺眼
- 手機版可橫向容納，不擠壓文字

### 3.4 狀態提示

狀態 chips 放在主功能區上方或 header 中。

狀態：

- 待機 / 播放中 / 已暫停
- 第幾段 / 總段落
- 速度
- 已保存 / 保存中
- 鏡射啟用
- 自動下一段啟用

UX 原則：

- chip 只顯示高價值狀態，不放長句
- 狀態變動要即時同步
- 避免使用紅色作為一般播放狀態，紅色只保留給危險或刪除

### 3.5 列表或內容區

段落列表與文字編輯區，是右側 utility panel 的主內容。

內容：

- 講稿名稱欄位
- 匯入 / 匯出 TXT / 備份 JSON
- 新增段落
- 自動分段
- 預設稿
- 清空
- 段落列表
- 每段可選取、編輯、複製、刪除、上下排序
- 每段字數
- 目前播放段落標記

UX 原則：

- 列表項目可以是 repeated item cards，但不要把整個區塊再包多層卡片
- textarea 高度可調，但初始高度要穩定
- 目前段落要有清楚 active 狀態
- 刪除需確認

### 3.6 設定或輔助入口

設定區集中在 utility panel，桌面版可常駐，手機版改為 drawer。

設定分類：

- 段落
- 閱讀
- 舞台

閱讀設定：

- 速度
- 字體大小
- 文字寬度
- 行高
- 提示線位置
- 字距

舞台設定：

- 左右鏡射
- 上下翻轉
- 提示線
- 自動下一段
- 播放倒數

## 4. 技術架構

### 4.1 前端分層

```text
index.html
  App Shell
  Header
  Prompter Panel
  Operation Dock
  Utility Panel
  Segment Template

assets/css/styles.css
  Design tokens
  Layout
  Components
  Responsive rules
  Accessibility states

assets/js/app.js
  DOM binding
  State restore / persist
  Rendering
  Playback engine
  Segment editing
  Import / export
  Keyboard shortcuts
```

### 4.2 狀態模型

建議把狀態維持為單一 `state` 物件。

```js
{
  title: string,
  segments: string[],
  currentSegment: number,
  speed: number,
  fontSize: number,
  textWidth: number,
  lineHeight: number,
  cuePosition: number,
  letterSpacing: number,
  mirrorX: boolean,
  mirrorY: boolean,
  focusLine: boolean,
  autoAdvance: boolean,
  countdown: boolean,
  isPlaying: boolean,
  position: number,
  settingsOpen: boolean
}
```

### 4.3 持久化策略

短期：

- 使用 `localStorage`
- key：`pinwai.teleprompter.v1`
- 儲存講稿、段落、閱讀設定、舞台設定、目前段落
- 使用 debounce，避免每次輸入都同步寫入

中期：

- 增加 schema version
- 匯入 JSON 時做 migration
- 加入最近專案列表

長期：

- 若需要管理多份講稿，改用 IndexedDB
- 若需要跨裝置同步，再考慮雲端儲存

### 4.4 播放引擎

目前可維持 `requestAnimationFrame`。

流程：

```text
播放
  關閉設定面板
  記錄 lastFrame
  requestAnimationFrame step

step
  delta = now - lastFrame
  position += speed * delta
  translateY(-position)
  更新進度
  判斷段落結束

段落結束
  pause
  autoAdvance=true 且還有下一段 -> 載入下一段
  否則停在結尾狀態
```

需要改善：

- 播放時更新狀態 chip
- 手機旋轉或 resize 時保留合理進度
- 倒數期間避免重複點擊造成多個倒數流程
- 長文段落應避免每 frame 觸發昂貴 layout

### 4.5 匯入匯出

TXT / Markdown：

- 依空白行拆段
- 若無空白行，保留成單段

JSON：

- 使用完整 project schema
- 匯入時 sanitize
- 不信任外部 JSON 的任意欄位

建議 JSON schema：

```json
{
  "version": 1,
  "title": "講稿名稱",
  "segments": ["段落一", "段落二"],
  "settings": {
    "speed": 70,
    "fontSize": 86,
    "textWidth": 82,
    "lineHeight": 1.35,
    "cuePosition": 35,
    "letterSpacing": 0,
    "mirrorX": false,
    "mirrorY": false,
    "focusLine": true,
    "autoAdvance": true,
    "countdown": false
  }
}
```

### 4.6 CSS Design Tokens

核心 token：

```css
:root {
  --app-bg: #eef8ff;
  --surface: #ffffff;
  --surface-soft: #f8fcff;
  --surface-blue: #f2f8ff;
  --line: #cfe5fb;
  --line-strong: #b8d7f4;
  --text: #0d2b4c;
  --text-strong: #071f3c;
  --muted: #5d7691;
  --accent: #4f7cff;
  --accent-strong: #6554e8;
  --danger: #d84d67;
}
```

元件規則：

- Soft cards：白底、淡藍邊框、柔和陰影
- Button：44px 以上點擊高度
- Icon button：圓形或 pill
- Pill tabs：淡藍背景、active 藍紫文字
- Status chip：短文字、icon、淡色底
- Input / textarea：白底、淡藍邊框、深藍文字
- 不使用黑色主背景
- 不使用背景裝飾球
- 不使用大面積炫彩漸層

### 4.7 Responsive 架構

桌面：

```text
Header
Main workspace
  Left: Prompter Panel
  Right: Utility Panel
```

平板：

```text
Header
Prompter Panel
Utility Panel as drawer
```

手機：

```text
Compact Header
Prompter Panel full width
Transport horizontal scroll if needed
Utility Panel full-screen drawer
```

斷點：

- `1120px`：右側 panel 由常駐改 drawer
- `760px`：header 改直式、工作區單欄
- `520px`：降低字體預設、縮小控制按鈕

## 5. UX 改善清單

### 5.1 立即改善

- 將深色 UI 改為淺藍白工具介面
- 主畫面加入明確狀態 chips
- 設定面板改為工具 panel，不像 modal 彈窗
- 桌面版讓段落與設定可常駐
- 手機版設定改為全螢幕 drawer
- 播放時自動關閉 drawer，保留提詞專注
- 控制列固定尺寸，避免播放 / 暫停切換時跳動
- 所有按鈕文字不得溢出
- 長講稿使用 `overflow-wrap` 防止破版

### 5.2 操作體驗

- 播放主按鈕永遠位於操作列中心
- 上下段按鈕 disabled 狀態清楚
- 目前段落在列表中高亮
- 匯入後自動切到第一段
- 自動分段後顯示段數 toast
- 刪除和清空保留確認
- 保存狀態從「保存中」回到「已保存」

### 5.3 專業使用情境

- 鏡射模式開啟後顯示 chip
- 倒數模式開啟後顯示 chip
- 自動下一段開啟後顯示 chip
- 全螢幕模式保留主要操作可用性
- 長時間錄影時降低視覺刺激，避免高對比黑底與霓虹色

### 5.4 可用性與無障礙

- 所有 icon button 必須有 `aria-label`
- 表單欄位使用 label
- 鍵盤可操作播放、切段、速度調整、關閉設定
- `prefers-reduced-motion` 降低過渡動畫
- 文字與背景維持足夠對比
- 觸控目標不小於 40px，主要按鈕不小於 48px

## 6. Roadmap

### Phase 0：規格鎖定

交付：

- 技術架構文件
- UI requirements checklist
- Roadmap

驗收：

- 文件涵蓋核心畫面五大區塊
- 文件明確描述設計風格與避免事項
- 文件包含可執行的階段計畫

### Phase 1：App Shell 與視覺基礎

工作：

- 重構 `index.html` 為 App Shell
- 建立 header、workspace、prompter panel、utility panel
- 建立 Light Blue design tokens
- 移除黑色主視覺
- 移除過度陰影與重玻璃效果
- 建立 pill tabs、status chips、icon buttons 基礎樣式

驗收：

- 首屏是工具 App，不是 landing page
- 背景為淺藍白
- 主色為藍紫
- 文字為深藍
- 沒有裝飾背景球
- 沒有黑色主介面

### Phase 2：主要功能區 UX

工作：

- 重設提詞舞台為淺色閱讀區
- 更新提示線為藍紫
- 調整講稿字體、寬度、行高
- 建立穩定高度與 responsive constraints
- 讓進度條整合在提詞 panel 內

驗收：

- 提詞文字不溢出
- 桌面與手機畫面不重疊
- 播放時畫面不跳動
- 長句與中文段落都能正常換行

### Phase 3：操作列與狀態同步

工作：

- 調整 playback controls 為 iOS utility toolbar
- 補齊播放狀態 chip
- 補齊段落 chip、速度 chip、保存 chip
- 播放 / 暫停 / 切段 / 重播時同步狀態
- 鏡射、倒數、自動下一段狀態可視化

驗收：

- 每個核心狀態都能由 chip 或控制列判斷
- 操作按鈕尺寸一致
- disabled 狀態清楚
- 手機版控制列不破版

### Phase 4：段落與設定面板

工作：

- 桌面版 utility panel 常駐
- 平板與手機版改 drawer
- 段落列表視覺改為 soft repeated items
- active 段落高亮
- textarea、匯入匯出、排序、複製、刪除維持功能
- 閱讀與舞台設定視覺統一

驗收：

- 列表或內容區完整存在
- 設定或輔助入口明確
- 不出現卡片套卡片的視覺層級
- 編輯長段落不造成水平溢出

### Phase 5：資料與專案管理

工作：

- JSON schema 加入 `version`
- 匯入 JSON 時 migration
- 匯出格式與 README 對齊
- 保留 `localStorage` 自動保存
- 可選：最近使用講稿列表

驗收：

- 舊資料可讀取
- 匯入錯誤有清楚提示
- 匯出 JSON 可再次匯入
- 重新整理後狀態仍保留

### Phase 6：QA 與瀏覽器驗證

工作：

- `node --check assets/js/app.js`
- 本機 server smoke test
- 桌面 viewport 截圖檢查
- 手機 viewport 截圖檢查
- 播放、暫停、切段、設定、匯入匯出基本流程測試
- 檢查 console error

驗收：

- JavaScript 語法通過
- 桌面版無重疊與文字溢出
- 手機版無重疊與文字溢出
- 無 console error
- 核心操作流程正常

### Phase 7：PWA 與交付強化

可選工作：

- 加入 web app manifest
- 加入 iOS home screen icon
- 加入離線快取
- 建立版本號
- 增加簡易 changelog

驗收：

- 可加入手機主畫面
- 離線可開啟基本 App
- 靜態部署不需要後端

## 7. 完成定義

此任務完成時，需要同時滿足：

- App 第一屏是可用提詞器，不是 landing page
- 包含主要功能區
- 包含主要操作按鈕
- 包含狀態提示
- 包含列表或內容區
- 包含設定或輔助入口
- 視覺符合 Light Blue iOS Soft-Card Utility UI
- 沒有黑色系主介面
- 沒有科技霓虹
- 沒有過重玻璃擬態
- 沒有行銷 hero
- 沒有裝飾背景球
- 沒有過度漸層
- 沒有卡片套卡片
- 沒有文字溢出
- 播放與段落管理功能維持可用
- 桌面與手機 viewport 都完成驗證

## 8. 建議下一步

下一步直接進入 Phase 1 到 Phase 3：

1. 完成 App Shell 與 Light Blue design tokens。
2. 重建提詞主畫面與操作 dock。
3. 補齊狀態 chips 的 JS 同步。
4. 啟動本機 server，做桌面與手機截圖驗證。
