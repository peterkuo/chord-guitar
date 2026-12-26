# chord-guitar 專案規則

此為獨立的 GitHub Pages Web App（吉他和弦大辭典 / Guitar Chords，Top 100 #059）。先讀共用規範 `../webapp-kit/AGENTS.md` 及其章節；無法存取時讀 [docs/WEBAPP-RULES.md](docs/WEBAPP-RULES.md)。預設使用繁體中文（台灣）溝通。

## 核心架構與紅線

- **純靜態零依賴**：零後端、免登入、零廣告、零外部 CDN（字型、音檔、CSS、JS 全內建）。離線單檔 `offline.html` 可於 `file://` 獨立運作。
- **音訊引擎（`audio.js`）**：採用純 Web Audio Karplus-Strong 物理撥弦合成；嚴禁加入任何無聲音訊防休眠循環（遵守 `design.md` R020）。
- **和弦資料庫（`chords.js`）**：所有 12 根音 × 19 和弦類型之 CAGED 指法皆由標準調弦（`E2 A2 D3 G3 B3 E4`）數學驗證（禁止超跨度 `> 4` 品或錯音），每次異動須通過 `tools/verify.mjs`。
- **R042 / R100 / R053 / R098 / R099**：
  - 頁首僅留標題、純文字 `v001 · Beta by TaiOne`（`dir="ltr"`，不可點擊）與 `?` 按鈕；語言選單 `#language` 收進 `?` 頂端。
  - 分享鈕置於主和弦卡片右上（R053 帶參數設定型工具），輸出摘要與 `#root=...&q=...&pos=...&lh=...` 深層連結。
  - Toast（`#toast`）採 `popover="manual"` Top Layer；取消收藏提供 Undo（R099）。
  - `#feedback` 與 `#otherApps` 連結保留於 `offline.html` 並僅限精確白名單通過 `tools/verify.mjs`。
- **版號與 Beta**：`version.js` 維持標準三位數格式 `const RELEASE = 'v001';`，`· Beta` 僅顯示於頁首 UI。轉正式版（移除 `Beta`）前須通過 5 角色黑盒假人驗貨（Persona QA）。
- **地區分類**：全球通用樂器工具（不加硬地區 `data-region` 標記）。

## 常用指令

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## 本專案特有原則

- 嚴守新 App 首發 GH 單線解耦規範：完成本機驗收、提交與 Local 清單登記並釋放鎖後，統一由「GH 發布員」建倉、推送與投遞 `directory-queue`。
