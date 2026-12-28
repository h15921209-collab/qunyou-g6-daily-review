/* ============================================================================
 * phaser_lobby_2d.js
 * Genuine Phaser 3 2D Pixel RPG Main Lobby replacing the heavy 3D WebGL Lobby.
 * - Full Phaser 3 framework (Tilemap + Arcade Physics + Camera Follow + Input)
 * - Crisp 32x32px nearest-neighbor pixelArt (zero WebGL crash on tablets!)
 * - 100% bound to REAL userState, Firebase RTDB sync, Login/PIN, Lv.999,
 *   XP, Coins, Tickets, Inventory/Items, Daily Quests, Notes Gate & 433Q Drill.
 * ============================================================================ */
(function () {
  "use strict";
  if (window.__phaserPixelLobbyLoaded) return;
  window.__phaserPixelLobbyLoaded = true;

  var TILE = 32;
  var MAP_W = 24;
  var MAP_H = 16;
  var VIEW_W = 640; // 20 x 32px
  var VIEW_H = 384; // 12 x 32px

  // Tile indices match assets/pixel_rpg/lobby_sheet_32.png Row 0 (0..15)
  var MAP_STR = [
    "777777777777777777777777",
    "7088800000AAA00000999007",
    "70BBB00000BGB00000BBB007",
    "70BDB00000BFB00000BDB007",
    "700300003333333000030007",
    "700333333000003333330027",
    "760300603000003060030227",
    "70030000300H003000030227",
    "709990003333333000888227",
    "70BBB0003000003000BBB007",
    "70BDB0003000003000BDB007",
    "700300003333333000030067",
    "7223333330AAA03333330447",
    "7222206030BGB03060004447",
    "722200003333333000004447",
    "777777777777777777777777",
  ];
  var CHAR_MAP = {
    "0": 0, "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7,
    "8": 8, "9": 9, "A": 10, "B": 11, "D": 12, "H": 13, "S": 14, "F": 15, "G": 11
  };
  var MAP_DATA = MAP_STR.map(function (row, y) {
    return row.split("").map(function (ch, x) {
      if (y === 2 && x === 11) return 11;
      if (y === 3 && x === 11) return 15; // North Gold Boss Gate
      if (y === 13 && x === 11) return 12; // South Math House Door
      return CHAR_MAP[ch] !== undefined ? CHAR_MAP[ch] : 0;
    });
  });
  var SOLID_TILES = [4, 5, 7, 8, 9, 10, 11, 14];

  // 14 Interactive NPCs spaced cleanly (zero overlapping labels!) mapped to REAL main-site functions
  var NPC_DEFS = [
    { id: "daily",   name: "📅 每日關卡板", x: 9,  y: 5,  frame: 36, desc: "查看今日 3 項每日關卡任務與連續天數！", actionLabel: "📅 打開每日關卡", action: function () { callSafe("openDailyQuestsModal"); } },
    { id: "notes",   name: "📖 講義充能師", x: 13, y: 5,  frame: 35, desc: "第一關：先完成今日魔法講義動畫與重點翻卡，才能解鎖考場！", actionLabel: "📖 進入今日講義", action: function () { callSafe("enterGameStage", "notes"); } },
    { id: "quiz",    name: "⚔️ 魔王考場官", x: 11, y: 6,  frame: 33, desc: "第二關：挑戰今日魔王考場，賺取真實 XP、金幣與扭蛋券！", actionLabel: "⚔️ 進入魔王考場", action: function () { callSafe("enterGameStage", "quiz"); } },
    { id: "drill",   name: "🎯 選科特訓師", x: 14, y: 7,  frame: 34, desc: "全題庫 433 題不重複洗牌特訓！支援社會/自然/國語/數學/英語自選！", actionLabel: "🎯 開始 433 題選科特訓", action: function () { callSafe("openDrill"); } },
    { id: "shop",    name: "🛒 商店抽卡師", x: 8,  y: 7,  frame: 22, desc: "使用答題賺來的金幣與抽獎券，前往扭蛋商店與寶箱！", actionLabel: "🛒 打開商店／抽卡", action: function () { callSafe("openRewardModal", "shop"); } },
    { id: "armory",  name: "🎒 裝備稱號師", x: 8,  y: 9,  frame: 23, desc: "管理你的武器、防具、寵物、造型與 Lv.999 榮耀稱號！", actionLabel: "🎒 打開物品／裝備庫", action: function () { callSafe("openRewardModal", "armory"); } },
    { id: "account", name: "👤 帳號密碼官", x: 14, y: 9,  frame: 32, desc: "查看目前登入帳號、PIN 密碼切換、Firebase 雲端同步與家長管理！", actionLabel: "👤 帳號登入／切換", action: function () { callSafe("openAccountModal", "login", false); } },
    { id: "nurse",   name: "💖 回復護士",   x: 11, y: 9,  frame: 37, desc: "勇者辛苦啦！這裡隨時幫你補充精神，繼續衝刺 Lv.999！", actionLabel: "✨ 元氣滿滿繼續冒險", action: function () {} },
    { id: "social",  name: "🌏 社會老師",   x: 3,  y: 4,  frame: 16, desc: "社會科康軒單元 3～4（共 100 題）！要開始選科特訓還是看今日講義？", actionLabel: "🎯 挑戰社會選科特訓", action: function () { callSafe("openDrill"); } },
    { id: "science", name: "🔬 自然博士",   x: 19, y: 4,  frame: 17, desc: "自然科南一單元 3～4（共 100 題）！記住凹侵凸堆、串聯增磁力！", actionLabel: "🎯 挑戰自然選科特訓", action: function () { callSafe("openDrill"); } },
    { id: "chinese", name: "📖 國語老師",   x: 3,  y: 11, frame: 18, desc: "國語科南一第 7～12 課（共 81 題）！細讀修辭與課文重點吧！", actionLabel: "🎯 挑戰國語選科特訓", action: function () { callSafe("openDrill"); } },
    { id: "english", name: "🔤 英語老師",   x: 19, y: 11, frame: 20, desc: "英語 Super Fun 7 句型與 Phonics（共 60 題）！Let's go!", actionLabel: "🎯 挑戰英語選科特訓", action: function () { callSafe("openDrill"); } },
    { id: "math",    name: "📐 數學老師",   x: 11, y: 14, frame: 19, desc: "數學科翰林單元 5～8（無圓面積，共 92 題）！扇形周長記得 +2r！", actionLabel: "🎯 挑戰數學選科特訓", action: function () { callSafe("openDrill"); } },
    { id: "gym",     name: "👑 魔王道館",   x: 11, y: 4,  frame: 21, desc: "前方就是【期末大考魔王道館】！準備好挑戰全科綜合闖關了嗎？", actionLabel: "👑 挑戰魔王考場／高塔", action: function () { if (typeof window.openDrillTowerModal === "function") window.openDrillTowerModal(); else callSafe("enterGameStage", "quiz"); } },
  ];

  function callSafe(fnName) {
    var args = Array.prototype.slice.call(arguments, 1);
    if (typeof window[fnName] === "function") {
      try { return window[fnName].apply(window, args); }
      catch (e) { console.warn("[PhaserLobby] call failed:", fnName, e); }
    }
    if (fnName === "openDrill") {
      window.location.href = "g6_subject_drill.html";
    }
    return null;
  }

  /* ===== Live Real Account / Save Data Reader (NO fake state, NO Lv.1 reset!) ===== */
  function readRealPlayerSnapshot() {
    var uState = (typeof window.userState !== "undefined" && window.userState) ? window.userState : {};
    var g = (uState && uState.gamification) ? uState.gamification : {};
    var meta = (typeof window.getCurrentUserMeta === "function") ? window.getCurrentUserMeta() : { username: "guest", displayName: "訪客勇者" };
    var xp = Math.max(0, Number(g.xp) || 0);
    var lvInfo = (typeof window.getHeroLevelInfo === "function")
      ? window.getHeroLevelInfo(xp)
      : { cur: { lv: 1, title: "見習小書生", xp: 0 }, next: { xp: 100 }, pct: 0 };
    var lv = (lvInfo && lvInfo.cur && lvInfo.cur.lv) ? lvInfo.cur.lv : 1;
    var title = g.equippedTitle || (lvInfo && lvInfo.cur && lvInfo.cur.title) || "見習小書生";
    var coins = Math.max(0, Number(g.coins) || 0);
    var tickets = (Number(g.gachaTickets) || 0) + (Number(g.srGoldTickets) || 0);
    var streak = Math.max(0, Number(g.streakDays) || Number(uState.streak) || 0);
    var equipCnt = g.ownedEquip ? Object.keys(g.ownedEquip).filter(function (k) { return g.ownedEquip[k]; }).length : 0;
    var petCnt = g.ownedPets ? Object.keys(g.ownedPets).filter(function (k) { return g.ownedPets[k]; }).length : 0;
    var outfitCnt = g.ownedOutfits ? Object.keys(g.ownedOutfits).filter(function (k) { return g.ownedOutfits[k]; }).length : 0;
    var badgeCnt = g.badges ? Object.keys(g.badges).filter(function (k) { return g.badges[k]; }).length : 0;
    var itemsTotal = equipCnt + petCnt + outfitCnt + badgeCnt;
    var authed = (typeof window.isAuthenticated === "function") ? window.isAuthenticated() : false;
    var uname = authed ? (window.getCurrentUsername() || meta.username) : "guest";
    var dName = (uState && uState.displayName) || meta.displayName || (authed ? uname : "未登入");

    var qSt = null;
    try {
      if (typeof window.getDailyQuestStatus === "function") qSt = window.getDailyQuestStatus();
    } catch (e) {}
    var doneDaily = 0;
    if (qSt) {
      if (qSt.clozeReady) doneDaily++;
      if (qSt.quizReady) doneDaily++;
      if (qSt.allPrereqDone) doneDaily++;
    }
    var wk = (uState && uState.activeWeek) || "W11";
    var ak = (uState && uState.activeKey) || "mon";
    var dayMap = { mon: "一", tue: "二", wed: "三", thu: "四", fri: "五", sat: "六", sun: "日", wknd: "週末" };
    return {
      authed: authed,
      username: uname,
      displayName: dName,
      lv: lv,
      xp: xp,
      pct: Math.max(0, Math.min(100, Number(lvInfo.pct) || 0)),
      title: title,
      coins: coins,
      tickets: tickets,
      streak: streak,
      itemsTotal: itemsTotal,
      equipCnt: equipCnt,
      petCnt: petCnt,
      outfitCnt: outfitCnt,
      dailyLabel: wk + " 週" + (dayMap[ak] || ak) + " (" + doneDaily + "/3)",
    };
  }

  var gameInstance = null;
  var activeScene = null;
  var activeNpcDialog = null;
  var virtualDir = { up: false, down: false, left: false, right: false };
  var grassSteps = 0;
  var lastTileX = -1, lastTileY = -1;

  function buildShellHTML() {
    return (
      '<div id="pxLobbyRoot" class="px-lobby-root">' +
        '<div class="px-hud">' +
          '<div class="px-hud-left">' +
            '<button type="button" class="px-pill px-acc-btn" id="pxHudAcc" title="點擊登入／切換帳號">👤 <b id="pxHudName">讀取中...</b></button>' +
            '<span class="px-lv" id="pxHudLv">Lv.1</span>' +
            '<span class="px-title" id="pxHudTitle">見習小書生</span>' +
            '<span class="px-pill">⭐ <span class="px-xpbar"><i id="pxHudXpFill"></i></span> <b id="pxHudXp">0</b></span>' +
            '<span class="px-pill">🪙 <b id="pxHudCoins">0</b></span>' +
            '<span class="px-pill">🎫 <b id="pxHudTickets">0</b></span>' +
            '<span class="px-pill">🎒 <b id="pxHudItems">0</b></span>' +
            '<span class="px-pill">🔥 <b id="pxHudStreak">0</b>天</span>' +
          '</div>' +
          '<div class="px-hud-right">' +
            '<button type="button" class="px-btn mint" id="pxTopDaily">📅 <span id="pxHudDaily">每日關卡</span></button>' +
            '<button type="button" class="px-btn pink" id="pxTopDrill">🎯 選科433題</button>' +
            '<button type="button" class="px-btn sky" id="pxTopBag">🎒 裝備物品</button>' +
          '</div>' +
        '</div>' +

        '<div class="px-stage-wrap">' +
          '<div id="pxPhaserHost" class="px-phaser-host"></div>' +
          '<div class="px-zone-tag" id="pxZoneTag">🏡 新甲像素冒險村</div>' +
          '<button type="button" class="px-interact-tip" id="pxInteractTip">💬 按 [A] 對話</button>' +
          '<div class="px-dialog" id="pxDialog">' +
            '<div class="px-dialog-hdr">' +
              '<span class="px-dialog-name" id="pxDialogName">NPC</span>' +
              '<button type="button" class="px-btn white px-sm" id="pxDialogClose">✕</button>' +
            '</div>' +
            '<div class="px-dialog-txt" id="pxDialogTxt"></div>' +
            '<div class="px-dialog-acts" id="pxDialogActs"></div>' +
          '</div>' +
        '</div>' +

        '<div class="px-ctrl-bar">' +
          '<div class="px-dpad">' +
            '<div></div><button type="button" class="px-dp" data-dir="up">▲</button><div></div>' +
            '<button type="button" class="px-dp" data-dir="left">◀</button><div class="px-dp center"></div><button type="button" class="px-dp" data-dir="right">▶</button>' +
            '<div></div><button type="button" class="px-dp" data-dir="down">▼</button><div></div>' +
          '</div>' +
          '<div class="px-quick-grid">' +
            '<button type="button" class="px-btn mint" onclick="openDailyQuestsModal()">📅 每日關卡</button>' +
            '<button type="button" class="px-btn sky" onclick="enterGameStage(\'notes\')">📖 今日講義</button>' +
            '<button type="button" class="px-btn" onclick="enterGameStage(\'quiz\')">⚔️ 魔王考場</button>' +
            '<button type="button" class="px-btn pink" onclick="openDrill()">🎯 選科特訓</button>' +
            '<button type="button" class="px-btn purple" onclick="openRewardModal(\'armory\')">🎒 物品裝備</button>' +
            '<button type="button" class="px-btn" onclick="openRewardModal(\'shop\')">🛒 商店抽卡</button>' +
            '<button type="button" class="px-btn white" onclick="openAccountModal(\'login\',false)">👤 帳號密碼</button>' +
            '<button type="button" class="px-btn white" onclick="window.PhaserPixelLobby.warpTo(11,7)">🏠 回村中央</button>' +
          '</div>' +
          '<div class="px-ab">' +
            '<button type="button" class="px-ab-btn b" id="pxBtnB">B<small>關卡</small></button>' +
            '<button type="button" class="px-ab-btn a" id="pxBtnA">A<small>對話</small></button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function injectStyles() {
    if (document.getElementById("pxLobbyStyles")) return;
    var st = document.createElement("style");
    st.id = "pxLobbyStyles";
    st.textContent =
      ".px-lobby-root{max-width:980px;margin:0 auto;padding:8px 10px 84px;font-family:'PingFang TC','Microsoft JhengHei',ui-monospace,system-ui,sans-serif;color:#24202e;}" +
      ".px-lobby-root *,.px-lobby-root *::before,.px-lobby-root *::after{box-sizing:border-box;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}" +
      ".px-hud{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;background:#fffdf5;border:4px solid #24202e;border-radius:10px;padding:7px 10px;margin-bottom:8px;box-shadow:inset 0 0 0 3px #f3e5c8,0 4px 0 #8fb887;}" +
      ".px-hud-left,.px-hud-right{display:flex;align-items:center;gap:5px;flex-wrap:wrap;}" +
      ".px-lv{background:#ffd966;border:3px solid #24202e;border-radius:6px;padding:2px 8px;font-weight:900;font-size:.95rem;}" +
      ".px-title{background:#ffe4ef;border:2.5px solid #24202e;border-radius:6px;padding:2px 7px;font-weight:900;font-size:.78rem;color:#9d2455;}" +
      ".px-pill{display:inline-flex;align-items:center;gap:4px;background:#fff;border:2.5px solid #24202e;border-radius:6px;padding:2px 7px;font-weight:900;font-size:.78rem;color:#24202e;}" +
      ".px-acc-btn{cursor:pointer;background:#e0f2fe;}" +
      ".px-xpbar{width:56px;height:9px;background:#e5e7eb;border:2px solid #24202e;display:inline-block;overflow:hidden;}" +
      ".px-xpbar>i{display:block;height:100%;background:#f59e0b;width:0%;}" +
      ".px-btn{border:3px solid #24202e;border-radius:8px;padding:6px 10px;font-weight:900;font-size:.8rem;color:#24202e;background:#ffd966;box-shadow:0 3px 0 #c78a14;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;transition:transform .08s ease;}" +
      ".px-btn:active{transform:scale(.94);}" +
      ".px-btn.sky{background:#7dd3fc;box-shadow:0 3px 0 #1e88c9;}" +
      ".px-btn.mint{background:#6ee7b7;box-shadow:0 3px 0 #1f9d73;}" +
      ".px-btn.pink{background:#ff8fb1;box-shadow:0 3px 0 #cc4b76;}" +
      ".px-btn.purple{background:#c4b5fd;box-shadow:0 3px 0 #7454d1;}" +
      ".px-btn.white{background:#fff;box-shadow:0 3px 0 #cbd5e1;}" +
      ".px-btn.px-sm{padding:2px 8px;font-size:.75rem;}" +
      ".px-stage-wrap{position:relative;background:#24202e;border:5px solid #24202e;border-radius:12px;overflow:hidden;box-shadow:0 5px 0 #8fb887;aspect-ratio:20/12;}" +
      ".px-phaser-host{width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#78c866;}" +
      ".px-phaser-host canvas{image-rendering:pixelated !important;image-rendering:crisp-edges !important;max-width:100%;max-height:100%;touch-action:none;}" +
      ".px-zone-tag{position:absolute;top:8px;left:8px;background:rgba(36,32,46,.9);color:#ffd966;border:2px solid #fff;border-radius:6px;padding:3px 9px;font-weight:900;font-size:.78rem;pointer-events:none;z-index:5;}" +
      ".px-interact-tip{position:absolute;top:8px;right:8px;background:#fffdf5;color:#24202e;border:3px solid #24202e;border-radius:8px;padding:4px 10px;font-weight:900;font-size:.78rem;display:none;cursor:pointer;z-index:6;}" +
      ".px-interact-tip.show{display:block;}" +
      ".px-dialog{position:absolute;left:10px;right:10px;bottom:10px;background:#fffdf5;border:4px solid #24202e;border-radius:10px;padding:10px 12px;display:none;z-index:10;box-shadow:inset 0 0 0 3px #cbd5e1;}" +
      ".px-dialog.show{display:block;}" +
      ".px-dialog-hdr{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;}" +
      ".px-dialog-name{background:#24202e;color:#ffd966;padding:2px 9px;border-radius:4px;font-weight:900;font-size:.82rem;}" +
      ".px-dialog-txt{font-weight:800;font-size:.92rem;line-height:1.45;margin-bottom:8px;color:#24202e;}" +
      ".px-dialog-acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;}" +
      ".px-ctrl-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:8px;background:#fffdf5;border:4px solid #24202e;border-radius:10px;padding:8px 12px;box-shadow:inset 0 0 0 3px #f3e5c8,0 4px 0 #8fb887;}" +
      ".px-dpad{display:grid;grid-template-columns:44px 44px 44px;grid-template-rows:38px 38px 38px;gap:3px;}" +
      ".px-dp{border:3px solid #24202e;border-radius:7px;background:#374151;color:#fff;font-size:1rem;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:none;}" +
      ".px-dp:active{transform:scale(.92);background:#4b5563;}" +
      ".px-dp.center{background:#1f2937;border-radius:50%;pointer-events:none;}" +
      ".px-quick-grid{flex:1;min-width:220px;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;}" +
      ".px-ab{display:flex;align-items:center;gap:10px;}" +
      ".px-ab-btn{width:54px;height:54px;border-radius:50%;border:4px solid #24202e;font-size:1.1rem;font-weight:900;color:#fff;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;touch-action:none;}" +
      ".px-ab-btn small{font-size:.58rem;margin-top:2px;}" +
      ".px-ab-btn.a{background:#ef4444;box-shadow:0 3px 0 #991b1b;}" +
      ".px-ab-btn.b{background:#f59e0b;color:#24202e;box-shadow:0 3px 0 #b45309;margin-top:12px;}" +
      "@media (max-width:700px){.px-quick-grid{grid-template-columns:repeat(2,1fr);}}";
    document.head.appendChild(st);
  }

  function syncHud() {
    var snap = readRealPlayerSnapshot();
    var set = function (id, txt) { var el = document.getElementById(id); if (el) el.textContent = txt; };
    set("pxHudName", snap.displayName + (snap.authed ? "" : "（點此登入）"));
    set("pxHudLv", "Lv." + snap.lv + (snap.lv >= 999 ? " MAX" : ""));
    set("pxHudTitle", snap.title);
    set("pxHudXp", snap.xp.toLocaleString());
    set("pxHudCoins", snap.coins.toLocaleString());
    set("pxHudTickets", snap.tickets.toLocaleString());
    set("pxHudItems", snap.itemsTotal.toLocaleString());
    set("pxHudStreak", snap.streak);
    set("pxHudDaily", snap.dailyLabel);
    var fill = document.getElementById("pxHudXpFill");
    if (fill) fill.style.width = snap.pct + "%";
    return snap;
  }

  function openNpcDialog(npc) {
    activeNpcDialog = npc;
    var dlg = document.getElementById("pxDialog");
    if (!dlg) return;
    document.getElementById("pxDialogName").textContent = npc.name;
    document.getElementById("pxDialogTxt").textContent = npc.desc;
    var acts = document.getElementById("pxDialogActs");
    acts.innerHTML = "";
    var primary = document.createElement("button");
    primary.type = "button";
    primary.className = "px-btn mint";
    primary.textContent = npc.actionLabel;
    primary.onclick = function () { closeNpcDialog(); npc.action(); };
    acts.appendChild(primary);
    var close = document.createElement("button");
    close.type = "button";
    close.className = "px-btn white";
    close.textContent = "稍後再來";
    close.onclick = closeNpcDialog;
    acts.appendChild(close);
    dlg.classList.add("show");
    var tip = document.getElementById("pxInteractTip");
    if (tip) tip.classList.remove("show");
  }

  function closeNpcDialog() {
    activeNpcDialog = null;
    var dlg = document.getElementById("pxDialog");
    if (dlg) dlg.classList.remove("show");
  }

  function getZoneLabel(tx, ty) {
    if (ty <= 4 && tx >= 9 && tx <= 13) return "👑 期末魔王道館";
    if (tx <= 6 && ty <= 6) return "🌏 社會地球村";
    if (tx >= 17 && ty <= 6) return "🔬 自然實驗室";
    if (tx <= 6 && ty >= 8 && ty <= 12) return "📖 國語書本屋";
    if (tx >= 17 && ty >= 8 && ty <= 12) return "🔤 英語字母屋";
    if (ty >= 12 && tx >= 9 && tx <= 13) return "📐 數學幾何屋";
    if (MAP_DATA[ty] && MAP_DATA[ty][tx] === 2) return "🌿 高草叢（遇怪區）";
    return "🏡 新甲像素冒險村";
  }

  function createPhaserGame(hostEl) {
    if (typeof window.Phaser === "undefined") {
      hostEl.innerHTML = "<div style='color:#fff;font-weight:900;padding:24px;text-align:center'>⚠️ Phaser 3 尚未載入，請重新整理頁面。</div>";
      return null;
    }

    var cfg = {
      type: Phaser.CANVAS, // Crisp, rock-solid on tablets (zero WebGL context crashes!)
      parent: hostEl,
      width: VIEW_W,
      height: VIEW_H,
      backgroundColor: "#78c866",
      pixelArt: true,
      antialias: false,
      roundPixels: true,
      physics: { default: "arcade", arcade: { debug: false } },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: {
        preload: function () {
          this.load.spritesheet("lobby32", "assets/pixel_rpg/lobby_sheet_32.png", {
            frameWidth: TILE,
            frameHeight: TILE,
          });
        },
        create: function () {
          activeScene = this;
          var map = this.make.tilemap({ data: MAP_DATA, tileWidth: TILE, tileHeight: TILE });
          var tiles = map.addTilesetImage("lobby32", "lobby32", TILE, TILE, 0, 0);
          var layer = map.createLayer(0, tiles, 0, 0);
          layer.setCollision(SOLID_TILES);

          // Hero animations (Row 1 frames 0..7 -> global 16..23)
          var anims = this.anims;
          if (!anims.exists("walk-down")) {
            anims.create({ key: "walk-down",  frames: [{ key: "lobby32", frame: 16 }, { key: "lobby32", frame: 17 }], frameRate: 7, repeat: -1 });
            anims.create({ key: "walk-up",    frames: [{ key: "lobby32", frame: 18 }, { key: "lobby32", frame: 19 }], frameRate: 7, repeat: -1 });
            anims.create({ key: "walk-left",  frames: [{ key: "lobby32", frame: 20 }, { key: "lobby32", frame: 21 }], frameRate: 7, repeat: -1 });
            anims.create({ key: "walk-right", frames: [{ key: "lobby32", frame: 22 }, { key: "lobby32", frame: 23 }], frameRate: 7, repeat: -1 });
          }

          // NPC sprites + crisp name labels + tap-to-talk
          this.npcSprites = [];
          NPC_DEFS.forEach(function (n) {
            var px = n.x * TILE + TILE / 2;
            var py = n.y * TILE + TILE / 2;
            if (n.id !== "gym") {
              var sp = this.add.sprite(px, py, "lobby32", n.frame);
              sp.setInteractive({ useHandCursor: true });
              sp.on("pointerdown", function () { openNpcDialog(n); });
              this.npcSprites.push({ def: n, sp: sp });
            } else {
              var zone = this.add.zone(px, py, TILE, TILE).setInteractive({ useHandCursor: true });
              zone.on("pointerdown", function () { openNpcDialog(n); });
              this.npcSprites.push({ def: n, sp: zone });
            }
            this.add.text(px, py - 21, n.name, {
              fontFamily: "'PingFang TC','Microsoft JhengHei',sans-serif",
              fontSize: "10px",
              fontStyle: "bold",
              color: n.id === "gym" ? "#ffd966" : "#ffffff",
              backgroundColor: "rgba(36,32,46,0.88)",
              padding: { x: 4, y: 1 },
            }).setOrigin(0.5);
          }, this);

          // Hero sprite with Arcade Physics collider
          var hero = this.physics.add.sprite(11 * TILE + 16, 7 * TILE + 16, "lobby32", 16);
          hero.body.setSize(20, 18);
          hero.body.setOffset(6, 12);
          hero.setCollideWorldBounds(true);
          this.physics.world.setBounds(0, 0, MAP_W * TILE, MAP_H * TILE);
          this.physics.add.collider(hero, layer);
          this.hero = hero;
          this.heroFacing = "down";

          // Level crown pixel indicator above hero (Lv>=50)
          this.crown = this.add.rectangle(hero.x, hero.y - 20, 14, 4, 0xffd966).setVisible(false);

          this.cameras.main.setBounds(0, 0, MAP_W * TILE, MAP_H * TILE);
          this.cameras.main.startFollow(hero, true, 0.16, 0.16);
          this.cameras.main.roundPixels = true;

          this.cursors = this.input.keyboard.createCursorKeys();
          this.wasd = this.input.keyboard.addKeys("W,A,S,D,E,SPACE,ENTER");

          this.nearbyNpc = null;
          this.syncCrown = function () {
            var snap = readRealPlayerSnapshot();
            this.crown.setVisible(snap.lv >= 50);
            this.crown.setFillStyle(snap.lv >= 999 ? 0xff8fb1 : 0xffd966);
          };
          this.syncCrown();
        },
        update: function () {
          if (!this.hero) return;
          // Pause player walk while a modal or NPC dialog is open
          var modalOpen = !!activeNpcDialog ||
            document.querySelector(".modal-overlay[style*='flex'], #accountModal[style*='flex'], #rewardModal[style*='flex'], #g6DrillOverlay[style*='block']");
          var vx = 0, vy = 0, speed = 135;
          if (!modalOpen) {
            if (this.cursors.left.isDown || this.wasd.A.isDown || virtualDir.left) vx = -speed;
            else if (this.cursors.right.isDown || this.wasd.D.isDown || virtualDir.right) vx = speed;
            if (this.cursors.up.isDown || this.wasd.W.isDown || virtualDir.up) vy = -speed;
            else if (this.cursors.down.isDown || this.wasd.S.isDown || virtualDir.down) vy = speed;
          }
          if (vx && vy) { vx *= 0.707; vy *= 0.707; }
          this.hero.setVelocity(vx, vy);

          if (Math.abs(vx) > Math.abs(vy)) {
            this.heroFacing = vx < 0 ? "left" : "right";
            this.hero.anims.play("walk-" + this.heroFacing, true);
          } else if (vy !== 0) {
            this.heroFacing = vy < 0 ? "up" : "down";
            this.hero.anims.play("walk-" + this.heroFacing, true);
          } else {
            this.hero.anims.stop();
          }

          this.crown.setPosition(this.hero.x, this.hero.y - 20);

          // Tile tracking: zone label + tall grass wild encounter notice
          var tx = Math.floor(this.hero.x / TILE);
          var ty = Math.floor(this.hero.y / TILE);
          if (tx !== lastTileX || ty !== lastTileY) {
            lastTileX = tx; lastTileY = ty;
            var z = document.getElementById("pxZoneTag");
            if (z) z.textContent = getZoneLabel(tx, ty);
            if (MAP_DATA[ty] && MAP_DATA[ty][tx] === 2) {
              grassSteps++;
              if (grassSteps >= 4 && !modalOpen) {
                grassSteps = 0;
                openNpcDialog({
                  name: "🌿 野生迷思怪出現了！",
                  desc: "在高草叢遇到迷思怪獸！前往『433 題選科特訓』或『今日魔王考場』打敗牠賺真實 XP 與金幣吧！",
                  actionLabel: "🎯 立即開戰（選科特訓）",
                  action: function () { callSafe("openDrill"); },
                });
              }
            } else {
              grassSteps = 0;
            }
          }

          // Proximity NPC check
          var best = null, bestD = 54;
          var hx = this.hero.x, hy = this.hero.y;
          NPC_DEFS.forEach(function (n) {
            var d = Math.hypot(n.x * TILE + 16 - hx, n.y * TILE + 16 - hy);
            if (d < bestD) { bestD = d; best = n; }
          });
          this.nearbyNpc = best;
          var tip = document.getElementById("pxInteractTip");
          if (tip) {
            if (best && !activeNpcDialog) {
              tip.textContent = "💬 按 [A] " + best.name;
              tip.classList.add("show");
            } else {
              tip.classList.remove("show");
            }
          }

          if (!modalOpen && (Phaser.Input.Keyboard.JustDown(this.wasd.E) || Phaser.Input.Keyboard.JustDown(this.wasd.SPACE) || Phaser.Input.Keyboard.JustDown(this.wasd.ENTER))) {
            if (best) openNpcDialog(best);
          }
        },
      },
    };
    return new Phaser.Game(cfg);
  }

  function wireControls() {
    var root = document.getElementById("pxLobbyRoot");
    if (!root) return;
    root.querySelectorAll(".px-dp[data-dir]").forEach(function (btn) {
      var d = btn.getAttribute("data-dir");
      var on = function (e) { e.preventDefault(); virtualDir[d] = true; };
      var off = function () { virtualDir[d] = false; };
      btn.addEventListener("pointerdown", on);
      btn.addEventListener("pointerup", off);
      btn.addEventListener("pointerleave", off);
      btn.addEventListener("pointercancel", off);
    });
    var btnA = document.getElementById("pxBtnA");
    if (btnA) btnA.onclick = function () {
      if (activeNpcDialog) {
        var first = document.querySelector("#pxDialogActs button");
        if (first) first.click();
      } else if (activeScene && activeScene.nearbyNpc) {
        openNpcDialog(activeScene.nearbyNpc);
      }
    };
    var btnB = document.getElementById("pxBtnB");
    if (btnB) btnB.onclick = function () {
      if (activeNpcDialog) closeNpcDialog();
      else callSafe("openDailyQuestsModal");
    };
    var tip = document.getElementById("pxInteractTip");
    if (tip) tip.onclick = function () {
      if (activeScene && activeScene.nearbyNpc) openNpcDialog(activeScene.nearbyNpc);
    };
    var dClose = document.getElementById("pxDialogClose");
    if (dClose) dClose.onclick = closeNpcDialog;
    var acc = document.getElementById("pxHudAcc");
    if (acc) acc.onclick = function () { callSafe("openAccountModal", "login", false); };
    var tDaily = document.getElementById("pxTopDaily");
    if (tDaily) tDaily.onclick = function () { callSafe("openDailyQuestsModal"); };
    var tDrill = document.getElementById("pxTopDrill");
    if (tDrill) tDrill.onclick = function () { callSafe("openDrill"); };
    var tBag = document.getElementById("pxTopBag");
    if (tBag) tBag.onclick = function () { callSafe("openRewardModal", "armory"); };
  }

  function mount(containerEl) {
    var box = containerEl || document.getElementById("gameLobbyScreen");
    if (!box) return;
    injectStyles();
    if (!document.getElementById("pxLobbyRoot")) {
      box.innerHTML = buildShellHTML();
      wireControls();
    }
    var host = document.getElementById("pxPhaserHost");
    if (host && (!gameInstance || !host.querySelector("canvas"))) {
      if (gameInstance) { try { gameInstance.destroy(true); } catch (e) {} gameInstance = null; }
      gameInstance = createPhaserGame(host);
    }
    syncHud();
    if (activeScene && typeof activeScene.syncCrown === "function") activeScene.syncCrown();
  }

  function warpTo(tx, ty) {
    if (activeScene && activeScene.hero) {
      activeScene.hero.setPosition(tx * TILE + 16, ty * TILE + 16);
      lastTileX = -1; lastTileY = -1;
    }
  }

  window.PhaserPixelLobby = {
    mount: mount,
    syncHud: syncHud,
    warpTo: warpTo,
    openNpcDialog: openNpcDialog,
    closeNpcDialog: closeNpcDialog,
    getNpcList: function () { return NPC_DEFS.map(function (n) { return n.id; }); },
    getState: function () {
      return {
        engine: "Phaser " + (window.Phaser ? window.Phaser.VERSION : "missing"),
        renderer: "CANVAS (pixelArt:true, roundPixels:true)",
        tileSize: TILE,
        heroX: activeScene && activeScene.hero ? Math.round(activeScene.hero.x) : 0,
        heroY: activeScene && activeScene.hero ? Math.round(activeScene.hero.y) : 0,
        npcCount: NPC_DEFS.length,
        player: readRealPlayerSnapshot(),
      };
    },
    destroy: function () {
      if (gameInstance) { try { gameInstance.destroy(true); } catch (e) {} gameInstance = null; activeScene = null; }
    },
  };
  window.syncPhaserLobbyHud = syncHud;
})();
