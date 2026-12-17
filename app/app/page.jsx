import SceneLoader from './SceneLoader'

export default function Page() {
  return (
    <>
      <Scene />
      <Navigation />
      <Settings />
      <Survey />
      <ResearchTools />
      <RoutePlanner />
      <MapControls />
      <SunControls />
      <PositionInfo />
      <Help />
      <SampleDetails />
      <ResearchResults />
      <BuildingDetails />
      <Search />
      <SceneLoader />
    </>
  )
}

function Scene() {
  return (
    <>
      <main id="view"></main>
      <div
        id="curtain"
        className="pointer-events-none fixed inset-0 z-[1] bg-[#e2eee9] opacity-0"
      ></div>
    </>
  )
}

function Navigation() {
  return (
    <>
      <header className="panel">
        <svg width="40" height="40" viewBox="0 0 40 40">
          <rect width="40" height="40" rx="12" fill="#164c45" />
          <circle cx="26" cy="12" r="5" fill="#ffb849" />
          <path
            d="M7 26L14 13L19 22L23 17L33 30H8M15 30L21 24"
            fill="none"
            stroke="white"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
        </svg>
        <div>
          <strong>高雄漫步</strong>
          <small>KAOHSIUNG WALK</small>
        </div>
        <span>中央公園・新堀江</span>
      </header>
      <nav>
        <div className="panel">
          <button id="orbit" className="on">
            <i data-i="map"></i>鳥瞰
          </button>
          <button id="walk">
            <i data-i="walk"></i>步行
          </button>
        </div>
        <button
          className="panel"
          id="adjust"
          title="漫步設定"
          aria-label="漫步設定"
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            stroke="currentColor"
            fill="none"
            strokeWidth="2"
          >
            <path d="M2 7h6m4 0h10M2 17h11m4 0h5" />
            <circle cx="10" cy="7" r="2.5" />
            <circle cx="15" cy="17" r="2.5" />
          </svg>
        </button>
        <button className="panel" title="回到起點 (R)" id="reset">
          <i data-i="reset"></i>
        </button>
        <button className="panel" title="操作說明" id="help">
          <i data-i="help"></i>
        </button>
      </nav>
      <div className="places panel">
        <select id="place" aria-label="前往地點">
          <option value="">前往地點</option>
          <optgroup label="中央公園">
            <option value="2">公園步道</option>
            <option value="3">湖畔步橋</option>
          </optgroup>
          <optgroup label="R9 中央公園站">
            <option value="4">捷運 2 號口</option>
            <option value="5">B1 穿堂</option>
          </optgroup>
          <optgroup label="街區">
            <option value="0">中山一路</option>
            <option value="1">五福路口</option>
            <option value="6">五福店面</option>
            <option value="7">五福二路</option>
            <option value="8">五福巷弄</option>
          </optgroup>
        </select>
        <button id="search" aria-label="搜尋地點" title="搜尋地點">
          <svg
            viewBox="0 0 24 24"
            width="19"
            height="19"
            stroke="currentColor"
            fill="none"
            strokeWidth="2"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="M15 15l6 6" />
          </svg>
        </button>
        <button id="samples" aria-pressed="false">
          研究分析
        </button>
        <button id="overview" hidden>
          統計表
        </button>
      </div>
    </>
  )
}

function Settings() {
  return (
    <>
      <dialog id="walking" className="panel pop">
        <button id="closeSettings" aria-label="關閉">
          ×
        </button>
        <strong>漫步設定</strong>
        <div className="row flex items-center gap-2">
          <button id="share">複製視角連結</button>
          <button id="language">English</button>
        </div>
        <label>
          <input type="checkbox" id="adaptive" /> 自動調整解析度
        </label>
        <label>
          視角高度 <span id="eyeValue"></span>
          <input
            id="eye"
            type="range"
            min="1"
            max="2"
            step=".05"
            defaultValue="1.65"
          />
        </label>
        <label>
          視野角度 <span id="fovValue"></span>
          <input
            id="fov"
            type="range"
            min="40"
            max="85"
            step="1"
            defaultValue="55"
          />
        </label>
        <label>
          畫質{' '}
          <select id="quality">
            <option value="low">低</option>
            <option value="medium">中</option>
            <option value="high">高</option>
          </select>
        </label>
        <label>
          <input type="checkbox" id="debug" /> 顯示效能統計
        </label>
        <label>
          天氣
          <select id="weather">
            <option value="clear">晴天</option>
            <option value="cloud">陰天</option>
            <option value="rain">雨天</option>
          </select>
        </label>
        <label>
          <input type="checkbox" id="sound" defaultChecked /> 環境音效
        </label>
        <label>
          <input type="checkbox" id="chair" /> 輪椅視角
        </label>
        <label>
          <input type="checkbox" id="breeze" /> 落葉、樹冠與水波動畫
        </label>
        <label>
          <input type="checkbox" id="traffic" defaultChecked />{' '}
          動態車流（SUMO）與信令模擬人流
        </label>
        <label>
          車流密度 <span id="densityValue">100%</span>
          <input
            type="range"
            id="density"
            min="25"
            max="200"
            step="25"
            defaultValue="100"
          />
        </label>
        <label>
          <input type="checkbox" id="trees" defaultChecked /> 顯示樹木
        </label>
        <small id="notice"></small>
        <a href="/sources.html" target="_blank" rel="noopener">
          來源與授權
        </a>
      </dialog>
    </>
  )
}

function Survey() {
  return (
    <>
      <div id="survey" className="panel pop" hidden>
        <button id="closeSurvey" aria-label="關閉" className="float-right">
          ×
        </button>
        <strong>中山一路 × 五福路口</strong>
        <div className="row flex items-center gap-2">
          <button id="prev" aria-label="上一棟">
            ‹
          </button>
          <select id="sites" aria-label="選擇建物"></select>
          <button id="next" aria-label="下一棟">
            ›
          </button>
        </div>
        <div id="source"></div>
        <small id="heights"></small>
        <div className="row flex items-center gap-2">
          <button id="recenter">回到立面</button>
          <a href="/sources.html" target="_blank" rel="noopener">
            影像來源與授權 ↗
          </a>
        </div>
        <small>
          依照片重建立面，柱距、退縮與高度為近似值。影像年份不代表現在店況。
        </small>
      </div>
    </>
  )
}

function ResearchTools() {
  return (
    <>
      <div id="lab" className="panel" hidden>
        <div className="row flex items-center gap-2">
          <select id="metric" aria-label="研究圖層"></select>
          <button id="planTrip">遮蔭導航</button>
        </div>
        <div className="row flex items-center gap-2" id="guidance" hidden>
          <button id="startLine">從 A 步行</button>
          <button id="removeLine">清除路線</button>
        </div>
        <div id="sampleHint" role="status"></div>
        <div id="scaleKey" hidden></div>
        <details id="method">
          <summary>圖層說明</summary>
          <div id="methodNote"></div>
        </details>
      </div>
    </>
  )
}

function RoutePlanner() {
  return (
    <>
      <dialog id="planner" aria-labelledby="planTitle">
        <div className="row flex items-center gap-2">
          <strong id="planTitle">步行路線比較</strong>
          <button id="endPlan" aria-label="關閉">
            ×
          </button>
        </div>
        <div className="planLayout">
          <canvas width="1200" height="1200" id="planMap"></canvas>
          <div id="itinerary">
            <div id="planTime"></div>
            <div className="row flex items-center gap-2">
              <button id="originPick">A 起點</button>
              <select id="originPlace"></select>
            </div>
            <div className="row flex items-center gap-2">
              <button id="goalPick">B 終點</button>
              <select id="goalPlace"></select>
            </div>
            <p id="planHint"></p>
            <div id="options"></div>
            <button id="follow">在場景顯示路線</button>
            <p id="planNote"></p>
          </div>
        </div>
      </dialog>
      <div id="pins"></div>
    </>
  )
}

function MapControls() {
  return (
    <>
      <dialog id="atlas">
        <div className="atlasBar">
          <button id="atlasToggle"></button>
          <button id="zoomOut" aria-label="縮小">
            −
          </button>
          <button id="zoomReset" title="顯示全區">
            1×
          </button>
          <button id="zoomIn" aria-label="放大">
            +
          </button>
          <button id="closeMap" aria-label="關閉">
            ×
          </button>
        </div>
        <canvas id="largeMap" width="1200" height="1200"></canvas>
        <div id="legend"></div>
        <div id="zone"></div>
        <div id="destination" hidden>
          <span id="targetCoords"></span>
          <button id="cancelTrip">取消</button>
          <button id="confirmTrip">傳送</button>
        </div>
        <small id="mapHint"></small>
      </dialog>
      <aside className="panel">
        <button id="openMap" aria-label="開啟大地圖">
          <canvas id="map" width="440" height="440"></canvas>
        </button>
      </aside>
    </>
  )
}

function SunControls() {
  return (
    <>
      <button id="solar" className="panel" aria-label="日照模擬">
        <i data-i="sun"></i>
      </button>
      <button id="restore" hidden>
        顯示介面
      </button>
      <pre className="panel" id="metrics" hidden></pre>
      <section className="panel">
        <div className="row flex items-center gap-2">
          <i data-i="sun"></i>
          <strong>日照模擬</strong>
          <input type="date" id="date" aria-label="日照日期" />
          <output id="time"></output>
          <button id="play" title="播放 / 暫停">
            <i data-i="play"></i>
          </button>
        </div>
        <input
          id="hour"
          type="range"
          min="300"
          max="1140"
          step="1"
          defaultValue="930"
          aria-label="台灣時間"
        />
        <div className="ticks">
          <select id="rate" defaultValue="40" aria-label="模擬速度">
            <option value="1">1 分／秒</option>
            <option value="5">5 分／秒</option>
            <option value="10">10 分／秒</option>
            <option value="40">40 分／秒</option>
            <option value="80">80 分／秒</option>
          </select>
        </div>
        <div className="ticks">
          <span>05:00</span>
          <span>12:00</span>
          <span>19:00</span>
        </div>
      </section>
    </>
  )
}

function PositionInfo() {
  return (
    <>
      <div id="mapInfo">
        <div id="landControls">
          <div id="miniLegend" className="panel" hidden></div>
          <button
            id="landToggle"
            className="panel"
            aria-controls="miniLegend"
          ></button>
        </div>
        <div id="positionInfo" className="panel">
          <div>
            <i data-i="pin"></i>
            <span id="where"></span>
          </div>
          <div id="coords" title="WGS84"></div>
        </div>
        <div id="tips" className="panel"></div>
      </div>
    </>
  )
}

function Help() {
  return (
    <>
      <dialog>
        <button id="close">×</button>
        <h2>探索高雄</h2>
        <button id="tourReplay">重新導覽</button>
        <p>
          選擇「研究分析」，點選場景中的採樣點查看日照與輻射量，或開啟統計表。輪椅模式降低視點，限制坡度、跳躍及站口階梯。選取
          B1 會切回步行。路線僅為模型模擬，未經無障礙現勘。
        </p>
        <p>
          從「前往地點」選一站開始步行。手機用左半邊移動、右半邊轉頭，點太陽調整時間。迷路或卡住時，按底部回轉箭頭回到起點。
        </p>
        <p>
          點放大鏡查詢地標、村里或建物。按 M
          或點小地圖展開全區。滾輪或雙指縮放，拖曳平移，點選目的地後按「傳送」。小地圖朝北，扇形代表視線。經緯度與村里以鳥瞰中心或步行位置為準，地下顯示地面投影。按
          H 隱藏或恢復介面。
        </p>
        <p>
          <b>鳥瞰</b>　WASD 平移、Shift
          加速，左鍵拖曳旋轉，右鍵平移，滾輪縮放。選取地標可以移動到附近。預設顯示
          LOD1
          與大統舊量體。點選建物可查詢編號、高度與所在里，並匯出點資料。步行沿用
          LOD1 原圖，捷運入口保留可通行模型。
        </p>
        <p>
          <b>步行</b>　W A S D 或方向鍵移動，點一下畫面後移動滑鼠轉頭，Esc
          釋放滑鼠並開啟設定。按住 Shift 快走，空白鍵跳躍，R 回到起點。往捷運 2
          號口的階梯前進即可上下樓梯。觸控時用左側滑動移動，右側轉頭。
        </p>
        <p>
          <b>日照</b>　選擇日期，拖曳或播放時間軸。台灣時間
          UTC+8，陰影為模型估計。
        </p>
      </dialog>
    </>
  )
}

function SampleDetails() {
  return (
    <>
      <dialog id="sampleDetail">
        <button id="closeSample" aria-label="關閉">
          ×
        </button>
        <h2 id="sampleTitle"></h2>
        <div id="sampleLocation"></div>
        <div id="sampleNumbers"></div>
        <div className="row flex items-center gap-2">
          <strong id="plotLabel"></strong>
          <select id="interval">
            <option value="hour">當日逐時</option>
            <option value="month">全年逐月</option>
          </select>
        </div>
        <div id="plot"></div>
        <div id="seriesKey"></div>
        <div className="sample-scroll">
          <table id="seriesTable"></table>
        </div>
        <button id="saveSeries">下載 CSV</button>
        <p id="modelNote"></p>
      </dialog>
    </>
  )
}

function ResearchResults() {
  return (
    <>
      <dialog id="research">
        <button id="finish" aria-label="關閉">
          ×
        </button>
        <h2>建物與地表日照分析</h2>
        <div id="summary" role="status"></div>
        <div id="exports" hidden>
          <div className="sample-head buildings">
            <strong id="buildingLabel">建物與地表</strong>
            <span>1 × 1 m</span>
          </div>
          <div id="buildingSummary"></div>
          <div className="row flex items-center gap-2">
            <button id="saveBuildings">建物統計 CSV</button>
            <button id="saveFine">地表與屋頂 1 m CSV</button>
          </div>
          <div className="sample-head">
            <strong>採樣點統計表</strong>
            <span>5 × 5 m · 25 m²</span>
          </div>
          <div className="sample-scroll" tabIndex="0">
            <table id="gridStats"></table>
          </div>
          <details id="points">
            <summary>逐點明細</summary>
            <div className="sample-scroll" tabIndex="0">
              <table id="pointList"></table>
            </div>
            <div className="row flex items-center gap-2">
              <button id="prevPage">上一頁</button>
              <span id="pageCount"></span>
              <button id="nextPage">下一頁</button>
            </div>
          </details>
          <div className="row flex items-center gap-2">
            <button id="saveStats">統計 CSV</button>
            <button id="savecsv">採樣點 CSV</button>
            <button id="savegeojson">採樣點 GeoJSON</button>
            <button id="saveGrid">網格 GeoJSON</button>
          </div>
        </div>
        <details>
          <summary>取樣方法與限制</summary>
          <p>
            建物屋頂及地表按 1 m
            分析，立面以四向外露面積加權，重疊區採最高屋頂。道路採樣另以 5 m
            格心計算，保留車道或人行道上且位於建物外的點。網格面積為完整格數乘以
            25
            m²，未裁切到路面邊界。遮蔭率按所選時間計算，日照時數為當日估計。視點高
            1.5 m，每 15 分鐘模擬一次，採 1 m
            柵格、晴空與實心樹冠假設。未計場景外遮擋、騎樓開口與雲量。
          </p>
        </details>
        <button id="analyze">重新計算</button>
      </dialog>
    </>
  )
}

function BuildingDetails() {
  return (
    <>
      <dialog id="feature">
        <button id="dismissFeature" aria-label="關閉建物資訊">
          ×
        </button>
        <h2>建物查詢</h2>
        <p id="attributes"></p>
        <div className="row flex items-center gap-2">
          <button id="geojson">匯出 GeoJSON</button>
          <button id="csv">匯出 CSV</button>
        </div>
        <small>匯出點為點選位置。高度來自 KMZ，底圖高程取自 DEM。</small>
      </dialog>
    </>
  )
}

function Search() {
  return (
    <>
      <dialog id="finder">
        <button id="dismiss" aria-label="關閉搜尋">
          ×
        </button>
        <h2>搜尋地點</h2>
        <input
          type="search"
          placeholder="地標、路名、里名或建物編號"
          aria-label="搜尋地點"
          id="query"
        />
        <div id="results"></div>
      </dialog>
    </>
  )
}
