# 休閒釣魚 — 海島生活（單機版）

2.5D 等角視角休閒遊戲：釣魚、料理、採集、礦坑、商人、倉庫。
純靜態網頁，不需建置；直接用瀏覽器打開 `island3d.html` 即可（需經 HTTP 協議，GLB 模型無法走 `file://`）。

## 🔒 兩份副本都要同步修改

本專案存在**兩個位置**，功能完全相同，修改時**務必兩邊一起改**：

1. `C:\Users\e2253\OneDrive\ドキュメント\預設專案 - 單機版\demo`（開發用，本地測試）
2. `C:\Users\e2253\OneDrive\ドキュメント\GitHub\mygame\game2`（GitHub 上傳版，GitHub Pages 部署）

> 目前無自動同步機制，新增功能、修 bug、調平衡都要手動套用到兩個位置。
> 測試一律用 `?save=test`（獨立存檔 profile），不要直接動到玩家正式檔。

## 存檔與遊戲本身是分開的檔案

**存檔存在玩家自己的瀏覽器 localStorage，跟遊戲程式碼是兩件事。**

| 類別 | 位置 |
|---|---|
| 遊戲本身（HTML／JS／CSS／模型／貼圖） | 本 repo 的檔案 |
| 玩家的進度 | 玩家瀏覽器 `localStorage`，key = `island3d.save.v1`（`?save=test` → `island3d.save.test`） |

- **更新遊戲不會動到玩家存檔**：玩家打開同一個網址會自動吃到新版程式，存檔不受影響
- 舊存檔能不能正常讀進新版，只看這三件事：
  1. 物品／料理／卡片／任務／魚種的 **key 是否改名**（改名一定要寫 `migrate...()` 遷移函式，參考 `js/core/save.js` 的 `migrateOldMinerals`、`migratePickaxe`）
  2. 存檔裡**按位置索引的陣列**（`picks`/`spots`/`worms`）是否被重新排序——只能在尾端 append，不能排序、插入、刪除
  3. `s.v` **版本號**是否被 bump 而沒寫舊檔遷移（`loadGame()` 只認 `v === 1`）
- **網址變了＝舊存檔讀不到**（資料其實還在舊網址的瀏覽器空間裡）：上傳前先固定網址
- 玩家換裝置／清瀏覽器資料 → 存檔拿不回來（localStorage 的本質限制，只能被玩家自己保命）
- 測試參數 `?nosave=1`、`?demo=...` 完全不讀寫存檔，不會污染玩家檔案

> ⚠️ 遊戲程式碼（本 repo）與存檔完全分開。新增功能／改存檔格式前，請先讀 `js/core/save.js` 頂部的「存檔安全規則」。

## 本機執行

### 方法一（推薦）
雙擊 `serve.ps1`（需 Windows PowerShell）：
```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```
然後開 `http://localhost:8080/island3d.html`

### 方法二
任何靜態伺服器都行，例如：
```
npx http-server . -p 8080
```

## 線上遊玩

上傳到 GitHub Pages 後直接開：
```
https://<你的帳號>.github.io/<repo>/island3d.html
```

## 安裝成 PWA（可加到桌面／離線遊玩）

本專案已加入 PWA 支援：

- `manifest.json`：App 名稱、圖示、啟動網址、standalone 顯示模式
- `sw.js`：Service Worker，快取遊戲程式與模型，第二次開啟後可離線遊玩
- `js/pwa.js`：註冊 Service Worker，並在手機／平板支援時顯示「安裝 App」按鈕（電腦版不顯示頁面按鈕）
- `icons/`：192、512、maskable 與 Apple Touch Icon

### 安裝方式

- **Chrome / Edge（Android／手機平板）**：用 `https://` 或 `http://localhost` 開啟遊戲，點網址列右側的安裝圖示，或按頁面上方出現的「安裝 App」。
- **Chrome / Edge（電腦）**：不顯示頁面上的「安裝 App」按鈕；可點網址列右側的安裝圖示安裝。
- **iPhone / iPad（Safari）**：開啟遊戲後按「分享」→「加入主畫面」。
- **離線遊玩**：第一次開啟並載入完成後，Service Worker 會快取程式與模型；之後即使沒有網路也能從桌面開啟。

> PWA 的 Service Worker 只能在 `https://` 或 `localhost` 下運作，直接雙擊 `island3d.html`（`file://`）不會啟用離線快取。
> 更新遊戲檔案後，請把 `sw.js` 開頭的 `VERSION` 加一，讓舊快取自動淘汰。

## 操作

| 鍵盤 | 手機觸控 | 功能 |
|---|---|---|
| WASD／方向鍵 | 左下虛擬搖桿 | 移動 |
| 連按兩下方向鍵 | 搖桿推到底 | 跑步（手機 5.7／桌機 7.2） |
| Space／左鍵 | 右下「動作」 | 拋竿、拉竿 |
| E | 「E」 | 互動／採集／交易／關閉面板 |
| I | 「背包」 | 背包 |
| B | 「圖鑑」 | 圖鑑 |
| M | 「音效」 | 靜音切換 |
| Escape | 「✕」或面板外 | 關閉面板 |

手機觸控裝置會自動顯示虛擬控制項；桌機仍使用原本的鍵盤操作，兩者可同時存在。
右下「音效／背包／圖鑑／✕」收在抽屜裡，點抽屜上方的 `☰`／`▾` 可展開或收納；「E／動作」固定顯示。
手機左上只保留金幣／鑽石／飽食，右上日晷縮小一半；加成狀態改顯示在日晷下方。
魚獲／加成卡固定在畫面右側中下方；右下選單展開時卡片自動讓位，卡片出現時若選單仍展開會先收合選單。
操作提示固定在左下搖桿與右下「E／動作」之間的底部留白帶，對齊搖桿中心並隨可用寬度自動換行，不遮擋角色與魚線。
手機長按背包或倉庫物品可查看名稱；釣魚咬餌與上魚使用較明顯的分段震動回饋。
面板開啟時，點面板外的遮罩或畫面上方的「✕」即可關閉。

## 測試與除錯參數（網址加在 `island3d.html` 後面）

- `?nosave=1` 完全不讀寫存檔（乾淨的測試環境）
- `?save=test` 用獨立存檔 profile（測試不碰玩家正式檔）
- `?pose=x,z[,yaw]` 直接傳送到指定位置
- `?t=0.35` 指定時間（0=清晨…0.9=夜晚）
- `?daylen=60` 改變一天的長度（預設 120 秒）
- `?low=1` 低畫質模式（1x 像素比、512 陰影）
- `?touch=1` 強制顯示手機虛擬控制項（桌機測試用）
- `?touch=0` 隱藏手機虛擬控制項

## 專案結構

```
island3d.html        入口
manifest.json         PWA App 設定
sw.js                 Service Worker（離線快取）
icons/                PWA／Apple Touch 圖示
css/                  樣式（style.css、touch.css）
js/core/              場景、世界、存檔
js/actors/            角色、商人、自然素材
js/mine/              礦坑場景、挖掘邏輯
js/sim/               時間、釣魚、背包、採集、料理、合成、任務
js/pwa.js             PWA 註冊與安裝提示
js/touch.js           手機虛擬搖桿與動作按鈕
lib/                  three.js（UMD）＋ GLTFLoader
assets/               模型（GLB/GLTF）與貼圖
serve.ps1             本機靜態伺服器
```
