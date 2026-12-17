# 高雄漫步

[English](../README.md) · **繁體中文**

[開啟 3D 地圖](https://kaohsiung-walk.vercel.app/)

步行探索高雄中央公園與新堀江商圈，切換鳥瞰視角查看土地使用分區，或在「研究分析」中點選道路採樣點，比較模擬日照時數與太陽輻射量。

## 在本機執行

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
