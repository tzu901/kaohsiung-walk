# 技術筆記與重建流程

[English](../README.md) · [繁體中文](README.zh-TW.md)

所有指令均從專案根目錄執行。部分舊版流程需要本機原始資料。

## 研究圖層與遮蔭導航

開啟「研究分析」後，左上方選擇圖層。著色同步到 3D 地面、羅盤和大地圖。開啟土地利用時，平面地圖優先顯示分區。點選採樣點可查看數值和逐時、逐月圖表。切換日期、時刻或樹木會清除舊路線，重新計算後可再次規劃。播放時間會退出研究分析。

### 空間檢核與人口圖層

- 在專案根目錄執行 `python scripts/audit_scene.py` 和 `python scripts/population_grid.py`，需安裝 GeoPandas、Shapely 2、NumPy、Pandas、pyproj 和 rasterio，並具備本機資料。後者只輸出 `app/population.js` 的級距與分級索引。前端無需讀取統計區邊界、識別碼或人數原表。
- 場景中心為 TWD97 / TM2 121 分帶 (178200, 2502900)，範圍 600 × 600 m。場景經緯度內插與 PROJ 最大單軸差約 7.5 × 10⁻¹⁰ 度，僅代表換算差。既有道路、人行道及建物有重疊，現地精度仍需驗證。
- 2025 年 12 月高雄市最小統計區缺少投影定義，暫按 EPSG:3826 解讀。36 區覆蓋研究區，代表點有 34 個與場景行政區相符。兩套行政區界差異約 9,472 m²。差異面積超過格網 10% 的 4 格不顯示數值，其餘 32 格供探索使用。5% 全區檢查及 10% 單格遮罩為本專案暫定門檻。
- 2020 年 11 月日／夜電信信令為模擬資料，依最小統計區代碼與 2025 年邊界對接，歷年邊界一致性未獲證實。每個完整統計區人數除以區域面積，再以其在 100 m 格網內的面積占比加權。每平方公里按 5、10、20、40 千人分級。無法據此推算即時人流或同年人口變化。

### 日照與街道型態

日照時數、總輻射量、當下輻照度和天空可視率使用 600 × 600 個 1 m 格心。無建築處取地面上方 1.5 m，有建築處取最高 LOD1 屋頂上方 0.1 m。由太陽方向逐列投影障礙高度並估計樹冠的遮蔽範圍，5 m 道路採樣點沿用詳細射線計算，讓熱力圖和逐時表一致。H/W 只計算於道路與人行道。1 m 為運算間距，實際精度依來源而異。

每棟建物在 1 m 格網取東、西、南、北四向外露垂直條帶，以相鄰格高度差扣除重疊牆面，按外露面積加權計算向陽時數、直射入射角與散射天空形態因子。著色採法向量最接近的方向。斜牆會產生階梯近似，外露面積不能當作實測牆面積。統計含 681 棟，680 棟有外露屋頂，1 棟被更高量體完全覆蓋，無外露面以空值表示。建物 CSV 中的 building 為場景順序加一，1 m CSV 的 building 為 0 時表示開放地表。日照與輻射量為晴空模擬，未含牆面反射、雲或區外遮擋。

SVF 以 96 條投影半球射線估計，含已啟用的樹冠。H/W 沿 18 條軸線每側搜尋 60 m，取最短雙側立面間距與兩側平均樓高估算街谷比例，缺一側時為空值。這是立面間距近似值，路口及場景邊緣需特別留意。覆蓋率、樓高平均與標準差、體積密度以固定 50 m 網格內的 1 m 建物屋頂柵格計算，重疊處取最高值。未建築格的樓高統計為空值。

### 人流與燈光

動態人流依行人起始位置的 100 m 格網，取 2020 年模擬日／夜信令級距 0–4，以 0.75 + 0.28 × 級距決定候選行人的相對權重，無資料格採 1。06–08 時由夜間轉到日間，17–19 時轉回夜間，使用平滑插值和固定排序。選擇的時間與權重是情境假設，僅調整場景內模擬人數與空間分布。軌跡仍由既有步道、避障及號誌控制，沒有個人軌跡或實測逐時流量。

夜間同步啟用 28 盞道路燈和 4 個具名店面照明點，白天整組關閉。燈光只改變場景呈現，不加入太陽輻射量。

### 步行路線比較

按「遮蔭導航」，以地標、目前地面步行位置或地圖指定 A、B，端點最多平移 25 m 至最近的可用節點。選擇路線後可在 3D 場景預覽，按「從 A 步行」移至起點。地面網路使用 1 m 八鄰接節點，禁止斜穿不可走角點，排除建築占地、樹幹、水域及場景碰撞物。公園及穿越道連線為模型示意。只計地面層，未推斷 B1、騎樓或無障礙連通性。

Dijkstra 比較距離與「距離＋3 × 直曬路長」兩種成本。選定時刻以每條邊兩端的日照狀態平均加權，夜間只計距離。權重 3 為示範設定，未計號誌、車流等待、熱舒適度或行程中的太陽位移。兩方案可能重合，路網斷開時不產生替代直線。請勿用於現地安全導航。

## 每 5 公尺路面採樣

標記中心顯示在設定視高上方 22 cm，預設為離地 1.87 m。輪椅視角為離地 1.38 m。步行時標記從 13 m 起逐漸淡出至 42 m，日照分析保持 1.5 m 計算高度。

在日照面板選擇日期、時間，點選左上「研究分析」。鳥瞰或步行皆可點選路面淡色圓點，開啟逐時、逐月圖表和數據。研究分析開啟時按住拖曳轉頭，單擊查詢，關閉後恢復滑鼠鎖定。按「統計表」檢視全區及分里摘要，逐點明細的編號也能開啟圖表。範圍為 600 × 600 m，從西北角開始每列 120 格，逐列向南編號 1 至 14400。每格 5 × 5 m，取位於道路或人行道、未被建物遮蓋的格心，重疊處以人行道優先。surface 欄位分為 road 和 sidewalk。每格 25 m²，與舊版 3 公尺網格的編號不同。整格按中心點所屬村里分組。狹窄人行道可能漏採，網格面積不等於路面實際面積。

全區及分里表的遮蔭率為所選時刻遮蔭點數除以採樣點數，日落後不計。平均、最短、最長皆指當日每點直射日照時數。逐點明細每頁 25 筆，下載含全部資料。日期為臺灣時間，minute 為午夜後分鐘數，shade 為 1 遮蔭、0 直射、空值代表太陽在地平線下。grid_id 可連結點與多邊形，x_m 向東、z_m 向南，原點為場景中心。舊版未附 grid_m 的採樣點 CSV 仍依 2 m 間距處理。

## 新版操作與重建

[本次更新與分析限制](CHANGELOG.md) · [逐項驗收](BACKLOG.md)

按 M 或點圓形小地圖展開全區。滾輪、雙指或加減按鈕可縮放，拖曳平移，按倍率回到全區。選好目的地後按「傳送」抵達地面。若有建物、水面或車輛，會搜尋附近可站立的位置。右下角顯示區、里與單行經緯度。按「土地利用圖例」同步切換圖層及簡易圖例。空白鍵可跳躍。按 Esc 開關置中的設定面板，其他對話框開啟時優先關閉該對話框。

大小地圖共用「土地利用」開關。資料取自 `dataset/土地利用_城鄉版/使用分區/高雄市.SHP` 的「使用分區名」，呈現規劃使用分區，現況用途未經查證。來源缺少 .prj，`scripts/paths.py` 使用高雄中央公園輪廓估計局部平移，東移約 826.705 m、南移約 209.170 m，公園交聯比約 99.3%。裁切後有 40 個多邊形，約 24.51 公頃。未標示範圍含道路，其他街廓仍可能有偏移。移動游標到大地圖可查詢原始分類。

車流由 31 條邊界到邊界的路線逐步進場。拉低密度會減少新車，已進場的車輛繼續駛向出口。路徑緩衝範圍完整涵蓋 114 段道路，文橫一路、玉竹二街及一段未命名道路僅局部涵蓋，詳見 `output/traffic-coverage.json`。壅塞程度會影響實際車數。

執行 start.cmd 開啟本機版本。初次載入顯示三步導覽，可從操作說明重播。日照預設臺灣當天，分享連結可指定日期。每秒可播放 1、5、10、40、80 分鐘，播放時退出採樣模式。車流與行人預設開啟，中山路兩條車道採 SUMO 速度序列，其餘採示意速度。設定可用 25% 至 200% 調整車流。中山、五福路口採與畫面同步的 60 秒號誌，五福、文橫路口另採模擬交替放行。這些時制未經現地驗證。環境音效在首次操作時啟動。晴天為輕風和鳥鳴、陰天為陣風、雨天為雨聲和風聲。落葉、樹冠與水波共用動畫開關，啟用系統減少動態效果時可自行勾選。輪椅視角為示意。

### 本機驗證

展示版請先依 [快速啟動](README.zh-TW.md) 安裝，再用 `npm run build` 和 `npm run test:browser` 驗證。完整重建需準備本機素材，並以 `npm ci` 安裝含 Basis Universal 的開發工具。Windows 上的原生相依套件可能需要 C++ 編譯器與 Python。

- 在專案根目錄執行 `npm.cmd test`、`npm.cmd run build`、`npm.cmd run test:browser`。瀏覽器測試使用本機 Microsoft Edge。模擬 HTTP 503 與缺少 WebGL 2 的最後兩段會出現預期錯誤訊息。
- `python scripts/pipeline.py` 使用 geo 環境執行檢查與建置。`python scripts/verify_rebuild.py` 可在 output 下的獨立目錄重新產生模型與比對檔案。需保留原始 dataset、output/S2C_50QRL_20250325.tif 和兩張導覽照片。執行 scripts/pipeline.py 時加 `--rebuild` 才依序重新產生 GIS、KMZ、DEM、村里、動線、壓縮貼圖與分區資料。匯出前先保存手動改過的衍生檔案。原始 dataset 只讀。新環境需安裝 GeoPandas、Shapely 2.1、Rasterio、PyProj、Pillow、NumPy、SciPy、scikit-image、OpenCV 與 NetworkX。Basis Universal 預設使用 npm 的 Windows 執行檔，其他平台以 BASISU 指向可執行檔。
- `python scripts/paths.py` 產生動線後可用 `python scripts/sumo_flow.py` 重新生成 app/sumo.json。需安裝 Eclipse SUMO，設定 SUMO_HOME 或將 sumo 和 netconvert 加入 PATH。本機另有 output/sumo-runtime/sumo。
- `python scripts/extract_features.py` 產生標線和樹冠候選。將研究分析的「採樣點 CSV」 另存到 output/sidewalk.csv，確認 `npm.cmd test` 已輸出 output/obstacles.json，再執行 `python scripts/urban_analysis.py`。可用 `--samples 路徑 --start x z --end x z` 指定日間資料與場景公尺座標。輸出在 output/analysis。
- 首次使用立面辨識可執行 `python scripts/fetch_models.py`，透過 requests 下載兩個 Hugging Face 模型至 output/models。
- `python scripts/detect_facades.py --building 191 --limit 3` 使用本機 PyTorch、Transformers 和 output/models 下的 grounding-dino-tiny、sam-vit-base，模型目錄可由 --models 更改。僅輸出候選表面，未載入正式場景。
- `node scripts/capture.mjs 120` 於建置後每 120 m 擷取中山一路模擬街景。若碰撞檢查不通過則跳過。
- `python scripts/aoi.py --center 120.3025 22.6245 --size 300 --height 12` 於 output 匯出獨立街區 OBJ，使用 E_BUILD、E_ROADA、E_WATERA，預設不替換試驗區。
- `npm.cmd run package:vercel` 只準備本機部署包。組裝完成後可用 `node tests/browser.test.mjs output/實際目錄名` 驗證。可用 NEXT_PUBLIC_ASSET_BASE 設定允許跨域讀取的自有圖塊主機，預設同站載入。

## 2026-12-16 位置、查詢與效能

右上角顯示場景內的 WGS84 東經、北緯與區里。鳥瞰使用軌道中心，步行使用腳下位置，地下穿堂使用地面投影。無需裝置定位。左上選單可前往九個視點，放大鏡可查里名、地標或導覽建物。鳥瞰模式直接點建物可查高度、匯出點選位置的 CSV 或 GeoJSON。手機點太陽可調整日照。下方設定可選畫質、顯示效能、調整視角或隱藏樹木。H 可恢復介面。

- [完整清單與檢查範圍](BACKLOG.md)。執行 `npm.cmd test` 與 `npm.cmd run build`。
- 在 geo 環境執行 `python scripts/villages.py`，由 E_VILLAGE 建立 app/villages.json。座標依 scripts/prepare.py 原點 (178200, 2502900)，EPSG 3826，x 東、z 南。每 100 m 建立 PROJ 換算格網並雙線性內插。村里使用原投影多邊形，邊界採半開射線規則。若修改場景範圍，需同步修改格網和小地圖。村里版本待確認。
- 執行 `python scripts/audit_scene.py` 產生 檢查報告（`output/scene-audit.json`）。陣列編號從 0 開始，對應 scene.json。14,161 點檢查涵蓋十個里，格網換算最大單軸誤差小於 0.000000001 度。原圖精度另計。
- 644 個 CHM 樹位排除道路內 40 個、樹幹緩衝範圍碰到道路的 24 個後，580 個樹心均在道路及原始量體外。樹冠與道路相交 114 個，與原始量體相交 40 個。人行道 8、14、26 與最近道路相距 0.421、0.310、0.359 m。道路與人行道平面重疊 1,288.42 m²。騎樓、路側和跨層構造需另判讀，未刪改原始資料。
- 681 個 LOD1 網格的最低點與局部零高、最高點與記錄高度的差都在 5 cm 以內。26 組 pilot 與 LOD1 的 XYZ 外框一致。這些數值未涵蓋另行生成的模型。DEM 與 DSM 的垂直基準仍待核對。
- 本機 2019 路網授權書列出 Road_course 與 Node，勾選內部企業版。scripts/prepare.py 使用高雄市 E_ROADA。未確認 KMZ、航照、村里與道路圖層的公開再利用授權。

## Vercel 部署

[高雄漫步正式站](https://kaohsiung-walk.vercel.app/) 由 Vercel 提供網頁、模型與貼圖。網頁不需要 Supabase 憑證。

執行 `npm run package:vercel` 會建置並印出本次獨立的 `output/kaohsiung-walk-*` 目錄。只部署這個新目錄。不要直接部署專案根目錄、app/public、app/out 或舊部署包，這些位置可能有原始圖檔或可還原原圖的分塊。若新增網頁資源，請同步更新 scripts/package-vercel.mjs 的檔案清單。Vercel 執行 assemble.cjs 合併分片並比對 SHA-256，最後發布 public 目錄。

發布程序需要 Python 3 與 Pillow，可用 PYTHON 環境變數指定直譯器。`scripts/release_assets.py` 產生 384 × 192 展示貼圖，核對與來源 JPEG 的 SHA-256 不同，替換圖塊索引，移除原始紋理位移表，縮小和模糊化航照，將 LOD1 頂點量化至 0.1 m 後再輸出展示用 JSON 和 Meshopt。這些轉換只在打包時執行。瀏覽器仍能讀取場景所需的衍生幾何、分析數值和展示貼圖。

用 CLI 更新時，進入新產生的目錄，執行 `npx vercel link --project kaohsiung-walk --scope tzumelody92-7279`，再以 `npx vercel deploy --prod` 更新正式站。

## 街景與高程更新

鳥瞰用 WASD 相對畫面平移，Shift 加速。五福巷弄可由便利商店與 NET 之間進入。巷內停車、外機和管線為情境配置。店面取自不同年份，見 app/public/sources.html。

執行 scripts/terrain.py 產生 app/public/terrain.json。DEM 雙線性取樣，平滑後相對捷運入口起伏。ks_nDSM 內的 LT_DSM 是地表高程，減 DEM 再扣除道路內部的中位差，用於局部校準，未作正式垂直基準轉換。屋頂向內縮約一公尺後取中位數，至少 40 個樣本，四分位距低於 2.5 m、與 KMZ 相差小於 20% 且低於 3.5 m 才採用差值的 35%。自訂立面與原圖比對保留原建物高度。

## 中山一路與五福路口精細化

- 「五福店面」位於 LOD1 原始外牆外的人行道，路線碰撞依原始量體計算。
- 新增騎樓大多退縮 4.25 m，OPEN 看板所在窄地塊為 3.43 m，英迪格酒店 4.1 m，中華電信轉角 4.3 m。退縮深度和屋簷尺寸為設計值，扣除柱體及門框後的淨寬較小。544 上層改依街景配置金屬包板與看板骨架。未核實店面的商品、裝飾吊牌、座椅和植栽為示意。
- 店面反射使用載入時從中山一路和五福路擷取的兩組場景環境貼圖。日照會改變直射光和陰影，玻璃反射的街景亮度固定。樹木保留 CHM V2 樹位與高度，調整樹冠寬度，以圓展的榕屬樹形取代垂根模型。這些調整適用於網頁版。

## R9 地下穿堂與 LOD1

- 選「捷運 2 號口」，按住 W 沿正前方進入站內。地面七階後接可行走的靜態電扶梯，通往 B1 長廊。依指示向左看服務台與驗票口。也可用「B1 穿堂」直達。場景止於非付費區，未建 B2 月台。主動點擊場景後滑鼠轉頭，Esc 釋放滑鼠並開啟設定。觸控維持原操作。
- 參考[高捷站內平面圖](https://www.krtc.com.tw/Guide/station_plan?id=6c807b0d31af47e7ab41191191b0f2d3)及[影像出處](https://kaohsiung-walk.vercel.app/sources.html)。B1 地板高度 −7.3 m、46 階和空間尺寸為近似值。app/elevation.js 與 app/station.js 共用樓梯參數，碰撞依所在層切換。
- 執行 scripts/survey.py 重新匯出 681 個 KMZ 建物的原始三角形和 UV 至 app/public/lod1.json，JPEG 原始位元組去重後存入 lod1.bin。WebGL2 以材質陣列分區顯示，遠景 128 × 64，近景 512 × 256。目前先載入 7.66 MB 預覽貼圖，近距離原圖改為分區下載。鳥瞰及步行均使用原始 LOD1，保留大統五福店歷史量體，捷運入口及站體使用可通行模型。

## v4 街景紀錄

## 中山一路與五福路口試驗區

放大鏡搜尋建物後可切換相鄰檢視點。舊的店面重建程式與測試仍保留供對照。

- app/landmarks.js、app/surveyedShops.js 和 app/shopfront.js 依影像重建立面，店界和位置仍有誤差。
- 大統五福店於 2026 年拆除，移除對應的 1NC544RE2Q 體塊及碰撞，地表為示意。日照日期只影響光照。依據見[聯合報](https://udn.com/news/story/7327/9788165)。[英迪格酒店](https://www.ihg.com/hotelindigo/hotels/tw/zh/kaohsiung/khhin/hoteldetail)及[中華電信五福服務中心](https://www.iyp.com.tw/tax/36989958)為名稱與地址核對，未核實立面招牌大小及材質。沒有依據的隨機業態招牌已移除。
- [影像明細與授權](https://kaohsiung-walk.vercel.app/sources.html) 列出照片作者與拍攝年份。導覽不再請求 Google 街景。更新 scene.json 後須重跑 scripts/terrain.py，並重核棟號、臨街邊與地面碰撞。
- 空白鍵跳躍，落地後可再次起跳。捷運 2 號出口可沿七階樓梯上、下平台。預設步速 10 m/s，Shift 加速 1.65 倍。預設晃動 25%，以移動距離計算。偏好存在本機瀏覽器。GSAP 負責相鄰視點平移與跨區轉場，支援減少動態效果。
- 本版新增的街景與植栽在網頁呈現，Blender 仍為 v3。580 個 CHM 樹位均使用 ProcThreeTree 枝葉模型，三種樹型按區塊實例化，樹種及配色為示意。



以高雄中央公園捷運站至新堀江街區為例。網頁和 Blender 是同一份 GIS 資料的兩個輸出，編輯 .blend 不會自動更新網頁。

## 啟動

新複製的展示版可直接執行 start.cmd，或在 PowerShell 輸入以下指令。需 Node.js 22.12+ 或 24，以及支援 WebGL2 的瀏覽器。已安裝套件時可略過 npm ci。

```powershell
npm.cmd ci --omit=dev
npm.cmd run restore:web
npm.cmd run build
npm.cmd run preview
```

依終端顯示的網址開啟，預設 http://127.0.0.1:4173/ 。開發時用 npm.cmd run dev。app/out 是建置好的靜態網站，需由 HTTP 網站根目錄提供。原始資料留在 dataset，公開發布前請確認航照、圖資和衍生資料的使用授權。

左上角可直接跳到中山路騎樓、五福路口、公園步道或湖畔步橋。鳥瞰用左鍵旋轉、右鍵平移、滾輪縮放。步行用 WASD、方向鍵與滑鼠轉頭，Shift 快走，R 重設。觸控螢幕左側移動、右側轉頭。時間軸按台灣時間 05:00 至 19:00 播放。

## 第二版的還原依據（第三版試驗區變更見上方）

- 681 個量體依 KMZ ID 對應圖庫的底層、上層與屋頂 JPG，重新排列貼圖。建物原始貼圖有重複、模糊和通用素材，沒有逐面現況照片。
- scripts/detail.py 依外牆中線向外探查 16 m 內的道路面，選取 83 段符合範圍和臨街條件的牆面。44 棟推估有騎樓，退縮 2.7 m，柱距約 5.4 m，這些是建模參數。測試以中山路約 39 m 連續區間核對通行及內牆。
- 地標圖層 E_MARK 對應到英迪格酒店、大統五福店、中華電信五福服務中心、五福二路派出所及貝殼窩港都青年旅舍。僅沿用歷史名稱，位置匹配和招牌外觀未經現勘，不代表現有商家。其他業態牌、店內陳列、鐵件、空調、交通工具及號誌為程序化示意。
- 依 2025-04-27 高雄 15 cm 航照判讀五福路口行穿線、中山路車道、公園廣場、步橋等控制點，另用 E_WATERA 補池塘。線型、車道寬度和街道家具為近似值。網頁地形現已套用 DEM。
- 綠地補色使用修改自 Copernicus Sentinel-2 2025 的資料，產品 S2C_50QRL_20250325_0_L2A，由 [AWS Sentinel-2 COGs](https://registry.opendata.aws/sentinel-2-l2a-cogs/) 取得。scripts/satellite.py 快取 68 × 68 像元的 B04 與 B08。用 NDVI 和航照綠色差值相乘，再排除已知建物及道路，輸出 vegetation.png。重採樣到 0.6 m 只為對齊，衛星原始解析度為 10 m。地面貼圖的補色權重大於 0.5 的面積約 38,999 平方公尺，不能當成實測綠覆率。
- output/align.jpg 為航照疊圖，紅線是初版建物、青線是人行道。output/gaps.json 列出 E_BUILD 面積超過 25 平方公尺且與 3D 量體重合不到 20% 的 6 處差異，bounds 為 Three.js 局部座標，DSM_p50 為舊 DSM 高程中位數，未當成建物高度。歷年影像與舊圖有差異，這些位置沒有直接擠出建物。
- Blender v2 將樓層、柱子、店面與招牌板件拆成物件。地標名稱放在招牌 label 屬性，文字渲染、車輛、道路標線、動態日照和高細節樹木以網頁版為準。

## 資料處理

在專案根目錄執行。已提供 app/public/scene.json 和 aerial.jpg，平常無須重跑。

```powershell
$env:PYTHONUTF8=1
# 已有 output/S2C_50QRL_20250325.tif 時略過第一步
C:\ProgramData\anaconda3\envs\geo\python.exe scripts/satellite.py
C:\ProgramData\anaconda3\envs\geo\python.exe scripts/prepare.py
C:\ProgramData\anaconda3\envs\geo\python.exe scripts/survey.py
C:\ProgramData\anaconda3\envs\geo\python.exe -S scripts/blender_city.py
```

scripts/prepare.py 使用 Python 3.11、GeoPandas、Shapely 2、pyproj、Rasterio、SciPy、NumPy、Pillow。Blender 匯出使用獨立套件目錄，若搬到新機器請先在 Python 3.11 執行 `python -m pip install --target .blender-python bpy==4.5.3 numpy==1.26.4`。匯出會重建 output/Kaohsiung_v3.blend，手動調整過的模型請另存。

- 範圍中心為 EPSG:3826 的 (178200, 2502900)，東西及南北各 600 公尺。Three.js 的 X 朝東、Y 朝上、Z 朝南，Blender 的 Y 朝北、Z 朝上，單位為公尺。
- 建物由 KS_3D_Building 的 94182042、94182052 圖幅解析 KML 定位與 DAE 屋頂三角網，以英吋轉公尺，聯集屋頂後按屋頂最高點擠出。681 個量體含車站，非門牌數量。車站另用開放頂棚和柱子表現。立面、路燈、標線與公園底色為示意。
- 高雄市 E_ROADA 為道路面，E_MARK 為地標，SIDEWALK_202606.zip 的高雄 TWD97 圖層提供 38 個人行道面。航照底圖取自 94182042。尚未套用 3D 道路或瑞竣路網。
- CHMv2 15 cm 圖幅以 4 × 4 像元平均後平滑，篩選超過 3 m 的局部峰值，排除建物及 0.8 m 緩衝範圍，依估計冠幅去除過近的候選點。樹高取峰值所在 0.6 m 網格的平均高度，冠半徑估為高度的 32%，限制在 1.4–6 m。644 株是估計，未驗證樹種、株數或樹幹實際位置。
- 網頁遠近景使用 [ProcThreeTree](https://github.com/SamG-Coder/ProcThreeTree) 的 Indian Almond、Moreton Bay Fig、Sacred Fig 模板，Blender 使用簡化樹冠。建物碰撞使用輪廓線段，樹幹、騎樓與車站支柱用圓形，車輛用加寬線段，水域限步橋通行，場景邊界留 5 m。街燈、雨棚等裝飾未加入碰撞。
- SunCalc 依中心經緯度與 UTC+8 時刻計算太陽方位及高度。Three.js 使用即時陰影，受顯示距離、樹木細節、地面平坦假設與不同年份圖資影響。航照本身含拍攝時陰影。僅供視覺比較，未校正為輻射量或熱舒適度。Blender 是靜態場景，獨立使用示意光源。

概念參考 [大稻埕步行模型](https://github.com/qoo05130-cell/dadaocheng-walk)。本專案使用在地圖資重新建立街區，尚未做 LOD300 精度驗證。
