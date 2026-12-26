# chord-guitar 專案交接

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境

- 產品：**吉他和弦大辭典 Guitar Chords**（9 人陪審團公投榜 #059｜音樂音訊與樂器學習）
- 對標：SmartChord / GuitarTuna Chords（80/20 純淨核心：全調性多把位指法圖＋CAGED 系統＋擬真掃弦試聽＋左撇子切換）
- 裝置優先：全裝置響應式（桌面 `1280×800` 雙欄＋手機 `390×844` 首屏核心可互動）
- 當前版號：**`v001 · Beta`**（`version.js` 為 `const RELEASE = 'v001';`）
- 本機路徑：`C:\projects\webApp\chord-guitar`
- 預計 GitHub 儲存庫與 Pages：`https://github.com/peterkuo/chord-guitar` → `https://peterkuo.github.io/chord-guitar/`

## 施工前查核與適用條件

- 查核日期：2026-12-26
- 已閱讀共用規範：`webApp/AGENTS.md`、`webapp-kit/AGENTS.md`、`START.md`、`publishing.md`、`design.md`、`languages.md`、`legal.md`、`docs/TASTE.md`。
- 授權依據：當次使用者明確授權直接完成實作、自動化驗收、本機 Git 首次提交、填妥 `tools/directory-names.json` 與交接文件（標註待 GH 發布）、登記 Local 清單並釋放鎖；**嚴禁**本對話執行 `gh repo create`、推送 GitHub 或修改 `webApps`。
- 地區分類：全球通用音樂工具（無 `data-region` 硬地區限制）。
- 分享歸類（R053）：帶參數設定型工具 → 主和弦卡右上放 `#shareChord`（摘要＋`#root=&q=&pos=&lh=` 深層連結）。

## 檔案分工、資料保存、版本與快取機制

- `chords.js`：標準調弦 `E2 A2 D3 G3 B3 E4` 和弦樂理引擎與 12×19＝228 和弦、823 個可彈奏 CAGED 指法。
- `audio.js`：純 Web Audio API Karplus-Strong 物理撥弦合成器（零音檔下載、iOS Safari 安全延遲建立與背景 `suspend`、無無聲防休眠循環）。
- `app.js`：互動控制器、SVG 和弦圖／0–15 品 CAGED 指板總覽、左撇子鏡像、收藏 Undo Toast（`popover="manual"` R098/R099）、JSON 備份匯出／匯入、鍵盤快捷鍵與全域錯誤逃生提示。
- `locales.js`：18 語系介面字典（繁中／英文完整打磨，其餘 16 語系亦含基本 UI 在地化）。
- `style.css`：無印木吉他配色（`#f6f3ec`／`#2e5344`／`#9c4a2d`）、零外部 URL、安全區 `--top-gap`、R100 窄寬防護、≥44px 觸控目標。
- 資料保存：`localStorage` 鍵 `chord-guitar.state.v1`（含 `schemaVersion: 1`）與 `chord-guitar.language`，皆以 `try/catch` 包裝並支援損毀降級與 JSON 備份。
- 快取隔離：沿用 `webapp-kit` `sw.js` 雙快取（`browser` / `manual`）與 `prepare-preview.mjs`。

## 單檔離線版、授權與素材來源

- 離線單檔：`offline.html`（由 `node tools/offline.mjs` / `prepare-preview.mjs` 產生，內嵌 `version.js`、`locales.js`、`chords.js`、`audio.js`、`app.js`、`style.css` 與 MIT 全文，保留 `#feedback` 與 `#otherApps` 白名單連結）。
- 圖示：`icons/app-{180,192,512}.png`（由自撰 `tools/icons.mjs` 繪製極簡指法格網圖示，無第三方素材）。
- 署名與授權：`v001 · Beta by TaiOne`、MIT License（`LICENSE`）、[docs/RIGHTS.md](RIGHTS.md)。

## 正式站瀏覽統計

- GoatCounter 端點：`https://taione.goatcounter.com/count`，固定路徑 `/chord-guitar/`、固定標題 `chord-guitar`、僅在 `https://peterkuo.github.io/chord-guitar/` 頂層可見時觸發一次（本機、離線與下載版略過）。
- 意見箱入口：`https://peterkuo.github.io/webApps/feedback/?app=chord-guitar&v=v001&lang=<lang>`（僅於 `?` 底部）。

## 多語公開目錄與 Local 清單

- `tools/directory-names.json`：已填妥 18 語系名稱（繁中「吉他和弦大辭典」、英文「Guitar Chords」等）。
- Local 清單：待本輪收尾時執行 `node tools/catalog.mjs --add chord-guitar "吉他和弦大辭典"` 與 `--refresh` 登記。
- GitHub 公開目錄 `webApps`：**待 GH 發布員單線建倉、部署 Pages 後投遞 `directory-queue` 處理**。

## 驗收結果（2026-12-26 實測）

- 靜態語法與重複 `id`／根路徑快篩：所有 `.js` 檔通過 `node --check`、零重複 `id`、零寫死根路徑或外部 CDN。
- 單元與規範驗證：`node --test tools/verify.mjs` **20/20 PASS**（含 12 根音 × 19 和弦類型共 823 個合法把位跨度驗證、18 語系完整度、`offline.html` 白名單、GoatCounter 隔離、歷史封存檢核與孤兒控件檢查）。
- `stability-lint`：**0 error(s), 0 warn(s)**。
- `stability-smoke`：**5/5 gates PASS**（clean-load、corrupt-storage、3 視窗零溢位、offline-mode、rapid-clicks）。
- 無頭瀏覽器（CDP）全流程實測（暫存腳本測完不留倉）：
  - 桌面 `1280×800` 與手機 `390×844`：0 `console.error` / 0 `pageerror` / 0 HTTP 4xx、全可見互動控件通過 `elementFromPoint` Hit-Test、無水平溢位。
  - 手機首屏：`#strumDown` 底部 `y = 604px`（≤ 844px），主要按鈕高度皆 ≥ 44px。
  - 核心互動：切換根音／類型（`C` → `Gmaj7`）、CAGED 把位切換、左撇子鏡像（低音 E 弦 `x` 46 ↔ 226）、指法／音程／音名切換、掃弦／上掃／分解、`saveChord` 收藏與 Top Layer Undo Toast 復原、`localStorage` 重載還原皆通過。
  - 極端語系與離線單檔：`zh-TW` / `de` / `ar`（`dir="rtl"`）零溢位；`file://` 直開 `offline.html` 切換 `D` 與左撇子模式零錯誤。
- 實機待測項目：iPhone / iPad Safari 實體靜音鍵與 Web Audio 音色、主畫面獨立安裝與手動更新流程、Android Chrome 加入主畫面、真實手指單弦點擊與橫向捲動手感。

## Git 與發布狀態

- **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**
- 分支：`main`（無遠端 `origin`）
- GH 發布員接手步驟：
  1. 依 `gh-throttle` 75 秒間隔單線建立公開 Repo `peterkuo/chord-guitar`（設定英文 About 與 Website）。
  2. 推送 `main` 並啟用 GitHub Pages（`main` 根目錄），驗收 `https://peterkuo.github.io/chord-guitar/`、`version.js`（`v001`）與 `offline.html`。
  3. 投遞 `directory-queue` 同步公開目錄（標題「吉他和弦大辭典」/ `Guitar Chords`，加上低調 `Beta` 標記）。

## 已知限制與下一步

- Beta 階段：其餘 16 語系之和弦類型全名（目前僅英／繁簡中顯示完整和弦類型副標，符號皆通用）；轉正式版前須完成 5 角色黑盒假人驗貨（Persona QA）並補強多機實測音色回饋。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T13:49:44.608Z
- **GitHub 儲存庫**：https://github.com/peterkuo/chord-guitar（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/chord-guitar/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs chord-guitar --sync --queue` 投遞至 `webApps` 待合批收錄。
