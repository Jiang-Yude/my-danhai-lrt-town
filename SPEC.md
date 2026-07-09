# 淡水 Voxel 導覽小遊戲 — 第一版原型規格

日期：2026-07-09。發起人：江昱德（旅學堂在地導覽網頁遊戲化）。
分工：Claude 規劃 → Codex 審規格 → Sonnet 子代理施工 → Claude 內容驗收、Codex 技術驗收。

## 目標

把導覽網頁做成可玩的網頁 3D 小遊戲原型：Minecraft 方塊（voxel）風格的淡水河岸示意小鎮，
玩家用 WASD 走路、可切高空俯瞰，地圖上有 A/B/C 三條發光導覽路線，
走近景點會跳出資訊卡（照片占位圖），點開可進 360 環景檢視（占位全景圖）。

第一版是「骨架完整、美術從簡」：玩法全部到位，畫面之後換皮優化。

## 技術決策

- 純前端靜態網頁，無後端。單一資料夾可用任何靜態伺服器跑（`python3 -m http.server`）。
- Three.js（r160+，ES module）。**vendor 進本地 `vendor/three/`，不依賴 CDN**（之後要部署 V 網/G 網，離線也能跑）。
- 不用打包工具（無 npm build），直接 ES module import，降低維護門檻。
- 地圖資料驅動：小鎮布局、路線、景點全部存 `data/map.json`，改地圖不改程式。

## 檔案結構

```
tamsui-voxel-tour/
  index.html
  css/style.css
  js/
    main.js          # 進場、渲染迴圈、狀態機（walk / aerial / poi-card / pano）
    world.js         # 讀 map.json 長出 voxel 小鎮（InstancedMesh）
    player.js        # 角色 + WASD 控制 + 第三人稱相機
    routes.js        # 三條發光路線 + 景點 marker
    poi.js           # 景點觸發、資訊卡 UI、360 全景檢視
  data/map.json
  assets/            # 占位照片、占位 360 全景圖（可程式生成的漸層圖）
  vendor/three/      # three.module.js 等
  SPEC.md
```

## 場景與美術（第一版）

- 風格：voxel 方塊。所有建築由 1x1x1 單位方塊堆成（用 InstancedMesh 依顏色分批，一種顏色一個 instance 池）。
- 布局：示意淡水河岸——地圖西/北側一條方塊河 + 一座方塊橋，沿河一條老街，約 20~30 棟房子（2~4 格高、紅/陶土/奶油色系、部分深色斜頂用階梯狀方塊逼近）、方塊樹若干。
- 光線氛圍（黃昏暖霧版，便宜但佔氛圍大頭）：
  - 橘粉漸層天空（大球內面或 scene.fog + 背景色即可）
  - DirectionalLight 暖橘低角度 + 環境光偏藍紫
  - `scene.fog = new THREE.Fog(...)` 暖霧
  - 部分房子窗戶用 emissive 暖黃方塊
  - 若簡單可行加 UnrealBloomPass 泛光；有效能疑慮就跳過，不是硬需求
- 效能底線：手機也要能跑。方塊全部 InstancedMesh、關閉不必要陰影（只留主光 shadowmap 1 張、1024）。

## 玩法

1. **走路模式（預設）**：WASD 移動（相對相機方向）、滑鼠拖曳或 Q/E 旋轉視角、第三人稱相機跟隨（後上方）。角色 = 簡單方塊小人（頭+身體+腳，走路時輕微搖擺即可）。
2. **碰撞**：極簡——房子格子不可走入（用 map 格子查表），河面不可走入。不做物理引擎。
3. **俯瞰模式**：按 M 或點 UI 按鈕，相機平滑飛到高空俯視全鎮（tween 過渡），再按返回走路。俯瞰時三條路線與所有景點 label 清楚可見。
4. **三條路線**：A 橘 / B 青 / C 紫，各自沿街道的發光帶（TubeGeometry 或加寬的 emissive 面片貼地即可），UI 有路線圖例，可點選單條路線高亮（其餘變暗）。
5. **景點（POI）**：
   - map.json 定義：id、名稱、格子座標、簡介一句、照片路徑、360 圖路徑（皆可為占位）。
   - 景點上方浮動 marker（發光小圖釘 + 名稱 label，用 CSS2DRenderer 做 label 最省事）。
   - 玩家走近（距離 < 2 格）跳提示「按 E 查看」；按 E 開資訊卡（HTML overlay：名稱、簡介、照片）。
   - 資訊卡上有「360 環景」按鈕 → 切到全景模式：球體內面貼 equirectangular 圖、拖曳環視、ESC/按鈕返回。
6. **UI（HTML overlay，繁體中文）**：左上標題「淡水導覽」、右上俯瞰切換鈕、左下路線圖例（A/B/C 可點）、首次進場顯示操作說明（WASD / 拖曳 / M / E），行動裝置顯示虛擬搖桿可以後補，第一版桌面優先但版面 RWD 不爆版。

## 占位素材

- 景點照片：assets 內放程式生成的漸層 JPG（標上景點名文字）或 SVG，5 個景點。
- 360 全景：一張程式生成的 equirectangular 漸層圖（上天藍下地棕、標「360 占位」字樣）即可，之後換江江實拍。
- 景點先假設 5 個：渡船頭、老街市場、紅毛城口、金色水岸、教會口（名稱示意，之後由 map.json 改）。

## 之後的擴充（第一版不做，但架構要留口）

- GPS 照片自動落點：之後會有工具讀照片 EXIF 經緯度 → 換算格子座標寫進 map.json。所以 map.json 的 POI 要留 `lat`、`lng` 欄位（可為 null），並在 map.json 頂層留 `geoAnchor`（地圖原點對應的經緯度 + 每格公尺數）。
- 美術換皮：房子從方塊升級成建模屋（斜頂、騎樓）、加燈籠招牌。world.js 生成邏輯要跟渲染 mesh 分離。
- 多地圖：map.json 換檔就換小鎮（其他創生案複用）。

## 驗收清單（Sonnet 完工自檢 + 回報）

1. `python3 -m http.server` 開起來，`index.html` 無 console error。
2. WASD 走路順、不會穿房穿河、相機跟隨不抖。
3. M 切俯瞰/返回，過渡平滑。
4. 三條路線發光可見、圖例點選可高亮單條。
5. 走近任一景點 → E 開卡 → 360 按鈕進全景 → 可拖曳環視 → ESC 返回走路。
6. 黃昏氛圍：暖光、霧、發光窗戶有做出來。
7. 用無頭瀏覽器（若環境有）或至少靜態檢查：JS 無語法錯誤（`node --check` 各檔）。

## 紅線

- 不開 Chrome、不啟動 Preview、不部署；完工回報路徑與啟動指令，由江江自己開。
- 不建 launch.json。
- 所有依賴 vendor 本地化，不打 CDN。
