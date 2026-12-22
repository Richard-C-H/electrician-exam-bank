/* =========================================================
 * 考证刷题 —— 单页应用主逻辑（无依赖，数据保存在浏览器本机）
 * 支持多模块：电工（dg，低压电工作业题库）/ 建材（jc，建筑材料与检测课程题库）/ 轨修（gx，铁路轨道构造与施工课程题库）
 * ========================================================= */
(function () {
  "use strict";

  /* ---------------- 模块注册 ---------------- */
  var MODULE_ORDER = [];
  var MODULES = {};
  function registerModule(key, bank, extra) {
    if (!bank) return;
    MODULES[key] = {
      key: key,
      meta: bank.meta || {},
      categories: bank.categories || [],
      questions: bank.questions || [],
      knowledge: (extra && extra.knowledge) || null,
      storageKey: key === "dg" ? "dgz_state_v1" : key + "_state_v1"
    };
    MODULE_ORDER.push(key);
  }
  registerModule("dg", window.QUESTION_BANK);
  registerModule("jc", window.JIANCAI_BANK, { knowledge: window.JIANCAI_KNOWLEDGE || null });
  registerModule("gx", window.GUIXIU_BANK, { knowledge: window.GUIXIU_KNOWLEDGE || null });

  var MODULE_STORE_KEY = "dgz_module_v1";
  var MK = MODULE_ORDER[0] || "dg";
  var MOD = null;
  var BANK = null;          /* 当前模块（meta / categories / questions / knowledge） */
  var QUESTIONS = [];
  var QMAP = {};
  var CATMAP = {};
  var STORAGE_KEY = "dgz_state_v1";
  var ST = null;
  var LETTERS = ["A", "B", "C", "D", "E", "F"];
  var DEFAULT_EXAMS = [
    { count: 20, minutes: 15, name: "快速自测", desc: "20 题 · 15 分钟 · 适合碎片时间" },
    { count: 50, minutes: 40, name: "标准模拟", desc: "50 题 · 40 分钟 · 考前常规训练", tag: "推荐" },
    { count: 100, minutes: 90, name: "全真模拟", desc: "100 题 · 90 分钟 · 完整体验考试节奏" }
  ];
  var PASS_SCORE = 80;
  var SUBJECTIVE = { fill: 1, short: 1, calc: 1 };   /* 主观题：填空 / 简答 / 计算，采用“查看参考答案 + 自评” */
  var examSetupCount = 50;

  function examPresets() {
    return (BANK && BANK.meta && BANK.meta.exams && BANK.meta.exams.length) ? BANK.meta.exams : DEFAULT_EXAMS;
  }
  function applyModule(key) {
    MK = MODULES[key] ? key : (MODULE_ORDER[0] || "dg");
    MOD = MODULES[MK];
    BANK = MOD;
    QUESTIONS = MOD.questions;
    QMAP = {};
    CATMAP = {};
    QUESTIONS.forEach(function (q) { QMAP[q.id] = q; });
    MOD.categories.forEach(function (c) { CATMAP[c.id] = c; });
    STORAGE_KEY = MOD.storageKey;
    ST = loadState();
    try { localStorage.setItem(MODULE_STORE_KEY, MK); } catch (e) { /* 忽略 */ }
    var presets = examPresets();
    examSetupCount = (presets[1] || presets[0] || { count: 50 }).count;
    try { document.title = (MOD.meta.appName || MOD.meta.shortName || "刷题") + " · " + (MOD.meta.name || ""); } catch (e) { /* 忽略 */ }
  }
  var initialMod = (function () {
    try { return localStorage.getItem(MODULE_STORE_KEY) || ""; } catch (e) { return ""; }
  })();
  if (!MODULES[initialMod]) initialMod = MODULE_ORDER[0] || "dg";
  applyModule(initialMod);

  /* ---------------- 图标 ---------------- */
  function svg(inner, extra) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || "") + ">" + inner + "</svg>";
  }
  var ICON = {
    back: svg('<path d="m15 18-6-6 6-6"/>'),
    right: svg('<path d="m9 18 6-6-6-6"/>'),
    list: svg('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    shuffle: svg('<path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="M4 4l5 5"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    book: svg('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'),
    clipX: svg('<path d="M9 2h6v4H9z"/><path d="M9 4H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2"/><path d="m10 11 4 4m0-4-4 4"/>'),
    heart: svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>'),
    heartFill: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
    grid: svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
    check: svg('<path d="M20 6 9 17l-5-5"/>'),
    x: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
    checkCircle: svg('<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>'),
    xCircle: svg('<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>'),
    chart: svg('<path d="M3 3v18h18"/><path d="M7 16v-4M12 16V8M17 16V5"/>'),
    home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-6h6v6"/>'),
    refresh: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>')
  };

  /* ---------------- 本地存储 ---------------- */
  function defaultState() {
    return { records: {}, wrong: {}, daily: {}, exams: [], settings: {} };
  }
  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var d = JSON.parse(raw);
      var base = defaultState();
      for (var k in base) if (!(k in d)) d[k] = base[k];
      return d;
    } catch (e) { return defaultState(); }
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ST)); } catch (e) { /* 存储不可用时静默失败 */ }
  }
  function ensureRec(id) {
    return ST.records[id] || (ST.records[id] = { s: 0, r: 0, w: 0, fav: false });
  }
  function getRec(id) { return ST.records[id] || null; }
  function isSeen(id) { var r = ST.records[id]; return !!(r && r.s > 0); }

  /* ---------------- 工具 ---------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad2(n) { return n < 10 ? "0" + n : "" + n; }
  function dateKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function fmtDateTime(ts) {
    var d = new Date(ts);
    return (d.getMonth() + 1) + "月" + d.getDate() + "日 " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function getOptions(q) {
    if (q.type === "judge") return ["正确", "错误"];
    if (SUBJECTIVE[q.type]) return [];
    return q.options || [];
  }
  function getAnswer(q) {
    if (q.type === "judge") return [q.answer ? 0 : 1];
    if (SUBJECTIVE[q.type]) return [];
    return q.answer || [];
  }
  function typeLabel(t) {
    return { judge: "判断", single: "单选", multi: "多选", fill: "填空", short: "简答", calc: "计算" }[t] || "题目";
  }
  function refAnswerText(q) { return q.refAnswer || q.analysis || "见解析"; }
  function objectivePool() {
    return QUESTIONS.filter(function (q) { return q.type === "judge" || q.type === "single"; });
  }
  function typesSummary() {
    return ["judge", "single", "multi", "fill", "short", "calc"].filter(function (tp) { return countByType(tp) > 0; })
      .map(function (tp) { return typeLabel(tp) + " " + countByType(tp) + " 题"; }).join(" · ");
  }
  function countKnowledge() {
    var n = 0, kd = MOD.knowledge || {};
    for (var k in kd) n += (kd[k] && kd[k].length) || 0;
    return n;
  }
  function catName(id) { return (CATMAP[id] && CATMAP[id].name) || "未分类"; }
  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    var x = a.slice().sort().join(","), y = b.slice().sort().join(",");
    return x === y;
  }
  function answerText(q, idxs) {
    if (SUBJECTIVE[q.type]) return refAnswerText(q);
    if (!idxs || !idxs.length) return "未作答";
    var opts = getOptions(q);
    if (q.type === "judge") return idxs[0] === 0 ? "正确（√）" : "错误（×）";
    return idxs.slice().sort(function (a, b) { return a - b; }).map(function (i) { return LETTERS[i] + ". " + opts[i]; }).join("；");
  }
  function countByType(t) { return QUESTIONS.filter(function (q) { return q.type === t; }).length; }
  function countWronged() {
    var n = 0;
    for (var id in ST.records) if (ST.records[id].w > 0) n++;
    return n;
  }
  function totals() {
    var seen = 0, attempts = 0, right = 0, fav = 0;
    for (var id in ST.records) {
      var r = ST.records[id];
      if (r.s > 0) seen++;
      attempts += r.s || 0;
      right += r.r || 0;
      if (r.fav) fav++;
    }
    return {
      seen: seen, attempts: attempts, right: right, fav: fav,
      wrong: Object.keys(ST.wrong).length,
      acc: attempts ? Math.round(right / attempts * 100) : 0
    };
  }

  /* ---------------- Toast / 弹层 ---------------- */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-show"); }, 1700);
  }
  function closeSheet() {
    var root = document.getElementById("sheet-root");
    if (root) root.innerHTML = "";
    confirmCb = null;
  }
  var confirmCb = null;
  function askConfirm(message, okText, cb) {
    confirmCb = cb;
    var root = document.getElementById("sheet-root");
    root.innerHTML =
      '<div class="modal-mask" data-action="modal-cancel-mask">' +
        '<div class="modal" role="dialog" aria-modal="true">' +
          '<div class="modal__msg">' + esc(message) + '</div>' +
          '<div class="modal__actions">' +
            '<button class="btn btn--ghost" data-action="modal-cancel">取消</button>' +
            '<button class="btn btn--primary" data-action="modal-ok">' + esc(okText || "确定") + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------------- 练习会话 ---------------- */
  var session = null;
  var timerId = null;

  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
  function startTimer() {
    var s = session;
    if (!s || s.mode !== "exam" || s.result || !s.exam) return;
    function tick() {
      if (!session || session !== s) { stopTimer(); return; }
      var left = Math.max(0, s.exam.endAt - Date.now());
      var el = document.getElementById("exam-timer");
      if (el) {
        var m = Math.floor(left / 60000), sec = Math.floor((left % 60000) / 1000);
        el.innerHTML = ICON.clock + "<span>" + pad2(m) + ":" + pad2(sec) + "</span>";
        el.classList.toggle("is-low", left <= 5 * 60000);
      }
      if (left <= 0) {
        stopTimer();
        if (!s.result) { toast("考试时间到，已自动交卷"); submitExam(); }
      }
    }
    stopTimer();
    tick();
    timerId = setInterval(tick, 500);
  }

  function goRoute(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  /* ---------------- 路由 ---------------- */
  function parseHash() {
    var h = (location.hash || "").replace(/^#\/?/, "");
    return h.split("?")[0] || "home";
  }

  function render(keepScroll) {
    var y = window.scrollY || 0;
    stopTimer();
    closeSheet();
    var app = document.getElementById("app");
    var route = parseHash();
    var known = { home: 1, chapters: 1, wrong: 1, stats: 1, practice: 1, "exam-setup": 1, knowledge: 1 };
    if (!known[route]) { location.hash = "#/home"; return; }
    if (route === "practice" && !session) { location.hash = "#/home"; return; }
    if (route === "knowledge" && !MOD.knowledge) { location.hash = "#/home"; return; }
    if (route !== "practice" && session) {
      if (session.mode === "exam" && !session.result) toast("已放弃本次考试");
      session = null;
    }
    var html = "";
    if (route === "home") html = viewHome();
    else if (route === "chapters") html = viewChapters();
    else if (route === "wrong") html = viewWrong();
    else if (route === "stats") html = viewStats();
    else if (route === "exam-setup") html = viewExamSetup();
    else if (route === "knowledge") html = viewKnowledge();
    else html = viewPractice();
    app.innerHTML = html;
    if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
    if (route === "practice") startTimer();
  }

  /* ---------------- 公共 UI 片段 ---------------- */
  function tabbar(active) {
    var wrongN = Object.keys(ST.wrong).length;
    function tab(href, key, label, icon, badge) {
      return '<a class="tab ' + (active === key ? "is-active" : "") + '" href="' + href + '">' + icon + '<span>' + label + "</span>" + (badge ? '<i class="tab__dot">' + badge + "</i>" : "") + "</a>";
    }
    return '<nav class="tabbar">' +
      tab("#/home", "home", "首页", ICON.home, 0) +
      tab("#/chapters", "chapters", "题库", ICON.book, 0) +
      tab("#/wrong", "wrong", "错题本", ICON.clipX, wrongN > 0 ? (wrongN > 99 ? "99+" : wrongN) : 0) +
      tab("#/stats", "stats", "统计", ICON.chart, 0) +
      "</nav>";
  }
  function topbar(title, backHref, right) {
    return '<div class="topbar"><a class="topbar__btn" href="' + (backHref || "#/home") + '" aria-label="返回">' + ICON.back + "</a>" +
      '<div class="topbar__title">' + title + "</div>" + (right || "") + "</div>";
  }
  function modeCard(icon, cls, title, sub, attrs, badge) {
    return '<button class="mode-card" ' + attrs + '><span class="mode-card__ico ' + cls + '">' + icon + "</span><b>" + title + "</b><small>" + sub + "</small>" +
      (badge ? '<span class="mode-card__badge">' + badge + "</span>" : "") + "</button>";
  }

  /* ---------------- 模块切换 ---------------- */
  function moduleTabs() {
    if (MODULE_ORDER.length < 2) return "";
    return '<div class="mod-tabs">' + MODULE_ORDER.map(function (k) {
      var m = MODULES[k];
      return '<button class="mod-tab' + (k === MK ? " is-active" : "") + '" data-action="switch-module" data-mod="' + k + '">' +
        '<span class="mod-tab__ico">' + esc(m.meta.icon || "📘") + '</span>' +
        '<span class="mod-tab__txt"><b>' + esc(m.meta.moduleName || m.meta.shortName || k) + '</b><small>' + m.questions.length + ' 题</small></span>' +
      '</button>';
    }).join("") + '</div>';
  }

  function switchModule(key) {
    if (!MODULES[key] || key === MK) return;
    stopTimer();
    closeSheet();
    session = null;
    applyModule(key);
    goRoute("#/home");
  }

  /* ---------------- 首页 ---------------- */
  function viewHome() {
    var t = totals();
    var unseen = Math.max(0, QUESTIONS.length - t.seen);
    var td = ST.daily[dateKey()] || { t: 0, r: 0 };
    var tdAcc = td.t ? Math.round(td.r / td.t * 100) : 0;
    var meta = BANK.meta || {};
    var appName = meta.appName || meta.shortName || "刷题";
    var heroSub = (meta.subtitle || meta.name || "") + " · 共 " + QUESTIONS.length + " 题";
    var slogan = meta.slogan || "坚持刷题，稳步提分！";
    return '' +
      '<div class="hero">' +
        '<div class="hero__brand">' +
          '<div class="hero__logo">' + esc(meta.icon || "⚡") + '</div>' +
          '<div><div class="hero__name">' + esc(appName) + '</div><div class="hero__sub">' + esc(heroSub) + '</div></div>' +
          '<span class="hero__chip">v' + esc(meta.version || "1.0") + '</span>' +
        '</div>' +
        '<div class="hero__stats">' +
          '<div class="hero-stat"><b>' + t.seen + '</b><span>已练题目</span></div>' +
          '<div class="hero-stat"><b>' + t.attempts + '</b><span>累计答题</span></div>' +
          '<div class="hero-stat"><b>' + t.acc + '%</b><span>正确率</span></div>' +
          '<div class="hero-stat"><b>' + t.wrong + '</b><span>错题本</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="page">' +
        moduleTabs() +
        '<div class="today-strip"><span class="dot"></span><span>今日已练 <b>' + td.t + '</b> 题，答对 <b>' + td.r + '</b> 题' + (td.t ? '，正确率 <b>' + tdAcc + '%</b>' : '') + '。' + esc(slogan) + '</span></div>' +

        '<div class="section-title">开始练习 <small>题目可反复刷 · 记录自动保存</small></div>' +
        '<div class="grid2">' +
          modeCard(ICON.list, "", "顺序练习", "按题库顺序逐题精练，自动定位到未做题", 'data-action="start-seq" data-filter="all"', "") +
          modeCard(ICON.shuffle, "purple", "随机练习", "打乱顺序随机抽题，检验掌握程度", 'data-action="start-random"', "") +
        '</div>' +
        '<div class="grid2" style="margin-top:12px">' +
          modeCard(ICON.clock, "orange", "模拟考试", "从真题型中随机抽题 · 限时 · 80 分合格", 'data-href="#/exam-setup"', "") +
          modeCard(ICON.book, "green", "章节练习", BANK.categories.length + " 大考点分类突破，哪里薄弱练哪里", 'data-href="#/chapters"', "") +
        '</div>' +
        '<div class="grid2" style="margin-top:12px">' +
          modeCard(ICON.clipX, "red", "错题本", "答错自动收录 · 重做答对后移出", 'data-href="#/wrong"', t.wrong ? (t.wrong > 99 ? "99+" : t.wrong) : "") +
          modeCard(ICON.heart, "", "收藏夹", "已收藏 " + t.fav + " 题，随时专项复习", 'data-action="start-fav"', "") +
        '</div>' +
        (MOD.knowledge
          ? '<div class="grid2" style="margin-top:12px">' +
              modeCard(ICON.book, "purple", "知识点速记", "按章节整理 " + countKnowledge() + " 条核心知识点，考前速览", 'data-href="#/knowledge" style="grid-column:1/-1"', "") +
            '</div>'
          : '') +

        '<div class="section-title">按范围刷题 <small>点击直达</small></div>' +
        '<div class="chips">' +
          '<button class="chip" data-action="start-seq" data-filter="all">全部题目 <b>' + QUESTIONS.length + '</b></button>' +
          '<button class="chip" data-action="start-seq" data-filter="unseen">未做过 <b>' + unseen + '</b></button>' +
          '<button class="chip" data-action="start-seq" data-filter="wronged">做错过 <b>' + countWronged() + '</b></button>' +
          '<button class="chip" data-action="start-seq" data-filter="fav">已收藏 <b>' + t.fav + '</b></button>' +
        '</div>' +

        '<div class="notice">' +
          '<b>题库说明：</b>' + esc(meta.notice || "") + '<br/>' +
          '更新日期：' + esc(meta.updated || "") + ' ｜ 题型：' + typesSummary() +
          '<div style="margin-top:6px;text-align:right"><button class="link-btn danger" data-action="reset-all">重置本模块学习数据</button></div>' +
        '</div>' +
      '</div>' +
      tabbar("home");
  }

  /* ---------------- 知识点速记（建材、轨修等带 knowledge 的模块） ---------------- */
  function viewKnowledge() {
    if (!MOD.knowledge) { location.hash = "#/home"; return ""; }
    var body = MOD.categories.map(function (c, idx) {
      var pts = MOD.knowledge[c.id] || [];
      if (!pts.length) return "";
      var items = pts.map(function (p, i) {
        return '<div class="kn-item"><div class="kn-item__t"><span class="kn-item__num">' + (i + 1) + '</span>' + esc(p.t) + '</div><div class="kn-item__c">' + esc(p.c) + '</div></div>';
      }).join("");
      return '<div class="section-title">' + pad2(idx + 1) + ' · ' + esc(c.name) + ' <small>' + pts.length + ' 条</small></div>' +
        '<div class="card kn-card">' + items + '</div>';
    }).join("");
    return topbar("知识点速记", "#/home", '<span class="topbar__text">共 ' + countKnowledge() + ' 条</span>') +
      '<div class="page">' +
        '<div class="notice" style="margin-bottom:4px"><b>说明：</b>' + esc(MOD.meta.name) + ' 按课程章节整理的核心知识点，与题库分类一一对应；建议先过一遍知识点，再用“章节练习”逐章巩固。</div>' +
        body +
      '</div>' + tabbar("");
  }

  /* ---------------- 章节 ---------------- */
  function viewChapters() {
    var t = totals();
    var items = BANK.categories.map(function (c, idx) {
      var qs = QUESTIONS.filter(function (q) { return q.cat === c.id; });
      var seen = 0, att = 0, right = 0;
      qs.forEach(function (q) {
        var r = getRec(q.id);
        if (r) { if (r.s > 0) seen++; att += r.s || 0; right += r.r || 0; }
      });
      var acc = att ? Math.round(right / att * 100) : 0;
      var pct = qs.length ? Math.round(seen / qs.length * 100) : 0;
      var barCls = att === 0 ? "" : acc >= 85 ? "ok" : acc >= 60 ? "warn" : "bad";
      return '<button class="cat-item" data-action="start-chapter" data-cat="' + c.id + '">' +
        '<span class="cat-item__num">' + pad2(idx + 1) + '</span>' +
        '<span class="cat-item__body">' +
          '<span class="cat-item__name">' + esc(c.name) + ' <small>' + qs.length + ' 题</small></span>' +
          '<span class="cat-item__desc" style="display:block">' + esc(c.desc) + '</span>' +
          '<span class="cat-item__meta"><span class="bar ' + barCls + '"><i style="width:' + pct + '%"></i></span>' +
          '<span>' + (att ? '正确率 ' + acc + '%' : '未练习') + '</span></span>' +
        '</span>' +
        '<span class="cat-item__arrow">' + ICON.right + '</span>' +
      '</button>';
    }).join("");
    return topbar("章节练习") +
      '<div class="page">' +
        '<div class="card" style="display:flex;align-items:center;gap:14px;margin-bottom:14px">' +
          '<div style="flex:1"><div style="font-size:13px;color:var(--text-3)">题库总进度</div>' +
          '<div style="font-size:22px;font-weight:800;line-height:1.3">' + t.seen + ' <span style="font-size:13px;font-weight:500;color:var(--text-3)">/ ' + QUESTIONS.length + ' 题已练</span></div>' +
          '<div class="bar" style="margin-top:8px"><i style="width:' + (QUESTIONS.length ? Math.round(t.seen / QUESTIONS.length * 100) : 0) + '%"></i></div></div>' +
          '<div style="text-align:center"><div style="font-size:22px;font-weight:800;color:var(--primary);line-height:1.2">' + t.acc + '%</div><div style="font-size:11.5px;color:var(--text-3)">总正确率</div></div>' +
        '</div>' +
        items +
      '</div>' + tabbar("chapters");
  }

  /* ---------------- 错题本 ---------------- */
  function viewWrong() {
    var ids = Object.keys(ST.wrong).sort(function (a, b) {
      return ((ST.wrong[b] && ST.wrong[b].t) || 0) - ((ST.wrong[a] && ST.wrong[a].t) || 0);
    }).filter(function (id) { return !!QMAP[id]; });

    var body = "";
    if (!ids.length) {
      body = '<div class="empty"><div class="empty__ico">' + ICON.checkCircle + '</div><b>错题本是空的</b><p>练习或考试中答错的题目会自动收录到这里，<br/>在错题本里重做并答对后会自动移出。</p>' +
        '<div style="margin-top:16px"><a class="btn btn--primary" href="#/home" style="text-decoration:none">去刷题</a></div></div>';
    } else {
      var list = ids.map(function (id) {
        var q = QMAP[id];
        var w = ST.wrong[id] || { n: 1 };
        return '<div class="wrong-item" data-qid="' + q.id + '">' +
          '<div class="wrong-item__head" data-action="wrong-toggle">' +
            '<div class="wrong-item__body">' +
              '<div class="wrong-item__meta"><span class="tag ' + q.type + '">' + typeLabel(q.type) + '</span><span class="tag gray">' + esc(catName(q.cat)) + '</span><span class="wrong-item__count">错 ' + (w.n || 1) + ' 次</span></div>' +
              '<div class="wrong-item__stem">' + esc(q.stem) + '</div>' +
            '</div>' +
            '<button class="btn btn--primary" style="height:36px;padding:0 12px;font-size:13px;flex:none" data-action="start-one-wrong" data-qid="' + q.id + '">重做</button>' +
          '</div>' +
          '<div class="wrong-item__detail"><dl>' +
            '<dt>正确答案</dt><dd class="ans-line">' + esc(answerText(q, getAnswer(q))) + '</dd>' +
            '<dt>解析</dt><dd>' + esc(q.analysis) + '</dd>' +
          '</dl></div>' +
        '</div>';
      }).join("");
      body = '<div class="card" style="margin-bottom:14px">' +
          '<div style="display:flex;align-items:baseline;gap:6px"><b style="font-size:26px;font-weight:850;color:var(--bad);line-height:1.2">' + ids.length + '</b><span style="font-size:13px;color:var(--text-2)">道错题待攻克</span></div>' +
          '<div style="font-size:12.5px;color:var(--text-3);margin-top:4px">在错题本中重做并答对，该题会自动移出；点击题目可展开答案解析。</div>' +
          '<div style="display:flex;gap:10px;margin-top:12px">' +
            '<button class="btn btn--primary" style="flex:1" data-action="start-wrong">' + ICON.refresh + '开始重做错题</button>' +
            '<button class="btn btn--danger" data-action="wrong-clear">清空</button>' +
          '</div>' +
        '</div>' + list;
    }
    return topbar("错题本") + '<div class="page">' + body + "</div>" + tabbar("wrong");
  }

  /* ---------------- 统计 ---------------- */
  function viewStats() {
    var t = totals();
    // 近 7 天
    var now = new Date();
    var days = [];
    var maxT = 1;
    for (var i = 6; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      var key = dateKey(d);
      var rec = ST.daily[key] || { t: 0, r: 0 };
      var label = i === 0 ? "今天" : "周" + "日一二三四五六".charAt(d.getDay());
      days.push({ label: label, t: rec.t || 0, r: rec.r || 0, today: i === 0 });
      if ((rec.t || 0) > maxT) maxT = rec.t;
    }
    var chart = days.map(function (d) {
      var h = d.t ? Math.max(8, Math.round(d.t / maxT * 74)) : 3;
      return '<div class="chart7__col' + (d.t ? "" : " is-empty") + (d.today ? " is-today" : "") + '">' +
        '<span class="chart7__v">' + (d.t ? d.t : "") + '</span>' +
        '<div class="chart7__bar" style="height:' + h + 'px"></div>' +
        '<span class="chart7__d">' + d.label + '</span></div>';
    }).join("");

    // 分类
    var cats = BANK.categories.map(function (c) {
      var qs = QUESTIONS.filter(function (q) { return q.cat === c.id; });
      var seen = 0, att = 0, right = 0;
      qs.forEach(function (q) {
        var r = getRec(q.id);
        if (r) { if (r.s > 0) seen++; att += r.s || 0; right += r.r || 0; }
      });
      var acc = att ? Math.round(right / att * 100) : 0;
      var seenPct = qs.length ? Math.round(seen / qs.length * 100) : 0;
      var barCls = att === 0 ? "" : acc >= 85 ? "ok" : acc >= 60 ? "warn" : "bad";
      return '<div class="cat-stat">' +
        '<div class="cat-stat__row"><span class="cat-stat__name">' + esc(c.name) + '</span>' +
        '<span class="cat-stat__val">已练 ' + seen + '/' + qs.length + ' · 正确率 <b>' + (att ? acc + "%" : "—") + '</b></span></div>' +
        '<div class="cat-stat__bar"><span class="bar ' + barCls + '"><i style="width:' + seenPct + '%"></i></span></div>' +
      '</div>';
    }).join("");

    // 考试记录
    var exams = (ST.exams || []).slice(0, 6).map(function (e) {
      var mm = Math.floor((e.usedSec || 0) / 60), ss = (e.usedSec || 0) % 60;
      return '<div class="exam-row">' +
        '<div class="exam-row__score' + (e.passed ? "" : " fail") + '">' + e.score + '</div>' +
        '<div class="exam-row__body"><b>模拟考试 · ' + e.total + ' 题 · ' + (e.passed ? "合格" : "不合格") + '</b>' +
        '<small>' + fmtDateTime(e.ts) + ' ｜ 答对 ' + e.right + '/' + e.total + ' ｜ 用时 ' + mm + "分" + pad2(ss) + '秒</small></div>' +
      '</div>';
    }).join("");
    if (!exams) exams = '<div class="faint" style="font-size:13px;padding:6px 0 2px">还没有考试记录，去完成一次模拟考试吧。</div>';

    return topbar("学习统计") +
      '<div class="page">' +
        '<div class="stat-grid">' +
          '<div class="stat-box"><b>' + t.attempts + '</b><span>累计答题次数</span></div>' +
          '<div class="stat-box"><b>' + t.acc + '<em>%</em></b><span>总正确率</span></div>' +
          '<div class="stat-box"><b>' + t.seen + '<em>/ ' + QUESTIONS.length + '</em></b><span>已练题目</span></div>' +
          '<div class="stat-box"><b style="color:var(--bad)">' + t.wrong + '</b><span>错题本题目数</span></div>' +
        '</div>' +

        '<div class="section-title">近 7 天刷题量 <small>单位：题</small></div>' +
        '<div class="card"><div class="chart7">' + chart + '</div></div>' +

        '<div class="section-title">各章节掌握情况 <small>按已练题目 / 正确率</small></div>' +
        '<div class="card">' + cats + '</div>' +

        '<div class="section-title">模拟考试记录 <small>最近 6 次</small></div>' +
        '<div class="card">' + exams + '</div>' +
      '</div>' + tabbar("stats");
  }

  /* ---------------- 模拟考试设置 ---------------- */
  function viewExamSetup() {
    var poolN = objectivePool().length;
    var opts = examPresets().map(function (e) {
      var sel = examSetupCount === e.count;
      return '<button class="exam-option' + (sel ? " is-sel" : "") + '" data-action="select-exam" data-count="' + e.count + '">' +
        '<span class="exam-option__radio"></span>' +
        '<span class="exam-option__body"><b>' + e.name + '</b><small>' + e.desc + '</small></span>' +
        (e.tag ? '<span class="exam-option__tag">' + e.tag + '</span>' : "") +
      '</button>';
    }).join("");
    return topbar("模拟考试") +
      '<div class="page">' +
        '<div class="card" style="margin-bottom:14px">' +
          '<div style="font-weight:750;font-size:15.5px;margin-bottom:6px">考试规则</div>' +
          '<ul class="rule-list">' +
            '<li>从题库的判断题、单选题（共 ' + poolN + ' 题）中随机抽取，每次组卷都不同。</li>' +
            '<li>限时作答，倒计时结束自动交卷；交卷前不显示对错。</li>' +
            '<li>满分 100 分，' + PASS_SCORE + ' 分及以上为合格。</li>' +
            '<li>交卷后可查看得分、错题及解析；答错和未答的题自动进入错题本。</li>' +
          '</ul>' +
        '</div>' +
        '<div class="section-title" style="margin-top:4px">选择试卷</div>' +
        opts +
        '<button class="btn btn--primary btn--lg btn--block" style="margin-top:8px" data-action="start-exam" data-count="' + examSetupCount + '">开始考试</button>' +
      '</div>';
  }

  /* ---------------- 练习 / 考试页面 ---------------- */
  function feedbackHTML(q, pick) {
    var ok = !!pick.ok;
    var subj = !!SUBJECTIVE[q.type];
    var ansText = subj ? refAnswerText(q) : answerText(q, getAnswer(q));
    return '<div class="feedback ' + (ok ? "ok" : "bad") + '">' +
      '<div class="feedback__title">' + (ok ? ICON.checkCircle + "回答正确" : ICON.xCircle + "回答错误") + '</div>' +
      '<div class="feedback__ans">' + (subj ? "参考答案：" : "正确答案：") + esc(ansText) + '</div>' +
      '<div class="feedback__analysis"><b>解析：</b>' + esc(q.analysis || "见参考答案。") + '</div>' +
      (pick.note ? '<div class="feedback__note">' + esc(pick.note) + '</div>' : "") +
      '</div>';
  }

  function viewPractice() {
    var s = session;
    if (s.result) return viewExamResult();
    if (s.finished) return viewRoundSummary();

    var total = s.list.length;
    var q = QMAP[s.list[s.idx]];
    var pick = s.picks[s.idx];
    var answered = !!(pick && typeof pick.ok === "boolean");
    var sel = pick && pick.sel ? pick.sel : [];
    var opts = getOptions(q);
    var ans = getAnswer(q);
    var isExam = s.mode === "exam";
    var isSubj = !!SUBJECTIVE[q.type];
    var rec = getRec(q.id);
    var isFav = !!(rec && rec.fav);

    var optsHtml = opts.map(function (text, i) {
      var cls = "opt";
      var mark = "";
      if (isExam) {
        if (sel.indexOf(i) >= 0) cls += " is-picked";
      } else if (answered) {
        if (ans.indexOf(i) >= 0) { cls += " is-correct"; mark = ICON.check; }
        else if (sel.indexOf(i) >= 0) { cls += " is-wrong"; mark = ICON.x; }
        else cls += " is-dim";
      } else if (sel.indexOf(i) >= 0) cls += " is-picked";
      return '<button class="' + cls + '" data-action="pick" data-i="' + i + '"' + (answered ? " disabled" : "") + '>' +
        '<span class="opt__key">' + LETTERS[i] + '</span>' +
        '<span class="opt__txt">' + esc(text) + '</span>' +
        '<span class="opt__mark">' + mark + '</span></button>';
    }).join("");

    var showMultiConfirm = q.type === "multi" && !answered && !isExam;
    var multiBtn = showMultiConfirm
      ? '<button class="btn btn--primary btn--block" style="margin-top:14px" data-action="confirm-multi"' + (sel.length ? "" : " disabled") + '>确认答案（已选 ' + sel.length + ' 项）</button>'
      : "";

    /* 主观题（填空 / 简答 / 计算）：输入（填空）→ 查看参考答案 → 自评对错 */
    var subjHtml = "";
    if (isSubj && !isExam) {
      if (answered) {
        subjHtml = "";
      } else if (pick && pick.revealed) {
        subjHtml = '<div class="subj-box">' +
          '<div class="subj-box__label">参考答案</div>' +
          '<div class="subj-box__text">' + esc(refAnswerText(q)) + '</div>' +
          (pick.text ? '<div class="subj-box__mine">你的作答：' + esc(pick.text) + '</div>' : '') +
          '<div class="subj-box__tip">请对照参考答案如实自评：</div>' +
          '<div class="subj-actions">' +
            '<button class="btn btn--primary" data-action="self-grade" data-ok="1">✓ 我答对了</button>' +
            '<button class="btn btn--danger" data-action="self-grade" data-ok="0">✗ 我答错了</button>' +
          '</div>' +
        '</div>';
      } else {
        subjHtml = '<div class="subj-box">' +
          (q.type === "fill" ? '<textarea id="subj-input" class="subj-input" rows="2" placeholder="在此写下你的答案（选填），提交后对照参考答案"></textarea>' : '') +
          '<div class="subj-box__tip">本题为主观题（' + typeLabel(q.type) + '），请先独立作答，再查看参考答案并如实自评。</div>' +
          '<button class="btn btn--primary btn--block" style="margin-top:10px" data-action="reveal-answer">查看参考答案</button>' +
        '</div>';
      }
    }
    var fb = answered ? feedbackHTML(q, pick) : "";

    var answeredCount = 0;
    for (var k in s.picks) {
      var p = s.picks[k];
      if (p && (isExam ? (p.sel && p.sel.length) : typeof p.ok === "boolean")) answeredCount++;
    }

    var rightBtnLabel = s.idx === total - 1 ? (isExam ? "交卷" : "完成") : "下一题";
    var headRight = isExam
      ? '<span class="exam-timer" id="exam-timer">' + ICON.clock + '</span><button class="topbar__text" data-action="submit-exam">交卷</button>'
      : '<button class="icon-btn' + (isFav ? " is-fav" : "") + '" data-action="fav" aria-label="收藏">' + (isFav ? ICON.heartFill : ICON.heart) + '</button>';

    return '<div class="practice-head">' +
        '<div class="topbar">' +
          '<button class="topbar__btn" data-action="exit-practice" aria-label="返回">' + ICON.back + '</button>' +
          '<div class="topbar__title">' + esc(s.title) + '<span class="topbar__sub">' + (s.idx + 1) + " / " + total + '</span></div>' +
          headRight +
        '</div>' +
        '<div class="pbar"><i style="width:' + Math.round((s.idx + 1) / total * 100) + '%"></i></div>' +
      '</div>' +
      '<div class="page page--nopad"><div class="q-wrap">' +
        '<div class="q-meta">' +
          '<span class="tag ' + q.type + '">' + typeLabel(q.type) + '</span>' +
          '<span class="tag gray">' + esc(catName(q.cat)) + '</span>' +
          '<span class="q-index">第 ' + (s.idx + 1) + ' 题 / 共 ' + total + ' 题</span>' +
        '</div>' +
        '<div class="q-card">' +
          '<div class="q-stem">' + esc(q.stem) + '</div>' +
          (isSubj ? subjHtml : '<div class="opts">' + optsHtml + '</div>' + multiBtn) +
          fb +
        '</div>' +
      '</div></div>' +
      '<div class="actionbar">' +
        '<button class="btn" data-action="prev"' + (s.idx === 0 ? " disabled" : "") + '>' + ICON.back + '上一题</button>' +
        '<button class="btn btn--sheet" data-action="sheet">' + ICON.grid + '答题卡 ' + answeredCount + '/' + total + '</button>' +
        '<button class="btn btn--primary" data-action="next">' + rightBtnLabel + ICON.right + '</button>' +
      '</div>';
  }

  /* ---------------- 练习总结 ---------------- */
  function viewRoundSummary() {
    var s = session;
    var total = s.list.length;
    var doneIdx = [], right = 0, wrongIdx = [];
    for (var i = 0; i < total; i++) {
      var p = s.picks[i];
      if (p && typeof p.ok === "boolean") {
        doneIdx.push(i);
        if (p.ok) right++; else wrongIdx.push(i);
      }
    }
    var acc = doneIdx.length ? Math.round(right / doneIdx.length * 100) : 0;
    var wrongIds = wrongIdx.map(function (i) { return s.list[i]; });
    return '<div class="result-hero">' +
        '<div class="result-ring" style="--deg:' + (acc * 3.6) + 'deg"><div class="result-ring__inner"><b>' + acc + '</b><small>正确率</small></div></div>' +
        '<div class="result-title">' + (wrongIds.length === 0 && doneIdx.length ? "全部答对，太棒了！" : "本轮练习完成") + '</div>' +
        '<div class="result-sub">' + (wrongIds.length ? "本轮错题可以直接重做，答对即可从错题本移出" : "继续保持，去挑战模拟考试吧") + '</div>' +
        '<div class="result-stats">' +
          '<div><b>' + total + '</b><span>本轮题数</span></div>' +
          '<div><b>' + doneIdx.length + '</b><span>已作答</span></div>' +
          '<div><b>' + right + '</b><span>答对</span></div>' +
          '<div><b>' + (doneIdx.length - right) + '</b><span>答错</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="page" style="padding-bottom:30px">' +
        '<div class="summary-actions">' +
          (wrongIds.length ? '<button class="btn btn--primary btn--lg btn--block" data-action="redo-round-wrong">' + ICON.refresh + '只练本轮错题（' + wrongIds.length + ' 题）</button>' : "") +
          '<button class="btn ' + (wrongIds.length ? "btn--ghost" : "btn--primary") + ' btn--lg btn--block" data-action="redo-session">' + ICON.refresh + '再做一轮</button>' +
          '<a class="btn btn--ghost btn--lg btn--block" href="#/home" style="text-decoration:none">返回首页</a>' +
        '</div>' +
      '</div>';
  }

  /* ---------------- 考试结果 ---------------- */
  function viewExamResult() {
    var s = session, res = s.result;
    var mm = Math.floor(res.usedMs / 60000), ss = Math.floor((res.usedMs % 60000) / 1000);
    var review = res.wrongIds.map(function (qid, n) {
      var q = QMAP[qid];
      var i = s.list.indexOf(qid);
      var p = s.picks[i];
      var sel = p ? p.sel : [];
      var blank = !sel.length;
      return '<div class="card" style="margin-bottom:10px">' +
        '<div class="wrong-item__meta"><span class="tag ' + q.type + '">' + typeLabel(q.type) + '</span><span class="tag gray">' + esc(catName(q.cat)) + '</span>' + (blank ? '<span class="wrong-item__count">未作答</span>' : "") + '</div>' +
        '<div style="font-weight:650;line-height:1.6">' + (n + 1) + '. ' + esc(q.stem) + '</div>' +
        '<div style="margin-top:8px;font-size:13.5px">你的答案：<span style="color:var(--bad);font-weight:600">' + esc(answerText(q, sel)) + '</span></div>' +
        '<div style="font-size:13.5px">正确答案：<span class="ans-line">' + esc(answerText(q, getAnswer(q))) + '</span></div>' +
        '<div style="margin-top:6px;font-size:13.5px;line-height:1.7;color:#313a55"><b>解析：</b>' + esc(q.analysis) + '</div>' +
      '</div>';
    }).join("");

    return '<div class="result-hero' + (res.passed ? "" : " is-fail") + '">' +
        '<div class="result-ring" style="--deg:' + (res.score * 3.6) + 'deg"><div class="result-ring__inner"><b>' + res.score + '</b><small>分</small></div></div>' +
        '<div class="result-title">' + (res.passed ? "恭喜，考试合格！" : "未达合格线，继续加油") + '</div>' +
        '<div class="result-sub">' + (res.passed ? "已达到 " + PASS_SCORE + " 分合格线" : "合格线 " + PASS_SCORE + " 分，错题已加入错题本") + '</div>' +
        '<div class="result-stats">' +
          '<div><b>' + res.right + '</b><span>答对</span></div>' +
          '<div><b>' + res.wrong + '</b><span>答错</span></div>' +
          '<div><b>' + res.blank + '</b><span>未答</span></div>' +
          '<div><b>' + mm + ":" + pad2(ss) + '</b><span>用时</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="page" style="padding-bottom:30px">' +
        '<div class="summary-actions">' +
          '<button class="btn btn--primary btn--lg btn--block" data-action="retry-exam">' + ICON.refresh + '再考一次</button>' +
          '<a class="btn btn--ghost btn--lg btn--block" href="#/wrong" style="text-decoration:none">去错题本重做</a>' +
          '<a class="btn btn--ghost btn--lg btn--block" href="#/home" style="text-decoration:none">返回首页</a>' +
        '</div>' +
        (res.wrongIds.length
          ? '<div class="section-title">错题回顾 <small>共 ' + res.wrongIds.length + ' 题，已加入错题本</small></div>' + review
          : '<div class="card" style="margin-top:16px;text-align:center;color:var(--ok);font-weight:700">全部答对，没有错题 🎉</div>') +
      '</div>';
  }

  /* ---------------- 答题卡 ---------------- */
  function openSheet() {
    var s = session;
    if (!s || s.finished || s.result) return;
    var isExam = s.mode === "exam";
    var cells = s.list.map(function (qid, i) {
      var p = s.picks[i];
      var cls = "";
      if (isExam) {
        if (p && p.sel && p.sel.length) cls = "blue";
      } else if (p && typeof p.ok === "boolean") {
        cls = p.ok ? "ok" : "bad";
      } else if (p && p.sel && p.sel.length) {
        cls = "blue";
      }
      if (i === s.idx) cls += " is-cur";
      return '<button class="sheet-cell ' + cls + '" data-action="jump" data-idx="' + i + '">' + (i + 1) + '</button>';
    }).join("");
    var legend = isExam
      ? '<span><i class="lg-dot blue"></i>已作答</span><span><i class="lg-dot"></i>未作答</span><span><i class="lg-dot" style="border:2px solid var(--primary);background:#fff"></i>当前题</span>'
      : '<span><i class="lg-dot ok"></i>答对</span><span><i class="lg-dot bad"></i>答错</span><span><i class="lg-dot"></i>未作答</span><span><i class="lg-dot" style="border:2px solid var(--primary);background:#fff"></i>当前题</span>';
    document.getElementById("sheet-root").innerHTML =
      '<div class="sheet-mask" data-action="close-sheet-mask">' +
        '<div class="sheet" role="dialog" aria-label="答题卡">' +
          '<div class="sheet__grip"></div>' +
          '<div class="sheet__head"><div class="sheet__title">答题卡</div><button class="sheet__close" data-action="close-sheet" aria-label="关闭">' + ICON.x + '</button></div>' +
          '<div class="sheet__legend">' + legend + '</div>' +
          '<div class="sheet__grid">' + cells + '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------------- 业务动作 ---------------- */
  function startPractice(mode, title, ids, idx, extra) {
    stopTimer();
    closeSheet();
    session = {
      mode: mode, title: title, list: ids, idx: idx || 0,
      picks: {}, finished: false, exam: null, result: null
    };
    if (extra) for (var k in extra) session[k] = extra[k];
    goRoute("#/practice");
  }

  function startSeq(filter) {
    var ids, title = "顺序练习";
    if (filter === "unseen") {
      ids = QUESTIONS.filter(function (q) { return !isSeen(q.id); }).map(function (q) { return q.id; });
      title = "未做过的题";
    } else if (filter === "wronged") {
      ids = QUESTIONS.filter(function (q) { var r = getRec(q.id); return r && r.w > 0; }).map(function (q) { return q.id; });
      title = "做错过的题";
    } else if (filter === "fav") {
      ids = QUESTIONS.filter(function (q) { var r = getRec(q.id); return r && r.fav; }).map(function (q) { return q.id; });
      title = "收藏夹练习";
    } else {
      ids = QUESTIONS.map(function (q) { return q.id; });
    }
    if (!ids.length) {
      toast(filter === "fav" ? "还没有收藏题目，先在练习中点 ♡ 收藏吧" : filter === "wronged" ? "还没有做错过的题目，继续保持！" : "没有符合条件的题目");
      return;
    }
    var idx = 0;
    if (filter === "all") {
      var j = -1;
      for (var i = 0; i < ids.length; i++) { if (!isSeen(ids[i])) { j = i; break; } }
      if (j >= 0) idx = j;
    }
    startPractice("seq", title, ids, idx, { filter: filter });
  }

  function startRandom() {
    var ids = shuffle(QUESTIONS.map(function (q) { return q.id; }));
    startPractice("random", "随机练习", ids, 0);
  }

  function startChapter(cat) {
    if (!CATMAP[cat]) return;
    var ids = QUESTIONS.filter(function (q) { return q.cat === cat; }).map(function (q) { return q.id; });
    if (!ids.length) { toast("本章节暂无题目"); return; }
    var idx = 0;
    for (var i = 0; i < ids.length; i++) { if (!isSeen(ids[i])) { idx = i; break; } }
    startPractice("chapter", CATMAP[cat].name, ids, idx);
  }

  function startWrong(qid) {
    var ids;
    if (qid) ids = [qid];
    else ids = Object.keys(ST.wrong).filter(function (id) { return !!QMAP[id]; }).sort(function (a, b) {
      return ((ST.wrong[b] && ST.wrong[b].t) || 0) - ((ST.wrong[a] && ST.wrong[a].t) || 0);
    });
    if (!ids.length) { toast("错题本里还没有题目"); return; }
    startPractice("wrong", qid ? "错题重做" : "错题重做 · 全部 " + ids.length + " 题", ids, 0);
  }

  function startExam(count) {
    var cfg = null;
    var presets = examPresets();
    for (var i = 0; i < presets.length; i++) if (presets[i].count === count) cfg = presets[i];
    if (!cfg) cfg = presets[1] || presets[0] || DEFAULT_EXAMS[1];
    var pool = objectivePool().map(function (q) { return q.id; });
    var ids = shuffle(pool).slice(0, Math.min(cfg.count, pool.length));
    var now = Date.now();
    startPractice("exam", "模拟考试 · " + ids.length + " 题", ids, 0, {
      exam: { count: ids.length, minutes: cfg.minutes, startedAt: now, endAt: now + cfg.minutes * 60000 }
    });
  }

  function onPick(i) {
    var s = session;
    if (!s || s.finished || s.result) return;
    var q = QMAP[s.list[s.idx]];
    if (s.mode === "exam") {
      var cur = s.picks[s.idx] ? s.picks[s.idx].sel.slice() : [];
      var sel;
      if (q.type === "multi") sel = cur.indexOf(i) >= 0 ? cur.filter(function (x) { return x !== i; }) : cur.concat(i);
      else sel = [i];
      s.picks[s.idx] = { sel: sel };
      render(true);
      return;
    }
    var existing = s.picks[s.idx];
    if (existing && typeof existing.ok === "boolean") return;
    if (q.type === "multi") {
      var c = existing ? existing.sel.slice() : [];
      var s2 = c.indexOf(i) >= 0 ? c.filter(function (x) { return x !== i; }) : c.concat(i);
      s.picks[s.idx] = { sel: s2 };
      render(true);
    } else {
      submitAnswer([i]);
    }
  }

  function onConfirmMulti() {
    var s = session;
    if (!s || s.mode === "exam") return;
    var p = s.picks[s.idx];
    if (!p || !p.sel || !p.sel.length) return;
    submitAnswer(p.sel);
  }

  /* 记录一次作答结果（练习、考试、主观题自评通用），返回提示语 */
  function recordOutcome(q, ok, mode) {
    var note = "";
    var r = ensureRec(q.id);
    r.s = (r.s || 0) + 1;
    if (ok) r.r = (r.r || 0) + 1; else r.w = (r.w || 0) + 1;

    var dk = dateKey();
    var day = ST.daily[dk] || (ST.daily[dk] = { t: 0, r: 0 });
    day.t++; if (ok) day.r++;

    if (!ok) {
      var w = ST.wrong[q.id] || (ST.wrong[q.id] = { n: 0, t: 0 });
      w.n++; w.t = Date.now();
    } else if (mode === "wrong" && ST.wrong[q.id]) {
      delete ST.wrong[q.id];
      note = "答对了，已从错题本移出";
    }
    return note;
  }

  function submitAnswer(sel) {
    var s = session;
    if (!s || s.mode === "exam" || s.finished) return;
    var idx = s.idx;
    var q = QMAP[s.list[idx]];
    if (s.picks[idx] && typeof s.picks[idx].ok === "boolean") return;
    var ok = sameSet(sel, getAnswer(q));
    var note = recordOutcome(q, ok, s.mode);
    s.picks[idx] = { sel: sel.slice(), ok: ok, note: note };
    save();
    render(true);
    var fb = document.querySelector(".feedback");
    if (fb && fb.scrollIntoView) {
      try { fb.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) { fb.scrollIntoView(false); }
    }
  }

  /* 主观题：查看参考答案 */
  function revealAnswer() {
    var s = session;
    if (!s || s.finished || s.result) return;
    var q = QMAP[s.list[s.idx]];
    if (!SUBJECTIVE[q.type]) return;
    var existing = s.picks[s.idx];
    if (existing && (existing.revealed || typeof existing.ok === "boolean")) return;
    var inp = document.getElementById("subj-input");
    var text = inp ? String(inp.value || "").trim() : "";
    s.picks[s.idx] = { revealed: true, text: text };
    render(true);
    var box = document.querySelector(".subj-box");
    if (box && box.scrollIntoView) {
      try { box.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) { box.scrollIntoView(false); }
    }
  }

  /* 主观题：自评对错 */
  function selfGrade(ok) {
    var s = session;
    if (!s || s.mode === "exam" || s.finished || s.result) return;
    var idx = s.idx;
    var q = QMAP[s.list[idx]];
    if (!SUBJECTIVE[q.type]) return;
    var existing = s.picks[idx];
    if (!existing || !existing.revealed || typeof existing.ok === "boolean") return;
    var note = recordOutcome(q, !!ok, s.mode);
    existing.ok = !!ok;
    existing.sel = [];
    existing.note = note;
    save();
    render(true);
    var fb = document.querySelector(".feedback");
    if (fb && fb.scrollIntoView) {
      try { fb.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) { fb.scrollIntoView(false); }
    }
  }

  function nextQ() {
    var s = session;
    if (!s) return;
    if (s.idx < s.list.length - 1) { s.idx++; render(); return; }
    if (s.mode === "exam") { confirmSubmitExam(); return; }
    var unanswered = 0;
    for (var i = 0; i < s.list.length; i++) if (!(s.picks[i] && typeof s.picks[i].ok === "boolean")) unanswered++;
    if (unanswered > 0) {
      askConfirm("还有 " + unanswered + " 题未作答，确定结束本轮练习吗？", "结束练习", function () {
        if (session !== s) return;
        s.finished = true;
        render();
      });
      return;
    }
    s.finished = true;
    render();
  }

  function confirmSubmitExam() {
    var s = session;
    if (!s || s.mode !== "exam" || s.result) return;
    var un = 0;
    for (var i = 0; i < s.list.length; i++) if (!(s.picks[i] && s.picks[i].sel && s.picks[i].sel.length)) un++;
    var msg = un > 0 ? "还有 " + un + " 题未作答，未作答将按答错计分。确定交卷吗？" : "确定交卷吗？";
    askConfirm(msg, "交卷", function () {
      if (session !== s) return;
      submitExam();
    });
  }

  function submitExam() {
    var s = session;
    if (!s || s.mode !== "exam" || s.result) return;
    stopTimer();
    var total = s.list.length;
    var right = 0, wrong = 0, blank = 0;
    var wrongIds = [];
    var dk = dateKey();
    var day = ST.daily[dk] || (ST.daily[dk] = { t: 0, r: 0 });
    s.list.forEach(function (qid, i) {
      var q = QMAP[qid];
      var p = s.picks[i];
      var sel = p && p.sel ? p.sel : [];
      var ok = sel.length > 0 && sameSet(sel, getAnswer(q));
      if (!p) p = s.picks[i] = { sel: [], ok: ok };
      else p.ok = ok;
      var r = ensureRec(qid);
      r.s = (r.s || 0) + 1;
      day.t++;
      if (ok) {
        right++; r.r = (r.r || 0) + 1; day.r++;
      } else {
        wrong++; r.w = (r.w || 0) + 1;
        if (!sel.length) blank++;
        wrongIds.push(qid);
        var w = ST.wrong[qid] || (ST.wrong[qid] = { n: 0, t: 0 });
        w.n++; w.t = Date.now();
      }
    });
    var score = Math.round(right / total * 100);
    var usedMs = Math.max(0, Math.min(s.exam.minutes * 60000, Date.now() - s.exam.startedAt));
    s.result = {
      right: right, wrong: wrong, blank: blank, total: total, score: score,
      passed: score >= PASS_SCORE, usedMs: usedMs, wrongIds: wrongIds
    };
    ST.exams = ST.exams || [];
    ST.exams.unshift({
      ts: Date.now(), score: score, passed: score >= PASS_SCORE,
      total: total, right: right, usedSec: Math.round(usedMs / 1000), minutes: s.exam.minutes
    });
    if (ST.exams.length > 30) ST.exams.length = 30;
    save();
    render();
  }

  function exitPractice() {
    var s = session;
    if (s && s.mode === "exam" && !s.result) {
      askConfirm("考试进行中，退出将放弃本次考试，确定退出吗？", "放弃考试", function () {
        if (session !== s) return;
        leavePractice();
      });
      return;
    }
    leavePractice();
  }
  function leavePractice() {
    var s = session;
    var target = "#/home";
    if (s) {
      if (s.result || s.finished) target = "#/home";
      else if (s.mode === "chapter") target = "#/chapters";
      else if (s.mode === "wrong") target = "#/wrong";
    }
    session = null;
    goRoute(target);
  }

  function toggleFav() {
    var s = session;
    if (!s || s.finished || s.result) return;
    var q = QMAP[s.list[s.idx]];
    var r = ensureRec(q.id);
    r.fav = !r.fav;
    save();
    toast(r.fav ? "已加入收藏夹" : "已取消收藏");
    render(true);
  }

  function resetAll() {
    askConfirm("确定重置「" + (MOD.meta.moduleName || MOD.meta.shortName || "当前模块") + "」的全部学习数据吗？错题本、收藏、答题记录和考试成绩都将清空，且无法恢复。", "确认重置", function () {
      ST = defaultState();
      save();
      toast("已重置本模块学习数据");
      render();
    });
  }

  /* ---------------- 事件委托 ---------------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("[data-action], [data-href]") : null;
    if (!el) return;
    if (el.dataset.href) { location.hash = el.dataset.href; return; }
    var act = el.dataset.action;
    switch (act) {
      case "start-seq": startSeq(el.dataset.filter || "all"); break;
      case "start-random": startRandom(); break;
      case "start-fav": startSeq("fav"); break;
      case "start-chapter": startChapter(el.dataset.cat); break;
      case "start-wrong": startWrong(null); break;
      case "start-one-wrong": e.stopPropagation(); startWrong(el.dataset.qid); break;
      case "wrong-toggle": {
        var item = el.closest(".wrong-item");
        if (item) item.classList.toggle("is-open");
        break;
      }
      case "wrong-clear": {
        if (!Object.keys(ST.wrong).length) break;
        askConfirm("确定清空错题本吗？清空后无法恢复。", "清空错题本", function () {
          ST.wrong = {}; save(); toast("错题本已清空"); render();
        });
        break;
      }
      case "modal-ok": {
        var cb = confirmCb;
        closeSheet();
        if (cb) cb();
        break;
      }
      case "modal-cancel": closeSheet(); break;
      case "modal-cancel-mask": if (e.target === el) closeSheet(); break;
      case "pick": onPick(Number(el.dataset.i)); break;
      case "confirm-multi": onConfirmMulti(); break;
      case "reveal-answer": revealAnswer(); break;
      case "self-grade": selfGrade(el.dataset.ok === "1"); break;
      case "switch-module": switchModule(el.dataset.mod); break;
      case "prev": if (session && session.idx > 0) { session.idx--; render(); } break;
      case "next": nextQ(); break;
      case "sheet": openSheet(); break;
      case "jump": {
        if (session) { var i = Number(el.dataset.idx); closeSheet(); session.idx = i; render(); }
        break;
      }
      case "close-sheet": closeSheet(); break;
      case "close-sheet-mask": if (e.target === el) closeSheet(); break;
      case "fav": toggleFav(); break;
      case "exit-practice": exitPractice(); break;
      case "submit-exam": confirmSubmitExam(); break;
      case "retry-exam": {
        if (session && session.exam) startExam(session.exam.count);
        break;
      }
      case "redo-session": {
        if (!session) break;
        if (session.mode === "random") session.list = shuffle(session.list);
        session.picks = {}; session.idx = 0; session.finished = false;
        render();
        break;
      }
      case "redo-round-wrong": {
        if (!session) break;
        var ids = [];
        for (var k = 0; k < session.list.length; k++) {
          var p = session.picks[k];
          if (p && p.ok === false) ids.push(session.list[k]);
        }
        if (!ids.length) { toast("本轮没有错题"); break; }
        startPractice("wrong", "本轮错题 · 重做", ids, 0);
        break;
      }
      case "select-exam": {
        examSetupCount = Number(el.dataset.count);
        render(true);
        break;
      }
      case "start-exam": startExam(Number(el.dataset.count || examSetupCount)); break;
      case "reset-all": resetAll(); break;
      default: break;
    }
  });

  /* ---------------- 启动 ---------------- */
  window.addEventListener("hashchange", function () { render(); });
  window.addEventListener("beforeunload", function (e) {
    if (session && session.mode === "exam" && !session.result) { e.preventDefault(); e.returnValue = ""; return ""; }
  });
  if (!location.hash || location.hash === "#/" || location.hash === "#") {
    try { history.replaceState(null, "", "#/home"); } catch (e) { location.hash = "#/home"; }
  }
  render();

  /* Service Worker（离线可用的渐进增强，仅 https/localhost 生效） */
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    });
  }
})();