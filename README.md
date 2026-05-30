# 🏆 小蜜蜂 (Galaga) 復古太空街機遊戲 APP

這是一個使用 **Next.js 16 (App Router)** 與 **TypeScript** 打造的經典小蜜蜂 (Galaga/Space Invaders) 太空街機遊戲。擁有流暢的 HTML5 Canvas 渲染引擎、8-bit procedural 振盪器音效，以及基於 JSON 檔案持久化的動態得分排行榜 API。

---

## ✨ 遊戲特色與核心功能

1. **流暢街機動畫與星空特效**
   - 採用 **HTML5 Canvas API** 的 high-performance `requestAnimationFrame` 繪圖循環。
   - 背景內建**雙層 Parallax 視差星空**，在戰機移動時會產生深度動態效果。
   - 爆炸效果採用獨立的**物理火花粒子引擎**，擊中敵機時會迸發出與敵機色彩一致的發光碎片。
   
2. **直覺的雙重控制模式 (Mobile/Tablet Friendly)**
   - **鍵盤（電腦）**：
     - `A` / `D` 或 `←` / `→` 鍵：控制戰機左右平滑移動。
     - `Spacebar` 鍵：發射光子雷射（內置冷卻冷卻機制，防刷子快速射擊）。
   - **滑鼠/觸控（行動裝置）**：
     - 只要在遊戲機台畫面中**左右拖曳滑動**，戰機便會極其絲滑地跟隨指針/手指位置。
     - **點擊畫面任何一處**：立即朝上方開火射擊。

3. **智能敵方 Swarm 與關卡波數 (Waves)**
   - 敵機分為三種類型，擁有獨特精緻的 Canvas 光暈造型與動畫羽翼：
     - 👑 **Commander (粉色指揮官)** - 150 pts
     - 🛡️ **Beetle (綠色裝甲蜂)** - 100 pts
     - 🚀 **Drone (黃色無人機)** - 50 pts
   - 陣列會在上方規律左右擺動，並定時向下壓迫。若逼近戰機防線將觸發即時 Game Over。
   - 自動波數遞增機制（Wave 1, 2, 3...）：每關敵人全清後會顯示倒數 Flash 橫幅，新波段的敵機移動速度和紅色雷射的發射頻率將會按比例提升。

4. **Procedural 振盪器 8-bit 音效 (Web Audio Synth)**
   - 免除下載與加載大體積音訊檔案的煩惱！本遊戲全面採用瀏覽器原生的 **Web Audio API**。
   - 藉由控制頻率的指數衰減，精準合成出街機經典的雷射發射音、低沉爆炸音、勝利升級和弦以及悲壯的 Game Over 琶音。

5. **持久化排行榜 API 系統 (`data/scores.json`)**
   - 內置 Next.js 動態 API 路由 `GET /api/scores` 與 `POST /api/scores`。
   - 遊戲數據儲存於項目根目錄的 `data/scores.json` 檔案中，即使重新啟動 Next.js 伺服器，玩家的汗水結晶與高分紀錄依然安全地保留在硬碟上！
   - **成績提交機制**：Game Over 時，玩家可輸入自己的名稱（英文縮寫，限制 12 字元），並可檢視並**手動編輯/確認送出分數**。送出後自動透過 API 更新並展示高分前十名排行榜。

---

## 🛠️ 技術架構

- **前端開發**: React 19, Next.js 16 (App Router), HTML5 Canvas
- **後端開發**: Next.js Route Handlers (`route.ts`)
- **數據存儲**: Node.js fs-based JSON 檔案讀寫 (`data/scores.json`)
- **視覺樣式**: CSS Modules, Neon Radial Gradients, CRT Scanlines Overlay
- **音訊設計**: Web Audio API (Synthesized Oscillators)

---

## 🚀 快速啟動與安裝指南

### 1. 安裝依賴環境
首先請確保您的系統中已安裝 [Node.js](https://nodejs.org/) (建議 v18.0 或更高版本)。
於專案根目錄下，開啟終端機並執行安裝指令：
```bash
npm install
```

### 2. 啟動開發伺服器
執行下方指令，Next.js 將會在本機的 `http://localhost:3000` 啟動：
```bash
npm run dev
```
啟動後，請打開瀏覽器訪問 [http://localhost:3000](http://localhost:3000)。

### 3. 生產環境打包與運行
如果您要對項目進行效能優化並打包編譯：
```bash
# 打包編譯專案
npm run build

# 啟動生產伺服器
npm run start
```

---

## 📁 核心檔案結構目錄

```text
week06/
├── app/
│   ├── api/
│   │   └── scores/
│   │       └── route.ts       # 排行榜 GET 與 POST 端點 (動態讀寫 scores.json)
│   ├── page.tsx               # 遊戲 UI、Canvas 繪圖渲染、Web Audio Synth 與 React 狀態機
│   ├── page.module.css        # 復古街機控制艙外框、CRT 掃描線與霓虹呼吸燈樣式
│   ├── globals.css            # 全域樣式與色調設置
│   └── layout.tsx             # 全域 layout 與 SEO 元數據設置
├── data/
│   └── scores.json            # 排行榜持久化資料庫 (預裝 Mock arcade 初始記錄)
├── package.json               # Next.js 依赖配置
├── tsconfig.json              # TypeScript 編譯設定
└── README.md                  # 本操作與說明文件
```

---

## 🏆 排行榜排序邏輯

後端 API 會自動在檔案寫入時完成整理：
1. **主要排序**：依據「分數 (Score)」由高到低排序。
2. **次要排序**：若分數完全相同，則依據「遊玩日期時間 (Date)」由新到舊排序。
3. 為避免檔案容量無限增長，`data/scores.json` 限制保留前 **100 筆** 最優秀的全球高分紀錄。

祝您在太空戰場中射擊愉快，奪下星際第一名的最高頭銜！🚀🌌
