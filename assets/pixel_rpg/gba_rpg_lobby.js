/* ============================================================================
 * gba_rpg_lobby.js (HD-2D Deluxe Commercial Edition — DQ11 / Octopath Traveler)
 * - 14 HD-2D WebP assets (954 KB total!): village_map, battle_bg, bg_social,
 *   hero_battle, 6 monsters, 4 NPC half-body portraits
 * - Large NPC Portrait Dialog Box + breathing '!' quest indicators
 * - Subject-themed Battle Arenas + Golden Slash Arc VFX + Floating Damage/XP
 * - Ornate Circular Medallion Bottom Dock + Monster Bestiary (怪物圖鑑)
 * - 3-Mode Smart BGM: Lobby (Roblox chill) / Battle (Boss RPG) / Focus (Lo-Fi)
 * - 100% bound to REAL userState, Firebase RTDB sync, Login/PIN, Lv.999 & Items!
 * ============================================================================ */
(function () {
  "use strict";
  if (window.__gbaRpgLobbyLoaded) return;
  window.__gbaRpgLobbyLoaded = true;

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
    var b = document.getElementById("hdBgmBtn"), t = document.getElementById("hdBgmTxt");
    if (!b || !t) return;
    if (bgmMuted) { b.classList.add("muted"); t.textContent = "音樂關"; }
    else { b.classList.remove("muted"); t.textContent = curBgm().label; }
  }
  function applyBgm(force) {
    if (!bgmEl) { bgmEl = new Audio(); bgmEl.loop = true; bgmEl.volume = 0.3; bgmEl.preload = "none"; }
    var tr = curBgm();
    if (bgmEl.getAttribute("data-src") !== tr.src) { bgmEl.src = tr.src; bgmEl.setAttribute("data-src", tr.src); }
    bgmEl.muted = bgmMuted;
    syncBgmUi();
    if (bgmMuted) { try { bgmEl.pause(); } catch (e) {} return; }
    if (bgmUnlocked || force) { var p = bgmEl.play(); if (p && p.catch) p.catch(function () {}); }
  }
  function setBgmMode(m) {
    if (m !== "lobby" && m !== "battle" && m !== "focus") m = "lobby";
    if (bgmMode === m) return;
    bgmMode = m; applyBgm(false);
  }
  function toggleMute() {
    bgmUnlocked = true; bgmMuted = !bgmMuted;
    try { localStorage.setItem("g6_gba_bgm_muted", bgmMuted ? "1" : "0"); } catch (e) {}
    applyBgm(!bgmMuted);
  }
  function nextTrack() {
    bgmUnlocked = true; bgmMuted = false;
    try { localStorage.setItem("g6_gba_bgm_muted", "0"); } catch (e) {}
    bgmMode = "lobby"; bgmIdx = (bgmIdx + 1) % BGM_LOBBY.length; applyBgm(true);
  }
  document.addEventListener("pointerdown", function () { if (!bgmUnlocked) { bgmUnlocked = true; if (!bgmMuted) applyBgm(true); } }, { once: true, passive: true });
  document.addEventListener("keydown", function () { if (!bgmUnlocked) { bgmUnlocked = true; if (!bgmMuted) applyBgm(true); } }, { once: true, passive: true });

  function callSafe(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    if (typeof window[fn] === "function") {
      try { return window[fn].apply(window, args); } catch (e) { console.warn("[HD2D]", fn, e); }
    }
    if (fn === "openDrill") window.location.href = "g6_subject_drill.html";
    return null;
  }

  /* ===== Bestiary Persistence ===== */
  function loadBestiary() {
    try { return JSON.parse(localStorage.getItem("g6hd2d_bestiary") || "{}"); } catch (e) { return {}; }
  }
  function recordDefeat(subj) {
    var b = loadBestiary();
    b[subj] = (Number(b[subj]) || 0) + 1;
    try { localStorage.setItem("g6hd2d_bestiary", JSON.stringify(b)); } catch (e) {}
  }

  /* ===== Real Account / Save Data Snapshot ===== */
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
    } catch (e) { return false; }
  }

  /* ===== Map Landmarks with NPC Half-Body Portraits & Quest Exclamation Badges ===== */
  var LANDMARKS = [
    { id: "boss",    x: 50, y: 17, cls: "gold",  quest: true,  portrait: "assets/hd2d/mon_boss.webp",    icon: "👑", label: "魔王道館", sub: "20題Boss", desc: "前方就是黃金王城【期末大考魔王道館】！挑戰獨立 20 題五科混合【暗黑龍王】，不扣原考場分數，贏取真實 XP 與金幣！", actLabel: "👑 挑戰暗黑龍王 (20題)", act: function () { startBattle("mixed", 20, true); } },
    { id: "social",  x: 24, y: 31, cls: "red",   quest: false, portrait: "assets/hd2d/npc_social.webp",  icon: "🌏", label: "社會地球村", sub: "100題", desc: "歡迎來到陽光港口【社會地球村】（康軒單元 3～4，100 題）！準備好和我前往海岸石橋對決水晶史萊姆了嗎？", actLabel: "⚔️ 前往海岸石橋對決", act: function () { startBattle("social", 5, false); } },
    { id: "science", x: 74, y: 31, cls: "blue",  quest: false, portrait: "assets/hd2d/npc_science.webp", icon: "🔬", label: "自然實驗室", sub: "100題", desc: "你好！我是【自然實驗室】博士（南一單元 3～4，100 題）！跟我去翡翠森林挑戰苔岩魔像賺真實 XP 吧！", actLabel: "⚔️ 對決苔岩翡翠魔像", act: function () { startBattle("science", 5, false); } },
    { id: "daily",   x: 50, y: 47, cls: "amber", quest: true,  portrait: "assets/hd2d/hero_battle.webp", icon: "📅", label: "每日關卡", sub: "中央廣場", desc: "陽光噴泉中央廣場！查看今日 3 項每日關卡任務與連續挑戰獎勵。", actLabel: "📅 打開每日關卡", act: function () { callSafe("openDailyQuestsModal"); } },
    { id: "notes",   x: 34, y: 51, cls: "sky",   quest: true,  portrait: "assets/hd2d/npc_chinese.webp", icon: "📖", label: "魔法講義", sub: "第一關", desc: "進入今日動畫講義與重點翻卡，背景音樂將自動切換為輕柔 Lo-Fi！", actLabel: "📖 進入今日講義", act: function () { setBgmMode("focus"); callSafe("enterGameStage", "notes"); } },
    { id: "quiz",    x: 66, y: 51, cls: "rose",  quest: false, portrait: "assets/hd2d/hero_battle.webp", icon: "⚔️", label: "魔王考場", sub: "第二關", desc: "進入今日正式魔王考場，完成今日挑戰賺取真實 XP、金幣與扭蛋券！", actLabel: "⚔️ 進入魔王考場", act: function () { setBgmMode("focus"); callSafe("enterGameStage", "quiz"); } },
    { id: "chinese", x: 21, y: 66, cls: "green", quest: false, portrait: "assets/hd2d/npc_chinese.webp", icon: "📖", label: "國語書本屋", sub: "81題", desc: "歡迎蒞臨【國語書本屋】（南一第 7～12 課，81 題）！來暖金書院與提燈書靈切磋吧！", actLabel: "⚔️ 對決提燈書靈", act: function () { startBattle("chinese", 5, false); } },
    { id: "english", x: 80, y: 66, cls: "teal",  quest: false, portrait: "assets/hd2d/npc_english.webp", icon: "🔤", label: "英語字母屋", sub: "60題", desc: "Hello, brave hero! Welcome to English Cottage (Super Fun 7, 60 Qs)! Let's battle the Arcane Bat!", actLabel: "⚔️ 對決星芒奧術蝠", act: function () { startBattle("english", 5, false); } },
    { id: "math",    x: 50, y: 84, cls: "gold",  quest: false, portrait: "assets/hd2d/mon_math.webp",    icon: "📐", label: "數學幾何殿", sub: "92題", desc: "金頂學院【數學幾何殿】（翰林單元 5～8，無圓面積，92 題）！挑戰黃金齒輪魔像！", actLabel: "⚔️ 對決黃金齒輪魔像", act: function () { startBattle("math", 5, false); } },
    { id: "wild",    x: 91, y: 42, cls: "wild",  quest: false, portrait: "assets/hd2d/mon_slime.webp",   icon: "🌿", label: "草叢遇怪", sub: "隨機", desc: "東側陽光草地！走進這裡會隨機遇見各科魔物，贏得真實 XP 與金幣！", actLabel: "⚔️ 立即隨機遇怪", act: function () { var s = ["social","science","chinese","math","english"]; startBattle(s[Math.floor(Math.random()*s.length)], 5, false); } },
  ];

  /* ===== Lazy 433-Question Bank ===== */
  var qBank = null;
  function loadQuestions() {
    if (qBank) return Promise.resolve(qBank);
    return fetch("assets/pixel_rpg/q433.json").then(function (r) { return r.json(); }).then(function (a) { qBank = a; return a; });
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function pickDeck(all, subj, count) {
    var pool = subj === "mixed" ? all : all.filter(function (q) { return q.subject === subj; });
    var key = "g6hd2d_seen_" + subj;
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

  /* ===== Subject-Themed Arenas & Monster Roster ===== */
  var MONS = {
    social:  { key: "social",  name: "水晶史萊姆",   img: "assets/hd2d/mon_slime.webp", bg: "assets/hd2d/bg_social.webp", tint: "none", zone: "海岸石橋港口" },
    science: { key: "science", name: "苔岩翡翠魔像", img: "assets/hd2d/mon_rock.webp",  bg: "assets/hd2d/battle_bg.webp", tint: "rgba(16,185,129,0.18)", zone: "翡翠森林實驗場" },
    chinese: { key: "chinese", name: "提燈書靈幽幽", img: "assets/hd2d/mon_ghost.webp", bg: "assets/hd2d/battle_bg.webp", tint: "rgba(245,158,11,0.20)", zone: "暖金落葉書院" },
    math:    { key: "math",    name: "黃金齒輪魔像", img: "assets/hd2d/mon_math.webp",  bg: "assets/hd2d/battle_bg.webp", tint: "rgba(30,58,138,0.28)", zone: "星夜鐘錶天文台" },
    english: { key: "english", name: "星芒奧術蝠",   img: "assets/hd2d/mon_bat.webp",   bg: "assets/hd2d/bg_social.webp", tint: "rgba(14,165,233,0.18)", zone: "海風鐘樓廣場" },
    mixed:   { key: "mixed",   name: "暗黑水晶龍王", img: "assets/hd2d/mon_boss.webp",  bg: "assets/hd2d/battle_bg.webp", tint: "none", zone: "黃金王城競技場" },
  };
  var battle = null;

  function triggerFx(kind, txt) {
    var arena = document.getElementById("hdArena");
    if (!arena) return;
    if (kind === "slash") {
      var arc = document.getElementById("hdSlashArc");
      if (arc) { arc.classList.remove("go"); void arc.offsetWidth; arc.classList.add("go"); }
      arena.classList.remove("shake"); void arena.offsetWidth; arena.classList.add("shake");
    } else if (kind === "hurt") {
      var fl = document.getElementById("hdHurtFlash");
      if (fl) { fl.classList.remove("go"); void fl.offsetWidth; fl.classList.add("go"); }
      arena.classList.remove("shake"); void arena.offsetWidth; arena.classList.add("shake");
    }
    if (txt) {
      var pop = document.createElement("div");
      pop.className = "hd-float-txt " + (kind === "hurt" ? "dmg-hero" : "dmg-enemy");
      pop.textContent = txt;
      arena.appendChild(pop);
      setTimeout(function () { pop.remove(); }, 950);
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
      var modal = document.getElementById("hdBattleModal");
      if (!modal) return;
      document.getElementById("hdBTitle").textContent = (isBoss ? "👑 王城決戰・" : "⚔️ " + mon.zone + "・") + mon.name;
      document.getElementById("hdArenaBg").src = mon.bg;
      document.getElementById("hdArenaTint").style.background = mon.tint === "none" ? "transparent" : mon.tint;
      document.getElementById("hdEnemyImg").src = mon.img;
      document.getElementById("hdVictoryBeam").classList.remove("on");
      document.getElementById("hdBResult").style.display = "none";
      document.getElementById("hdBQBox").style.display = "block";
      document.getElementById("hdBOpts").style.display = "grid";
      modal.classList.add("show");
      renderTurn();
    }).catch(function () { window.location.href = "g6_subject_drill.html"; });
  }

  function syncBattleBars() {
    if (!battle) return;
    var s = readSnap();
    document.getElementById("hdEName").textContent = battle.mon.name;
    document.getElementById("hdEProg").textContent = Math.min(battle.idx + 1, battle.deck.length) + " / " + battle.deck.length;
    document.getElementById("hdEHp").style.width = Math.max(0, Math.round(battle.enemyHp / battle.enemyMaxHp * 100)) + "%";
    document.getElementById("hdHName").textContent = s.displayName + " Lv." + s.lv;
    document.getElementById("hdHHpTxt").textContent = battle.heroHp + "/" + battle.heroMaxHp;
    document.getElementById("hdHHp").style.width = Math.max(0, Math.round(battle.heroHp / battle.heroMaxHp * 100)) + "%";
  }

  function renderTurn() {
    battle.answered = false;
    var q = battle.deck[battle.idx];
    syncBattleBars();
    document.getElementById("hdBLog").textContent = "第 " + (battle.idx + 1) + " 回合！答對發動聖光斬擊賺真實 XP 與金幣（獨立模式・不扣原考場分數）";
    document.getElementById("hdBQ").innerHTML = "<span class='hd-unit'>" + (q.unit || battle.subj) + "</span> " + q.q;
    document.getElementById("hdBExp").style.display = "none";
    document.getElementById("hdBNext").style.display = "none";
    var opts = shuffle(q.options.map(function (t, i) { return { t: t, ok: i === q.ans - 1 }; }));
    var box = document.getElementById("hdBOpts");
    box.innerHTML = "";
    opts.forEach(function (o, i) {
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "hd-opt"; btn.dataset.ok = o.ok ? "1" : "0";
      btn.innerHTML = "<span class='hd-ok'>" + "①②③④"[i] + "</span> " + o.t;
      btn.onclick = function () { answerTurn(btn, o, q); };
      box.appendChild(btn);
    });
  }

  function answerTurn(btn, opt, q) {
    if (!battle || battle.answered) return;
    battle.answered = true;
    document.querySelectorAll("#hdBOpts .hd-opt").forEach(function (b) {
      b.disabled = true;
      if (b.dataset.ok === "1") b.classList.add("right");
    });
    var hs = document.getElementById("hdHeroImg"), es = document.getElementById("hdEnemyImg");
    if (opt.ok) {
      battle.score++;
      battle.enemyHp = Math.max(0, battle.enemyHp - 20);
      battle.xpEarned += 10; battle.coinsEarned += 15;
      grantRealBattleReward(10, 15);
      hs.classList.add("lunge"); es.classList.add("hit");
      triggerFx("slash", "-20 CRIT!  +10 XP");
      setTimeout(function () { hs.classList.remove("lunge"); es.classList.remove("hit"); }, 280);
      document.getElementById("hdBLog").textContent = "✨ 聖光斬擊命中！獲得 +10 XP、+15 金幣（已同步原帳號存檔）";
    } else {
      btn.classList.add("wrong");
      battle.heroHp = Math.max(0, battle.heroHp - 18);
      es.classList.add("lunge-left"); hs.classList.add("hit");
      triggerFx("hurt", "-18 HP");
      setTimeout(function () { es.classList.remove("lunge-left"); hs.classList.remove("hit"); }, 280);
      document.getElementById("hdBLog").textContent = "💥 【" + battle.mon.name + "】發動反擊 -18 HP！（不影響原考場分數）";
    }
    syncBattleBars();
    var exp = document.getElementById("hdBExp");
    exp.innerHTML = (opt.ok ? "🎉 答對了！" : "💡 正確答案：<b>" + q.options[q.ans - 1] + "</b><br>") + (q.exp || "");
    exp.style.display = "block";
    var end = battle.heroHp <= 0 || battle.idx + 1 >= battle.deck.length;
    var nb = document.getElementById("hdBNext");
    nb.textContent = end ? "🏆 戰鬥結算" : "下一回合 ➔";
    nb.style.display = "flex";
    nb.onclick = function () { if (end) finishBattle(); else { battle.idx++; renderTurn(); } };
  }

  function finishBattle() {
    var won = battle.heroHp > 0;
    if (won) recordDefeat(battle.mon.key);
    var bx = battle.score * 2, bc = battle.isBoss ? 50 : 10;
    battle.xpEarned += bx; battle.coinsEarned += bc;
    grantRealBattleReward(bx, bc);
    if (won) document.getElementById("hdVictoryBeam").classList.add("on");
    document.getElementById("hdBQBox").style.display = "none";
    document.getElementById("hdBOpts").style.display = "none";
    document.getElementById("hdBExp").style.display = "none";
    document.getElementById("hdBNext").style.display = "none";
    var r = document.getElementById("hdBResult");
    r.style.display = "block";
    r.innerHTML =
      "<div style='font-size:1.7rem;font-weight:900;color:#fde68a;margin-bottom:6px'>🏆 " + (won ? "討伐成功！已登錄怪物圖鑑！" : "勇者凱旋撤退！") + "</div>" +
      "<p style='color:#f8fafc;font-weight:700;margin:8px 0 14px'>答對 " + battle.score + " / " + battle.deck.length + " 題｜共獲得 <b style='color:#fde68a'>+" + battle.xpEarned + " XP</b>、<b style='color:#6ee7b7'>+" + battle.coinsEarned + " 金幣</b>（已寫入原存檔）</p>" +
      "<div style='display:flex;gap:10px;justify-content:center;flex-wrap:wrap'>" +
        "<button type='button' class='hd-btn gold' style='padding:10px 22px' onclick='window.GbaRpgLobby.closeBattle()'>🏡 返回冒險村莊</button>" +
        "<button type='button' class='hd-btn blue' style='padding:10px 22px' onclick='window.GbaRpgLobby.closeBattle();window.GbaRpgLobby.openBestiary()'>📕 查看怪物圖鑑</button>" +
      "</div>";
  }

  function closeBattle() {
    var m = document.getElementById("hdBattleModal"); if (m) m.classList.remove("show");
    battle = null; setBgmMode("lobby"); syncHud();
  }

  /* ===== Monster Bestiary Modal (怪物圖鑑) ===== */
  function openBestiary() {
    var rec = loadBestiary();
    var list = [MONS.social, MONS.science, MONS.chinese, MONS.math, MONS.english, MONS.mixed];
    var cleared = list.filter(function (m) { return (rec[m.key] || 0) > 0; }).length;
    document.getElementById("hdBestCnt").textContent = "已登錄 " + cleared + " / " + list.length + " 種魔物";
    document.getElementById("hdBestGrid").innerHTML = list.map(function (m) {
      var cnt = rec[m.key] || 0;
      return "<div class='hd-best-card " + (cnt > 0 ? "unlocked" : "locked") + "'>" +
        "<img src='" + m.img + "' alt='" + m.name + "'>" +
        "<div class='hd-best-name'>" + (cnt > 0 ? m.name : "？？？") + "</div>" +
        "<div class='hd-best-sub'>" + m.zone + "</div>" +
        "<div class='hd-best-cnt'>" + (cnt > 0 ? "✅ 已討伐 " + cnt + " 次" : "🔒 尚未討伐") + "</div>" +
        "<button type='button' class='hd-btn gold' style='width:100%;margin-top:6px;padding:5px' onclick='window.GbaRpgLobby.closeBestiary();window.GbaRpgLobby.startBattle(\"" + m.key + "\"," + (m.key === "mixed" ? 20 : 5) + "," + (m.key === "mixed" ? "true" : "false") + ")'>⚔️ 挑戰</button>" +
      "</div>";
    }).join("");
    document.getElementById("hdBestModal").classList.add("show");
  }
  function closeBestiary() {
    var m = document.getElementById("hdBestModal"); if (m) m.classList.remove("show");
  }

  /* ===== Hero Walk & NPC Portrait Dialog ===== */
  var heroPos = { x: 50, y: 58 }, activeLandmark = null;
  function moveHeroTo(px, py) {
    heroPos.x = Math.max(8, Math.min(92, px)); heroPos.y = Math.max(18, Math.min(88, py));
    var el = document.getElementById("hdMapHero");
    if (el) { el.style.left = heroPos.x + "%"; el.style.top = heroPos.y + "%"; }
  }
  function openDialog(lm) {
    activeLandmark = lm;
    moveHeroTo(lm.x, Math.min(88, lm.y + 6));
    document.getElementById("hdDlgName").textContent = lm.icon + " " + lm.label;
    document.getElementById("hdDlgTxt").textContent = lm.desc;
    var port = document.getElementById("hdDlgPortrait");
    if (port) { port.src = lm.portrait || "assets/hd2d/hero_battle.webp"; port.style.display = "block"; }
    var acts = document.getElementById("hdDlgActs"); acts.innerHTML = "";
    var b1 = document.createElement("button"); b1.type = "button"; b1.className = "hd-btn gold"; b1.textContent = lm.actLabel;
    b1.onclick = function () { closeDialog(); lm.act(); };
    var b2 = document.createElement("button"); b2.type = "button"; b2.className = "hd-btn ghost"; b2.textContent = "稍後再來";
    b2.onclick = closeDialog;
    acts.appendChild(b1); acts.appendChild(b2);
    document.getElementById("hdDlgWrap").classList.add("show");
  }
  function closeDialog() {
    activeLandmark = null;
    var d = document.getElementById("hdDlgWrap"); if (d) d.classList.remove("show");
  }

  /* ===== Commercial HD-2D Deluxe Styles ===== */
  function injectStyles() {
    if (document.getElementById("hd2dStyles")) return;
    var st = document.createElement("style");
    st.id = "hd2dStyles";
    st.textContent =
      ".hd-root{max-width:1140px;margin:0 auto;padding:10px 12px 28px;font-family:'PingFang TC','Microsoft JhengHei',sans-serif;color:#f8fafc;}" +
      ".hd-root *,.hd-modal *{box-sizing:border-box;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}" +
      ".hd-hud{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;background:linear-gradient(180deg,#2d2219,#18110c);border:2px solid #d4a657;border-radius:14px;padding:8px 14px;margin-bottom:10px;box-shadow:0 4px 14px rgba(0,0,0,0.4);}" +
      ".hd-hl,.hd-hr{display:flex;align-items:center;gap:7px;flex-wrap:wrap;}" +
      ".hd-acc{background:#3b2d22;border:1.5px solid #e0b96a;color:#fef3c7;border-radius:9px;padding:4px 10px;font-weight:900;font-size:.86rem;cursor:pointer;display:inline-flex;align-items:center;gap:5px;}" +
      ".hd-lv{background:linear-gradient(180deg,#fcd34d,#d97706);color:#1c1917;border-radius:8px;padding:3px 9px;font-weight:900;font-size:.9rem;}" +
      ".hd-title{color:#fde68a;font-size:.8rem;font-weight:800;padding:2px 6px;border-left:2px solid #785d37;}" +
      ".hd-pill{background:rgba(255,255,255,0.08);border:1px solid rgba(212,166,87,0.45);border-radius:8px;padding:3px 8px;font-size:.82rem;font-weight:800;color:#fef9c3;display:inline-flex;align-items:center;gap:4px;}" +
      ".hd-xpbar{width:64px;height:7px;background:#3f3126;border-radius:99px;overflow:hidden;display:inline-block;}" +
      ".hd-xpbar>i{display:block;height:100%;background:#f59e0b;width:0%;}" +
      ".hd-btn{border:1.5px solid #d4a657;border-radius:10px;padding:7px 12px;font-weight:900;font-size:.83rem;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;transition:transform .1s ease;}" +
      ".hd-btn:active{transform:scale(0.95);}" +
      ".hd-btn.gold{background:linear-gradient(180deg,#fbbf24,#d97706);color:#1c1917;border-color:#fef08a;}" +
      ".hd-btn.blue{background:linear-gradient(180deg,#3b82f6,#1d4ed8);color:#fff;border-color:#93c5fd;}" +
      ".hd-btn.rose{background:linear-gradient(180deg,#f43f5e,#be123c);color:#fff;border-color:#fda4af;}" +
      ".hd-btn.mint{background:linear-gradient(180deg,#10b981,#047857);color:#fff;border-color:#6ee7b7;}" +
      ".hd-btn.ghost{background:#2d2219;color:#fde68a;border-color:#a17d45;}" +
      ".hd-btn.muted{color:#9ca3af;background:#26201b;border-color:#574838;}" +
      ".hd-map-wrap{position:relative;width:100%;aspect-ratio:16/9;border-radius:18px;overflow:hidden;border:3px solid #d4a657;box-shadow:0 12px 30px rgba(0,0,0,0.5);background:#2d3a24;}" +
      ".hd-map-img{width:100%;height:100%;object-fit:cover;display:block;}" +
      ".hd-mote{position:absolute;width:6px;height:6px;border-radius:50%;background:rgba(255,244,184,0.85);box-shadow:0 0 8px rgba(255,220,120,0.9);pointer-events:none;animation:hdFloat 6s ease-in-out infinite;will-change:transform,opacity;}" +
      "@keyframes hdFloat{0%,100%{transform:translateY(0) scale(0.8);opacity:0.45;}50%{transform:translateY(-22px) scale(1.2);opacity:0.95;}}" +
      ".hd-pin{position:absolute;transform:translate(-50%,-50%);display:flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;background:rgba(27,20,16,0.92);border:2px solid #e0b96a;color:#fef3c7;font-weight:900;font-size:.82rem;cursor:pointer;box-shadow:0 4px 10px rgba(0,0,0,0.45);transition:transform .14s ease,border-color .14s ease;white-space:nowrap;z-index:4;}" +
      ".hd-pin:hover{transform:translate(-50%,-54%) scale(1.07);border-color:#fef08a;}" +
      ".hd-pin small{background:rgba(212,166,87,0.28);color:#fde68a;padding:1px 6px;border-radius:999px;font-size:.7rem;}" +
      ".hd-pin.gold{border-color:#fbbf24;background:rgba(66,38,10,0.94);}" +
      ".hd-pin.wild{border-color:#4ade80;background:rgba(16,48,24,0.92);}" +
      /* Breathing Quest Exclamation Bubble */
      ".hd-qmark{position:absolute;top:-16px;right:-4px;width:20px;height:20px;border-radius:50%;background:#fbbf24;color:#1c1917;border:2px solid #fff;font-weight:900;font-size:.78rem;display:flex;align-items:center;justify-content:center;animation:hdPulse 1.3s ease-in-out infinite;}" +
      "@keyframes hdPulse{0%,100%{transform:scale(1) translateY(0);}50%{transform:scale(1.18) translateY(-3px);}}" +
      ".hd-map-hero{position:absolute;left:50%;top:58%;transform:translate(-50%,-50%);width:56px;height:56px;pointer-events:none;z-index:5;transition:left .22s ease,top .22s ease;}" +
      ".hd-map-hero img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 5px 5px rgba(0,0,0,0.55));animation:hdBob 1.8s ease-in-out infinite;}" +
      "@keyframes hdBob{0%,100%{transform:translateY(0);}50%{transform:translateY(-4px);}}" +
      /* Ornate Half-Body NPC Portrait Dialog Box */
      ".hd-dlg-wrap{position:absolute;left:16px;right:16px;bottom:14px;display:none;align-items:flex-end;gap:12px;z-index:12;}" +
      ".hd-dlg-wrap.show{display:flex;}" +
      ".hd-dlg-port{width:142px;height:142px;object-fit:contain;flex-shrink:0;filter:drop-shadow(0 8px 14px rgba(0,0,0,0.65));animation:hdPortIn .2s ease-out;}" +
      "@keyframes hdPortIn{from{opacity:0;transform:translateY(14px) scale(0.92);}to{opacity:1;transform:translateY(0) scale(1);}}" +
      ".hd-dlg{flex:1;background:linear-gradient(180deg,rgba(42,30,20,0.97),rgba(20,14,10,0.98));border:2.5px solid #e0b96a;border-radius:16px;padding:12px 16px;box-shadow:0 8px 26px rgba(0,0,0,0.65);}" +
      ".hd-dlg-hdr{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;}" +
      ".hd-dlg-name{color:#fcd34d;font-weight:900;font-size:1.05rem;}" +
      ".hd-dlg-txt{color:#f8fafc;font-size:.95rem;font-weight:600;line-height:1.5;margin-bottom:10px;}" +
      ".hd-dlg-acts{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;}" +
      /* Ornate Circular Medallion Bottom Dock */
      ".hd-med-dock{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;margin-top:12px;}" +
      ".hd-med{background:linear-gradient(180deg,#2c2118,#18110c);border:2px solid #c99d4e;border-radius:16px;padding:9px 6px;color:#fef3c7;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;transition:transform .12s ease,border-color .12s ease;box-shadow:0 4px 10px rgba(0,0,0,0.3);}" +
      ".hd-med:hover{transform:translateY(-2px);border-color:#fef08a;}" +
      ".hd-med:active{transform:scale(0.94);}" +
      ".hd-med-ico{width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:1.35rem;border:2px solid #f0d08a;background:rgba(212,166,87,0.18);}" +
      ".hd-med span{font-size:.76rem;font-weight:900;white-space:nowrap;}" +
      /* Battle Arena + Slash/Hurt/Victory VFX */
      ".hd-modal{position:fixed;inset:0;background:rgba(12,9,7,0.84);z-index:99990;display:none;align-items:center;justify-content:center;padding:10px;overflow-y:auto;}" +
      ".hd-modal.show{display:flex;}" +
      ".hd-card{width:min(860px,96vw);max-height:94vh;overflow-y:auto;background:linear-gradient(180deg,#261c15,#18110c);border:3px solid #d4a657;border-radius:18px;padding:14px 16px;box-shadow:0 16px 40px rgba(0,0,0,0.7);color:#f8fafc;}" +
      ".hd-arena{position:relative;width:100%;aspect-ratio:16/8.2;border-radius:14px;overflow:hidden;border:2.5px solid #e0b96a;background:#1e293b;margin:10px 0;}" +
      ".hd-arena-bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;}" +
      ".hd-arena-tint{position:absolute;inset:0;pointer-events:none;z-index:1;}" +
      ".hd-hero-spr{position:absolute;left:10%;bottom:4%;height:68%;max-width:34%;object-fit:contain;filter:drop-shadow(0 10px 10px rgba(0,0,0,0.55));transition:transform .2s ease,opacity .2s ease;z-index:3;}" +
      ".hd-enemy-spr{position:absolute;right:10%;bottom:16%;height:66%;max-width:36%;object-fit:contain;filter:drop-shadow(0 10px 12px rgba(0,0,0,0.55));animation:hdIdle 2.2s ease-in-out infinite;transition:transform .2s ease,opacity .2s ease;z-index:3;}" +
      "@keyframes hdIdle{0%,100%{transform:translateY(0);}50%{transform:translateY(-8px);}}" +
      ".hd-hero-spr.lunge{transform:translate(68px,-18px) scale(1.08);}" +
      ".hd-enemy-spr.lunge-left{transform:translate(-68px,10px) scale(1.08);}" +
      ".hd-hero-spr.hit,.hd-enemy-spr.hit{opacity:0.35;transform:scale(0.94);}" +
      /* Combat Slash Arc / Hurt Flash / Victory Beam */
      ".hd-slash-arc{position:absolute;right:10%;top:12%;width:210px;height:210px;pointer-events:none;opacity:0;z-index:6;}" +
      ".hd-slash-arc.go{animation:hdSlash .38s ease-out forwards;}" +
      "@keyframes hdSlash{0%{opacity:1;transform:scale(0.55) rotate(-30deg);}60%{opacity:1;transform:scale(1.12) rotate(12deg);}100%{opacity:0;transform:scale(1.3) rotate(24deg);}}" +
      ".hd-hurt-flash{position:absolute;inset:0;background:rgba(239,68,68,0.45);opacity:0;pointer-events:none;z-index:6;}" +
      ".hd-hurt-flash.go{animation:hdFlash .32s ease-out forwards;}" +
      "@keyframes hdFlash{0%{opacity:0.9;}100%{opacity:0;}}" +
      ".hd-victory-beam{position:absolute;left:50%;top:0;bottom:0;width:0;transform:translateX(-50%);background:linear-gradient(90deg,transparent,rgba(253,224,71,0.55),transparent);pointer-events:none;opacity:0;z-index:4;transition:width .4s ease,opacity .4s ease;}" +
      ".hd-victory-beam.on{width:68%;opacity:1;}" +
      ".hd-arena.shake{animation:hdShake .28s ease;}" +
      "@keyframes hdShake{0%,100%{transform:translateX(0);}25%{transform:translateX(-6px);}50%{transform:translateX(6px);}75%{transform:translateX(-3px);}}" +
      ".hd-float-txt{position:absolute;font-weight:900;font-size:1.35rem;pointer-events:none;z-index:7;text-shadow:0 2px 6px rgba(0,0,0,0.85);animation:hdPop .9s ease-out forwards;}" +
      ".hd-float-txt.dmg-enemy{right:18%;top:22%;color:#fde047;}" +
      ".hd-float-txt.dmg-hero{left:22%;top:28%;color:#f87171;}" +
      "@keyframes hdPop{0%{opacity:1;transform:translateY(0) scale(0.8);}30%{opacity:1;transform:translateY(-18px) scale(1.18);}100%{opacity:0;transform:translateY(-48px) scale(1);}}" +
      ".hd-ehud,.hd-hhud{position:absolute;background:rgba(24,18,13,0.92);border:2px solid #e0b96a;border-radius:10px;padding:6px 12px;min-width:210px;z-index:5;}" +
      ".hd-ehud{top:10px;left:12px;}.hd-hhud{bottom:10px;right:12px;}" +
      ".hd-nrow{display:flex;justify-content:space-between;font-weight:900;font-size:.86rem;color:#fef3c7;gap:10px;}" +
      ".hd-hpbar{height:10px;background:#3f3126;border-radius:99px;overflow:hidden;margin-top:5px;border:1px solid #a17d45;}" +
      ".hd-hpbar>i{display:block;height:100%;background:linear-gradient(90deg,#22c55e,#4ade80);width:100%;transition:width .25s ease;}" +
      ".hd-log{background:rgba(255,255,255,0.07);border:1.5px solid #a17d45;border-radius:10px;padding:8px 12px;font-weight:800;font-size:.88rem;color:#fde68a;margin-bottom:8px;}" +
      ".hd-q{font-size:1.05rem;font-weight:800;line-height:1.55;margin:6px 0 10px;color:#fff;}" +
      ".hd-unit{background:#3b2d22;border:1px solid #d4a657;color:#fde68a;padding:2px 8px;border-radius:6px;font-size:.78rem;margin-right:4px;}" +
      ".hd-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;}" +
      ".hd-opt{text-align:left;background:#2a2018;border:2px solid #8a6c3e;color:#f8fafc;border-radius:11px;padding:11px 13px;font-size:.94rem;font-weight:700;cursor:pointer;transition:transform .08s ease,border-color .12s ease;}" +
      ".hd-opt:hover:not(:disabled){border-color:#fde68a;background:#3a2b1f;}" +
      ".hd-opt.right{background:#064e3b;border-color:#34d399;color:#ecfdf5;}" +
      ".hd-opt.wrong{background:#7f1d1d;border-color:#f87171;color:#fef2f2;}" +
      ".hd-exp{display:none;background:#2d2217;border:1.5px solid #fbbf24;border-radius:10px;padding:9px 12px;margin-top:8px;font-size:.88rem;color:#fef3c7;line-height:1.5;}" +
      /* Bestiary Grid */
      ".hd-best-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:12px;}" +
      ".hd-best-card{background:#231a13;border:2px solid #6b5332;border-radius:14px;padding:12px;text-align:center;}" +
      ".hd-best-card.unlocked{border-color:#e0b96a;background:linear-gradient(180deg,#2f2319,#1e1610);}" +
      ".hd-best-card img{width:96px;height:96px;object-fit:contain;margin:0 auto 6px;display:block;}" +
      ".hd-best-card.locked img{filter:brightness(0.18) contrast(1.4);opacity:0.7;}" +
      ".hd-best-name{font-weight:900;font-size:.96rem;color:#fde68a;}" +
      ".hd-best-sub{font-size:.76rem;color:#cbd5e1;margin:2px 0;}" +
      ".hd-best-cnt{font-size:.78rem;font-weight:800;color:#6ee7b7;}" +
      "@media (max-width:860px){.hd-med-dock{grid-template-columns:repeat(4,1fr);}.hd-pin{padding:3px 7px;font-size:.7rem;}.hd-pin small{display:none;}.hd-dlg-port{width:92px;height:92px;}.hd-best-grid{grid-template-columns:repeat(2,1fr);}}" +
      "@media (max-width:600px){.hd-opts{grid-template-columns:1fr;}.hd-ehud,.hd-hhud{min-width:140px;padding:4px 8px;}}";
    document.head.appendChild(st);
  }

  function buildHTML() {
    var pinsHtml = LANDMARKS.map(function (lm) {
      return "<button type='button' class='hd-pin " + lm.cls + "' data-lm='" + lm.id + "' style='left:" + lm.x + "%;top:" + lm.y + "%'>" +
        (lm.quest ? "<span class='hd-qmark'>!</span>" : "") +
        lm.icon + " " + lm.label + " <small>" + lm.sub + "</small></button>";
    }).join("");
    var motesHtml = [[14,22,0],[28,44,1.2],[46,28,2.1],[62,56,0.7],[76,24,1.8],[86,62,2.7]].map(function (m) {
      return "<span class='hd-mote' style='left:" + m[0] + "%;top:" + m[1] + "%;animation-delay:" + m[2] + "s'></span>";
    }).join("");
    return (
      "<div id='gbaRpgRoot' class='hd-root'>" +
        "<header class='hd-hud'>" +
          "<div class='hd-hl'>" +
            "<button type='button' class='hd-acc' id='hdAccBtn'>👤 <b id='hdName'>讀取中</b></button>" +
            "<span class='hd-lv' id='hdLv'>Lv.1</span>" +
            "<span class='hd-title' id='hdTitle'>見習小書生</span>" +
            "<span class='hd-pill'>⭐ <span class='hd-xpbar'><i id='hdXpFill'></i></span> <b id='hdXp'>0</b></span>" +
            "<span class='hd-pill'>🪙 <b id='hdCoins'>0</b></span>" +
            "<span class='hd-pill'>🎫 <b id='hdTk'>0</b></span>" +
            "<span class='hd-pill'>🎒 <b id='hdItems'>0</b></span>" +
            "<span class='hd-pill'>🔥 <b id='hdStreak'>0</b>天</span>" +
          "</div>" +
          "<div class='hd-hr'>" +
            "<button type='button' class='hd-btn blue' id='hdBgmBtn'>🎵 <span id='hdBgmTxt'>Brookhaven</span></button>" +
            "<button type='button' class='hd-btn ghost' id='hdNextBgmBtn'>⏭ 換曲</button>" +
            "<button type='button' class='hd-btn rose' id='hdWildBtn'>⚔️ 隨機遇怪</button>" +
          "</div>" +
        "</header>" +

        "<main class='hd-map-wrap' id='hdMapWrap'>" +
          "<img class='hd-map-img' src='assets/hd2d/village_map.webp' alt='HD-2D 冒險村莊'>" +
          motesHtml +
          pinsHtml +
          "<div class='hd-map-hero' id='hdMapHero'><img src='assets/hd2d/hero_battle.webp' alt='勇者'></div>" +
          "<div class='hd-dlg-wrap' id='hdDlgWrap'>" +
            "<img class='hd-dlg-port' id='hdDlgPortrait' src='assets/hd2d/npc_social.webp' alt='NPC'>" +
            "<div class='hd-dlg'>" +
              "<div class='hd-dlg-hdr'><span class='hd-dlg-name' id='hdDlgName'></span><button type='button' class='hd-btn ghost' id='hdDlgClose' style='padding:2px 9px'>✕</button></div>" +
              "<div class='hd-dlg-txt' id='hdDlgTxt'></div>" +
              "<div class='hd-dlg-acts' id='hdDlgActs'></div>" +
            "</div>" +
          "</div>" +
        "</main>" +

        "<nav class='hd-med-dock'>" +
          "<button type='button' class='hd-med' onclick='openDailyQuestsModal()'><span class='hd-med-ico'>📅</span><span id='hdDailyLbl'>每日關卡</span></button>" +
          "<button type='button' class='hd-med' onclick=\"window.GbaRpgLobby.setBgmMode('focus');enterGameStage('notes')\"><span class='hd-med-ico'>📖</span><span>魔法講義</span></button>" +
          "<button type='button' class='hd-med' onclick=\"window.GbaRpgLobby.setBgmMode('focus');enterGameStage('quiz')\"><span class='hd-med-ico'>⚔️</span><span>魔王考場</span></button>" +
          "<button type='button' class='hd-med' onclick=\"window.GbaRpgLobby.setBgmMode('focus');location.href='g6_subject_drill.html'\"><span class='hd-med-ico'>🎯</span><span>選科433題</span></button>" +
          "<button type='button' class='hd-med' onclick='window.GbaRpgLobby.openBestiary()'><span class='hd-med-ico'>📕</span><span>怪物圖鑑</span></button>" +
          "<button type='button' class='hd-med' onclick=\"openRewardModal('armory')\"><span class='hd-med-ico'>🎒</span><span>裝備物品</span></button>" +
          "<button type='button' class='hd-med' onclick=\"openRewardModal('shop')\"><span class='hd-med-ico'>🛒</span><span>抽卡商店</span></button>" +
        "</nav>" +
      "</div>" +

      "<div class='hd-modal' id='hdBattleModal'>" +
        "<div class='hd-card'>" +
          "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px'>" +
            "<h2 id='hdBTitle' style='margin:0;font-size:1.12rem;color:#fde68a'>⚔️ 遭遇魔物</h2>" +
            "<button type='button' class='hd-btn ghost' onclick='window.GbaRpgLobby.closeBattle()'>🏃 撤退回村</button>" +
          "</div>" +
          "<div class='hd-arena' id='hdArena'>" +
            "<img class='hd-arena-bg' id='hdArenaBg' src='assets/hd2d/battle_bg.webp' alt='戰鬥競技場'>" +
            "<div class='hd-arena-tint' id='hdArenaTint'></div>" +
            "<div class='hd-victory-beam' id='hdVictoryBeam'></div>" +
            "<div class='hd-hurt-flash' id='hdHurtFlash'></div>" +
            "<svg class='hd-slash-arc' id='hdSlashArc' viewBox='0 0 200 200'><path d='M25,165 Q95,20 185,35 Q125,85 55,175 Z' fill='#fef08a' stroke='#f59e0b' stroke-width='5'/></svg>" +
            "<div class='hd-ehud'><div class='hd-nrow'><span id='hdEName'>水晶史萊姆</span><span id='hdEProg'>1/5</span></div><div class='hd-hpbar'><i id='hdEHp'></i></div></div>" +
            "<img class='hd-enemy-spr' id='hdEnemyImg' src='assets/hd2d/mon_slime.webp' alt='魔物'>" +
            "<img class='hd-hero-spr' id='hdHeroImg' src='assets/hd2d/hero_battle.webp' alt='勇者'>" +
            "<div class='hd-hhud'><div class='hd-nrow'><span id='hdHName'>勇者</span><span id='hdHHpTxt'>100/100</span></div><div class='hd-hpbar'><i id='hdHHp'></i></div></div>" +
          "</div>" +
          "<div class='hd-log' id='hdBLog'></div>" +
          "<div id='hdBQBox'><div class='hd-q' id='hdBQ'></div></div>" +
          "<div class='hd-opts' id='hdBOpts'></div>" +
          "<div class='hd-exp' id='hdBExp'></div>" +
          "<button type='button' class='hd-btn gold' id='hdBNext' style='display:none;width:100%;padding:12px;margin-top:10px;font-size:1rem'>下一回合 ➔</button>" +
          "<div id='hdBResult' style='display:none;text-align:center;margin-top:10px'></div>" +
        "</div>" +
      "</div>" +

      "<div class='hd-modal' id='hdBestModal'>" +
        "<div class='hd-card'>" +
          "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px'>" +
            "<div><h2 style='margin:0;color:#fde68a;font-size:1.18rem'>📕 冒險者怪物圖鑑</h2><div id='hdBestCnt' style='font-size:.82rem;color:#6ee7b7;font-weight:800;margin-top:2px'></div></div>" +
            "<button type='button' class='hd-btn ghost' onclick='window.GbaRpgLobby.closeBestiary()'>✕ 關閉</button>" +
          "</div>" +
          "<div class='hd-best-grid' id='hdBestGrid'></div>" +
        "</div>" +
      "</div>"
    );
  }

  function syncHud() {
    var s = readSnap();
    var set = function (id, txt) { var el = document.getElementById(id); if (el) el.textContent = txt; };
    set("hdName", s.displayName);
    set("hdLv", "Lv." + s.lv + (s.lv >= 999 ? " MAX" : ""));
    set("hdTitle", s.title);
    set("hdXp", s.xp.toLocaleString());
    set("hdCoins", s.coins.toLocaleString());
    set("hdTk", s.tickets);
    set("hdItems", s.itemsTotal);
    set("hdStreak", s.streak);
    set("hdDailyLbl", s.dailyLabel);
    var fill = document.getElementById("hdXpFill");
    if (fill) fill.style.width = s.pct + "%";
    syncBgmUi();
    return s;
  }

  function wire() {
    document.querySelectorAll(".hd-pin[data-lm]").forEach(function (btn) {
      btn.onclick = function (e) {
        e.stopPropagation();
        var lm = LANDMARKS.find(function (x) { return x.id === btn.getAttribute("data-lm"); });
        if (lm) openDialog(lm);
      };
    });
    var wrap = document.getElementById("hdMapWrap");
    if (wrap) {
      wrap.onclick = function (e) {
        if (e.target.closest(".hd-pin") || e.target.closest(".hd-dlg-wrap")) return;
        var rect = wrap.getBoundingClientRect();
        moveHeroTo((e.clientX - rect.left) / rect.width * 100, (e.clientY - rect.top) / rect.height * 100);
      };
    }
    document.getElementById("hdDlgClose").onclick = closeDialog;
    document.getElementById("hdAccBtn").onclick = function () { callSafe("openAccountModal", "login", false); };
    document.getElementById("hdBgmBtn").onclick = toggleMute;
    document.getElementById("hdNextBgmBtn").onclick = nextTrack;
    document.getElementById("hdWildBtn").onclick = function () {
      var s = ["social","science","chinese","math","english"];
      startBattle(s[Math.floor(Math.random()*s.length)], 5, false);
    };
    window.addEventListener("keydown", function (e) {
      if (battle || activeLandmark) return;
      var k = e.key.toLowerCase(), step = 4;
      if (k === "arrowup" || k === "w") moveHeroTo(heroPos.x, heroPos.y - step);
      else if (k === "arrowdown" || k === "s") moveHeroTo(heroPos.x, heroPos.y + step);
      else if (k === "arrowleft" || k === "a") moveHeroTo(heroPos.x - step, heroPos.y);
      else if (k === "arrowright" || k === "d") moveHeroTo(heroPos.x + step, heroPos.y);
    });
  }

  function mount(el) {
    var box = el || document.getElementById("gameLobbyScreen");
    if (!box) return;
    injectStyles();
    if (!document.getElementById("gbaRpgRoot")) { box.innerHTML = buildHTML(); wire(); }
    setBgmMode("lobby");
    syncHud();
  }

  window.GbaRpgLobby = {
    mount: mount, syncHud: syncHud, setBgmMode: setBgmMode, toggleMute: toggleMute, nextTrack: nextTrack,
    startBattle: startBattle, closeBattle: closeBattle, openBestiary: openBestiary, closeBestiary: closeBestiary,
    openDialogById: function (id) { var lm = LANDMARKS.find(function (x) { return x.id === id; }); if (lm) openDialog(lm); },
    getState: function () {
      return { style: "HD-2D Deluxe DQ11 / Octopath RPG", bgmMode: bgmMode, bgmTrack: curBgm().id, inBattle: !!battle, player: readSnap() };
    }
  };
  window.syncGbaRpgHud = syncHud;
})();
