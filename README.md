# 阿瓦隆網頁版

每人用手機打開網頁、輸入房號，就能面對面玩一整局。免安裝、免註冊。

| 檔案 | 用途 |
|---|---|
| `index.html` | 整個遊戲 |
| `fx.js` | 動畫。拿掉它遊戲仍可正常玩，只是沒有動畫 |
| `images/` | 圖片。想換圖就用同檔名（`.webp`）覆蓋。`face-` 開頭是結束時公開身分用的小圖 |
| `fonts/` | 中文字型（思源宋體，只保留介面用到的字） |
| `firestore.rules` | 資料庫權限規則，貼到 Firebase 後台用 |

## 先試玩（不用設定）

直接打開 `index.html` 會進入「試玩模式」：在同一個瀏覽器開 5 個新分頁，每個分頁就是一位玩家。

## 正式上線

1. **建立 Firebase 專案**：到 [Firebase 後台](https://console.firebase.google.com/) 新增一個專案，不要和其他工具共用，因為權限規則會互相覆蓋。
2. **啟用匿名登入**：Authentication → Sign-in method → 匿名（Anonymous）→ 啟用。
3. **建立資料庫**：Firestore Database → 建立資料庫 → 選正式版模式。建好後到「規則」分頁，把 `firestore.rules` 全部貼上，按「發布」。
4. **填入設定**：專案設定 → 你的應用程式 → 新增網頁應用程式。把畫面上 `firebaseConfig` 裡的 6 個值，填進 `index.html` 最上方的 `FIREBASE_CONFIG`。
5. **放上 GitHub Pages**：把 `index.html`、`fx.js`、`images`、`fonts` 上傳到 repo，在 Settings → Pages 開啟。

`apiKey` 會公開在網頁裡，這是正常的，真正的保護來自第 3 步的規則。**規則沒貼，身分就不安全。**

上線後想自己一個人測試，網址後面加 `?test`，同一個瀏覽器的每個分頁就會被當成不同玩家。

## 遊玩注意

- 房主的手機是裁判，負責發牌、計票和語音，網頁要一直開著。
- 第一次玩的人，可以點首頁的「玩法說明」，或房間右上角的「玩法」。
- 開局前先按「試聽音量」，iPhone 請關掉靜音模式。
- 整局請用同一個瀏覽器。從 LINE 點開的網頁和 Safari／Chrome 會被當成不同人。
- 重新整理或斷線沒關係，再打開網頁會自動回到座位。
- 玩完請按「選單 → 關閉房間」。忘了關也沒關係，同一支手機下次開新房時會自動清掉上一個。

## 資料結構（Firestore）

```
rooms/{4 位數房號}            公開的遊戲狀態，只有房主能改
├─ players/{玩家ID}           名字，等待區才能加入或離開
├─ private/{玩家ID}           身分卡，只有本人能讀
├─ secret/deal               完整發牌表，只有房主的程式能讀
└─ moves/{玩家ID}             玩家這一步的操作，只有本人和房主能讀
```

### `rooms/{房號}`

| 欄位 | 內容 |
|---|---|
| `host` | 房主的玩家 ID |
| `createdAt` | 建立時間（毫秒） |
| `phase` | 目前階段，見下方流程 |
| `step` | 每換一個階段就加 1，用來辨認操作屬於哪一步 |
| `game` | 這個房間的第幾場遊戲 |
| `cfg` | 人數 `n` 和各角色開關：`percival`、`mordred`、`morgana`、`oberon`、`lady`（梅林和刺客必備，不用設定） |
| `order` | 座位順序（逆時針）的玩家 ID |
| `done` | 這一步已完成的玩家 |
| `round`／`rejects` | 第幾局／連續被否決幾次 |
| `leader`／`size`／`team` | 隊長／這局要派幾人／被派出的人 |
| `votes`／`passed` | 開票後每個人的票／是否通過 |
| `results` | 每局任務成功（true）或失敗（false） |
| `log` | 歷史紀錄：隊長、隊伍、投票、幾張成功和失敗 |
| `lady` | 湖中女神：持有人、被查驗過的人、查驗紀錄（不含結果） |
| `cue` | 夜晚輪到誰睜眼：`evil`、`merlin`、`percival`，沒有人時是空的 |
| `assassin`／`stabbed` | 刺客（進入刺殺時才公開）／被刺殺的人 |
| `winner`／`reason`／`roles` | 結束後才寫入：勝方、原因、所有身分 |

### 其他文件

| 文件 | 欄位 |
|---|---|
| `players` | `name`、`joinedAt` |
| `private` | `role` 角色、`side` 陣營、`sees` 夜晚看到的人、`lady` 查驗結果清單 |
| `secret/deal` | `game`、`roles` |
| `moves` | `step`、`value`（投票是 true／false，選隊是名單，刺殺和查驗是玩家 ID） |

### 階段流程

```
lobby 等待 → deal 看身分 → night 夜晚 → team 選隊 → vote 投票 → voteResult 開票
  ├─ 否決：換隊長，回到 team；連續 5 次 → end
  └─ 通過：quest 出任務 → questResult 結果
        ├─ 未分勝負：（lady 查驗 → ladySeen 看結果）→ team
        ├─ 3 次失敗 → end
        └─ 3 次成功 → stab 刺殺 → end
```

### 同步方式

玩家只寫自己的 `moves`。房主的網頁收齊後算出結果，再更新 `rooms/{房號}`，所有人的畫面就會跟著變。
