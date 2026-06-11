# Android 原生版技術架構與開發 Roadmap

## 1. 目標

建立一個 Android 原生 Kotlin 版提詞器 App，功能基準以目前 Web App 為準，但 Android 端不採用 Capacitor、TWA 或 WebView 包裝作為主方案。

Android 版的第一屏必須直接是可操作的提詞器工作台，維持 Light Blue iOS Soft-Card Utility UI 的安靜工具感，並針對手機、平板、橫向提詞器使用情境做原生化。

核心目標：

- 原生 Kotlin + Jetpack Compose 重建 UI。
- 保留 Web 版主要功能：播放、暫停、重播、切段、自動下一段、速度、字體、文字寬度、行高、提示線、字距、左右鏡射、上下翻轉、倒數。
- 支援講稿段落管理：新增、編輯、複製、刪除、排序、自動分段。
- 支援 TXT / Markdown 匯入、TXT 匯出、JSON 專案備份。
- Android JSON 匯入 / 匯出需相容現有 Web 版 `.teleprompter.json` 格式。
- 使用本機儲存，v1 不做帳號、雲端同步或多人協作。

## 2. 技術選型

主路線：

- 語言：Kotlin
- UI：Jetpack Compose
- 架構：單 Activity + Compose Navigation（v1 可先單畫面）
- 狀態：ViewModel + StateFlow
- 非同步：Kotlin Coroutines
- 儲存：DataStore 儲存目前專案與設定
- JSON：kotlinx.serialization
- 檔案匯入 / 匯出：Android Storage Access Framework
- 測試：JUnit、Compose UI Test、Macrobenchmark 或基本 instrumentation smoke

明確不做為主方案：

- 不把現有 `index.html` 直接塞入 WebView。
- 不用 Capacitor 產生 Android shell。
- 不用 TWA/PWA 上架作為 Android 原生版交付。

建議未來 Android 專案路徑：

```text
android/
  app/
  build.gradle.kts
  settings.gradle.kts
```

建議 package id：

```text
com.pinwai.teleprompter
```

## 3. 功能基準

Android v1 必須對齊目前 Web App 的核心能力。

### 3.1 提詞播放

- 播放 / 暫停
- 回到第一段
- 上一段 / 下一段
- 重播本段
- 顯示目前段落與總段落
- 顯示播放進度百分比
- 自動下一段
- 播放倒數
- 播放時保持螢幕常亮

### 3.2 閱讀設定

- 速度：20 到 220 px/s 等效範圍
- 字體大小：34 到 156 px 等效範圍
- 文字寬度：44% 到 96%
- 行高：1.05 到 1.7
- 提示線位置：24% 到 52%
- 字距：0 到 6 px 等效範圍

### 3.3 舞台設定

- 左右鏡射
- 上下翻轉
- 顯示 / 隱藏提示線
- 淺色提詞舞台
- 藍紫提示線
- 深藍講稿文字
- 手機與平板不得有文字溢出或控制列重疊

### 3.4 段落與專案

- 講稿名稱
- 多段落文字編輯
- 新增段落
- 刪除段落
- 複製段落
- 上移 / 下移
- 自動分段：依空白行拆段
- 載入預設稿
- 清空講稿需確認
- 目前播放段落在列表中高亮

### 3.5 匯入 / 匯出

- 匯入 `.txt` / `.md`
- 匯入 `.teleprompter.json`
- 匯出 `.txt`
- 匯出 `.teleprompter.json`
- 匯入失敗需顯示清楚錯誤，不造成現有講稿遺失

## 4. Android 架構

### 4.1 分層

```text
MainActivity
  TeleprompterApp
    AppShell
    PrompterStage
    PlaybackControls
    StatusChips
    SegmentPanel
    SettingsPanel

TeleprompterViewModel
  TeleprompterUiState
  Playback commands
  Segment editing commands
  Import / export commands

ProjectRepository
  DataStore persistence
  JSON import / export mapping
  Default project
```

### 4.2 播放引擎

播放引擎由 ViewModel 控制狀態，Compose 只負責呈現。

行為：

- `play()` 設定狀態為 `Playing`，記錄 frame timestamp。
- ticker 使用 Compose lifecycle-aware coroutine 或 frame clock 更新 `scrollOffsetPx`。
- 每 frame 以 `speedPxPerSecond * deltaSeconds` 累加位置。
- 到達段落結尾時停止；若 `autoAdvance=true` 且還有下一段，載入下一段並停在開頭。
- resize / orientation change 後以進度比例修正 offset，避免突然跳回開頭。
- 倒數期間禁止重複觸發播放。

### 4.3 UI 結構

桌面 / 平板橫向：

```text
Header
Main workspace
  Left: PrompterStage
  Right: SegmentPanel + SettingsPanel
```

手機 / 窄螢幕：

```text
Compact Header
PrompterStage
PlaybackControls
Segment / Settings bottom sheet or drawer
```

視覺規則：

- 背景使用淺藍白。
- 主要 surface 使用白色或淡藍。
- 主要動作使用藍紫色。
- 不使用黑色主畫面、科技霓虹、裝飾背景球、過重玻璃擬態。
- repeated item 可以使用卡片；不要做卡片套卡片。
- 所有按鈕與狀態文字必須避免截斷或溢出。

## 5. 核心資料模型

```kotlin
@Serializable
data class ScriptProject(
    val version: Int = 1,
    val title: String = "未命名講稿",
    val segments: List<String> = emptyList(),
    val currentSegment: Int = 0,
    val settings: ProjectSettings = ProjectSettings()
)

@Serializable
data class ProjectSettings(
    val speed: Int = 70,
    val fontSize: Int = 86,
    val textWidth: Int = 82,
    val lineHeight: Float = 1.35f,
    val cuePosition: Int = 35,
    val letterSpacing: Float = 0f,
    val mirrorX: Boolean = false,
    val mirrorY: Boolean = false,
    val focusLine: Boolean = true,
    val autoAdvance: Boolean = true,
    val countdown: Boolean = false
)

data class Segment(
    val id: String,
    val text: String
)

data class ReadingSettings(
    val speed: Int,
    val fontSize: Int,
    val textWidth: Int,
    val lineHeight: Float,
    val cuePosition: Int,
    val letterSpacing: Float
)

data class StageSettings(
    val mirrorX: Boolean,
    val mirrorY: Boolean,
    val focusLine: Boolean,
    val autoAdvance: Boolean,
    val countdown: Boolean
)

data class TeleprompterUiState(
    val title: String,
    val segments: List<Segment>,
    val currentSegmentIndex: Int,
    val playbackStatus: PlaybackStatus,
    val scrollOffsetPx: Float,
    val progress: Float,
    val reading: ReadingSettings,
    val stage: StageSettings,
    val saveStatus: SaveStatus,
    val isPanelOpen: Boolean,
    val countdownValue: Int?
)

enum class PlaybackStatus {
    Idle,
    Playing,
    Paused,
    Countdown
}

enum class SaveStatus {
    Saved,
    Saving,
    Error
}
```

## 6. JSON 相容格式

Android 匯出格式必須與 Web 版 `pickPersistedState()` 對齊。

```json
{
  "version": 1,
  "title": "未命名講稿",
  "segments": ["段落一", "段落二"],
  "currentSegment": 0,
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

相容規則：

- 匯入時忽略未知欄位。
- 缺少欄位時使用 Android 預設值補齊。
- `segments` 需過濾空白段落；若全部空白，保留一個空段落。
- `currentSegment` 必須 clamp 到有效範圍。
- 數值設定必須 clamp 到 Web 版等效範圍。
- 匯入成功後自動切到有效段落並保存。
- 匯入失敗時不可覆蓋目前 DataStore 內容。

## 7. Roadmap

### Phase 0：Android 規格鎖定

工作：

- 確認 Android 原生路線，不使用 Web 包裝。
- 確認 v1 功能基準以現有 Web App 為準。
- 確認 JSON 格式相容。
- 確認 Android 專案路徑、package id、最低支援版本。

驗收：

- `docs/android-native-technical-architecture-roadmap.md` 可作為 Android v1 實作依據。
- Web roadmap 與 Android roadmap 分離。
- 下一位工程師不需要再決定主要技術路線。

### Phase 1：Android 專案初始化

工作：

- 建立 `android/` Gradle 專案。
- 建立單 Activity Compose App。
- 設定 Kotlin、Compose、Coroutines、Lifecycle、DataStore、kotlinx.serialization。
- 建立基礎 theme tokens：淺藍背景、白色 surface、藍紫 accent、深藍文字。

驗收：

- Android Studio 可開啟專案。
- Debug APK 可在 emulator 啟動。
- 首屏顯示空的提詞器 App Shell。

### Phase 2：Compose App Shell 與主畫面

工作：

- 建立 header、狀態 chips、提詞舞台、播放控制列、段落 / 設定 panel。
- 建立手機與平板 responsive layout。
- 建立 icon button、pill tabs、toggle、slider、text field 等元件。

驗收：

- 第一屏是可操作工具，不是 landing page。
- 淺色工具 UI 與 Web 版設計方向一致。
- 手機直向、手機橫向、平板橫向都無重疊。

### Phase 3：播放引擎

工作：

- 實作播放、暫停、重播、切段、回第一段。
- 實作速度控制與 `scrollOffsetPx`。
- 實作提示線、進度百分比、段落狀態。
- 實作倒數與自動下一段。
- 播放時保持螢幕常亮。

驗收：

- 長段落可平滑播放。
- 播放 / 暫停切換不造成 UI 跳動。
- 段落結尾行為與 Web 版一致。
- 倒數期間不會重複啟動多個倒數流程。

### Phase 4：段落與設定管理

工作：

- 實作講稿名稱編輯。
- 實作段落新增、編輯、複製、刪除、排序、選取。
- 實作自動分段與預設稿。
- 實作閱讀設定 sliders。
- 實作舞台設定 toggles。

驗收：

- 目前段落在列表清楚高亮。
- 編輯目前段落時提詞舞台即時更新。
- 刪除與清空有確認流程。
- 所有設定更新會即時反映到舞台。

### Phase 5：DataStore 與 JSON 相容

工作：

- 使用 DataStore 保存目前專案與設定。
- 加入 debounce 保存狀態，避免每次輸入都寫入。
- 實作 TXT / Markdown 匯入。
- 實作 TXT 匯出。
- 實作 `.teleprompter.json` 匯入 / 匯出。
- 實作 JSON sanitize、migration placeholder、錯誤提示。

驗收：

- App 關閉重開後保留講稿與設定。
- Android 匯出的 JSON 可由 Web 版匯入。
- Web 版匯出的 JSON 可由 Android 版匯入。
- 匯入錯誤不會清空目前講稿。

### Phase 6：Android QA

工作：

- Unit test：JSON parsing、sanitize、clamp、段落操作。
- ViewModel test：播放狀態、切段、自動下一段、倒數 guard。
- Compose UI test：主畫面、設定 panel、段落操作、控制列。
- Emulator smoke：手機直向、手機橫向、平板。
- 手動 QA：長講稿、中文長句、鏡射、倒數、匯入匯出。

驗收：

- 測試通過。
- emulator 無 crash。
- UI 無明顯重疊與文字溢出。
- 基本操作流程可連續使用 20 分鐘以上。

### Phase 7：APK / AAB 交付

工作：

- 設定 app icon、app name、theme color。
- 建立 debug APK。
- 建立 release signing 流程文件。
- 建立 release AAB。
- 補 README Android 執行與打包指令。

驗收：

- 可安裝 debug APK。
- release AAB 可產出。
- 交付文件包含建置、安裝、測試、匯入匯出驗證步驟。

## 8. v1 不做項目

- 不做雲端同步。
- 不做帳號登入。
- 不做多人協作。
- 不做 AI 改稿。
- 不做錄影功能。
- 不做跨裝置即時同步。
- 不把 Android 版做成 WebView shell。

## 9. 下一步

下一步若要開始開發，直接進入 Phase 1：

1. 在 repo 根目錄建立 `android/` Android Studio 專案。
2. 建立 Compose 單 Activity。
3. 先完成 App Shell、theme tokens、預設講稿與靜態提詞舞台。
4. 再接 ViewModel 播放狀態與 DataStore。
