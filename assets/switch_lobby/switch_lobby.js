/* ============================================================================
 * switch_lobby.js
 * Clean, bright Nintendo Switch / Roblox-inspired tablet-first lobby UI.
 * - Zero heavy 3D WebGL, zero backdrop-filter, pure crisp rounded cards
 * - 100% bound to REAL userState, Firebase RTDB sync, Login/PIN, Lv.999,
 *   XP, Coins, Tickets, Inventory/Items, Daily Quests, Notes Gate & 433Q Drill
 * - Built-in smart BGM manager:
 *     Lobby default -> Roblox chill (roblox_brookhaven / roblox_carefree)
 *     Notes / Quiz  -> Study Lo-Fi (scene_study_lofi)
 * ============================================================================ */
(function () {
  "use strict";
  if (window.__switchLobbyLoaded) return;
  window.__switchLobbyLoaded = true;

  /* ===== Smart BGM Manager ===== */
  var BGM_LOBBY_TRACKS = [
    { id: "brookhaven", label: "Brookhaven 輕鬆小鎮", src: "assets/bgm/roblox_brookhaven.mp3" },
    { id: "carefree",   label: "Carefree 陽光日常",   src: "assets/bgm/roblox_carefree.mp3" },
  ];
  var BGM_FOCUS_TRACK = { id: "study_lofi", label: "Lo-Fi 專注學習", src: "assets/bgm/scenes/scene_study_lofi.mp3" };

  var bgmAudio = null;
  var bgmMode = "lobby"; // "lobby" | "focus"
  var bgmLobbyIdx = 0;
  var bgmMuted = false;
  var bgmUnlocked = false;
  try { bgmMuted = localStorage.getItem("g6_switch_bgm_muted") === "1"; } catch (e) {}

  function ensureBgmAudio() {
    if (bgmAudio) return bgmAudio;
    bgmAudio = new Audio();
    bgmAudio.loop = true;
    bgmAudio.volume = 0.32;
    bgmAudio.preload = "none";
    return bgmAudio;
  }

  function currentTrackObj() {
    return bgmMode === "focus" ? BGM_FOCUS_TRACK : BGM_LOBBY_TRACKS[bgmLobbyIdx % BGM_LOBBY_TRACKS.length];
  }

  function applyBgmPlayback(forcePlay) {
    var a = ensureBgmAudio();
    var tr = currentTrackObj();
    if (a.getAttribute("data-src") !== tr.src) {
      a.src = tr.src;
      a.setAttribute("data-src", tr.src);
    }
    a.muted = bgmMuted;
    syncBgmButton();
    if (bgmMuted) {
      try { a.pause(); } catch (e) {}
      return;
    }
    if (bgmUnlocked || forcePlay) {
      var pr = a.play();
      if (pr && typeof pr.catch === "function") {
        pr.catch(function () {});
      }
    }
  }

  function syncBgmButton() {
    var btn = document.getElementById("swBgmBtn");
    var lbl = document.getElementById("swBgmLabel");
    if (!btn || !lbl) return;
    var tr = currentTrackObj();
    if (bgmMuted) {
      btn.classList.add("muted");
      lbl.textContent = "音樂已關";
    } else {
      btn.classList.remove("muted");
      lbl.textContent = (bgmMode === "focus" ? "專注：" : "") + tr.label.split(" ")[0];
    }
  }

  function switchBgmMode(mode) {
    if (mode !== "lobby" && mode !== "focus") mode = "lobby";
    if (bgmMode === mode) return;
    bgmMode = mode;
    applyBgmPlayback(false);
  }

  function toggleBgmMute() {
    bgmUnlocked = true;
    bgmMuted = !bgmMuted;
    try { localStorage.setItem("g6_switch_bgm_muted", bgmMuted ? "1" : "0"); } catch (e) {}
    applyBgmPlayback(!bgmMuted);
  }

  function nextLobbyTrack() {
    bgmUnlocked = true;
    bgmMuted = false;
    try { localStorage.setItem("g6_switch_bgm_muted", "0"); } catch (e) {}
    bgmMode = "lobby";
    bgmLobbyIdx = (bgmLobbyIdx + 1) % BGM_LOBBY_TRACKS.length;
    applyBgmPlayback(true);
  }

  // Unlock audio cleanly on first user gesture (browser autoplay rule)
  function unlockOnGesture() {
    if (bgmUnlocked) return;
    bgmUnlocked = true;
    if (!bgmMuted) applyBgmPlayback(true);
  }
  document.addEventListener("pointerdown", unlockOnGesture, { once: true, passive: true });
  document.addEventListener("keydown", unlockOnGesture, { once: true, passive: true });

  /* ===== Safe Real Main-Site Function Caller ===== */
  function callSafe(fnName) {
    var args = Array.prototype.slice.call(arguments, 1);
    if (typeof window[fnName] === "function") {
      try { return window[fnName].apply(window, args); }
      catch (e) { console.warn("[SwitchLobby] call failed:", fnName, e); }
    }
    if (fnName === "openDrill") {
      window.location.href = "g6_subject_drill.html";
    }
    return null;
  }

  /* ===== Real Account / Save Data Reader (NO fake state, NO Lv.1 reset!) ===== */
  function readRealSnapshot() {
    var uState = (typeof window.userState !== "undefined" && window.userState) ? window.userState : {};
    var g = (uState && uState.gamification) ? uState.gamification : {};
    var meta = (typeof window.getCurrentUserMeta === "function")
      ? window.getCurrentUserMeta()
      : { username: "guest", displayName: "訪客勇者" };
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
    var dName = (uState && uState.displayName) || meta.displayName || (authed ? (window.getCurrentUsername() || "勇者") : "未登入");

    var qSt = null;
    try { if (typeof window.getDailyQuestStatus === "function") qSt = window.getDailyQuestStatus(); } catch (e) {}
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
      displayName: dName,
      lv: lv,
      xp: xp,
      pct: Math.max(0, Math.min(100, Number(lvInfo.pct) || 0)),
      title: title,
      coins: coins,
      tickets: tickets,
      streak: streak,
      itemsTotal: itemsTotal,
      doneDaily: doneDaily,
      dailyTag: wk + " 週" + (dayMap[ak] || ak),
      avatarChar: dName ? dName.slice(0, 1) : "勇",
    };
  }

  function injectStyles() {
    if (document.getElementById("swLobbyStyles")) return;
    var st = document.createElement("style");
    st.id = "swLobbyStyles";
    st.textContent =
      ".sw-root{max-width:1080px;margin:0 auto;padding:16px 16px 88px;font-family:'PingFang TC','Microsoft JhengHei',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1e293b;}" +
      ".sw-root *{box-sizing:border-box;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}" +
      /* Top Nintendo Switch Status Bar */
      ".sw-topbar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;background:#ffffff;border:1.5px solid #e2e8f0;border-radius:20px;padding:12px 18px;box-shadow:0 4px 14px rgba(15,23,42,0.06);margin-bottom:20px;}" +
      ".sw-profile{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}" +
      ".sw-avatar{width:48px;height:48px;border-radius:50%;background:#3b82f6;color:#fff;font-weight:900;font-size:1.35rem;display:flex;align-items:center;justify-content:center;border:3px solid #dbeafe;flex-shrink:0;}" +
      ".sw-name-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}" +
      ".sw-name{font-weight:900;font-size:1.08rem;color:#0f172a;}" +
      ".sw-lv-pill{background:#fef3c7;color:#b45309;font-weight:900;font-size:.82rem;padding:2px 9px;border-radius:999px;border:1.5px solid #fcd34d;}" +
      ".sw-title-pill{background:#ede9fe;color:#6d28d9;font-weight:800;font-size:.76rem;padding:2px 8px;border-radius:999px;}" +
      ".sw-xp-row{display:flex;align-items:center;gap:8px;margin-top:4px;font-size:.78rem;color:#64748b;font-weight:700;}" +
      ".sw-xp-track{width:120px;height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden;}" +
      ".sw-xp-fill{height:100%;background:#f59e0b;border-radius:999px;width:0%;transition:width .25s ease;}" +
      ".sw-stats{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}" +
      ".sw-stat{background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:12px;padding:6px 11px;font-size:.86rem;font-weight:900;color:#1e293b;display:inline-flex;align-items:center;gap:5px;}" +
      ".sw-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}" +
      ".sw-icon-btn{border:1.5px solid #cbd5e1;background:#ffffff;color:#0f172a;border-radius:12px;padding:8px 12px;font-weight:800;font-size:.84rem;cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:transform .12s ease,background .12s ease;}" +
      ".sw-icon-btn:hover{background:#f1f5f9;}" +
      ".sw-icon-btn:active{transform:scale(0.95);}" +
      ".sw-icon-btn.muted{color:#94a3b8;background:#f8fafc;}" +
      ".sw-icon-btn.bgm-on{border-color:#93c5fd;background:#eff6ff;color:#1d4ed8;}" +
      /* Section header */
      ".sw-sec-hdr{display:flex;align-items:center;justify-content:space-between;margin:6px 2px 12px;flex-wrap:wrap;gap:8px;}" +
      ".sw-sec-title{font-size:1.12rem;font-weight:900;color:#0f172a;margin:0;}" +
      ".sw-sec-sub{font-size:.84rem;color:#64748b;font-weight:700;}" +
      /* Switch Rounded Card Grid (6 Main Cards) */
      ".sw-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;}" +
      ".sw-card{background:#ffffff;border:2px solid #e2e8f0;border-radius:22px;padding:22px 20px 18px;text-align:left;cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;min-height:178px;box-shadow:0 4px 12px rgba(15,23,42,0.06);transition:transform .14s ease,border-color .14s ease,box-shadow .14s ease;position:relative;overflow:hidden;}" +
      ".sw-card:hover{transform:translateY(-3px);box-shadow:0 10px 20px rgba(15,23,42,0.09);}" +
      ".sw-card:active{transform:scale(0.97);}" +
      ".sw-card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;}" +
      ".sw-card-ico{width:56px;height:56px;border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:1.85rem;flex-shrink:0;}" +
      ".sw-card-badge{font-size:.76rem;font-weight:900;padding:4px 10px;border-radius:999px;white-space:nowrap;}" +
      ".sw-card-title{font-size:1.2rem;font-weight:900;color:#0f172a;margin:14px 0 4px;}" +
      ".sw-card-desc{font-size:.88rem;color:#64748b;font-weight:600;line-height:1.45;margin:0;}" +
      /* Distinct Switch accent colors */
      ".sw-c-green{border-color:#bbf7d0;}.sw-c-green:hover{border-color:#22c55e;}.sw-c-green .sw-card-ico{background:#dcfce7;}.sw-c-green .sw-card-badge{background:#dcfce7;color:#15803d;}" +
      ".sw-c-blue{border-color:#bfdbfe;}.sw-c-blue:hover{border-color:#3b82f6;}.sw-c-blue .sw-card-ico{background:#dbeafe;}.sw-c-blue .sw-card-badge{background:#dbeafe;color:#1d4ed8;}" +
      ".sw-c-red{border-color:#fecaca;}.sw-c-red:hover{border-color:#ef4444;}.sw-c-red .sw-card-ico{background:#fee2e2;}.sw-c-red .sw-card-badge{background:#fee2e2;color:#b91c1c;}" +
      ".sw-c-orange{border-color:#fed7aa;}.sw-c-orange:hover{border-color:#f97316;}.sw-c-orange .sw-card-ico{background:#ffedd5;}.sw-c-orange .sw-card-badge{background:#ffedd5;color:#c2410c;}" +
      ".sw-c-purple{border-color:#ddd6fe;}.sw-c-purple:hover{border-color:#8b5cf6;}.sw-c-purple .sw-card-ico{background:#ede9fe;}.sw-c-purple .sw-card-badge{background:#ede9fe;color:#6d28d9;}" +
      ".sw-c-pink{border-color:#fbcfe8;}.sw-c-pink:hover{border-color:#ec4899;}.sw-c-pink .sw-card-ico{background:#fce7f3;}.sw-c-pink .sw-card-badge{background:#fce7f3;color:#be185d;}" +
      /* Collapsible More Games Drawer */
      ".sw-more-bar{margin-top:20px;background:#ffffff;border:1.5px solid #e2e8f0;border-radius:18px;padding:12px 16px;box-shadow:0 2px 8px rgba(15,23,42,0.04);}" +
      ".sw-more-toggle{width:100%;border:0;background:transparent;display:flex;align-items:center;justify-content:space-between;font-weight:900;font-size:.98rem;color:#334155;cursor:pointer;padding:2px 0;}" +
      ".sw-more-grid{display:none;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:12px;}" +
      ".sw-more-grid.open{display:grid;}" +
      ".sw-mini-link{display:flex;align-items:center;justify-content:center;gap:6px;padding:12px;border-radius:14px;border:1.5px solid #e2e8f0;background:#f8fafc;color:#1e293b;font-weight:800;font-size:.88rem;cursor:pointer;text-decoration:none;transition:background .12s ease,transform .12s ease;}" +
      ".sw-mini-link:hover{background:#eff6ff;border-color:#93c5fd;}" +
      ".sw-mini-link:active{transform:scale(0.96);}" +
      /* Responsive Tablet Portrait & Phone */
      "@media (max-width:900px){.sw-grid{grid-template-columns:repeat(2,minmax(0,1fr));}}" +
      "@media (max-width:560px){.sw-grid{grid-template-columns:1fr;}.sw-card{min-height:142px;padding:18px;}}";
    document.head.appendChild(st);
  }

  function buildHTML() {
    return (
      '<div id="swLobbyRoot" class="sw-root">' +
        '<header class="sw-topbar">' +
          '<div class="sw-profile">' +
            '<div class="sw-avatar" id="swAvatar">勇</div>' +
            '<div>' +
              '<div class="sw-name-row">' +
                '<span class="sw-name" id="swName">讀取中...</span>' +
                '<span class="sw-lv-pill" id="swLv">Lv.1</span>' +
                '<span class="sw-title-pill" id="swTitle">見習小書生</span>' +
              '</div>' +
              '<div class="sw-xp-row">' +
                '<span>XP</span>' +
                '<span class="sw-xp-track"><span class="sw-xp-fill" id="swXpFill"></span></span>' +
                '<span id="swXpTxt">0</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="sw-stats">' +
            '<span class="sw-stat" title="金幣">🪙 <b id="swCoins">0</b></span>' +
            '<span class="sw-stat" title="抽獎券">🎫 <b id="swTickets">0</b></span>' +
            '<span class="sw-stat" title="物品裝備數">🎒 <b id="swItems">0</b></span>' +
            '<span class="sw-stat" title="連續天數">🔥 <b id="swStreak">0</b> 天</span>' +
          '</div>' +
          '<div class="sw-actions">' +
            '<button type="button" class="sw-icon-btn bgm-on" id="swBgmBtn" title="開關背景音樂">🎵 <span id="swBgmLabel">Brookhaven</span></button>' +
            '<button type="button" class="sw-icon-btn" id="swBgmNextBtn" title="切換下一首大廳音樂">⏭ 換曲</button>' +
            '<button type="button" class="sw-icon-btn" id="swAccBtn" title="登入／切換帳號">👤 帳號</button>' +
          '</div>' +
        '</header>' +

        '<div class="sw-sec-hdr">' +
          '<h2 class="sw-sec-title">🎮 學習冒險大廳</h2>' +
          '<span class="sw-sec-sub" id="swDailyBanner">點選下方大卡片即可開始今天任務</span>' +
        '</div>' +

        '<main class="sw-grid">' +
          '<button type="button" class="sw-card sw-c-green" id="swCardDaily">' +
            '<div class="sw-card-top">' +
              '<span class="sw-card-ico">📅</span>' +
              '<span class="sw-card-badge" id="swDailyBadge">今日 0/3</span>' +
            '</div>' +
            '<div>' +
              '<div class="sw-card-title">今日每日關卡</div>' +
              '<p class="sw-card-desc">查看今天必做 3 項任務與連續天數獎勵</p>' +
            '</div>' +
          '</button>' +

          '<button type="button" class="sw-card sw-c-blue" id="swCardNotes">' +
            '<div class="sw-card-top">' +
              '<span class="sw-card-ico">📖</span>' +
              '<span class="sw-card-badge">第一關・Lo-Fi</span>' +
            '</div>' +
            '<div>' +
              '<div class="sw-card-title">魔法講義充能</div>' +
              '<p class="sw-card-desc">動畫示意圖＋重點翻卡，讀完解鎖考場</p>' +
            '</div>' +
          '</button>' +

          '<button type="button" class="sw-card sw-c-red" id="swCardQuiz">' +
            '<div class="sw-card-top">' +
              '<span class="sw-card-ico">⚔️</span>' +
              '<span class="sw-card-badge">第二關・Lo-Fi</span>' +
            '</div>' +
            '<div>' +
              '<div class="sw-card-title">魔王考場</div>' +
              '<p class="sw-card-desc">挑戰今日測驗賺真實 XP、金幣與抽獎券</p>' +
            '</div>' +
          '</button>' +

          '<button type="button" class="sw-card sw-c-orange" id="swCardDrill">' +
            '<div class="sw-card-top">' +
              '<span class="sw-card-ico">🎯</span>' +
              '<span class="sw-card-badge">433 題不重複</span>' +
            '</div>' +
            '<div>' +
              '<div class="sw-card-title">選科特訓</div>' +
              '<p class="sw-card-desc">社會／自然／國語／數學／英語自由挑科練習</p>' +
            '</div>' +
          '</button>' +

          '<button type="button" class="sw-card sw-c-purple" id="swCardArmory">' +
            '<div class="sw-card-top">' +
              '<span class="sw-card-ico">🎒</span>' +
              '<span class="sw-card-badge" id="swItemsBadge">0 件物品</span>' +
            '</div>' +
            '<div>' +
              '<div class="sw-card-title">裝備物品／稱號</div>' +
              '<p class="sw-card-desc">管理武器、防具、寵物、造型與 Lv.999 稱號</p>' +
            '</div>' +
          '</button>' +

          '<button type="button" class="sw-card sw-c-pink" id="swCardShop">' +
            '<div class="sw-card-top">' +
              '<span class="sw-card-ico">🛒</span>' +
              '<span class="sw-card-badge" id="swTicketsBadge">0 張券</span>' +
            '</div>' +
            '<div>' +
              '<div class="sw-card-title">抽卡商店</div>' +
              '<p class="sw-card-desc">使用金幣與扭蛋券抽取獎勵與許願兌換券</p>' +
            '</div>' +
          '</button>' +
        '</main>' +

        '<section class="sw-more-bar">' +
          '<button type="button" class="sw-more-toggle" id="swMoreToggle">' +
            '<span>🎮 更多遊戲與工具</span><span id="swMoreCaret">▼ 展開</span>' +
          '</button>' +
          '<div class="sw-more-grid" id="swMoreGrid">' +
            '<button type="button" class="sw-mini-link" id="swMiniTower">🗼 選科高塔挑戰</button>' +
            '<button type="button" class="sw-mini-link" id="swMiniAccount">🔐 帳號密碼／切換</button>' +
            '<a class="sw-mini-link" href="parent.html">👨‍👩‍👦 家長管理後台</a>' +
            '<a class="sw-mini-link" href="g6_subject_drill.html">📝 獨立 433 題特訓頁</a>' +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  function syncHud() {
    var s = readRealSnapshot();
    var set = function (id, txt) { var el = document.getElementById(id); if (el) el.textContent = txt; };
    set("swAvatar", s.avatarChar);
    set("swName", s.displayName);
    set("swLv", "Lv." + s.lv + (s.lv >= 999 ? " MAX" : ""));
    set("swTitle", s.title);
    set("swXpTxt", s.xp.toLocaleString());
    set("swCoins", s.coins.toLocaleString());
    set("swTickets", s.tickets.toLocaleString());
    set("swItems", s.itemsTotal.toLocaleString());
    set("swStreak", s.streak);
    set("swDailyBadge", s.dailyTag + " " + s.doneDaily + "/3");
    set("swDailyBanner", "目前進度：" + s.dailyTag + "・已完成 " + s.doneDaily + "/3 項任務");
    set("swItemsBadge", s.itemsTotal + " 件物品");
    set("swTicketsBadge", s.tickets + " 張抽獎券");
    var fill = document.getElementById("swXpFill");
    if (fill) fill.style.width = s.pct + "%";
    syncBgmButton();
    return s;
  }

  function wireEvents() {
    var bind = function (id, fn) { var el = document.getElementById(id); if (el) el.onclick = fn; };
    bind("swBgmBtn", toggleBgmMute);
    bind("swBgmNextBtn", nextLobbyTrack);
    bind("swAccBtn", function () { callSafe("openAccountModal", "login", false); });
    bind("swCardDaily", function () { callSafe("openDailyQuestsModal"); });
    bind("swCardNotes", function () { switchBgmMode("focus"); callSafe("enterGameStage", "notes"); });
    bind("swCardQuiz",  function () { switchBgmMode("focus"); callSafe("enterGameStage", "quiz"); });
    bind("swCardDrill", function () { switchBgmMode("focus"); callSafe("openDrill"); });
    bind("swCardArmory", function () { callSafe("openRewardModal", "armory"); });
    bind("swCardShop",  function () { callSafe("openRewardModal", "shop"); });
    bind("swMiniTower", function () {
      switchBgmMode("focus");
      if (typeof window.openDrillTowerModal === "function") window.openDrillTowerModal();
      else callSafe("enterGameStage", "quiz");
    });
    bind("swMiniAccount", function () { callSafe("openAccountModal", "login", false); });
    bind("swMoreToggle", function () {
      var grid = document.getElementById("swMoreGrid");
      var caret = document.getElementById("swMoreCaret");
      if (!grid) return;
      var open = grid.classList.toggle("open");
      if (caret) caret.textContent = open ? "▲ 收合" : "▼ 展開";
    });
  }

  function mount(containerEl) {
    var box = containerEl || document.getElementById("gameLobbyScreen");
    if (!box) return;
    injectStyles();
    if (!document.getElementById("swLobbyRoot")) {
      box.innerHTML = buildHTML();
      wireEvents();
    }
    switchBgmMode("lobby");
    syncHud();
  }

  window.SwitchLobby = {
    mount: mount,
    syncHud: syncHud,
    switchBgmMode: switchBgmMode,
    toggleBgmMute: toggleBgmMute,
    nextLobbyTrack: nextLobbyTrack,
    getState: function () {
      return {
        style: "Nintendo Switch Light Card Lobby",
        bgmMode: bgmMode,
        bgmTrack: currentTrackObj().id,
        bgmMuted: bgmMuted,
        player: readRealSnapshot(),
      };
    },
  };
  window.syncSwitchLobbyHud = syncHud;
})();
