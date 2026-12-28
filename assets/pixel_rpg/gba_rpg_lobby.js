/* ============================================================================
 * gba_rpg_lobby.js
 * Classic Dragon Quest / Pokemon GBA-style 2D RPG Lobby + Turn-Based Battle
 * Powered by Phaser 3.80.1 (CANVAS, pixelArt:true, roundPixels:true, 32px tilemap)
 * - 100% bound to REAL userState, Firebase RTDB sync, Login/PIN, Lv.999,
 *   XP, Coins, Tickets, Inventory/Items, Daily Quests, Notes Gate & 433Q Drill.
 * - Independent Turn-Based Battle Mode: does NOT deduct exam scores; correct
 *   answers grant REAL XP & Coins saved to userState + Firebase!
 * - 3-Mode Smart BGM: Lobby (Roblox chill) / Battle (Boss RPG) / Focus (Lo-Fi)
 * ============================================================================ */
(function () {
  "use strict";
  if (window.__gbaRpgLobbyLoaded) return;
  window.__gbaRpgLobbyLoaded = true;

  var TILE = 32, MAP_W = 24, MAP_H = 16, VIEW_W = 640, VIEW_H = 384;

  /* ===== 3-Mode Smart BGM Manager ===== */
  var BGM_LOBBY = [
    { id: "brookhaven", label: "Brookhaven", src: "assets/bgm/roblox_brookhaven.mp3" },
    { id: "carefree",   label: "Carefree",   src: "assets/bgm/roblox_carefree.mp3" },
  ];
  var BGM_BATTLE = { id: "arcana_boss", label: "熱血戰鬥", src: "assets/bgm/scenes/scene_arcana_boss.mp3" };
  var BGM_FOCUS  = { id: "study_lofi",  label: "專注Lo-Fi", src: "assets/bgm/scenes/scene_study_lofi.mp3" };

  var bgmEl = null, bgmMode = "lobby", bgmIdx = 0, bgmMuted = false, bgmUnlocked = false;
  try { bgmMuted = localStorage.getItem("g6_gba_bgm_muted") === "1"; } catch (e) {}

  function curBgm() {
    if (bgmMode === "battle") return BGM_BATTLE;
    if (bgmMode === "focus") return BGM_FOCUS;
    return BGM_LOBBY[bgmIdx % BGM_LOBBY.length];
  }
  function syncBgmUi() {
    var b = document.getElementById("gbaBgmBtn"), t = document.getElementById("gbaBgmTxt");
    if (!b || !t) return;
    if (bgmMuted) { b.classList.add("muted"); t.textContent = "音樂關"; }
    else { b.classList.remove("muted"); t.textContent = curBgm().label; }
  }
  function applyBgm(force) {
    if (!bgmEl) { bgmEl = new Audio(); bgmEl.loop = true; bgmEl.volume = 0.3; bgmEl.preload = "none"; }
    var tr = curBgm();
    if (bgmEl.getAttribute("data-src") !== tr.src) {
      bgmEl.src = tr.src;
      bgmEl.setAttribute("data-src", tr.src);
    }
    bgmEl.muted = bgmMuted;
    syncBgmUi();
    if (bgmMuted) { try { bgmEl.pause(); } catch (e) {} return; }
    if (bgmUnlocked || force) { var p = bgmEl.play(); if (p && p.catch) p.catch(function () {}); }
  }
  function setBgmMode(mode) {
    if (mode !== "lobby" && mode !== "battle" && mode !== "focus") mode = "lobby";
    if (bgmMode === mode) return;
    bgmMode = mode;
    applyBgm(false);
  }
  function toggleMute() {
    bgmUnlocked = true; bgmMuted = !bgmMuted;
    try { localStorage.setItem("g6_gba_bgm_muted", bgmMuted ? "1" : "0"); } catch (e) {}
    applyBgm(!bgmMuted);
  }
  function nextTrack() {
    bgmUnlocked = true; bgmMuted = false;
    try { localStorage.setItem("g6_gba_bgm_muted", "0"); } catch (e) {}
    bgmMode = "lobby"; bgmIdx = (bgmIdx + 1) % BGM_LOBBY.length;
    applyBgm(true);
  }
  document.addEventListener("pointerdown", function () { if (!bgmUnlocked) { bgmUnlocked = true; if (!bgmMuted) applyBgm(true); } }, { once: true, passive: true });
  document.addEventListener("keydown", function () { if (!bgmUnlocked) { bgmUnlocked = true; if (!bgmMuted) applyBgm(true); } }, { once: true, passive: true });

  /* ===== Tilemap & 14 Spaced NPCs ===== */
  var MAP_STR = [
    "777777777777777777777777",
    "7088800000AAA00000999007",
    "70BBB00000BGB00000BBB007",
    "70BDB00000BFB00000BDB007",
    "700300003333333000030007",
    "700333333000003333330027",
    "760300603000003060030227",
    "70030000300H003000030227",
    "709990003333333000EEE227",
    "70BBB0003000003000BBB007",
    "70BDB0003000003000BDB007",
    "700300003333333000030067",
    "7223333330AAA03333330447",
    "7222206030BGB03060004447",
    "722200003333333000004447",
    "777777777777777777777777",
  ];
  var CHAR_MAP = { "0":0,"1":1,"2":2,"3":3,"4":4,"5":5,"6":6,"7":7,"8":8,"9":9,"A":10,"B":11,"D":12,"H":13,"E":14,"F":15,"G":11 };
  var MAP_DATA = MAP_STR.map(function (row, y) {
    return row.split("").map(function (ch, x) {
      if (y === 2 && x === 11) return 11;
      if (y === 3 && x === 11) return 15;
      if (y === 13 && x === 11) return 12;
      return CHAR_MAP[ch] !== undefined ? CHAR_MAP[ch] : 0;
    });
  });
  var SOLID_TILES = [4, 5, 7, 8, 9, 10, 11, 13, 14];

  var NPC_DEFS = [
    { id: "daily",   name: "📅 每日關卡板", x: 9,  y: 5,  frame: 36, desc: "查看今日 3 項每日關卡任務與連續天數！", actionLabel: "📅 打開每日關卡", action: function () { callSafe("openDailyQuestsModal"); } },
    { id: "notes",   name: "📖 講義充能師", x: 13, y: 5,  frame: 35, desc: "第一關：完成今日魔法講義與翻卡，音樂自動切換為輕柔 Lo-Fi！", actionLabel: "📖 進入今日講義", action: function () { setBgmMode("focus"); callSafe("enterGameStage", "notes"); } },
    { id: "quiz",    name: "⚔️ 魔王考場官", x: 11, y: 6,  frame: 33, desc: "第二關：挑戰今日魔王考場，賺真實 XP、金幣與扭蛋券！", actionLabel: "⚔️ 進入魔王考場", action: function () { setBgmMode("focus"); callSafe("enterGameStage", "quiz"); } },
    { id: "drill",   name: "🎯 選科特訓師", x: 14, y: 7,  frame: 34, desc: "433 題不重複洗牌選科特訓！自由挑社會/自然/國語/數學/英語！", actionLabel: "🎯 開始 433 題選科特訓", action: function () { setBgmMode("focus"); callSafe("openDrill"); } },
    { id: "shop",    name: "🛒 商店抽卡師", x: 8,  y: 7,  frame: 22, desc: "用賺來的金幣與抽獎券抽獎兌換獎勵！", actionLabel: "🛒 打開商店／抽卡", action: function () { callSafe("openRewardModal", "shop"); } },
    { id: "armory",  name: "🎒 裝備稱號師", x: 8,  y: 9,  frame: 23, desc: "管理武器、防具、寵物、造型與 Lv.999 榮耀稱號！", actionLabel: "🎒 打開物品／裝備庫", action: function () { callSafe("openRewardModal", "armory"); } },
    { id: "account", name: "👤 帳號密碼官", x: 14, y: 9,  frame: 32, desc: "檢視目前登入帳號、PIN 密碼切換與 Firebase 雲端同步！", actionLabel: "👤 帳號登入／切換", action: function () { callSafe("openAccountModal", "login", false); } },
    { id: "nurse",   name: "💖 回復噴泉",   x: 11, y: 9,  frame: 37, desc: "村莊中央愛心噴泉！勇者精神補滿，隨時再去高草叢挑戰獨立戰鬥！", actionLabel: "⚔️ 立即遇怪開戰", action: function () { startBattle("mixed", 5, false); } },
    { id: "social",  name: "🌏 社會老師",   x: 3,  y: 4,  frame: 16, desc: "社會康軒單元 3～4（100 題）！要跟迷思史萊姆來一場獨立回合制對決嗎？", actionLabel: "⚔️ 對決社會迷思史萊姆", action: function () { startBattle("social", 5, false); } },
    { id: "science", name: "🔬 自然博士",   x: 19, y: 4,  frame: 17, desc: "自然南一單元 3～4（100 題）！挑戰結晶岩石怪賺真實 XP 與金幣！", actionLabel: "⚔️ 對決結晶岩石怪", action: function () { startBattle("science", 5, false); } },
    { id: "chinese", name: "📖 國語老師",   x: 3,  y: 11, frame: 18, desc: "國語南一第 7～12 課（81 題）！打敗錯字小幽靈賺真實 XP 與金幣！", actionLabel: "⚔️ 對決錯字小幽靈", action: function () { startBattle("chinese", 5, false); } },
    { id: "english", name: "🔤 英語老師",   x: 19, y: 11, frame: 20, desc: "英語 Super Fun 7（60 題）！擊敗亂拼小蝠，Let's fight!", actionLabel: "⚔️ 對決亂拼小蝠", action: function () { startBattle("english", 5, false); } },
    { id: "math",    name: "📐 數學老師",   x: 11, y: 14, frame: 19, desc: "數學翰林單元 5～8（92 題，無圓面積）！挑戰算式魔像！", actionLabel: "⚔️ 對決算式魔像", action: function () { startBattle("math", 5, false); } },
    { id: "gym",     name: "👑 魔王道館",   x: 11, y: 4,  frame: 21, desc: "獨立挑戰模式：20 題五科混合【暗黑大魔王】！不扣原考場分數，答對賺真實 XP 與金幣！", actionLabel: "👑 挑戰暗黑大魔王 (20題)", action: function () { startBattle("mixed", 20, true); } },
  ];

  function callSafe(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    if (typeof window[fn] === "function") {
      try { return window[fn].apply(window, args); } catch (e) { console.warn("[GBA-RPG]", fn, e); }
    }
    if (fn === "openDrill") window.location.href = "g6_subject_drill.html";
    return null;
  }

  /* ===== Real Account / Save Data Snapshot (NEVER resets Lv.1!) ===== */
  function readSnap() {
    var us = (typeof window.userState !== "undefined" && window.userState) ? window.userState : {};
    var g = (us && us.gamification) ? us.gamification : {};
    var meta = (typeof window.getCurrentUserMeta === "function") ? window.getCurrentUserMeta() : { username: "guest", displayName: "勇者" };
    var xp = Math.max(0, Number(g.xp) || 0);
    var li = (typeof window.getHeroLevelInfo === "function") ? window.getHeroLevelInfo(xp) : { cur: { lv: 1, title: "見習小書生" }, pct: 0 };
    var eq = g.ownedEquip ? Object.keys(g.ownedEquip).filter(function (k) { return g.ownedEquip[k]; }).length : 0;
    var pt = g.ownedPets ? Object.keys(g.ownedPets).filter(function (k) { return g.ownedPets[k]; }).length : 0;
    var of = g.ownedOutfits ? Object.keys(g.ownedOutfits).filter(function (k) { return g.ownedOutfits[k]; }).length : 0;
    var bg = g.badges ? Object.keys(g.badges).filter(function (k) { return g.badges[k]; }).length : 0;
    var authed = (typeof window.isAuthenticated === "function") ? window.isAuthenticated() : false;
    var qSt = null;
    try { if (typeof window.getDailyQuestStatus === "function") qSt = window.getDailyQuestStatus(); } catch (e) {}
    var dDone = (qSt && qSt.clozeReady ? 1 : 0) + (qSt && qSt.quizReady ? 1 : 0) + (qSt && qSt.allPrereqDone ? 1 : 0);
    var wk = (us && us.activeWeek) || "W11", ak = (us && us.activeKey) || "mon";
    var dm = { mon: "一", tue: "二", wed: "三", thu: "四", fri: "五", sat: "六", sun: "日", wknd: "週末" };
    return {
      authed: authed,
      displayName: (us && us.displayName) || meta.displayName || (authed ? window.getCurrentUsername() : "未登入"),
      lv: (li && li.cur && li.cur.lv) || 1,
      xp: xp,
      pct: Math.max(0, Math.min(100, Number(li && li.pct) || 0)),
      title: g.equippedTitle || (li && li.cur && li.cur.title) || "見習小書生",
      coins: Math.max(0, Number(g.coins) || 0),
      tickets: (Number(g.gachaTickets) || 0) + (Number(g.srGoldTickets) || 0),
      itemsTotal: eq + pt + of + bg,
      streak: Math.max(0, Number(g.streakDays) || Number(us.streak) || 0),
      dailyLabel: wk + " 週" + (dm[ak] || ak) + " " + dDone + "/3",
    };
  }

  /* ===== Award REAL XP & Coins (Independent Challenge Mode — never touches exam scores!) ===== */
  function grantRealBattleReward(dxp, dcoins) {
    try {
      if (typeof window.userState === "undefined" || !window.userState) return false;
      if (!window.userState.gamification) window.userState.gamification = {};
      var g = window.userState.gamification;
      g.xp = Math.max(0, (Number(g.xp) || 0) + (dxp || 0));
      g.coins = Math.max(0, (Number(g.coins) || 0) + (dcoins || 0));
      if (typeof window.saveProgressState === "function") window.saveProgressState(false);
      syncHud();
      return true;
    } catch (e) {
      console.warn("[GBA-RPG] reward save warn:", e);
      return false;
    }
  }

  /* ===== Lazy 433-Question Bank Loader ===== */
  var qBank = null;
  function loadQuestions() {
    if (qBank) return Promise.resolve(qBank);
    return fetch("assets/pixel_rpg/q433.json")
      .then(function (r) { return r.json(); })
      .then(function (arr) { qBank = arr; return arr; });
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pickDeck(all, subj, count) {
    var pool = subj === "mixed" ? all : all.filter(function (q) { return q.subject === subj; });
    var key = "g6gba_seen_" + subj;
    var seen = [];
    try { seen = JSON.parse(localStorage.getItem(key) || "[]"); } catch (e) {}
    var seenSet = new Set(seen);
    var fresh = pool.filter(function (q) { return !seenSet.has(q.id); });
    if (fresh.length < count) { seenSet = new Set(); fresh = pool; }
    var picked = shuffle(fresh).slice(0, Math.min(count, pool.length));
    picked.forEach(function (q) { seenSet.add(q.id); });
    try { localStorage.setItem(key, JSON.stringify(Array.from(seenSet))); } catch (e) {}
    return picked;
  }

  /* ===== Turn-Based Battle Engine (Dragon Quest / Pokemon GBA style) ===== */
  var MONS = {
    social:  { name: "迷思史萊姆", idx: 0 },
    science: { name: "結晶岩石怪", idx: 1 },
    chinese: { name: "錯字小幽靈", idx: 2 },
    math:    { name: "算式魔像",   idx: 3 },
    english: { name: "亂拼小蝠",   idx: 4 },
    mixed:   { name: "暗黑大魔王", idx: 5 },
  };
  var battle = null;
  var monsterImg = new Image();
  monsterImg.src = "assets/pixel_rpg/gba_monsters.png";

  function drawMonFrame(cvId, idx) {
    var cv = document.getElementById(cvId);
    if (!cv) return;
    var c = cv.getContext("2d");
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, 64, 64);
    if (monsterImg.complete && monsterImg.naturalWidth > 0) {
      c.drawImage(monsterImg, idx * 64, 0, 64, 64, 0, 0, 64, 64);
    } else {
      monsterImg.onload = function () { drawMonFrame(cvId, idx); };
    }
  }

  function startBattle(subj, count, isBoss) {
    closeDialog();
    setBgmMode("battle");
    loadQuestions().then(function (all) {
      var deck = pickDeck(all, subj, count || 5);
      var mon = isBoss ? MONS.mixed : (MONS[subj] || MONS.social);
      battle = {
        subj: subj, deck: deck, idx: 0, score: 0, heroHp: 100, heroMaxHp: 100,
        enemyHp: deck.length * 20, enemyMaxHp: deck.length * 20,
        xpEarned: 0, coinsEarned: 0, isBoss: !!isBoss, mon: mon, answered: false
      };
      var modal = document.getElementById("gbaBattleModal");
      if (!modal) return;
      document.getElementById("gbaBTitle").textContent = isBoss ? "👑 魔王道館・獨立挑戰（20題）" : "⚔️ 野生【" + mon.name + "】出現了！";
      document.getElementById("gbaBResult").style.display = "none";
      document.getElementById("gbaBQBox").style.display = "block";
      document.getElementById("gbaBOpts").style.display = "grid";
      drawMonFrame("gbaEnemyCv", mon.idx);
      drawMonFrame("gbaHeroCv", 6);
      modal.classList.add("show");
      renderBattleTurn();
    }).catch(function () {
      window.location.href = "g6_subject_drill.html";
    });
  }

  function syncBattleBars() {
    if (!battle) return;
    var snap = readSnap();
    document.getElementById("gbaEName").textContent = battle.mon.name;
    document.getElementById("gbaEProg").textContent = Math.min(battle.idx + 1, battle.deck.length) + "/" + battle.deck.length;
    var ep = Math.max(0, Math.round(battle.enemyHp / battle.enemyMaxHp * 100));
    document.getElementById("gbaEHp").style.width = ep + "%";
    document.getElementById("gbaHName").textContent = snap.displayName + " Lv." + snap.lv;
    document.getElementById("gbaHHpTxt").textContent = battle.heroHp + "/" + battle.heroMaxHp;
    document.getElementById("gbaHHp").style.width = Math.max(0, Math.round(battle.heroHp / battle.heroMaxHp * 100)) + "%";
  }

  function renderBattleTurn() {
    battle.answered = false;
    var q = battle.deck[battle.idx];
    syncBattleBars();
    document.getElementById("gbaBLog").textContent = "第 " + (battle.idx + 1) + "/" + battle.deck.length + " 回合！答對發動攻擊賺真實 XP 與金幣（不扣原考場分數）";
    document.getElementById("gbaBQ").innerHTML = "<span class='gba-unit-tag'>" + (q.unit || battle.subj) + "</span> " + q.q;
    document.getElementById("gbaBExp").style.display = "none";
    document.getElementById("gbaBNext").style.display = "none";
    var opts = shuffle(q.options.map(function (t, i) { return { t: t, ok: i === q.ans - 1 }; }));
    var box = document.getElementById("gbaBOpts");
    box.innerHTML = "";
    opts.forEach(function (o, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gba-opt";
      btn.dataset.ok = o.ok ? "1" : "0";
      btn.innerHTML = "①②③④"[i] + " " + o.t;
      btn.onclick = function () { answerBattle(btn, o, q); };
      box.appendChild(btn);
    });
  }

  function answerBattle(btn, opt, q) {
    if (!battle || battle.answered) return;
    battle.answered = true;
    document.querySelectorAll("#gbaBOpts .gba-opt").forEach(function (b) {
      b.disabled = true;
      if (b.dataset.ok === "1") b.classList.add("right");
    });
    var hs = document.getElementById("gbaHeroCv"), es = document.getElementById("gbaEnemyCv");
    if (opt.ok) {
      battle.score++;
      battle.enemyHp = Math.max(0, battle.enemyHp - 20);
      battle.xpEarned += 10; battle.coinsEarned += 15;
      grantRealBattleReward(10, 15);
      hs.classList.add("lunge"); es.classList.add("hit");
      setTimeout(function () { hs.classList.remove("lunge"); es.classList.remove("hit"); }, 220);
      document.getElementById("gbaBLog").textContent = "💥 效果拔群！勇者獲得 +10 XP、+15🪙（已同步原存檔）";
    } else {
      btn.classList.add("wrong");
      battle.heroHp = Math.max(0, battle.heroHp - 18);
      es.classList.add("lunge"); hs.classList.add("hit");
      setTimeout(function () { es.classList.remove("lunge"); hs.classList.remove("hit"); }, 220);
      document.getElementById("gbaBLog").textContent = "💢 被【" + battle.mon.name + "】反擊 -18 HP！（不影響原本考場分數）";
    }
    syncBattleBars();
    var exp = document.getElementById("gbaBExp");
    exp.innerHTML = (opt.ok ? "🎉 答對了！" : "💡 正確答案：<b>" + q.options[q.ans - 1] + "</b><br>") + (q.exp || "");
    exp.style.display = "block";
    var end = battle.heroHp <= 0 || battle.idx + 1 >= battle.deck.length;
    var nb = document.getElementById("gbaBNext");
    nb.textContent = end ? "🏆 查看戰鬥結算" : "下一回合 ➔";
    nb.style.display = "flex";
    nb.onclick = function () {
      if (end) finishBattle();
      else { battle.idx++; renderBattleTurn(); }
    };
  }

  function finishBattle() {
    var bonusXp = battle.score * 2;
    var bonusCoins = battle.isBoss ? 50 : 10;
    battle.xpEarned += bonusXp; battle.coinsEarned += bonusCoins;
    grantRealBattleReward(bonusXp, bonusCoins);
    document.getElementById("gbaBQBox").style.display = "none";
    document.getElementById("gbaBOpts").style.display = "none";
    document.getElementById("gbaBExp").style.display = "none";
    document.getElementById("gbaBNext").style.display = "none";
    var res = document.getElementById("gbaBResult");
    res.style.display = "block";
    res.innerHTML =
      "<div style='font-size:1.6rem;font-weight:900;color:#b45309'>🏆 " + (battle.heroHp <= 0 ? "勇者撤退回村！" : "戰鬥勝利！") + "</div>" +
      "<p style='font-weight:800;margin:8px 0'>答對 " + battle.score + " / " + battle.deck.length + " 題｜本場共賺取 <b>+" + battle.xpEarned + " XP</b>、<b>+" + battle.coinsEarned + "🪙</b>（已存檔至原帳號）</p>" +
      "<button type='button' class='gba-btn mint' style='padding:10px 22px' onclick='window.GbaRpgLobby.closeBattle()'>🏡 返回冒險村</button>";
  }

  function closeBattle() {
    var m = document.getElementById("gbaBattleModal");
    if (m) m.classList.remove("show");
    battle = null;
    setBgmMode("lobby");
    syncHud();
  }

  /* ===== Shell HTML & Crisp GBA Styles ===== */
  function injectStyles() {
    if (document.getElementById("gbaRpgStyles")) return;
    var st = document.createElement("style");
    st.id = "gbaRpgStyles";
    st.textContent =
      ".gba-root{max-width:980px;margin:0 auto;padding:8px 10px 28px;font-family:'PingFang TC','Microsoft JhengHei',sans-serif;color:#1f2937;}" +
      ".gba-root *,.gba-modal *{box-sizing:border-box;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}" +
      ".gba-hud{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;background:#fffdf6;border:3.5px solid #2b2438;border-radius:12px;padding:7px 11px;margin-bottom:8px;box-shadow:inset 0 0 0 2px #f1e3c4,0 4px 0 #7a9c72;}" +
      ".gba-hud-l,.gba-hud-r{display:flex;align-items:center;gap:5px;flex-wrap:wrap;}" +
      ".gba-lv{background:#ffd85c;border:2.5px solid #2b2438;border-radius:7px;padding:2px 8px;font-weight:900;font-size:.92rem;}" +
      ".gba-title{background:#fde7f0;border:2px solid #2b2438;border-radius:7px;padding:2px 7px;font-weight:800;font-size:.76rem;color:#9d2455;}" +
      ".gba-pill{display:inline-flex;align-items:center;gap:4px;background:#fff;border:2px solid #2b2438;border-radius:7px;padding:2px 7px;font-weight:900;font-size:.78rem;}" +
      ".gba-xpbar{width:54px;height:8px;background:#e5e7eb;border:1.5px solid #2b2438;border-radius:4px;overflow:hidden;display:inline-block;}" +
      ".gba-xpbar>i{display:block;height:100%;background:#f59e0b;width:0%;}" +
      ".gba-btn{border:2.5px solid #2b2438;border-radius:9px;padding:6px 10px;font-weight:900;font-size:.8rem;color:#1f2937;background:#ffd85c;box-shadow:0 3px 0 #c78a14;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;transition:transform .08s ease;}" +
      ".gba-btn:active{transform:scale(.94);}" +
      ".gba-btn.sky{background:#7dd3fc;box-shadow:0 3px 0 #1e88c9;}" +
      ".gba-btn.mint{background:#6ee7b7;box-shadow:0 3px 0 #1f9d73;}" +
      ".gba-btn.pink{background:#ff9bb8;box-shadow:0 3px 0 #cc4b76;}" +
      ".gba-btn.purple{background:#c4b5fd;box-shadow:0 3px 0 #7454d1;}" +
      ".gba-btn.white{background:#fff;box-shadow:0 3px 0 #cbd5e1;}" +
      ".gba-btn.muted{color:#94a3b8;background:#f1f5f9;box-shadow:0 3px 0 #cbd5e1;}" +
      ".gba-stage{position:relative;background:#2b2438;border:4.5px solid #2b2438;border-radius:14px;overflow:hidden;box-shadow:0 5px 0 #7a9c72;aspect-ratio:20/12;}" +
      "#gbaPhaserHost{width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#6cc05c;}" +
      "#gbaPhaserHost canvas{image-rendering:pixelated !important;image-rendering:crisp-edges !important;max-width:100%;max-height:100%;touch-action:none;}" +
      ".gba-zone{position:absolute;top:8px;left:8px;background:rgba(43,36,56,.9);color:#ffd85c;border:2px solid #fff;border-radius:7px;padding:3px 9px;font-weight:900;font-size:.78rem;pointer-events:none;z-index:5;}" +
      ".gba-tip{position:absolute;top:8px;right:8px;background:#fffdf6;border:2.5px solid #2b2438;border-radius:8px;padding:4px 10px;font-weight:900;font-size:.78rem;display:none;cursor:pointer;z-index:6;}" +
      ".gba-tip.show{display:block;}" +
      ".gba-dlg{position:absolute;left:10px;right:10px;bottom:10px;background:#fffdf6;border:3.5px solid #2b2438;border-radius:12px;padding:10px 12px;display:none;z-index:10;box-shadow:inset 0 0 0 2px #cbd5e1;}" +
      ".gba-dlg.show{display:block;}" +
      ".gba-dlg-hdr{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;}" +
      ".gba-dlg-name{background:#2b2438;color:#ffd85c;padding:2px 9px;border-radius:5px;font-weight:900;font-size:.82rem;}" +
      ".gba-dlg-txt{font-weight:800;font-size:.92rem;line-height:1.45;margin-bottom:8px;}" +
      ".gba-dlg-acts{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;}" +
      ".gba-ctrl{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:8px;background:#fffdf6;border:3.5px solid #2b2438;border-radius:12px;padding:8px 12px;box-shadow:inset 0 0 0 2px #f1e3c4,0 4px 0 #7a9c72;}" +
      ".gba-dpad{display:grid;grid-template-columns:44px 44px 44px;grid-template-rows:38px 38px 38px;gap:3px;}" +
      ".gba-dp{border:2.5px solid #2b2438;border-radius:7px;background:#374151;color:#fff;font-size:1rem;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;touch-action:none;}" +
      ".gba-dp.c{background:#1f2937;border-radius:50%;pointer-events:none;}" +
      ".gba-qgrid{flex:1;min-width:220px;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;}" +
      ".gba-ab{display:flex;align-items:center;gap:10px;}" +
      ".gba-ab-btn{width:54px;height:54px;border-radius:50%;border:3.5px solid #2b2438;font-size:1.1rem;font-weight:900;color:#fff;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;}" +
      ".gba-ab-btn small{font-size:.58rem;margin-top:2px;}" +
      ".gba-ab-btn.a{background:#ef4444;box-shadow:0 3px 0 #991b1b;}" +
      ".gba-ab-btn.b{background:#f59e0b;color:#1f2937;box-shadow:0 3px 0 #b45309;margin-top:12px;}" +
      /* GBA Turn-Based Battle Modal */
      ".gba-modal{position:fixed;inset:0;background:rgba(30,24,42,.74);z-index:99990;display:none;align-items:center;justify-content:center;padding:10px;overflow-y:auto;}" +
      ".gba-modal.show{display:flex;}" +
      ".gba-card{width:min(760px,96vw);max-height:92vh;overflow-y:auto;background:#fffdf6;border:4px solid #2b2438;border-radius:14px;padding:14px 16px;box-shadow:inset 0 0 0 3px #f1e3c4;}" +
      ".gba-arena{position:relative;height:185px;border:3.5px solid #2b2438;border-radius:12px;background:linear-gradient(180deg,#87d6fb 0%,#d7f5a8 62%,#76c968 100%);overflow:hidden;margin:10px 0;}" +
      ".gba-plat{position:absolute;border-radius:50%;background:rgba(66,142,60,.45);border:2px solid rgba(46,102,42,.4);}" +
      ".gba-plat.e{width:140px;height:36px;top:86px;right:20px;}" +
      ".gba-plat.h{width:150px;height:38px;bottom:8px;left:18px;}" +
      ".gba-ehud,.gba-hhud{position:absolute;background:#fffdf6;border:3px solid #2b2438;border-radius:9px;padding:5px 10px;min-width:195px;}" +
      ".gba-ehud{top:10px;left:10px;}.gba-hhud{bottom:10px;right:10px;}" +
      ".gba-nrow{display:flex;justify-content:space-between;font-weight:900;font-size:.84rem;gap:8px;}" +
      ".gba-hpbar{height:10px;background:#e5e7eb;border:2px solid #2b2438;border-radius:4px;overflow:hidden;margin-top:4px;}" +
      ".gba-hpbar>i{display:block;height:100%;background:#22c55e;width:100%;transition:width .22s ease;}" +
      ".gba-spr{position:absolute;width:104px;height:104px;image-rendering:pixelated;transition:transform .16s ease,opacity .16s ease;}" +
      ".gba-spr.e{top:10px;right:36px;}.gba-spr.h{bottom:10px;left:40px;}" +
      ".gba-spr.hit{transform:translateX(10px);opacity:.4;}" +
      ".gba-spr.lunge{transform:translate(22px,-8px) scale(1.08);}" +
      ".gba-log{background:#2b2438;color:#ffd85c;border-radius:8px;padding:7px 12px;font-weight:900;font-size:.86rem;margin-bottom:8px;}" +
      ".gba-q{font-size:1.02rem;font-weight:900;line-height:1.5;margin:6px 0 8px;}" +
      ".gba-unit-tag{background:#e0f2fe;color:#0369a1;padding:1px 7px;border-radius:5px;font-size:.78rem;}" +
      ".gba-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;}" +
      ".gba-opt{text-align:left;border:3px solid #2b2438;background:#fff;border-radius:10px;padding:10px 12px;font-size:.92rem;font-weight:800;cursor:pointer;box-shadow:0 3px 0 #cbd5e1;}" +
      ".gba-opt.right{background:#dcfce7;border-color:#15803d;}.gba-opt.wrong{background:#ffe4e6;border-color:#be123c;}" +
      ".gba-exp{display:none;background:#fffbeb;border:2.5px solid #d97706;border-radius:8px;padding:9px 11px;margin-top:8px;font-size:.86rem;font-weight:700;line-height:1.5;}" +
      "@media (max-width:700px){.gba-qgrid{grid-template-columns:repeat(2,1fr);}.gba-opts{grid-template-columns:1fr;}}";
    document.head.appendChild(st);
  }

  function buildShellHTML() {
    return (
      '<div id="gbaRpgRoot" class="gba-root">' +
        '<header class="gba-hud">' +
          '<div class="gba-hud-l">' +
            '<button type="button" class="gba-pill" id="gbaAccBtn" style="cursor:pointer;background:#e0f2fe">👤 <b id="gbaName">讀取中</b></button>' +
            '<span class="gba-lv" id="gbaLv">Lv.1</span>' +
            '<span class="gba-title" id="gbaTitle">見習小書生</span>' +
            '<span class="gba-pill">⭐ <span class="gba-xpbar"><i id="gbaXpFill"></i></span> <b id="gbaXp">0</b></span>' +
            '<span class="gba-pill">🪙 <b id="gbaCoins">0</b></span>' +
            '<span class="gba-pill">🎫 <b id="gbaTk">0</b></span>' +
            '<span class="gba-pill">🎒 <b id="gbaItems">0</b></span>' +
            '<span class="gba-pill">🔥 <b id="gbaStreak">0</b>天</span>' +
          '</div>' +
          '<div class="gba-hud-r">' +
            '<button type="button" class="gba-btn sky" id="gbaBgmBtn">🎵 <span id="gbaBgmTxt">Brookhaven</span></button>' +
            '<button type="button" class="gba-btn white" id="gbaNextBgmBtn">⏭ 換曲</button>' +
            '<button type="button" class="gba-btn pink" id="gbaWildBtn">⚔️ 遇怪挑戰</button>' +
          '</div>' +
        '</header>' +
        '<main class="gba-stage">' +
          '<div id="gbaPhaserHost"></div>' +
          '<div class="gba-zone" id="gbaZone">🏡 新甲勇者村</div>' +
          '<button type="button" class="gba-tip" id="gbaTip">💬 按 [A] 對話</button>' +
          '<div class="gba-dlg" id="gbaDlg">' +
            '<div class="gba-dlg-hdr"><span class="gba-dlg-name" id="gbaDlgName">NPC</span><button type="button" class="gba-btn white" id="gbaDlgClose" style="padding:2px 8px">✕</button></div>' +
            '<div class="gba-dlg-txt" id="gbaDlgTxt"></div>' +
            '<div class="gba-dlg-acts" id="gbaDlgActs"></div>' +
          '</div>' +
        '</main>' +
        '<section class="gba-ctrl">' +
          '<div class="gba-dpad">' +
            '<div></div><button type="button" class="gba-dp" data-dir="up">▲</button><div></div>' +
            '<button type="button" class="gba-dp" data-dir="left">◀</button><div class="gba-dp c"></div><button type="button" class="gba-dp" data-dir="right">▶</button>' +
            '<div></div><button type="button" class="gba-dp" data-dir="down">▼</button><div></div>' +
          '</div>' +
          '<div class="gba-qgrid">' +
            '<button type="button" class="gba-btn mint" onclick="openDailyQuestsModal()">📅 <span id="gbaDailyLbl">每日關卡</span></button>' +
            '<button type="button" class="gba-btn sky" onclick="window.GbaRpgLobby.setBgmMode(\'focus\');enterGameStage(\'notes\')">📖 今日講義</button>' +
            '<button type="button" class="gba-btn" onclick="window.GbaRpgLobby.setBgmMode(\'focus\');enterGameStage(\'quiz\')">⚔️ 魔王考場</button>' +
            '<button type="button" class="gba-btn pink" onclick="window.GbaRpgLobby.setBgmMode(\'focus\');location.href=\'g6_subject_drill.html\'">🎯 選科433題</button>' +
            '<button type="button" class="gba-btn purple" onclick="openRewardModal(\'armory\')">🎒 物品裝備</button>' +
            '<button type="button" class="gba-btn" onclick="openRewardModal(\'shop\')">🛒 抽卡商店</button>' +
            '<button type="button" class="gba-btn white" onclick="openAccountModal(\'login\',false)">👤 帳號密碼</button>' +
            '<button type="button" class="gba-btn white" onclick="window.GbaRpgLobby.startBattle(\'mixed\',20,true)">👑 挑戰魔王</button>' +
          '</div>' +
          '<div class="gba-ab">' +
            '<button type="button" class="gba-ab-btn b" id="gbaBtnB">B<small>關卡</small></button>' +
            '<button type="button" class="gba-ab-btn a" id="gbaBtnA">A<small>對話</small></button>' +
          '</div>' +
        '</section>' +
      '</div>' +
      '<div class="gba-modal" id="gbaBattleModal">' +
        '<div class="gba-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
            '<h2 id="gbaBTitle" style="margin:0;font-size:1.08rem">⚔️ 遇怪戰鬥</h2>' +
            '<button type="button" class="gba-btn white" onclick="window.GbaRpgLobby.closeBattle()">🏃 逃跑回村</button>' +
          '</div>' +
          '<div class="gba-arena">' +
            '<div class="gba-plat e"></div><div class="gba-plat h"></div>' +
            '<div class="gba-ehud"><div class="gba-nrow"><span id="gbaEName">迷思史萊姆</span><span id="gbaEProg">1/5</span></div><div class="gba-hpbar"><i id="gbaEHp"></i></div></div>' +
            '<canvas class="gba-spr e" id="gbaEnemyCv" width="64" height="64"></canvas>' +
            '<canvas class="gba-spr h" id="gbaHeroCv" width="64" height="64"></canvas>' +
            '<div class="gba-hhud"><div class="gba-nrow"><span id="gbaHName">勇者</span><span id="gbaHHpTxt">100/100</span></div><div class="gba-hpbar"><i id="gbaHHp"></i></div></div>' +
          '</div>' +
          '<div class="gba-log" id="gbaBLog"></div>' +
          '<div id="gbaBQBox"><div class="gba-q" id="gbaBQ"></div></div>' +
          '<div class="gba-opts" id="gbaBOpts"></div>' +
          '<div class="gba-exp" id="gbaBExp"></div>' +
          '<button type="button" class="gba-btn sky" id="gbaBNext" style="display:none;width:100%;padding:11px;margin-top:10px;font-size:1rem">下一回合 ➔</button>' +
          '<div id="gbaBResult" style="display:none;text-align:center;margin-top:10px"></div>' +
        '</div>' +
      '</div>'
    );
  }

  var game = null, sceneRef = null, activeDlg = null, vDir = { up: false, down: false, left: false, right: false };
  var grassSteps = 0, lastTx = -1, lastTy = -1;

  function syncHud() {
    var s = readSnap();
    var set = function (id, txt) { var el = document.getElementById(id); if (el) el.textContent = txt; };
    set("gbaName", s.displayName);
    set("gbaLv", "Lv." + s.lv + (s.lv >= 999 ? " MAX" : ""));
    set("gbaTitle", s.title);
    set("gbaXp", s.xp.toLocaleString());
    set("gbaCoins", s.coins.toLocaleString());
    set("gbaTk", s.tickets);
    set("gbaItems", s.itemsTotal);
    set("gbaStreak", s.streak);
    set("gbaDailyLbl", s.dailyLabel);
    var fill = document.getElementById("gbaXpFill");
    if (fill) fill.style.width = s.pct + "%";
    syncBgmUi();
    return s;
  }

  function openDialog(npc) {
    activeDlg = npc;
    var dlg = document.getElementById("gbaDlg"); if (!dlg) return;
    document.getElementById("gbaDlgName").textContent = npc.name;
    document.getElementById("gbaDlgTxt").textContent = npc.desc;
    var acts = document.getElementById("gbaDlgActs"); acts.innerHTML = "";
    var b1 = document.createElement("button"); b1.type = "button"; b1.className = "gba-btn mint"; b1.textContent = npc.actionLabel;
    b1.onclick = function () { closeDialog(); npc.action(); };
    var b2 = document.createElement("button"); b2.type = "button"; b2.className = "gba-btn white"; b2.textContent = "稍後再來";
    b2.onclick = closeDialog;
    acts.appendChild(b1); acts.appendChild(b2);
    dlg.classList.add("show");
  }
  function closeDialog() {
    activeDlg = null;
    var dlg = document.getElementById("gbaDlg"); if (dlg) dlg.classList.remove("show");
  }
  function zoneOf(tx, ty) {
    if (ty <= 4 && tx >= 9 && tx <= 13) return "👑 期末魔王道館";
    if (tx <= 6 && ty <= 6) return "🌏 社會地球村";
    if (tx >= 17 && ty <= 6) return "🔬 自然實驗室";
    if (tx <= 6 && ty >= 8 && ty <= 12) return "📖 國語書本屋";
    if (tx >= 17 && ty >= 8 && ty <= 12) return "🔤 英語字母屋";
    if (ty >= 12 && tx >= 9 && tx <= 13) return "📐 數學幾何屋";
    if (MAP_DATA[ty] && MAP_DATA[ty][tx] === 2) return "🌿 高草叢（隨機遇怪區）";
    return "🏡 新甲勇者村";
  }

  function createGame(host) {
    if (typeof window.Phaser === "undefined") return null;
    return new Phaser.Game({
      type: Phaser.CANVAS, parent: host, width: VIEW_W, height: VIEW_H,
      backgroundColor: "#6cc05c", pixelArt: true, antialias: false, roundPixels: true,
      physics: { default: "arcade", arcade: { debug: false } },
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: {
        preload: function () {
          this.load.spritesheet("gba32", "assets/pixel_rpg/gba_rpg_sheet.png", { frameWidth: TILE, frameHeight: TILE });
        },
        create: function () {
          sceneRef = this;
          var map = this.make.tilemap({ data: MAP_DATA, tileWidth: TILE, tileHeight: TILE });
          var ts = map.addTilesetImage("gba32", "gba32", TILE, TILE, 0, 0);
          var layer = map.createLayer(0, ts, 0, 0);
          layer.setCollision(SOLID_TILES);
          if (!this.anims.exists("w-down")) {
            this.anims.create({ key: "w-down",  frames: [{ key: "gba32", frame: 16 }, { key: "gba32", frame: 17 }], frameRate: 7, repeat: -1 });
            this.anims.create({ key: "w-up",    frames: [{ key: "gba32", frame: 18 }, { key: "gba32", frame: 19 }], frameRate: 7, repeat: -1 });
            this.anims.create({ key: "w-left",  frames: [{ key: "gba32", frame: 20 }, { key: "gba32", frame: 21 }], frameRate: 7, repeat: -1 });
            this.anims.create({ key: "w-right", frames: [{ key: "gba32", frame: 22 }, { key: "gba32", frame: 23 }], frameRate: 7, repeat: -1 });
          }
          NPC_DEFS.forEach(function (n) {
            var px = n.x * TILE + 16, py = n.y * TILE + 16;
            if (n.id !== "gym") {
              var sp = this.add.sprite(px, py, "gba32", n.frame).setInteractive({ useHandCursor: true });
              sp.on("pointerdown", function () { openDialog(n); });
            } else {
              this.add.zone(px, py, TILE, TILE).setInteractive({ useHandCursor: true }).on("pointerdown", function () { openDialog(n); });
            }
            this.add.text(px, py - 21, n.name, {
              fontFamily: "'PingFang TC','Microsoft JhengHei',sans-serif", fontSize: "10px", fontStyle: "bold",
              color: n.id === "gym" ? "#ffd85c" : "#ffffff", backgroundColor: "rgba(43,36,56,0.9)", padding: { x: 4, y: 1 }
            }).setOrigin(0.5);
          }, this);
          var hero = this.physics.add.sprite(11 * TILE + 16, 8 * TILE + 16, "gba32", 16);
          hero.body.setSize(20, 18); hero.body.setOffset(6, 12); hero.setCollideWorldBounds(true);
          this.physics.world.setBounds(0, 0, MAP_W * TILE, MAP_H * TILE);
          this.physics.add.collider(hero, layer);
          this.hero = hero;
          this.cameras.main.setBounds(0, 0, MAP_W * TILE, MAP_H * TILE);
          this.cameras.main.startFollow(hero, true, 0.16, 0.16);
          this.cameras.main.roundPixels = true;
          this.cursors = this.input.keyboard.createCursorKeys();
          this.wasd = this.input.keyboard.addKeys("W,A,S,D,E,SPACE,ENTER");
          this.nearby = null;
        },
        update: function () {
          if (!this.hero) return;
          var locked = !!activeDlg || !!battle ||
            document.querySelector(".modal-overlay[style*='flex'],#accountModal[style*='flex'],#rewardModal[style*='flex']");
          var vx = 0, vy = 0, spd = 140;
          if (!locked) {
            if (this.cursors.left.isDown || this.wasd.A.isDown || vDir.left) vx = -spd;
            else if (this.cursors.right.isDown || this.wasd.D.isDown || vDir.right) vx = spd;
            if (this.cursors.up.isDown || this.wasd.W.isDown || vDir.up) vy = -spd;
            else if (this.cursors.down.isDown || this.wasd.S.isDown || vDir.down) vy = spd;
          }
          if (vx && vy) { vx *= 0.707; vy *= 0.707; }
          this.hero.setVelocity(vx, vy);
          if (Math.abs(vx) > Math.abs(vy)) this.hero.anims.play(vx < 0 ? "w-left" : "w-right", true);
          else if (vy !== 0) this.hero.anims.play(vy < 0 ? "w-up" : "w-down", true);
          else this.hero.anims.stop();

          var tx = Math.floor(this.hero.x / TILE), ty = Math.floor(this.hero.y / TILE);
          if (tx !== lastTx || ty !== lastTy) {
            lastTx = tx; lastTy = ty;
            var z = document.getElementById("gbaZone"); if (z) z.textContent = zoneOf(tx, ty);
            if (MAP_DATA[ty] && MAP_DATA[ty][tx] === 2 && !locked) {
              grassSteps++;
              if (grassSteps >= 3 && Math.random() < 0.55) {
                grassSteps = 0;
                var subjs = ["social", "science", "chinese", "math", "english"];
                startBattle(subjs[Math.floor(Math.random() * subjs.length)], 5, false);
              }
            } else grassSteps = 0;
          }
          var best = null, bd = 54, hx = this.hero.x, hy = this.hero.y;
          NPC_DEFS.forEach(function (n) {
            var d = Math.hypot(n.x * TILE + 16 - hx, n.y * TILE + 16 - hy);
            if (d < bd) { bd = d; best = n; }
          });
          this.nearby = best;
          var tip = document.getElementById("gbaTip");
          if (tip) {
            if (best && !activeDlg && !battle) { tip.textContent = "💬 按 [A] " + best.name; tip.classList.add("show"); }
            else tip.classList.remove("show");
          }
          if (!locked && (Phaser.Input.Keyboard.JustDown(this.wasd.E) || Phaser.Input.Keyboard.JustDown(this.wasd.SPACE) || Phaser.Input.Keyboard.JustDown(this.wasd.ENTER))) {
            if (best) openDialog(best);
          }
        }
      }
    });
  }

  function wire() {
    var root = document.getElementById("gbaRpgRoot"); if (!root) return;
    root.querySelectorAll(".gba-dp[data-dir]").forEach(function (b) {
      var d = b.getAttribute("data-dir");
      b.addEventListener("pointerdown", function (e) { e.preventDefault(); vDir[d] = true; });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { b.addEventListener(ev, function () { vDir[d] = false; }); });
    });
    document.getElementById("gbaBtnA").onclick = function () {
      if (activeDlg) { var f = document.querySelector("#gbaDlgActs button"); if (f) f.click(); }
      else if (sceneRef && sceneRef.nearby) openDialog(sceneRef.nearby);
    };
    document.getElementById("gbaBtnB").onclick = function () { if (activeDlg) closeDialog(); else callSafe("openDailyQuestsModal"); };
    document.getElementById("gbaTip").onclick = function () { if (sceneRef && sceneRef.nearby) openDialog(sceneRef.nearby); };
    document.getElementById("gbaDlgClose").onclick = closeDialog;
    document.getElementById("gbaAccBtn").onclick = function () { callSafe("openAccountModal", "login", false); };
    document.getElementById("gbaBgmBtn").onclick = toggleMute;
    document.getElementById("gbaNextBgmBtn").onclick = nextTrack;
    document.getElementById("gbaWildBtn").onclick = function () {
      var subjs = ["social", "science", "chinese", "math", "english"];
      startBattle(subjs[Math.floor(Math.random() * subjs.length)], 5, false);
    };
  }

  function mount(el) {
    var box = el || document.getElementById("gameLobbyScreen"); if (!box) return;
    injectStyles();
    if (!document.getElementById("gbaRpgRoot")) { box.innerHTML = buildShellHTML(); wire(); }
    var host = document.getElementById("gbaPhaserHost");
    if (host && (!game || !host.querySelector("canvas"))) { game = createGame(host); }
    setBgmMode("lobby");
    syncHud();
  }

  window.GbaRpgLobby = {
    mount: mount, syncHud: syncHud, setBgmMode: setBgmMode, toggleMute: toggleMute, nextTrack: nextTrack,
    startBattle: startBattle, closeBattle: closeBattle,
    getState: function () {
      return {
        engine: "Phaser " + (window.Phaser ? window.Phaser.VERSION : "missing"),
        style: "Dragon Quest / Pokemon GBA 2D RPG",
        bgmMode: bgmMode, bgmTrack: curBgm().id, inBattle: !!battle,
        player: readSnap()
      };
    }
  };
  window.syncGbaRpgHud = syncHud;
})();
