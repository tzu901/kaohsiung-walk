# 高雄漫步

[English](../README.md) · **繁體中文**

[開啟 3D 地圖](https://kaohsiung-walk.vercel.app/)

步行探索高雄中央公園與新堀江商圈，切換鳥瞰視角查看土地使用分區，或在「研究分析」中點選道路採樣點，比較模擬日照時數與太陽輻射量。

## 前端架構

`app/` 是 Next.js 專案根目錄，`app/app/` 放置 App Router 頁面與 React 元件。Tailwind CSS 負責共用排版，場景專用樣式保留於 `app/style.css`。瀏覽器載入後由 `SceneLoader` 啟動 Three.js，研究分析由 Web Worker 執行。

開發網址預設為 http://127.0.0.1:3000/ 。執行 `npm run build` 後可用 `npm run preview` 預覽靜態輸出。公開部署僅使用 `npm run package:vercel` 篩選後的部署包。

## 在本機執行

開發模式會在 React hydration 前暫時移除已知的擴充功能標記，掛載後還原。Urban VPN Proxy 的 `executors/200.js` 若發生已知的 `M_ID` 讀取錯誤，主控台只警告一次。這項處理限於開發模式，無法修復擴充功能本身。

開發站在 127.0.0.1:3000 執行時，可另開終端機執行 `node tests/hydration.test.mjs` 模擬上述干擾，或用 `npm run dev:open` 開啟獨立的暫時 Edge 環境做對照。

請使用 Node.js 22.12 以上版本，在剛複製的專案根目錄執行以下指令。

```sh
npm ci --omit=dev
npm run restore:web
npm run dev
```

`restore:web` 會從正式站下載處理後的場景，逐一核對檔案的 SHA-256 雜湊值。儲存庫不包含原始 GIS 圖資、航照或建物模型。

## 操作方式

| 功能 | 按鍵 |
| --- | --- |
| 移動 | W A S D |
| 開啟地圖並選擇傳送位置 | M |
| 開啟設定或關閉對話框 | Esc |

[技術筆記](technical-notes.md) · [更新紀錄](CHANGELOG.md) · [資料來源](https://kaohsiung-walk.vercel.app/sources.html)

## 授權條款

Kaohsiung Walk 的原創程式碼採用 [GNU 通用公共授權條款第 3 版](../LICENSE)（僅限第 3 版，`GPL-3.0-only`）。

第三方函式庫、地理資料、影像與模型各自適用原有的授權條款。資料出處與署名資訊請見[資料來源](https://kaohsiung-walk.vercel.app/sources.html)。
