(function () {
  "use strict";

  const ASSET_BASE =
    location.hostname.endsWith(".pages.dev") || location.hostname.endsWith(".workers.dev")
      ? "/r2/"
      : location.hostname === "localhost" || location.hostname === "127.0.0.1"
        ? "https://pub-20723960b1b2450c8623c91922a0f622.r2.dev/"
        : "https://progress-website.pages.dev/r2/";

  const STORAGE_KEYS = {
    gk: "gtedu_gk_progress",
    cpa: "gtedu_cpa_progress",
    cpaEx: "gtedu_cpa_ex_progress",
    notes: "gtedu_question_notes_v1",
    kpOverrides: "gtedu_cpa_kp_overrides_v1",
    cpaNotesCustom: "gtedu_cpa_notes_custom_v1",
    questionMeta: "gtedu_question_meta_v1",
    cpaHintLog: "gtedu_cpa_hint_log_v1",
    cpaClozeSelf: "gtedu_cpa_cloze_self_v1",
    backupMeta: "gtedu_backup_meta_v1",
    unified: "gtedu_user_data_v2",
  };

  const ERROR_LAYER_META = [
    { key: "点·概念口径", short: "点·概念口径", desc: "概念定义、计量属性、准则适用边界模糊" },
    { key: "线·套路分录", short: "线·套路分录", desc: "常规分录方向、科目对应或公式口径写错" },
    { key: "面·题眼识别", short: "面·题眼识别", desc: "未能从题干复杂条件中识别关键触发器/跨章信号" },
    { key: "态·时间审题", short: "态·时间审题", desc: "审题漏条件、时间节点错位、心态急躁或计算粗疏" },
  ];

  const SORT_OPTIONS = [
    "时间：最新优先",
    "时间：最早优先",
    "难度：由易到难",
    "难度：由难到易",
    "分值：高分优先",
    "分值：低分优先",
    "🎲 随机排序",
  ];

  const GK_DIFF_RANK = {
    "基础题": 1,
    "基础/中档": 2,
    "基础解答": 2,
    "基础/中档解答": 3,
    "基础/中档选考": 3,
    "中档题": 4,
    "中档解答": 5,
    "中档/小压轴": 6,
    "中档/压轴": 7,
    "小压轴": 8,
    "压轴/小压轴": 9,
    "压轴题": 10,
  };

  const CPA_DIFF_RANK = {
    "基础概念": 1,
    "实务计算": 2,
    "跨章综合": 3,
  };

  const STATUS_META = {
    "已掌握": { icon: "✅", cls: "status-ok", btnCls: "active-ok" },
    "待二刷": { icon: "🔁", cls: "status-rev", btnCls: "active-rev" },
    "卡壳": { icon: "🚩", cls: "status-stk", btnCls: "active-stk" },
    "未练习": { icon: "⬜", cls: "status-todo", btnCls: "" },
  };

  const PALETTE = [
    "#66c2a5", "#fc8d62", "#8da0cb", "#e78ac3",
    "#a6d854", "#ffd92f", "#e5c494", "#b3b3b3",
    "#60a5fa", "#34d399", "#fbbf24", "#f87171",
  ];

  const DATA = {
    gkTax: null,
    gkData: null,
    cpaTax: null,
    cpaData: null,
    cpaExamples: null,
    cpaTree: null,
    cpaExamMap: null,
    cpaNotes: null,
    cpaPlaybooks: null,
    cpaAnOcr: null,
  };

  let cpaAnOcrPromise = null;
  let activeLightboxPager = null;

  const LOADED_SUBJECTS = { gk: false, cpa: false };

  const PROGRESS = {
    gk: loadStorageMap(STORAGE_KEYS.gk),
    cpa: loadStorageMap(STORAGE_KEYS.cpa),
    cpaEx: loadStorageMap(STORAGE_KEYS.cpaEx),
  };

  const USER_DATA = {
    questionNotes: loadStorageMap(STORAGE_KEYS.notes),
    cpaKpOverrides: loadStorageMap(STORAGE_KEYS.kpOverrides),
    cpaNotesCustom: loadStorageMap(STORAGE_KEYS.cpaNotesCustom),
    questionMeta: loadStorageMap(STORAGE_KEYS.questionMeta),
    cpaHintLog: loadStorageMap(STORAGE_KEYS.cpaHintLog),
    cpaClozeSelf: loadStorageMap(STORAGE_KEYS.cpaClozeSelf),
    backupMeta: loadStorageMap(STORAGE_KEYS.backupMeta),
  };

  const CHARTS = new Map();

  const STATE = {
    subject: location.hash === "#gk" ? "gk" : "cpa",
    gk: {
      tab: "dash",
      dash: {
        preset: "默认：全国卷（一二文理）",
        province: "河南",
        tracks: ["理科", "文科", "不分文理"],
        metric: "分值占比（按150分权重）",
        yrMin: 2017,
        yrMax: 2026,
        series: [],
        onlyCurrent: false,
        u07InL13: false,
        dL1: null,
        dL2: null,
        dL3: null,
        chartKind: "pie",
        sort: "时间：最新优先",
        seed: 42,
        onlyAn: false,
        page: 1,
      },
      prac: {
        series: [],
        provs: [],
        tracks: ["理科", "文科", "不分文理"],
        qtypes: ["单选题", "多选题", "填空题", "解答题"],
        l1: "ALL",
        l2: "ALL",
        l3: "ALL",
        includeCross: true,
        yrMin: 2017,
        yrMax: 2026,
        tiers: ["S1-直接概念公式", "S2-衍生性质通法", "S3-母题策略拆解"],
        sort: "时间：最新优先",
        seed: 101,
        mode: "stu",
        onlyAn: false,
        statusFilter: "all",
        page: 1,
        expCount: 15,
        expTitle: "",
        expRandom: false,
      },
    },
    cpa: {
      tab: "dash",
      dash: {
        yrMin: 2019,
        yrMax: 2023,
        qtypes: ["单选", "多选", "计算分析", "综合"],
        abils: ["1级-了解", "2级-理解应用", "3级-综合实务"],
        metric: "分值占比（按小问分拆·总分500）",
        dL1: null,
        dL2: null,
        dL3: null,
        chartKind: "pie",
        sort: "时间：最新优先",
        seed: 42,
        page: 1,
      },
      prac: {
        gran: "sub",
        l1: "ALL",
        l2: "ALL",
        l3: "ALL",
        includeCross: true,
        yrMin: 2019,
        yrMax: 2023,
        qtypes: ["单选", "多选", "计算分析", "综合"],
        sort: "时间：最新优先",
        seed: 202,
        mode: "stu",
        statusFilter: "all",
        page: 1,
        expCount: 15,
        expTitle: "",
        expRandom: false,
        expAns: true,
      },
      tb: {
        l1: "ALL",
        l2: "ALL",
        l3: "ALL",
        sec: "ALL",
        kw: "",
        expandAll: false,
        statusFilter: "all",
        page: 1,
      },
      qmodalStuMode: true,
      mmCardMode: true,
      mmFullscreen: false,
      clozeTier: "standard",
      clozeFilter: "all",
      hintUi: {},
    },
  };

  // -------------------------------------------------------------------------
  // Utilities
  // -------------------------------------------------------------------------

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function assetUrl(rel) {
    if (!rel) return "";
    if (/^https?:\/\//i.test(rel)) return rel;
    return ASSET_BASE + String(rel).replace(/^\/+/, "");
  }

  function pad3(n) {
    return String(n).padStart(3, "0");
  }

  function fmtNum(val, digits) {
    const n = Number(val || 0);
    if (digits === 0) return String(Math.round(n));
    return Number(n.toFixed(digits)).toString();
  }

  function loadStorageMap(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveStorageMap(key, map) {
    try {
      localStorage.setItem(key, JSON.stringify(map));
    } catch (_) {
      showToast("⚠️ 浏览器本地存储空间不足，建议先导出备份。");
    }
  }

  function showToast(msg, type = "info") {
    const box = document.getElementById("toast-root");
    if (!box) return;
    const el = document.createElement("div");
    const cls = type === "success" || type === "warn" || type === "error" ? ` ${type}` : "";
    el.className = `toast-item${cls}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 2600);
  }

  function cnNumToInt(str) {
    const s = String(str || "").trim();
    if (!s) return NaN;
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    const digits = { "零": 0, "〇": 0, "一": 1, "二": 2, "两": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9 };
    const units = { "十": 10, "百": 100 };
    let total = 0;
    let current = 0;
    let seen = false;
    for (const ch of s) {
      if (Object.prototype.hasOwnProperty.call(digits, ch)) {
        current = digits[ch];
        seen = true;
      } else if (Object.prototype.hasOwnProperty.call(units, ch)) {
        const u = units[ch];
        total += (current === 0 && !seen ? 1 : current) * u;
        current = 0;
        seen = true;
      }
    }
    return seen ? total + current : NaN;
  }

  function parseNaturalKey(str) {
    return String(str || "")
      .split(/(\d+)/)
      .filter(Boolean)
      .map((part) => (/^\d+$/.test(part) ? parseInt(part, 10) : part));
  }

  function compareNaturalId(a, b) {
    const ka = parseNaturalKey(a);
    const kb = parseNaturalKey(b);
    const len = Math.max(ka.length, kb.length);
    for (let i = 0; i < len; i++) {
      if (i >= ka.length) return -1;
      if (i >= kb.length) return 1;
      const va = ka[i];
      const vb = kb[i];
      if (typeof va === "number" && typeof vb === "number") {
        if (va !== vb) return va - vb;
      } else {
        const cmp = String(va).localeCompare(String(vb), "zh-CN", { numeric: true });
        if (cmp !== 0) return cmp;
      }
    }
    return 0;
  }

  function parseChapterNum(chId, chName) {
    const mId = String(chId || "").match(/CH(\d+)/i);
    if (mId) return parseInt(mId[1], 10);
    const mCn = String(chName || "").match(/第([零〇一二两三四五六七八九十百\d]+)章/);
    if (mCn) {
      const n = cnNumToInt(mCn[1]);
      if (!Number.isNaN(n)) return n;
    }
    return 9999;
  }

  function parseSectionOrder(secId, secText) {
    const mId = String(secId || "").match(/-S(\d+)/i);
    if (mId) return parseInt(mId[1], 10);
    const mCn = String(secText || "").match(/第([零〇一二两三四五六七八九十百\d]+)节/);
    if (mCn) {
      const n = cnNumToInt(mCn[1]);
      if (!Number.isNaN(n)) return n;
    }
    return 9999;
  }

  const GK_NATIONAL_ORDER = [
    "新高考1卷",
    "新高考2卷",
    "全国1卷",
    "全国2卷",
    "全国3卷",
    "全国甲卷",
    "全国乙卷",
    "全国卷(甲/乙合)",
  ];

  function sortGkSeries(list) {
    return list.slice().sort((a, b) => {
      const ia = GK_NATIONAL_ORDER.indexOf(a);
      const ib = GK_NATIONAL_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return String(a).localeCompare(String(b), "zh-CN", { numeric: true });
    });
  }

  async function ensureCpaAnalysisOcr() {
    if (DATA.cpaAnOcr) return DATA.cpaAnOcr;
    if (!cpaAnOcrPromise) {
      cpaAnOcrPromise = fetchJsonChecked("./data/cpa_analysis_ocr.json")
        .then((obj) => {
          DATA.cpaAnOcr = obj || {};
          return DATA.cpaAnOcr;
        })
        .catch(() => {
          DATA.cpaAnOcr = {};
          return DATA.cpaAnOcr;
        });
    }
    return cpaAnOcrPromise;
  }

  async function copyTextToClipboard(text) {
    const val = String(text || "");
    if (!val) return false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = val;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  function updatePersonalDataBadge() {
    const btn = document.getElementById("btn-personal-data");
    if (!btn) return;
    const meta = USER_DATA.backupMeta || {};
    const unsaved = Number(meta.unsaved_changes || 0);
    let staleDays = 0;
    if (meta.last_export_at) {
      const t = Date.parse(meta.last_export_at);
      if (!Number.isNaN(t)) staleDays = (Date.now() - t) / (1000 * 3600 * 24);
    }
    const needWarn = unsaved >= 5 || (meta.last_export_at && staleDays >= 3);
    btn.innerHTML = needWarn
      ? `💾 个人数据 <span class="btn-badge-warn" title="已有 ${unsaved} 条新改动建议导出备份">${unsaved > 0 ? unsaved : "!"}</span>`
      : `💾 个人数据`;
  }

  function bumpUnsavedChanges() {
    const meta = USER_DATA.backupMeta || {};
    meta.unsaved_changes = Number(meta.unsaved_changes || 0) + 1;
    USER_DATA.backupMeta = meta;
    saveStorageMap(STORAGE_KEYS.backupMeta, meta);
    updatePersonalDataBadge();
  }

  function getErrorLayers(itemId) {
    const m = USER_DATA.questionMeta[itemId];
    return m && Array.isArray(m.error_layers) ? m.error_layers : [];
  }

  function buildNoteBoxHtml(itemId, placeholder) {
    const savedNote = USER_DATA.questionNotes[itemId] || "";
    const curLayers = new Set(getErrorLayers(itemId));
    return `
      <div class="cpa-note-box" style="margin-top:10px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap;">
          <strong style="font-size:13px;">✏️ 个人感悟与错因笔记（本地保存）</strong>
          <button type="button" class="btn btn-sm btn-ghost" data-save-qnote="${esc(itemId)}">💾 保存笔记</button>
        </div>
        <div class="error-layer-chips" data-err-group="${esc(itemId)}">
          <span class="muted" style="font-size:11.5px;">归因层级：</span>
          ${ERROR_LAYER_META.map(
            (em) =>
              `<button type="button" class="err-chip ${curLayers.has(em.key) ? "active" : ""}" data-err-toggle="${esc(itemId)}" data-err-key="${esc(em.key)}" title="${esc(em.desc)}">${esc(em.short)}</button>`
          ).join("")}
        </div>
        <textarea class="gb-textarea qnote-textarea" rows="2" data-qnote-input="${esc(itemId)}" placeholder="${esc(placeholder || "记录易错点、核心思路或个人感悟...")}">${esc(savedNote)}</textarea>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // CPA Journal Entry Engine (T-style Cards for Markmap, Notes, Answers)
  // -------------------------------------------------------------------------

  const _SIDE_RE = /^(差额借或贷|差额|借或贷|借|贷)(?:\s*[:：]\s*|\s+|$)/;
  const _ANY_SIDE_SPLIT_RE = /(?<!或)(?=(?:差额借或贷|借或贷|借|贷)\s*[:：]|差额\s*[:：])/g;

  function _extractAccountAndBasis(rawBody) {
    const s = String(rawBody || "").trim();
    if (!s) return { account: "", basis: "" };
    const norm = s.replace(/（/g, "(").replace(/）/g, ")");
    const idx = norm.indexOf("(");
    if (idx === -1) return { account: s, basis: "" };
    const inside = norm.slice(idx + 1).trim();
    if (inside.startsWith("或")) {
      return { account: s, basis: "" };
    }
    const acct = s.slice(0, idx).trim().replace(/[，,、]+$/, "");
    let basis = s.slice(idx).trim();
    if (basis.startsWith("(") && basis.endsWith(")")) {
      basis = basis.slice(1, -1).trim();
    } else if (basis.startsWith("（") && basis.endsWith("）")) {
      basis = basis.slice(1, -1).trim();
    }
    return { account: acct, basis };
  }

  function parseInlineEntry(raw) {
    const text = String(raw || "").trim().replace(/^`+|`+$/g, "").trim();
    if (!text) return null;
    if (!/(?:借|贷)\s*[:：]/.test(text)) return null;

    const rawChunks = text.split(/[；;]+/);
    const tokens = [];
    for (const chunk of rawChunks) {
      const c = chunk.trim();
      if (!c) continue;
      const parts = c.split(_ANY_SIDE_SPLIT_RE);
      for (const p of parts) {
        const ps = p.trim();
        if (ps) tokens.push(ps);
      }
    }

    const lines = [];
    let currentSide = "";
    for (const tok of tokens) {
      const m = tok.match(_SIDE_RE);
      let body = tok;
      if (m) {
        currentSide = m[1];
        body = tok.slice(m[0].length).trim();
      } else if (!currentSide) {
        return null;
      }
      if (!body) continue;

      const bodyNorm = body.replace(/（/g, "(").replace(/）/g, ")");
      const hasParen = bodyNorm.includes("(");
      const subParts = hasParen ? [body] : body.split("、");
      for (const sp of subParts) {
        const spTrim = sp.trim();
        if (!spTrim) continue;
        const { account, basis } = _extractAccountAndBasis(spTrim);
        if (!account) continue;
        lines.push({ side: currentSide, account, basis });
      }
    }

    if (lines.length < 2) return null;
    const sides = new Set(lines.map((l) => l.side));
    const hasDr = sides.has("借") || sides.has("借或贷") || sides.has("差额借或贷");
    const hasCr = sides.has("贷") || sides.has("借或贷") || sides.has("差额") || sides.has("差额借或贷");
    if (!hasDr || !hasCr) return null;
    return lines;
  }

  function _isCreditSide(side) {
    return side === "贷" || side === "差额" || side === "差额借或贷";
  }

  function entryLinesToCardHtml(lines, compactForMarkmap) {
    if (!lines || !lines.length) return "";
    const wrapCls = compactForMarkmap ? "mm-je-card" : "je-card";
    const lineCls = compactForMarkmap ? "mm-je-line" : "je-line";
    const sideCls = compactForMarkmap ? "mm-je-side" : "je-side";
    const drCls = compactForMarkmap ? "mm-je-dr" : "je-dr";
    const crCls = compactForMarkmap ? "mm-je-cr" : "je-cr";
    const acctCls = compactForMarkmap ? "mm-je-acct" : "je-acct";
    const basisCls = compactForMarkmap ? "mm-je-basis" : "je-basis";

    const rows = lines
      .map((ln) => {
        const isCr = _isCreditSide(ln.side);
        const sidePill = `<span class="${sideCls} ${isCr ? crCls : drCls}">${esc(ln.side)}</span>`;
        const acctSpan = `<span class="${acctCls}">${esc(ln.account)}</span>`;
        const basisSpan = ln.basis ? ` <span class="${basisCls}">(${esc(ln.basis)})</span>` : "";
        return `<div class="${lineCls}${isCr ? " is-credit" : ""}">${sidePill}${acctSpan}${basisSpan}</div>`;
      })
      .join("");
    return `<div class="${wrapCls}">${rows}</div>`;
  }

  function transformMdForMarkmap(mdText) {
    if (!STATE.cpa.mmCardMode) return mdText || "";
    const out = [];
    for (const line of String(mdText || "").split(/\r?\n/)) {
      const m = line.match(/^(\s*[-*]\s+)(?:([^`:\n]{1,36}?)\s*[:：]\s*)?`([^`\n]+)`\s*$/);
      if (m) {
        const parsed = parseInlineEntry(m[3]);
        if (parsed) {
          const prefix = m[2] ? `${m[2]}：` : "";
          out.push(`${m[1]}${prefix}${entryLinesToCardHtml(parsed, true)}`);
          continue;
        }
      }
      out.push(line);
    }
    return out.join("\n");
  }

  function renderOfficialAnswerHtml(rawText) {
    const lines = String(rawText || "").split(/\r?\n/);
    const blocks = [];
    let entryBuf = [];
    let proseBuf = [];

    const flushProse = () => {
      if (!proseBuf.length) return;
      blocks.push(`<div class="readable-text" style="margin:4px 0;">${esc(proseBuf.join("\n"))}</div>`);
      proseBuf = [];
    };
    const flushEntries = () => {
      if (!entryBuf.length) return;
      const joined = entryBuf.join("；");
      const parsed = parseInlineEntry(joined);
      if (parsed) {
        blocks.push(entryLinesToCardHtml(parsed, false));
      } else {
        blocks.push(`<div class="readable-text" style="margin:4px 0;">${esc(entryBuf.join("\n"))}</div>`);
      }
      entryBuf = [];
    };

    for (const ln of lines) {
      const t = ln.trim();
      if (_SIDE_RE.test(t) && (t.includes("：") || t.includes(":"))) {
        if (/^(?:借|借或贷)\s*[:：]/.test(t) && entryBuf.some((x) => /^(?:贷|差额)/.test(x.trim()))) {
          flushEntries();
        }
        flushProse();
        entryBuf.push(t);
      } else if (entryBuf.length && t && !/^[（(]?\d+[)）.、]|^【|^答案|^解析/.test(t) && t.length < 45 && /[——\-]|\d/.test(t)) {
        entryBuf.push(t);
      } else {
        flushEntries();
        proseBuf.push(ln);
      }
    }
    flushEntries();
    flushProse();
    return blocks.join("") || `<div class="readable-text">${esc(rawText)}</div>`;
  }

  // -------------------------------------------------------------------------
  // CPA Zero-Spoiler Hint Engine
  // -------------------------------------------------------------------------

  const _STEM_RISK_RULES = [
    [/所得税|税率/, "🎯 题干出现「所得税/税率」：主分录完成后，别忘了检查是否需要联动确认/冲回递延所得税！"],
    [/交易费用|佣金|手续费|审计费|评估费/, "🎯 题干出现「交易费用/中介费」：区分是计入当期损益（如投资收益/管理费用）还是资本化计入初始成本！"],
    [/增持|减持|丧失控制权|达到重大影响|剩余股权/, "🎯 题干涉及「增减持跨界转换」：先判是否跨越金融工具↔长投准则边界，原股权按公允还是账面结转？"],
    [/关联方|母公司|子公司|控股股东|同一控制/, "🎯 题干涉及「关联方/同控」：警惕权益性交易（进资本公积/留存收益）或内部未实现交易损益抵销！"],
    [/退货|质保|可变对价|合同变更|积分|主要责任人/, "🎯 题干涉及「特殊收入条款」：先核对控制权归属与可变对价/退货率估计限制条件！"],
    [/月\s*\d+\s*日|半年|年度中间|次月/, "🎯 题干含「年中时间节点」：折旧、摊销与实际利率计息务必核对起止月份权重！"],
  ];

  function buildQuestionHintData(q, tmaps) {
    const stem = String(q.stem || "");
    const hint1 = [];
    for (const [re, msg] of _STEM_RISK_RULES) {
      if (re.test(stem)) hint1.push(msg);
      if (hint1.length >= 3) break;
    }

    const pbData = DATA.cpaPlaybooks || {};
    const qPlays = (pbData.question_to_plays && pbData.question_to_plays[q.question_id]) || [];
    const guideQs = [];
    for (const ref of qPlays) {
      const chPb = pbData.chapters && pbData.chapters[ref.chapter_id];
      if (!chPb) continue;
      for (const stg of chPb.stages || []) {
        const pl = (stg.plays || []).find((x) => x.play_id === ref.play_id);
        if (pl && Array.isArray(pl.guide_questions)) {
          for (const gq of pl.guide_questions) {
            if (gq && !guideQs.includes(gq)) guideQs.push(gq);
          }
        }
      }
    }
    if (guideQs.length) {
      guideQs.slice(0, 3).forEach((gq) => hint1.push(`🧭 套路引导：${gq}`));
    } else {
      const uinfo = (tmaps && tmaps.l2 && tmaps.l2[q.l2_id]) || {};
      (uinfo.socratic_prompts || []).slice(0, 2).forEach((sp) => hint1.push(`💭 边界自问：${sp}`));
    }

    const kpIds = Array.isArray(q.kp_ids) ? q.kp_ids : [];
    const kpCount = Math.max(kpIds.length, 1);
    const treeKps = (DATA.cpaTree && DATA.cpaTree.kps_by_id) || {};
    if (kpCount >= 2) {
      const chs = new Set(kpIds.map((k) => (treeKps[k] ? treeKps[k].chapter_id : null)).filter(Boolean));
      const chSpan = chs.size >= 2 ? `（跨 ${chs.size} 章）` : "";
      hint1.push(`🕯️ 多考点综合预警：本题串联 ${kpCount} 个核心知识点${chSpan}，主分录写完后请自检“第二盏灯”是否点亮！`);
    }

    const priKid = q.primary_kp_id || kpIds[0] || "";
    const kpInfo = treeKps[priKid] || {};
    const uinfo = (tmaps && tmaps.l2 && tmaps.l2[q.l2_id]) || {};
    const coordPath = [kpInfo.chapter_name || uinfo.name, kpInfo.section_title, kpInfo.kp_title || q.kp_title]
      .filter(Boolean)
      .join(" › ");
    const l4Titles = (kpInfo.l4_l5_outline || [])
      .map((d) => (d && d.title ? String(d.title) : ""))
      .filter(Boolean)
      .slice(0, 6);

    return {
      hint1,
      coordPath,
      l4Titles,
      hint2Scope: q.hint2_scope || "",
    };
  }

  function recordHintUnlockLocal(qid, level, wroteEye) {
    const prev = USER_DATA.cpaHintLog[qid] || {};
    const nextLvl = Math.max(Number(prev.max_hint || 0), Number(level || 0));
    const nextEye = Boolean(prev.wrote_eye) || Boolean(wroteEye);
    USER_DATA.cpaHintLog[qid] = {
      max_hint: nextLvl,
      wrote_eye: nextEye,
      updated_at: new Date().toISOString().slice(0, 19).replace("T", " "),
    };
    saveStorageMap(STORAGE_KEYS.cpaHintLog, USER_DATA.cpaHintLog);
    syncUnifiedLocalData();
    bumpUnsavedChanges();
  }

  function buildCompactHintBarHtml(q, tmaps) {
    const qid = q.question_id;
    const ui = STATE.cpa.hintUi[qid] || { h1: false, h2: false, eye: false };
    const hd = buildQuestionHintData(q, tmaps);

    let panels = "";
    if (ui.eye) {
      panels += `
        <div class="hint-eye-box">
          <input type="text" class="gb-input" data-eye-input="${esc(qid)}" placeholder="写一句你的第一眼题眼（例如：5%→25% + 税率 → 跨准则重计量）" />
          <button type="button" class="btn btn-sm btn-primary" data-save-eye="${esc(qid)}">💾 存入笔记</button>
        </div>`;
    }
    if (ui.h1) {
      panels += `
        <div class="hint-panel">
          <strong>💡 提示 1：审题路标与防坑自检（0剧透）</strong>
          <ul>${(hd.hint1.length ? hd.hint1 : ["请先独立列出关键会计分录或计算口径。"]).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        </div>`;
    }
    if (ui.h2) {
      panels += `
        <div class="hint-panel">
          <strong>🧭 提示 2：封闭域坐标定位</strong>
          <ul>
            ${hd.coordPath ? `<li><strong>教材坐标</strong>：<code>${esc(hd.coordPath)}</code></li>` : ""}
            ${hd.l4Titles.length ? `<li><strong>下辖细目</strong>：${hd.l4Titles.map((t) => `<code>${esc(t)}</code>`).join(" ｜ ")}</li>` : ""}
            ${hd.hint2Scope ? `<li><strong>审题切口</strong>：${esc(hd.hint2Scope)}</li>` : ""}
          </ul>
        </div>`;
    }

    return `
      <div class="hint-bar" data-hint-wrap="${esc(qid)}">
        <div class="hint-bar-row">
          <span class="hint-bar-label">💡 渐进提示（0剧透）</span>
          <div class="hint-bar-btns">
            <button type="button" class="btn btn-sm btn-ghost ${ui.h1 ? "hint-btn-active" : ""}" data-toggle-hint="${esc(qid)}" data-hint-kind="h1">💡 提示1：审题防坑</button>
            <button type="button" class="btn btn-sm btn-ghost ${ui.h2 ? "hint-btn-active" : ""}" data-toggle-hint="${esc(qid)}" data-hint-kind="h2">🧭 提示2：教材坐标</button>
            <button type="button" class="btn btn-sm btn-ghost ${ui.eye ? "hint-btn-active" : ""}" data-toggle-hint="${esc(qid)}" data-hint-kind="eye">✍️ 记一句题眼</button>
          </div>
        </div>
        ${panels}
      </div>
    `;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleWithSeed(arr, seed) {
    const out = arr.slice();
    const rand = mulberry32(seed);
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function sortQuestions(list, mode, diffRankMap, seed, tieFn) {
    if (mode === "🎲 随机排序") {
      return shuffleWithSeed(list, seed);
    }
    const out = list.slice();
    out.sort((a, b) => {
      if (mode === "时间：最新优先") {
        if (b.year !== a.year) return b.year - a.year;
        return tieFn(a, b);
      }
      if (mode === "时间：最早优先") {
        if (a.year !== b.year) return a.year - b.year;
        return tieFn(a, b);
      }
      if (mode === "难度：由易到难") {
        const ra = diffRankMap[a.difficulty_band] || 5;
        const rb = diffRankMap[b.difficulty_band] || 5;
        if (ra !== rb) return ra - rb;
        if (a.points !== b.points) return a.points - b.points;
        return b.year - a.year;
      }
      if (mode === "难度：由难到易") {
        const ra = diffRankMap[a.difficulty_band] || 5;
        const rb = diffRankMap[b.difficulty_band] || 5;
        if (ra !== rb) return rb - ra;
        if (b.points !== a.points) return b.points - a.points;
        return b.year - a.year;
      }
      if (mode === "分值：高分优先") {
        if (b.points !== a.points) return b.points - a.points;
        return b.year - a.year;
      }
      if (mode === "分值：低分优先") {
        if (a.points !== b.points) return a.points - b.points;
        return b.year - a.year;
      }
      return 0;
    });
    return out;
  }

  function statusBadgeHtml(status) {
    const m = STATUS_META[status] || STATUS_META["未练习"];
    return `<span class="status-badge ${m.cls}">${m.icon} ${esc(status)}</span>`;
  }

  function filterByStatus(items, idKey, progressMap, filterCode) {
    if (filterCode === "all") return items;
    if (filterCode === "focus") {
      return items.filter((x) => {
        const s = progressMap[x[idKey]];
        return s === "卡壳" || s === "待二刷";
      });
    }
    if (filterCode === "未练习") {
      return items.filter((x) => {
        const s = progressMap[x[idKey]] || "未练习";
        return s !== "已掌握" && s !== "待二刷" && s !== "卡壳";
      });
    }
    return items.filter((x) => progressMap[x[idKey]] === filterCode);
  }

  function buildStatusPanelHtml(items, idKey, progressMap, currentCode, unitLabel) {
    const total = items.length;
    let ok = 0;
    let rev = 0;
    let stk = 0;
    for (const it of items) {
      const st = progressMap[it[idKey]];
      if (st === "已掌握") ok++;
      else if (st === "待二刷") rev++;
      else if (st === "卡壳") stk++;
    }
    const todo = total - ok - rev - stk;
    const focus = rev + stk;
    const pct = total > 0 ? (ok / total) * 100 : 0;

    const opts = [
      ["all", `全部 (${total})`],
      ["focus", `🔥 重点复盘·卡壳+待二刷 (${focus})`],
      ["卡壳", `🚩 仅看卡壳 (${stk})`],
      ["待二刷", `🔁 仅看待二刷 (${rev})`],
      ["未练习", `⬜ 未练习 (${todo})`],
      ["已掌握", `✅ 已掌握 (${ok})`],
    ];

    return `
      <div class="progress-panel">
        <div class="progress-text">
          封闭域掌握进度：${ok} / ${total} ${esc(unitLabel)}已掌握 ｜ 🔁 待二刷 ${rev} ｜ 🚩 卡壳 ${stk} ｜ ⬜ 未练习 ${todo}
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${pct.toFixed(1)}%"></div>
        </div>
        <div class="chip-group" data-role="status-filter-chips">
          ${opts
            .map(
              ([code, lbl]) =>
                `<button type="button" class="chip ${currentCode === code ? "active" : ""}" data-status-code="${esc(code)}">${esc(lbl)}</button>`
            )
            .join("")}
        </div>
      </div>
    `;
  }

  function buildStatusButtonsHtml(itemId, progressMap) {
    const cur = progressMap[itemId] || "未练习";
    const hint =
      cur !== "未练习"
        ? `当前状态：${STATUS_META[cur].icon} ${esc(cur)}（再次点击按钮可取消）`
        : "点击左侧按钮标记做题状态，支持按「卡壳 / 待二刷」一键筛题";
    return `
      <div class="status-actions" data-item-id="${esc(itemId)}">
        <button type="button" class="st-btn ${cur === "已掌握" ? "active-ok" : ""}" data-set-status="已掌握">✅ 已掌握</button>
        <button type="button" class="st-btn ${cur === "待二刷" ? "active-rev" : ""}" data-set-status="待二刷">🔁 待二刷</button>
        <button type="button" class="st-btn ${cur === "卡壳" ? "active-stk" : ""}" data-set-status="卡壳">🚩 卡壳</button>
        ${cur !== "未练习" ? `<button type="button" class="st-btn" data-set-status="__clear__">↩️ 重置</button>` : ""}
        <span class="status-hint">${hint}</span>
      </div>
    `;
  }

  function handleStatusClick(itemId, targetStatus, progressMap, storageKey) {
    const cur = progressMap[itemId] || "未练习";
    if (targetStatus === "__clear__") {
      delete progressMap[itemId];
      showToast("↩️ 已重置为「未练习」");
    } else if (cur === targetStatus) {
      delete progressMap[itemId];
      showToast(`↩️ 已取消「${targetStatus}」标记，恢复为「未练习」`);
    } else {
      progressMap[itemId] = targetStatus;
      const icon = STATUS_META[targetStatus].icon;
      showToast(`${icon} 已标记为「${targetStatus}」（上方筛选器可随时汇总复盘）`);
    }
    saveStorageMap(storageKey, progressMap);
    syncUnifiedLocalData();
    bumpUnsavedChanges();
  }

  function buildPagerHtml(page, totalPages, totalItems, unitLabel, extraText) {
    return `
      <div class="pager">
        <button type="button" class="btn btn-sm" data-page-act="prev" ${page <= 1 ? "disabled" : ""}>‹ 上一页</button>
        <span>第 <strong>${page}</strong> / ${totalPages} 页（共 ${totalItems} ${esc(unitLabel)}）${extraText ? " · " + esc(extraText) : ""}</span>
        <button type="button" class="btn btn-sm" data-page-act="next" ${page >= totalPages ? "disabled" : ""}>下一页 ›</button>
      </div>
    `;
  }

  // -------------------------------------------------------------------------
  // Lazy Hydration inside <details> (Scan galleries, Textbook Browser, Ex)
  // -------------------------------------------------------------------------

  function hydrateScanGallery(detailsEl) {
    if (detailsEl.dataset.loaded === "1") return;
    detailsEl.dataset.loaded = "1";
    const slot = detailsEl.querySelector(".lazy-slot");
    if (!slot) return;
    let items = [];
    try {
      items = JSON.parse(detailsEl.getAttribute("data-lazy-items") || "[]");
    } catch (_) {
      items = [];
    }
    if (!items.length) {
      slot.innerHTML = `<div class="q-meta">暂无可展示的图片。</div>`;
      return;
    }
    slot.innerHTML = `<div class="scan-gallery">${items
      .map((it) => {
        const cap = it.caption ? `<div class="scan-caption">${esc(it.caption)}</div>` : "";
        return `
          <div class="scan-figure">
            ${cap}
            <img class="q-img" loading="lazy" src="${esc(assetUrl(it.img))}" alt="${esc(it.caption || "原页扫描")}" data-zoom-title="${esc(it.caption || "原页高清扫描")}" />
          </div>
        `;
      })
      .join("")}</div>`;
  }

  function hydratePageBrowser(detailsEl) {
    if (detailsEl.dataset.loaded === "1") return;
    detailsEl.dataset.loaded = "1";
    const slot = detailsEl.querySelector(".tb-browser-slot");
    if (!slot) return;

    const isDiscrete = detailsEl.hasAttribute("data-page-browser");
    const ocrSource = detailsEl.getAttribute("data-ocr-source") || "";
    const hasOcr = ocrSource === "cpa_an";

    let pages = [];
    let curIdx = 0;
    let startP = 1;
    let minP = 1;
    let maxP = 1;
    let curP = 1;
    let chName = "官方教材";
    let exactTxt = "";

    if (isDiscrete) {
      try {
        pages = JSON.parse(detailsEl.getAttribute("data-pages") || "[]");
      } catch (_) {}
      if (!pages.length) {
        slot.innerHTML = `<div class="q-meta">暂无可翻阅的原书页面。</div>`;
        return;
      }
    } else {
      startP = Number(detailsEl.getAttribute("data-tb-start") || 1);
      const endP = Number(detailsEl.getAttribute("data-tb-end") || startP);
      minP = Number(detailsEl.getAttribute("data-tb-ch-start") || startP);
      maxP = Number(detailsEl.getAttribute("data-tb-ch-end") || Math.max(endP, minP));
      if (minP > maxP) maxP = minP;
      curP = Math.max(minP, Math.min(maxP, startP));
      chName = detailsEl.getAttribute("data-tb-name") || "官方教材";
      exactTxt = detailsEl.getAttribute("data-tb-exact") || "";
    }

    slot.innerHTML = `
      <div class="scan-figure">
        <div class="page-topbar">
          <div class="scan-caption" data-tb-cap style="margin-bottom:0;"></div>
          <div class="page-topbar-actions">
            <span class="page-index-badge" data-tb-badge></span>
            ${hasOcr ? `<button type="button" class="btn btn-sm btn-ghost" data-ocr-toggle>📄 展开当前页 OCR 文本</button>` : ""}
          </div>
        </div>
        <div class="page-stage">
          <img class="page-stage-img" loading="lazy" data-tb-img alt="原书扫描页" />
          <div class="page-zone page-zone-prev" data-zone-act="prev" title="点击左侧上一页"><span class="page-zone-hint">‹</span></div>
          <div class="page-zone page-zone-zoom" data-zone-act="zoom" title="点击中间放大预览（放大后也可翻页）"><span class="page-zone-hint">🔍 放大</span></div>
          <div class="page-zone page-zone-next" data-zone-act="next" title="点击右侧下一页"><span class="page-zone-hint">›</span></div>
        </div>
        <div class="page-stage-tip">提示：点击图片左侧翻上一页 · 点击中间放大（最上层可继续翻页） · 点击右侧翻下一页</div>
        ${
          hasOcr
            ? `<div class="ocr-text-panel hidden" data-ocr-panel>
                <div class="ocr-text-head">
                  <span data-ocr-title>当前页 OCR 文本</span>
                  <button type="button" class="btn btn-sm btn-ghost" data-ocr-copy>📋 一键复制</button>
                </div>
                <pre class="ocr-text-body" data-ocr-body>正在准备 OCR 文本...</pre>
              </div>`
            : ""
        }
      </div>
    `;

    const capEl = slot.querySelector("[data-tb-cap]");
    const badgeEl = slot.querySelector("[data-tb-badge]");
    const imgEl = slot.querySelector("[data-tb-img]");
    const prevZone = slot.querySelector("[data-zone-act='prev']");
    const zoomZone = slot.querySelector("[data-zone-act='zoom']");
    const nextZone = slot.querySelector("[data-zone-act='next']");
    const ocrToggleBtn = slot.querySelector("[data-ocr-toggle]");
    const ocrPanel = slot.querySelector("[data-ocr-panel]");
    const ocrTitleEl = slot.querySelector("[data-ocr-title]");
    const ocrCopyBtn = slot.querySelector("[data-ocr-copy]");
    const ocrBodyEl = slot.querySelector("[data-ocr-body]");

    let curState = { src: "", caption: "", hint: "", hasPrev: false, hasNext: false, pageNum: 1 };

    const refreshOcrIfVisible = async () => {
      if (!hasOcr || !ocrPanel || ocrPanel.classList.contains("hidden")) return;
      if (ocrTitleEl) ocrTitleEl.textContent = `第 ${curState.pageNum} 页 OCR 文本（可直接选中或一键复制）`;
      if (ocrBodyEl) ocrBodyEl.textContent = "正在加载当前页 OCR 文本...";
      const map = await ensureCpaAnalysisOcr();
      const txt = map[String(curState.pageNum)] || "";
      if (ocrBodyEl) ocrBodyEl.textContent = txt || "（当前页暂无 OCR 文本缓存）";
    };

    const renderView = () => {
      if (isDiscrete) {
        const item = pages[curIdx];
        const pno = item.page || curIdx + 1;
        const cap = item.caption || `第 ${pno} 页`;
        const src = assetUrl(item.img);
        curState = {
          src,
          caption: cap,
          hint: `第 ${curIdx + 1} / ${pages.length} 页（p.${pno}）· 点左/右侧或按 ← → 翻页`,
          hasPrev: curIdx > 0,
          hasNext: curIdx < pages.length - 1,
          pageNum: pno,
        };
        if (badgeEl) badgeEl.textContent = `${curIdx + 1} / ${pages.length}（p.${pno}）`;
      } else {
        const cap = `2026 CPA《会计》教材第 ${curP} 页（${chName}${exactTxt ? ` · 核心页 ${exactTxt}` : ""}）`;
        const src = assetUrl(`cpa_tb/p${pad3(curP)}.webp`);
        curState = {
          src,
          caption: cap,
          hint: `第 ${curP} 页（本章 p.${minP}–${maxP}）· 点左/右侧或按 ← → 翻页`,
          hasPrev: curP > minP,
          hasNext: curP < maxP,
          pageNum: curP,
        };
        if (badgeEl) badgeEl.textContent = `p.${curP} / ${minP}–${maxP}`;
      }

      if (capEl) capEl.textContent = curState.caption;
      if (imgEl) {
        imgEl.src = curState.src;
        imgEl.setAttribute("data-zoom-title", curState.caption);
      }
      if (prevZone) prevZone.classList.toggle("is-disabled", !curState.hasPrev);
      if (nextZone) nextZone.classList.toggle("is-disabled", !curState.hasNext);
      refreshOcrIfVisible();
    };

    const goPrev = () => {
      if (isDiscrete) {
        if (curIdx <= 0) return false;
        curIdx -= 1;
      } else {
        if (curP <= minP) return false;
        curP -= 1;
      }
      renderView();
      return true;
    };

    const goNext = () => {
      if (isDiscrete) {
        if (curIdx >= pages.length - 1) return false;
        curIdx += 1;
      } else {
        if (curP >= maxP) return false;
        curP += 1;
      }
      renderView();
      return true;
    };

    const pagerCtx = {
      getState: () => curState,
      prev: goPrev,
      next: goNext,
    };

    if (prevZone) {
      prevZone.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!goPrev()) showToast("已是第一页");
      });
    }
    if (nextZone) {
      nextZone.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!goNext()) showToast("已是最后一页");
      });
    }
    if (zoomZone) {
      zoomZone.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openLightbox(curState.src, curState.caption, pagerCtx);
      });
    }

    if (hasOcr && ocrToggleBtn && ocrPanel) {
      ocrToggleBtn.addEventListener("click", async () => {
        const willShow = ocrPanel.classList.contains("hidden");
        ocrPanel.classList.toggle("hidden", !willShow);
        ocrToggleBtn.textContent = willShow ? "📄 收起当前页 OCR 文本" : "📄 展开当前页 OCR 文本";
        if (willShow) await refreshOcrIfVisible();
      });
    }

    if (hasOcr && ocrCopyBtn && ocrBodyEl) {
      ocrCopyBtn.addEventListener("click", async () => {
        const ok = await copyTextToClipboard(ocrBodyEl.textContent || "");
        showToast(ok ? `📋 已复制第 ${curState.pageNum} 页 OCR 文本` : "⚠️ 复制失败，请手动选中复制");
      });
    }

    renderView();
  }

  document.addEventListener(
    "toggle",
    (e) => {
      const target = e.target;
      if (!(target instanceof HTMLDetailsElement) || !target.open) return;
      if (target.hasAttribute("data-lazy-gallery")) {
        hydrateScanGallery(target);
      }
      if (target.hasAttribute("data-tb-browser") || target.hasAttribute("data-page-browser")) {
        hydratePageBrowser(target);
      }
    },
    true
  );

  // -------------------------------------------------------------------------
  // ECharts Rendering
  // -------------------------------------------------------------------------

  function getChart(elId) {
    const el = document.getElementById(elId);
    if (!el || !window.echarts) return null;
    let chart = CHARTS.get(elId);
    if (chart && chart.getDom() !== el) {
      chart.dispose();
      chart = null;
    }
    if (!chart) {
      chart = window.echarts.init(el);
      CHARTS.set(elId, chart);
    }
    return chart;
  }

  function resizeAllCharts() {
    requestAnimationFrame(() => {
      for (const [id, chart] of CHARTS.entries()) {
        const dom = document.getElementById(id);
        if (dom && dom.offsetParent !== null) {
          chart.resize();
        }
      }
    });
  }

  window.addEventListener("resize", () => {
    for (const [id, chart] of CHARTS.entries()) {
      const dom = document.getElementById(id);
      if (dom && dom.offsetParent !== null) {
        chart.resize();
      }
    }
  });

  function renderDonutChart(elId, aggRows, title, onClickId) {
    const chart = getChart(elId);
    if (!chart) return;
    const isNarrow = window.innerWidth < 760;
    const data = aggRows.map((r, i) => ({
      id: r.id,
      name: r.name,
      value: Number(r.val.toFixed(2)),
      pct: r.pct,
      pts: r.pts,
      qCount: r.qCount,
      itemStyle: { color: PALETTE[i % PALETTE.length] },
    }));

    chart.off("click");
    chart.setOption(
      {
        title: {
          text: title,
          left: 8,
          top: 4,
          textStyle: { fontSize: 13.5, fontWeight: 600, color: "#0f172a" },
        },
        tooltip: {
          trigger: "item",
          formatter: (p) => {
            const d = p.data;
            return (
              `<strong>${esc(d.name)}</strong><br/>` +
              `占比：${d.pct.toFixed(1)}%<br/>` +
              `总分值：${fmtNum(d.pts, 1)} 分<br/>` +
              `题数/项数：${d.qCount}`
            );
          },
        },
        legend: isNarrow
          ? {
              type: "scroll",
              orient: "horizontal",
              bottom: 0,
              left: "center",
              textStyle: { fontSize: 11.5 },
            }
          : {
              type: "scroll",
              orient: "vertical",
              right: 4,
              top: 42,
              bottom: 12,
              width: 210,
              textStyle: { fontSize: 12, overflow: "truncate", width: 175 },
            },
        series: [
          {
            type: "pie",
            radius: isNarrow ? ["36%", "64%"] : ["42%", "74%"],
            center: isNarrow ? ["50%", "44%"] : ["33%", "54%"],
            avoidLabelOverlap: true,
            itemStyle: { borderColor: "#ffffff", borderWidth: 2 },
            label: { show: false },
            emphasis: {
              scale: true,
              scaleSize: 6,
              label: { show: false },
            },
            data,
          },
        ],
      },
      true
    );

    chart.on("click", (params) => {
      if (params && params.data && params.data.id && onClickId) {
        onClickId(params.data.id);
      }
    });
  }

  function renderSunburstChart(elId, items, valFn, title) {
    const chart = getChart(elId);
    if (!chart) return;
    const l1Map = new Map();
    for (const it of items) {
      const v = valFn(it);
      if (v <= 0) continue;
      if (!l1Map.has(it.l1_name)) l1Map.set(it.l1_name, new Map());
      const l2Map = l1Map.get(it.l1_name);
      if (!l2Map.has(it.l2_name)) l2Map.set(it.l2_name, new Map());
      const l3Map = l2Map.get(it.l2_name);
      l3Map.set(it.l3_name, (l3Map.get(it.l3_name) || 0) + v);
    }

    const tree = [];
    let cIdx = 0;
    for (const [l1Name, l2Map] of l1Map.entries()) {
      const children2 = [];
      const baseColor = PALETTE[cIdx % PALETTE.length];
      cIdx++;
      for (const [l2Name, l3Map] of l2Map.entries()) {
        const children3 = [];
        for (const [l3Name, v] of l3Map.entries()) {
          children3.push({ name: l3Name, value: Number(v.toFixed(2)) });
        }
        children2.push({ name: l2Name, children: children3 });
      }
      tree.push({
        name: l1Name,
        itemStyle: { color: baseColor },
        children: children2,
      });
    }

    chart.off("click");
    chart.setOption(
      {
        title: {
          text: title,
          left: 8,
          top: 4,
          textStyle: { fontSize: 13.5, fontWeight: 600, color: "#0f172a" },
        },
        tooltip: {
          trigger: "item",
          formatter: (p) => {
            const path = (p.treePathInfo || []).slice(1).map((x) => esc(x.name)).join(" › ");
            return `${path || esc(p.name)}<br/>累计值：<strong>${fmtNum(p.value, 1)}</strong>`;
          },
        },
        series: [
          {
            type: "sunburst",
            data: tree,
            radius: ["12%", "90%"],
            center: ["50%", "54%"],
            sort: undefined,
            emphasis: { focus: "ancestor" },
            levels: [
              {},
              { r0: "12%", r: "38%", label: { rotate: "radial", fontSize: 11, minAngle: 12 } },
              { r0: "38%", r: "67%", label: { align: "right", fontSize: 10.5, minAngle: 8 } },
              { r0: "67%", r: "90%", label: { position: "outside", silent: false, show: false } },
            ],
          },
        ],
      },
      true
    );
  }

  function renderTrendChart(elId, years, barVals, lineVals, title, barName, lineName, y1Name, y2Name) {
    const chart = getChart(elId);
    if (!chart) return;
    chart.setOption(
      {
        title: {
          text: title,
          left: 6,
          top: 4,
          textStyle: { fontSize: 13.5, fontWeight: 600, color: "#0f172a" },
        },
        tooltip: { trigger: "axis" },
        legend: { top: 30, data: [barName, lineName], textStyle: { fontSize: 12 } },
        grid: { left: 46, right: 46, top: 68, bottom: 28 },
        xAxis: { type: "category", data: years.map(String) },
        yAxis: [
          { type: "value", name: y1Name, nameTextStyle: { fontSize: 11 } },
          { type: "value", name: y2Name, nameTextStyle: { fontSize: 11 }, splitLine: { show: false } },
        ],
        series: [
          {
            name: barName,
            type: "bar",
            data: barVals,
            itemStyle: { color: "#4C78A8", borderRadius: [4, 4, 0, 0] },
          },
          {
            name: lineName,
            type: "line",
            yAxisIndex: 1,
            data: lineVals,
            symbol: "circle",
            symbolSize: 7,
            lineStyle: { color: "#F58518", width: 2.5 },
            itemStyle: { color: "#F58518" },
          },
        ],
      },
      true
    );
  }

  function renderHeatmapChart(elId, xYears, yTypes, pointsList, title, digits) {
    const chart = getChart(elId);
    if (!chart) return;
    const maxVal = Math.max(1, ...pointsList.map((p) => p[2]));
    chart.setOption(
      {
        title: {
          text: title,
          left: 6,
          top: 4,
          textStyle: { fontSize: 13.5, fontWeight: 600, color: "#0f172a" },
        },
        tooltip: {
          position: "top",
          formatter: (p) =>
            `${esc(yTypes[p.value[1]])} · ${esc(xYears[p.value[0]])}年<br/>累计分值：<strong>${fmtNum(p.value[2], digits)}</strong>`,
        },
        grid: { left: 76, right: 20, top: 44, bottom: 32 },
        xAxis: { type: "category", data: xYears.map(String), splitArea: { show: true } },
        yAxis: { type: "category", data: yTypes, splitArea: { show: true } },
        visualMap: {
          min: 0,
          max: maxVal,
          show: false,
          inRange: { color: ["#eff6ff", "#bfdbfe", "#60a5fa", "#2563eb", "#1e3a8a"] },
        },
        series: [
          {
            type: "heatmap",
            data: pointsList,
            label: {
              show: true,
              formatter: (p) => (p.value[2] > 0 ? fmtNum(p.value[2], digits) : "0"),
              fontSize: 11,
            },
          },
        ],
      },
      true
    );
  }

  // -------------------------------------------------------------------------
  // Lightbox & Print Helpers
  // -------------------------------------------------------------------------

  function syncLightboxFromPager() {
    if (!activeLightboxPager) return;
    const st = activeLightboxPager.getState();
    const img = document.getElementById("lightbox-img");
    const ttl = document.getElementById("lightbox-title");
    const hintEl = document.getElementById("lightbox-pager-hint");
    const prevZ = document.getElementById("lightbox-zone-prev");
    const nextZ = document.getElementById("lightbox-zone-next");
    if (img) img.src = st.src;
    if (ttl) ttl.textContent = st.caption || "原题高清大图";
    if (hintEl) hintEl.textContent = st.hint || "";
    if (prevZ) {
      prevZ.classList.remove("hidden");
      prevZ.classList.toggle("is-disabled", !st.hasPrev);
    }
    if (nextZ) {
      nextZ.classList.remove("hidden");
      nextZ.classList.toggle("is-disabled", !st.hasNext);
    }
  }

  function openLightbox(src, title, pagerCtx = null) {
    const lb = document.getElementById("lightbox");
    const img = document.getElementById("lightbox-img");
    const ttl = document.getElementById("lightbox-title");
    const hintEl = document.getElementById("lightbox-pager-hint");
    const prevZ = document.getElementById("lightbox-zone-prev");
    const nextZ = document.getElementById("lightbox-zone-next");
    if (!lb || !img) return;
    activeLightboxPager = pagerCtx;
    if (activeLightboxPager) {
      syncLightboxFromPager();
    } else {
      img.src = src;
      if (ttl) ttl.textContent = title || "原题高清大图";
      if (hintEl) hintEl.textContent = "";
      if (prevZ) prevZ.classList.add("hidden");
      if (nextZ) nextZ.classList.add("hidden");
    }
    lb.hidden = false;
  }

  function closeLightbox() {
    const lb = document.getElementById("lightbox");
    const img = document.getElementById("lightbox-img");
    const prevZ = document.getElementById("lightbox-zone-prev");
    const nextZ = document.getElementById("lightbox-zone-next");
    const hintEl = document.getElementById("lightbox-pager-hint");
    activeLightboxPager = null;
    if (lb) lb.hidden = true;
    if (img) img.src = "";
    if (prevZ) prevZ.classList.add("hidden");
    if (nextZ) nextZ.classList.add("hidden");
    if (hintEl) hintEl.textContent = "";
  }

  function triggerPrintSheet(htmlContent) {
    const sheet = document.getElementById("print-sheet");
    if (!sheet) {
      showToast("⚠️ 打印容器未就绪，请刷新页面重试", "warn");
      return;
    }
    showToast("🖨️ 已生成练习卷排版，请在打印窗口中选择「另存为 PDF」", "success");
    sheet.innerHTML = htmlContent;
    const imgs = Array.from(sheet.querySelectorAll("img"));
    if (imgs.length === 0) {
      setTimeout(() => window.print(), 60);
      return;
    }
    let done = 0;
    const total = imgs.length;
    let printed = false;
    const go = () => {
      if (printed) return;
      printed = true;
      setTimeout(() => window.print(), 80);
    };
    const onDone = () => {
      done++;
      if (done >= total) go();
    };
    imgs.forEach((im) => {
      if (im.complete) {
        onDone();
      } else {
        im.addEventListener("load", onDone, { once: true });
        im.addEventListener("error", onDone, { once: true });
      }
    });
    setTimeout(go, 6000);
  }

  // -------------------------------------------------------------------------
  // Subject A: 高考数学
  // -------------------------------------------------------------------------

  function buildGkTaxonomyMaps(u07InL13) {
    const tax = DATA.gkTax;
    const l1 = {};
    const l2 = {};
    const l3 = {};
    for (const x of tax.l1_themes) {
      l1[x.id] = Object.assign({}, x);
    }
    for (const u of tax.l2_units) {
      const uc = Object.assign({}, u);
      if (uc.id === "U07" && u07InL13) uc.l1_id = "L1-3";
      l2[uc.id] = uc;
      for (const t of uc.l3_topics) {
        l3[t.id] = Object.assign({}, t, { l2_id: uc.id, l1_id: uc.l1_id });
      }
    }
    return { l1, l2, l3 };
  }

  function enrichGkQuestions(tmaps, u07InL13) {
    return DATA.gkData.questions.map((q) => {
      let l1Id = q.l1_id;
      if (q.l2_id === "U07" && u07InL13) l1Id = "L1-3";
      else if (tmaps.l2[q.l2_id]) l1Id = tmaps.l2[q.l2_id].l1_id;

      const l1Info = tmaps.l1[l1Id] || { name: l1Id };
      const l2Info = tmaps.l2[q.l2_id] || { name: q.l2_id, course_type: "", is_current: true };
      const l3Info = tmaps.l3[q.l3_id] || { name: q.l3_id, strategy_tier: "S2-衍生性质通法" };
      return Object.assign({}, q, {
        l1_id: l1Id,
        l1_name: l1Info.name,
        l2_name: `${q.l2_id} ${l2Info.name}`,
        l2_short: l2Info.name,
        l3_name: l3Info.name,
        strategy_tier: l3Info.strategy_tier || "",
        course_type: l2Info.course_type || "",
        is_current_curriculum: l2Info.is_current !== false,
      });
    });
  }

  function getGkDefaultSeriesForPreset(preset) {
    const papers = DATA.gkData.papers;
    const set = new Set();
    for (const p of papers) {
      if (preset === "默认：全国卷（一二文理）" && p.is_default_national) set.add(p.series);
      else if (preset === "全部教育部全国卷（含甲/3卷）" && p.is_national) set.add(p.series);
      else if (preset !== "默认：全国卷（一二文理）" && preset !== "全部教育部全国卷（含甲/3卷）") set.add(p.series);
    }
    return sortGkSeries(Array.from(set));
  }

  function gkCardExtrasHtml(q, uinfo, showOpenPdf) {
    const anImgs = q.analysis_imgs || [];
    const anPages = q.analysis_pages || [];
    const ovImgs = q.overview_imgs || [];
    const ovPages = q.analysis_overview_pages || [];
    const akind = q.analysis_kind || "官方考试分析";
    const btitle = q.analysis_book_title || "";

    let actionsHtml = "";
    if (anImgs.length) {
      const pLbl =
        anPages.length > 1 ? `p.${anPages[0]}–${anPages[anPages.length - 1]}` : `p.${anPages[0] || ""}`;
      const lazyItems = anImgs.map((img, i) => ({
        img,
        page: anPages[i] || i + 1,
        caption: `${btitle} · 第 ${anPages[i] || i + 1} 页`,
      }));
      actionsHtml += `
        <details class="inner-fold" data-page-browser data-pages="${esc(JSON.stringify(lazyItems))}">
          <summary>📖 查看${esc(akind)}原页（${esc(btitle)} · ${esc(pLbl)}）</summary>
          <div class="inner-fold-body">
            <div class="q-meta">高清官方原书扫描页（查看命题人考查目标、解题思路与试题评价，免OCR错字）：</div>
            <div class="tb-browser-slot"><div class="q-meta">展开后可翻看官方分析原页...</div></div>
          </div>
        </details>
      `;
    }

    if (ovImgs.length) {
      const ovLbl =
        ovPages.length > 1 ? `p.${ovPages[0]}–${ovPages[ovPages.length - 1]}` : `p.${ovPages[0] || ""}`;
      const lazyOv = ovImgs.map((img, i) => ({
        img,
        page: ovPages[i] || i + 1,
        caption: `${btitle} · 总体评价第 ${ovPages[i] || i + 1} 页`,
      }));
      actionsHtml += `
        <details class="inner-fold" data-page-browser data-pages="${esc(JSON.stringify(lazyOv))}">
          <summary>📋 查看 ${q.year} 全国卷总体评价（${esc(ovLbl)}）</summary>
          <div class="inner-fold-body">
            <div class="tb-browser-slot"><div class="q-meta">展开后可翻看总体评价页...</div></div>
          </div>
        </details>
      `;
    }

    if (!anImgs.length) {
      actionsHtml += `<div class="q-meta">暂未收录该卷官方考试分析 PDF（当前已关联 2017–2019、2023–2026 全国卷）</div>`;
    }

    const pdfBtn =
      showOpenPdf && q.paper_pdf
        ? `<div class="extras-row"><a class="btn btn-sm btn-link" href="${esc(assetUrl(q.paper_pdf))}" target="_blank" rel="noopener" referrerpolicy="strict-origin-when-cross-origin">📄 打开整卷 PDF（${esc(q.paper_id)}）</a></div>`
        : "";

    return `
      <div class="q-meta">
        难度定位：<code>${esc(q.difficulty_band)}</code> ｜ 思路层级：<code>${esc(q.strategy_tier)}</code> ｜ 教材：<code>${esc(uinfo.textbook_ref || "—")}</code> ｜ 适用省份：${esc((q.provinces || []).join("、") || "—")}
      </div>
      <div class="extras-stack">${actionsHtml}</div>
      ${pdfBtn}
    `;
  }

  function renderGaokao() {
    const root = document.getElementById("gk-root");
    const st = STATE.gk;
    const allSeries = sortGkSeries(Array.from(new Set(DATA.gkData.papers.map((p) => p.series))));
    if (!st.dash.series.length) {
      st.dash.series = getGkDefaultSeriesForPreset(st.dash.preset);
    }
    if (!st.prac.series.length) {
      st.prac.series = allSeries.slice();
    }

    const tabsHtml = `
      <div class="subtabs">
        <button type="button" class="subtab-btn ${st.tab === "dash" ? "active" : ""}" data-gk-tab="dash">📊 题型占比与点击下钻看板</button>
        <button type="button" class="subtab-btn ${st.tab === "prac" ? "active" : ""}" data-gk-tab="prac">🏋️ 分层分类全国真题集中练习</button>
      </div>
      <div id="gk-tab-body"></div>
    `;
    root.innerHTML = tabsHtml;

    root.querySelectorAll("[data-gk-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        st.tab = btn.getAttribute("data-gk-tab");
        renderGaokao();
        resizeAllCharts();
      });
    });

    if (st.tab === "dash") renderGkDash(allSeries);
    else renderGkPrac(allSeries);
  }

  function renderGkDash(allSeries) {
    const body = document.getElementById("gk-tab-body");
    const d = STATE.gk.dash;
    const tax = DATA.gkTax;
    const meta = DATA.gkData.meta;
    const tmaps = buildGkTaxonomyMaps(d.u07InL13);
    const dfAll = enrichGkQuestions(tmaps, d.u07InL13);

    const seriesSet = new Set(d.series);
    const trackSet = new Set(d.tracks);
    const dfF = dfAll.filter((q) => {
      if (q.year < d.yrMin || q.year > d.yrMax) return false;
      if (!trackSet.has(q.track)) return false;
      if (!seriesSet.has(q.series)) return false;
      if (d.preset === "按省份匹配近十年所用卷" && d.province && !(q.provinces || []).includes(d.province)) {
        return false;
      }
      if (d.onlyCurrent && !q.is_current_curriculum) return false;
      return true;
    });

    const years = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
    const presets = [
      "默认：全国卷（一二文理）",
      "全部教育部全国卷（含甲/3卷）",
      "按省份匹配近十年所用卷",
      "全部100套 / 自定义",
    ];

    let html = `
      <details class="filter-box" open>
        <summary>🎛️ 筛选范围与新课标口径设置（当前：${esc(d.preset)}）</summary>
        <div class="filter-body">
          <div class="filter-grid">
            <div class="field-group">
              <span class="field-label">试卷快捷范围</span>
              <select id="gk-d-preset">
                ${presets.map((p) => `<option value="${esc(p)}" ${d.preset === p ? "selected" : ""}>${esc(p)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">${d.preset === "按省份匹配近十年所用卷" ? "选择省份（自动串联该省十年试卷）" : "省份联动（切到「按省份匹配」启用）"}</span>
              <select id="gk-d-prov" ${d.preset !== "按省份匹配近十年所用卷" ? "disabled" : ""}>
                ${meta.provinces.map((pr) => `<option value="${esc(pr)}" ${d.province === pr ? "selected" : ""}>${esc(pr)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">文理科筛选</span>
              <div class="chip-group">
                ${["理科", "文科", "不分文理"]
                  .map(
                    (tr) =>
                      `<button type="button" class="chip chip-sm ${trackSet.has(tr) ? "active" : ""}" data-gk-d-track="${esc(tr)}">${esc(tr)}</button>`
                  )
                  .join("")}
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">主图统计口径</span>
              <select id="gk-d-metric">
                ${["分值占比（按150分权重）", "题量占比"]
                  .map((m) => `<option value="${esc(m)}" ${d.metric === m ? "selected" : ""}>${esc(m)}</option>`)
                  .join("")}
              </select>
            </div>
          </div>
          <div class="filter-grid">
            <div class="field-group">
              <span class="field-label">年份区间</span>
              <div class="range-pair">
                <select id="gk-d-yrmin">${years.map((y) => `<option value="${y}" ${d.yrMin === y ? "selected" : ""}>${y}</option>`).join("")}</select>
                <span>至</span>
                <select id="gk-d-yrmax">${years.map((y) => `<option value="${y}" ${d.yrMax === y ? "selected" : ""}>${y}</option>`).join("")}</select>
              </div>
            </div>
            <div class="field-group" style="grid-column: span 2;">
              <span class="field-label">卷种自主勾选</span>
              <div class="chip-group">
                ${allSeries
                  .map(
                    (sr) =>
                      `<button type="button" class="chip chip-sm ${seriesSet.has(sr) ? "active" : ""}" data-gk-d-series="${esc(sr)}">${esc(sr)}</button>`
                  )
                  .join("")}
              </div>
            </div>
          </div>
          <div class="switch-row">
            <label class="check-label">
              <input type="checkbox" id="gk-d-curr" ${d.onlyCurrent ? "checked" : ""} />
              仅看 2025 新课标现行范围（剔除程序框图/线性规划/选考4-4/4-5/三视图）
            </label>
            <label class="check-label">
              <input type="checkbox" id="gk-d-u07" ${d.u07InL13 ? "checked" : ""} />
              解三角形归入几何与代数（2025新课标归属）
            </label>
          </div>
        </div>
      </details>
    `;

    if (dfF.length === 0) {
      html += `<div class="empty-state">当前筛选条件下没有真题，请放宽条件。</div>`;
      body.innerHTML = html;
      bindGkDashEvents(allSeries, "L1", 1);
      return;
    }

    const paperIds = new Set(dfF.map((q) => q.paper_id));
    const nPapers = paperIds.size;
    const sumEff = dfF.reduce((s, q) => s + q.effective_points, 0);
    const currEff = dfF.filter((q) => q.is_current_curriculum).reduce((s, q) => s + q.effective_points, 0);

    if (d.dL1 && !tmaps.l1[d.dL1]) d.dL1 = d.dL2 = d.dL3 = null;
    if (d.dL2 && (!tmaps.l2[d.dL2] || tmaps.l2[d.dL2].l1_id !== d.dL1)) d.dL2 = d.dL3 = null;
    if (d.dL3 && (!tmaps.l3[d.dL3] || tmaps.l3[d.dL3].l2_id !== d.dL2)) d.dL3 = null;

    let dfCur = dfF;
    let grpIdCol = "l1_id";
    let grpNameCol = "l1_name";
    let nextLevel = "L1";
    let chartTitle = "2025新课标主线结构占比（直接点击饼图扇区下钻至教材单元）";
    if (d.dL2) {
      dfCur = dfF.filter((q) => q.l2_id === d.dL2);
      grpIdCol = "l3_id";
      grpNameCol = "l3_name";
      nextLevel = "L3";
      chartTitle = `「${tmaps.l2[d.dL2].name}」内部解题思路题型占比（点击饼图扇区锁定该子类）`;
    } else if (d.dL1) {
      dfCur = dfF.filter((q) => q.l1_id === d.dL1);
      grpIdCol = "l2_id";
      grpNameCol = "l2_name";
      nextLevel = "L2";
      chartTitle = `「${tmaps.l1[d.dL1].name}」下属教材单元占比（点击饼图扇区继续下钻）`;
    }

    const isPtsMetric = d.metric.startsWith("分值");
    const valFn = (q) => (isPtsMetric ? q.effective_points : 1.0);

    const aggMap = new Map();
    for (const q of dfCur) {
      const id = q[grpIdCol];
      const name = q[grpNameCol];
      if (!aggMap.has(id)) aggMap.set(id, { id, name, val: 0, qCount: 0, pts: 0 });
      const row = aggMap.get(id);
      row.val += valFn(q);
      row.qCount += 1;
      row.pts += q.effective_points;
    }
    const aggRows = Array.from(aggMap.values()).sort((a, b) => b.val - a.val);
    const totalVal = Math.max(aggRows.reduce((s, r) => s + r.val, 0), 1e-9);
    aggRows.forEach((r) => {
      r.pct = Number(((r.val / totalVal) * 100).toFixed(1));
    });

    const crumbs = [{ label: "🌐 全部主线（L1）", lvl: 0 }];
    if (d.dL1) crumbs.push({ label: `📁 ${tmaps.l1[d.dL1].name}`, lvl: 1 });
    if (d.dL2) crumbs.push({ label: `📘 ${d.dL2} ${tmaps.l2[d.dL2].name}`, lvl: 2 });
    if (d.dL3) crumbs.push({ label: `🎯 ${tmaps.l3[d.dL3].name}`, lvl: 3 });

    const totalHrs = tax.meta.total_curriculum_hours || 232;
    let tableHtml = "";
    if (nextLevel === "L1") {
      tableHtml = `
        <table class="data-table">
          <thead><tr><th>模块（点击行可下钻）</th><th class="num-col">真题占比%</th><th class="num-col">课标课时%</th><th class="num-col">偏差</th><th class="num-col">题数</th></tr></thead>
          <tbody>
            ${aggRows
              .map((r) => {
                const hrs = tmaps.l1[r.id] ? tmaps.l1[r.id].curriculum_hours : 0;
                const stdPct = hrs > 0 ? Number(((hrs / totalHrs) * 100).toFixed(1)) : 0;
                const dev = hrs > 0 ? Number((r.pct - stdPct).toFixed(1)) : null;
                const devHtml =
                  dev === null
                    ? "—"
                    : `<span class="${dev >= 0 ? "dev-pos" : "dev-neg"}">${dev > 0 ? "+" : ""}${dev}</span>`;
                return `<tr class="clickable-row" data-drill-id="${esc(r.id)}">
                  <td>${esc(r.name)}</td>
                  <td class="num-col">${r.pct.toFixed(1)}%</td>
                  <td class="num-col">${stdPct.toFixed(1)}%</td>
                  <td class="num-col">${devHtml}</td>
                  <td class="num-col">${r.qCount}</td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
        <div class="q-meta">注：直接点击左侧环形图扇区或上方表格行即可下钻；「课标课时%」依据 2025 修订版新课标第 5/7 章。</div>
      `;
    } else {
      tableHtml = `
        <table class="data-table">
          <thead><tr><th>子分类（点击行可下钻/锁定）</th><th class="num-col">占比%</th><th class="num-col">总分值</th><th class="num-col">题数</th></tr></thead>
          <tbody>
            ${aggRows
              .map(
                (r) => `<tr class="clickable-row ${nextLevel === "L3" && d.dL3 === r.id ? "selected-row" : ""}" data-drill-id="${esc(r.id)}">
                  <td>${esc(r.name)}</td>
                  <td class="num-col">${r.pct.toFixed(1)}%</td>
                  <td class="num-col">${fmtNum(r.pts, 1)}</td>
                  <td class="num-col">${r.qCount}</td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      `;
    }

    let anchorHtml = "";
    if (d.dL2 && tmaps.l2[d.dL2]) {
      const u = tmaps.l2[d.dL2];
      anchorHtml = `
        <div class="info-banner">
          <div><strong>📚 课标与教材锚点（${esc(u.id)} ${esc(u.name)}）</strong>：课程属性 <code>${esc(u.course_type)}</code> ｜ 教材对应：<strong>${esc(u.textbook_ref)}</strong> ｜ 建议课时：<code>${esc(u.curriculum_hours)} 课时</code></div>
          <div><strong>💡 审题自检导引</strong>：${esc((u.socratic_prompts || []).join(" / "))}</div>
        </div>
      `;
    } else if (d.dL1 && tmaps.l1[d.dL1]) {
      const l = tmaps.l1[d.dL1];
      anchorHtml = `
        <div class="info-banner">
          <div><strong>📖 ${esc(l.name)}（${esc(l.curriculum_ref)}）</strong>：${esc(l.description)}</div>
          <div><strong>🎯 新课标第7章高考导向</strong>：${esc(l.gaokao_advice)}</div>
        </div>
      `;
    }

    const dfDetail = d.dL3 ? dfCur.filter((q) => q.l3_id === d.dL3) : dfCur;
    const scopeLabel = crumbs[crumbs.length - 1].label;

    const dfDetailUse = d.onlyAn ? dfDetail.filter((q) => q.has_analysis) : dfDetail;
    const dfDetailSorted = sortQuestions(dfDetailUse, d.sort, GK_DIFF_RANK, d.seed, (a, b) => {
      if (a.series !== b.series) return a.series.localeCompare(b.series, "zh");
      return a.qno - b.qno;
    });
    const pageSize = 8;
    const totalPages = Math.max(1, Math.ceil(dfDetailSorted.length / pageSize));
    if (d.page > totalPages) d.page = 1;
    const pageRows = dfDetailSorted.slice((d.page - 1) * pageSize, d.page * pageSize);

    html += `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">已选试卷数</div><div class="kpi-value">${nPapers} 套</div></div>
        <div class="kpi-card"><div class="kpi-label">覆盖真题数</div><div class="kpi-value">${dfF.length} 道</div></div>
        <div class="kpi-card"><div class="kpi-label">单卷平均总分</div><div class="kpi-value">${(sumEff / Math.max(nPapers, 1)).toFixed(1)} 分</div></div>
        <div class="kpi-card"><div class="kpi-label">2025新课标现行占比</div><div class="kpi-value">${((currEff / Math.max(sumEff, 1e-9)) * 100).toFixed(1)}%</div></div>
      </div>

      <div class="breadcrumb-bar">
        <div class="crumbs">
          <strong>当前下钻路径：</strong>
          ${crumbs
            .map((c, idx) => `<button type="button" class="crumb-btn" data-gk-crumb="${c.lvl}">${esc(c.label)}</button>${idx < crumbs.length - 1 ? '<span class="crumb-sep">›</span>' : ""}`)
            .join("")}
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-sm" id="gk-back-btn" ${!d.dL1 ? "disabled" : ""}>⬅️ 返回上一级</button>
          <button type="button" class="btn btn-sm" id="gk-reset-btn" ${!d.dL1 ? "disabled" : ""}>🏠 重置顶层</button>
        </div>
      </div>

      <div class="dash-split">
        <div class="card">
          <div class="chart-head">
            <h3>主图视图</h3>
            <div class="chip-group">
              <button type="button" class="chip chip-sm ${d.chartKind === "pie" ? "active" : ""}" data-gk-ckind="pie">点击下钻环形饼图</button>
              <button type="button" class="chip chip-sm ${d.chartKind === "sun" ? "active" : ""}" data-gk-ckind="sun">全景旭日图（三层同览）</button>
            </div>
          </div>
          <div id="gk-main-chart" class="chart-box"></div>
        </div>
        <div class="card">
          <div class="chart-head"><h3>📋 当前层级占比明细</h3></div>
          <div class="table-wrap">${tableHtml}</div>
        </div>
      </div>

      ${anchorHtml}

      <div class="card">
        <h3 style="margin:0 0 12px;font-size:16px;">📈 ${esc(scopeLabel)} —— 十年考频趋势与题型分布</h3>
        <div class="trend-grid" style="margin-bottom:0;">
          <div id="gk-trend-chart" class="chart-box-sm"></div>
          <div id="gk-heatmap-chart" class="chart-box-sm"></div>
        </div>
      </div>

      <div class="card">
        <div class="toolbar">
          <div class="toolbar-left">
            <h3 style="margin:0;font-size:16px;">📝 原题透视（共 ${dfDetailSorted.length} 题）</h3>
            <select id="gk-d-sort" style="width:auto;">
              ${SORT_OPTIONS.map((op) => `<option value="${esc(op)}" ${d.sort === op ? "selected" : ""}>${esc(op)}</option>`).join("")}
            </select>
            ${d.sort === "🎲 随机排序" ? `<button type="button" class="btn btn-sm" id="gk-d-shuffle">🔀 洗牌</button>` : ""}
            <label class="check-label">
              <input type="checkbox" id="gk-d-onlyan" ${d.onlyAn ? "checked" : ""} />
              仅看含官方分析/答案
            </label>
          </div>
          <div class="toolbar-right" data-pager="gk-dash">
            ${buildPagerHtml(d.page, totalPages, dfDetailSorted.length, "题")}
          </div>
        </div>
        <div>
          ${
            pageRows.length === 0
              ? `<div class="empty-state">当前筛选范围内暂无已关联官方分析/答案的题目（可取消勾选上方筛选）。</div>`
              : pageRows
                  .map((q) => {
                    const trTag = q.track !== "不分文理" ? `(${q.track})` : "";
                    const anTag = q.has_analysis ? ` ｜ 📖 ${q.analysis_kind || "官方分析"}` : "";
                    const titleStr = `${q.year} ${q.series}${trTag} · 第 ${q.qno} 题（${q.qtype} · ${fmtNum(q.points, 1)}分） ｜ [${q.l2_short} → ${q.l3_name}]${anTag}`;
                    const uinfo = tmaps.l2[q.l2_id] || {};
                    const qLazy = JSON.stringify([{ img: q.img, caption: titleStr }]);
                    return `
                      <details class="q-expander" data-lazy-gallery data-lazy-items="${esc(qLazy)}">
                        <summary>${esc(titleStr)}</summary>
                        <div class="q-expander-inner">
                          <div class="lazy-slot"><div class="q-meta">正在加载原题图片...</div></div>
                          ${gkCardExtrasHtml(q, uinfo, true)}
                        </div>
                      </details>
                    `;
                  })
                  .join("")
          }
        </div>
      </div>
    `;

    body.innerHTML = html;

    if (d.chartKind === "pie") {
      renderDonutChart("gk-main-chart", aggRows, chartTitle, (clickedId) => {
        if (nextLevel === "L1" && clickedId !== d.dL1) {
          d.dL1 = clickedId;
          d.dL2 = d.dL3 = null;
          d.page = 1;
          renderGkDash(allSeries);
        } else if (nextLevel === "L2" && clickedId !== d.dL2) {
          d.dL2 = clickedId;
          d.dL3 = null;
          d.page = 1;
          renderGkDash(allSeries);
        } else if (nextLevel === "L3" && clickedId !== d.dL3) {
          d.dL3 = clickedId;
          d.page = 1;
          renderGkDash(allSeries);
        }
      });
    } else {
      renderSunburstChart(
        "gk-main-chart",
        dfF,
        valFn,
        "2025新课标 × 人教A版教材 × 解题思路 全景旭日图"
      );
    }

    const yrPapersMap = new Map();
    for (const q of dfF) {
      if (!yrPapersMap.has(q.year)) yrPapersMap.set(q.year, new Set());
      yrPapersMap.get(q.year).add(q.paper_id);
    }
    const yrAggMap = new Map();
    for (const q of dfDetail) {
      if (!yrAggMap.has(q.year)) yrAggMap.set(q.year, { pts: 0, cnt: 0 });
      const r = yrAggMap.get(q.year);
      r.pts += q.effective_points;
      r.cnt += 1;
    }
    const trYears = Array.from(yrAggMap.keys()).sort((a, b) => a - b);
    const barVals = trYears.map((y) => {
      const pCnt = yrPapersMap.get(y) ? yrPapersMap.get(y).size : 1;
      return Number((yrAggMap.get(y).pts / Math.max(pCnt, 1)).toFixed(1));
    });
    const lineVals = trYears.map((y) => yrAggMap.get(y).cnt);
    renderTrendChart(
      "gk-trend-chart",
      trYears,
      barVals,
      lineVals,
      "哪些年考得多？（单卷平均分值 vs 命中总题数）",
      "单卷平均分值",
      "命中总题数",
      "分值",
      "题数"
    );

    const hmYears = Array.from(new Set(dfDetail.map((q) => q.year))).sort((a, b) => a - b);
    const hmQtypes = Array.from(new Set(dfDetail.map((q) => q.qtype)));
    const hmPts = [];
    for (let yi = 0; yi < hmQtypes.length; yi++) {
      for (let xi = 0; xi < hmYears.length; xi++) {
        const s = dfDetail
          .filter((q) => q.year === hmYears[xi] && q.qtype === hmQtypes[yi])
          .reduce((acc, q) => acc + q.effective_points, 0);
        hmPts.push([xi, yi, Math.round(s)]);
      }
    }
    renderHeatmapChart("gk-heatmap-chart", hmYears, hmQtypes, hmPts, "年份 × 题型 累计分值热力矩阵", 0);

    bindGkDashEvents(allSeries, nextLevel, totalPages);
    resizeAllCharts();
  }

  function bindGkDashEvents(allSeries, nextLevel, totalPages) {
    const d = STATE.gk.dash;
    const rerender = () => renderGkDash(allSeries);

    const presetEl = document.getElementById("gk-d-preset");
    if (presetEl) {
      presetEl.addEventListener("change", () => {
        d.preset = presetEl.value;
        d.series = getGkDefaultSeriesForPreset(d.preset);
        d.page = 1;
        rerender();
      });
    }
    const provEl = document.getElementById("gk-d-prov");
    if (provEl) {
      provEl.addEventListener("change", () => {
        d.province = provEl.value;
        d.page = 1;
        rerender();
      });
    }
    document.querySelectorAll("[data-gk-d-track]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-gk-d-track");
        const set = new Set(d.tracks);
        if (set.has(val)) set.delete(val);
        else set.add(val);
        d.tracks = Array.from(set);
        d.page = 1;
        rerender();
      });
    });
    const metricEl = document.getElementById("gk-d-metric");
    if (metricEl) {
      metricEl.addEventListener("change", () => {
        d.metric = metricEl.value;
        rerender();
      });
    }
    const yrMinEl = document.getElementById("gk-d-yrmin");
    const yrMaxEl = document.getElementById("gk-d-yrmax");
    if (yrMinEl && yrMaxEl) {
      yrMinEl.addEventListener("change", () => {
        d.yrMin = Number(yrMinEl.value);
        if (d.yrMin > d.yrMax) d.yrMax = d.yrMin;
        d.page = 1;
        rerender();
      });
      yrMaxEl.addEventListener("change", () => {
        d.yrMax = Number(yrMaxEl.value);
        if (d.yrMax < d.yrMin) d.yrMin = d.yrMax;
        d.page = 1;
        rerender();
      });
    }
    document.querySelectorAll("[data-gk-d-series]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-gk-d-series");
        const set = new Set(d.series);
        if (set.has(val)) set.delete(val);
        else set.add(val);
        d.series = Array.from(set);
        d.page = 1;
        rerender();
      });
    });
    const currEl = document.getElementById("gk-d-curr");
    if (currEl) {
      currEl.addEventListener("change", () => {
        d.onlyCurrent = currEl.checked;
        d.page = 1;
        rerender();
      });
    }
    const u07El = document.getElementById("gk-d-u07");
    if (u07El) {
      u07El.addEventListener("change", () => {
        d.u07InL13 = u07El.checked;
        d.page = 1;
        rerender();
      });
    }

    document.querySelectorAll("[data-gk-crumb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lvl = Number(btn.getAttribute("data-gk-crumb"));
        if (lvl === 0) d.dL1 = d.dL2 = d.dL3 = null;
        else if (lvl === 1) d.dL2 = d.dL3 = null;
        else if (lvl === 2) d.dL3 = null;
        d.page = 1;
        rerender();
      });
    });
    const backBtn = document.getElementById("gk-back-btn");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        if (d.dL3) d.dL3 = null;
        else if (d.dL2) d.dL2 = null;
        else d.dL1 = null;
        d.page = 1;
        rerender();
      });
    }
    const resetBtn = document.getElementById("gk-reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        d.dL1 = d.dL2 = d.dL3 = null;
        d.page = 1;
        rerender();
      });
    }
    document.querySelectorAll("[data-gk-ckind]").forEach((btn) => {
      btn.addEventListener("click", () => {
        d.chartKind = btn.getAttribute("data-gk-ckind");
        rerender();
      });
    });
    document.querySelectorAll("[data-drill-id]").forEach((tr) => {
      tr.addEventListener("click", () => {
        const cid = tr.getAttribute("data-drill-id");
        if (nextLevel === "L1") {
          d.dL1 = cid;
          d.dL2 = d.dL3 = null;
        } else if (nextLevel === "L2") {
          d.dL2 = cid;
          d.dL3 = null;
        } else if (nextLevel === "L3") {
          d.dL3 = d.dL3 === cid ? null : cid;
        }
        d.page = 1;
        rerender();
      });
    });

    const sortEl = document.getElementById("gk-d-sort");
    if (sortEl) {
      sortEl.addEventListener("change", () => {
        d.sort = sortEl.value;
        d.page = 1;
        rerender();
      });
    }
    const shufBtn = document.getElementById("gk-d-shuffle");
    if (shufBtn) {
      shufBtn.addEventListener("click", () => {
        d.seed = Math.floor(Math.random() * 99999) + 1;
        rerender();
      });
    }
    const onlyAnEl = document.getElementById("gk-d-onlyan");
    if (onlyAnEl) {
      onlyAnEl.addEventListener("change", () => {
        d.onlyAn = onlyAnEl.checked;
        d.page = 1;
        rerender();
      });
    }
    document.querySelectorAll("[data-pager='gk-dash'] [data-page-act]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.getAttribute("data-page-act");
        if (act === "prev" && d.page > 1) d.page--;
        if (act === "next" && d.page < totalPages) d.page++;
        rerender();
      });
    });
  }

  function renderGkPrac(allSeries) {
    const body = document.getElementById("gk-tab-body");
    const p = STATE.gk.prac;
    const tax = DATA.gkTax;
    const meta = DATA.gkData.meta;
    const tmaps = buildGkTaxonomyMaps(false);
    const dfBase = enrichGkQuestions(tmaps, false);

    const l2Candidates = (p.l1 === "ALL" ? tax.l2_units : tax.l2_units.filter((u) => u.l1_id === p.l1))
      .slice()
      .sort((a, b) => compareNaturalId(a.id, b.id));
    if (p.l2 !== "ALL" && !l2Candidates.some((u) => u.id === p.l2)) {
      p.l2 = "ALL";
      p.l3 = "ALL";
    }
    const l3Candidates = (
      p.l2 === "ALL"
        ? l2Candidates.flatMap((u) => u.l3_topics)
        : (tmaps.l2[p.l2] ? tmaps.l2[p.l2].l3_topics : [])
    )
      .slice()
      .sort((a, b) => compareNaturalId(a.id, b.id));
    if (p.l3 !== "ALL" && !l3Candidates.some((t) => t.id === p.l3)) {
      p.l3 = "ALL";
    }

    const seriesSet = new Set(p.series);
    const trackSet = new Set(p.tracks);
    const qtSet = new Set(p.qtypes);
    const tierSet = new Set(p.tiers);
    const provSet = new Set(p.provs);

    const matched = dfBase.filter((q) => {
      if (q.year < p.yrMin || q.year > p.yrMax) return false;
      if (!seriesSet.has(q.series)) return false;
      if (!trackSet.has(q.track)) return false;
      if (!qtSet.has(q.qtype)) return false;
      if (!tierSet.has(q.strategy_tier)) return false;
      if (p.onlyAn && !q.has_analysis) return false;
      if (provSet.size > 0 && !(q.provinces || []).some((pr) => provSet.has(pr))) return false;
      if (p.l3 !== "ALL") return q.l3_id === p.l3;
      if (p.l2 !== "ALL") {
        if (q.l2_id === p.l2) return true;
        return p.includeCross && (q.secondary_l2 || []).includes(p.l2);
      }
      if (p.l1 !== "ALL") return q.l1_id === p.l1;
      return true;
    });

    const sortedAll = sortQuestions(matched, p.sort, GK_DIFF_RANK, p.seed, (a, b) => {
      if (a.series !== b.series) return a.series.localeCompare(b.series, "zh");
      return a.qno - b.qno;
    });

    const filtered = filterByStatus(sortedAll, "question_id", PROGRESS.gk, p.statusFilter);
    const pSize = 10;
    const totalCnt = filtered.length;
    const pTotal = Math.max(1, Math.ceil(totalCnt / pSize));
    if (p.page > pTotal) p.page = 1;
    const pageRows = filtered.slice((p.page - 1) * pSize, p.page * pSize);

    const scopeName =
      p.l3 !== "ALL"
        ? `${p.l3} ${(tmaps.l3[p.l3] || {}).name || ""}`
        : p.l2 !== "ALL"
          ? `${p.l2} ${(tmaps.l2[p.l2] || {}).name || ""}`
          : p.l1 !== "ALL"
            ? `${p.l1} ${(tmaps.l1[p.l1] || {}).name || ""}`
            : "全部主线";
    const defaultExpTitle = `GT EDU 专项突破：${scopeName}`;
    if (!p.expTitle) p.expTitle = defaultExpTitle;

    const years = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];

    let html = `
      <p style="margin:0 0 12px;color:var(--text-muted);font-size:14px;">
        按 <strong>2025新课标 × 人教A版教材 × 解题思路分层</strong> 把全国各地同类真题集中到一起做「单一重复 / 同构突破」训练。
      </p>
      <details class="filter-box" open>
        <summary>🔍 集中练习筛选器（当前命中 ${sortedAll.length} 题）</summary>
        <div class="filter-body">
          <div class="filter-grid">
            <div class="field-group">
              <span class="field-label">第1层：课标主线</span>
              <select id="gk-p-l1">
                <option value="ALL">全部主线</option>
                ${tax.l1_themes.map((x) => `<option value="${esc(x.id)}" ${p.l1 === x.id ? "selected" : ""}>${esc(x.id)} ${esc(x.name)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">第2层：教材单元</span>
              <select id="gk-p-l2">
                <option value="ALL">全部单元</option>
                ${l2Candidates.map((u) => `<option value="${esc(u.id)}" ${p.l2 === u.id ? "selected" : ""}>${esc(u.id)} ${esc(u.name)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">第3层：解题思路细目</span>
              <select id="gk-p-l3">
                <option value="ALL">全部细分题型</option>
                ${l3Candidates.map((t) => `<option value="${esc(t.id)}" ${p.l3 === t.id ? "selected" : ""}>${esc(t.id)} ${esc(t.name)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">练习视图模式</span>
              <div class="chip-group">
                <button type="button" class="chip ${p.mode === "stu" ? "active" : ""}" data-gk-pmode="stu">🧑‍🎓 学生自练（不代劳）</button>
                <button type="button" class="chip ${p.mode === "coach" ? "active" : ""}" data-gk-pmode="coach">🧑‍🏫 教练全透视 & 组卷</button>
              </div>
            </div>
          </div>

          <div class="filter-grid">
            <div class="field-group">
              <span class="field-label">年份区间</span>
              <div class="range-pair">
                <select id="gk-p-yrmin">${years.map((y) => `<option value="${y}" ${p.yrMin === y ? "selected" : ""}>${y}</option>`).join("")}</select>
                <span>至</span>
                <select id="gk-p-yrmax">${years.map((y) => `<option value="${y}" ${p.yrMax === y ? "selected" : ""}>${y}</option>`).join("")}</select>
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">题型</span>
              <div class="chip-group">
                ${["单选题", "多选题", "填空题", "解答题"]
                  .map((qt) => `<button type="button" class="chip chip-sm ${qtSet.has(qt) ? "active" : ""}" data-gk-pqt="${esc(qt)}">${esc(qt)}</button>`)
                  .join("")}
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">文理科</span>
              <div class="chip-group">
                ${["理科", "文科", "不分文理"]
                  .map((tr) => `<button type="button" class="chip chip-sm ${trackSet.has(tr) ? "active" : ""}" data-gk-ptr="${esc(tr)}">${esc(tr)}</button>`)
                  .join("")}
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">思路层级</span>
              <div class="chip-group">
                ${["S1-直接概念公式", "S2-衍生性质通法", "S3-母题策略拆解"]
                  .map((ti) => `<button type="button" class="chip chip-sm ${tierSet.has(ti) ? "active" : ""}" data-gk-ptier="${esc(ti)}">${esc(ti)}</button>`)
                  .join("")}
              </div>
            </div>
          </div>

          <div class="filter-grid">
            <div class="field-group" style="grid-column: span 2;">
              <span class="field-label">选择省份 / 卷种（<a href="#" id="gk-p-series-all" style="color:var(--primary)">全选</a> / <a href="#" id="gk-p-series-nat" style="color:var(--primary)">仅全国卷</a>）</span>
              <div class="chip-group">
                ${allSeries.map((sr) => `<button type="button" class="chip chip-sm ${seriesSet.has(sr) ? "active" : ""}" data-gk-pseries="${esc(sr)}">${esc(sr)}</button>`).join("")}
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">按适用省份过滤（可累加）</span>
              <select id="gk-p-prov-add">
                <option value="">+ 添加省份过滤...</option>
                ${meta.provinces.map((pr) => `<option value="${esc(pr)}">${esc(pr)}</option>`).join("")}
              </select>
              ${
                p.provs.length
                  ? `<div class="chip-group">${p.provs
                      .map((pr) => `<button type="button" class="chip chip-sm active" data-gk-pprov-del="${esc(pr)}">${esc(pr)} ✕</button>`)
                      .join("")}</div>`
                  : `<span style="font-size:12px;color:var(--text-light);">未限定省份（全覆盖）</span>`
              }
            </div>
            <div class="field-group">
              <span class="field-label">题目排序方式</span>
              <div style="display:flex;gap:6px;">
                <select id="gk-p-sort">${SORT_OPTIONS.map((op) => `<option value="${esc(op)}" ${p.sort === op ? "selected" : ""}>${esc(op)}</option>`).join("")}</select>
                ${p.sort === "🎲 随机排序" ? `<button type="button" class="btn btn-sm" id="gk-p-shuffle">🔀 洗牌</button>` : ""}
              </div>
            </div>
          </div>

          <div class="switch-row">
            <label class="check-label"><input type="checkbox" id="gk-p-cross" ${p.includeCross ? "checked" : ""} /> 纳入跨模块交汇题</label>
            <label class="check-label"><input type="checkbox" id="gk-p-onlyan" ${p.onlyAn ? "checked" : ""} /> 📖 仅看已关联官方考试分析/答案的真题（2017–2019、2023–2026 全国卷）</label>
          </div>
        </div>
      </details>
    `;

    if (sortedAll.length === 0) {
      html += `<div class="empty-state">当前条件下没有匹配的题目。</div>`;
      body.innerHTML = html;
      bindGkPracEvents(allSeries, [], 1, defaultExpTitle);
      return;
    }

    html += buildStatusPanelHtml(sortedAll, "question_id", PROGRESS.gk, p.statusFilter, "题");

    if (totalCnt === 0) {
      html += `<div class="empty-state">当前作答状态筛选下暂无题目，请切换上方状态标签或先练习标记。</div>`;
      body.innerHTML = html;
      bindGkPracEvents(allSeries, filtered, pTotal, defaultExpTitle);
      return;
    }

    if (p.mode === "coach") {
      const maxAllow = Math.min(50, totalCnt);
      if (p._lastExpTot !== totalCnt) {
        p.expCount = Math.min(15, totalCnt);
        p._lastExpTot = totalCnt;
      }
      p.expCount = Math.max(1, Math.min(Number(p.expCount) || Math.min(15, totalCnt), maxAllow));
      html += `
        <div class="coach-export-box">
          <div class="field-group" style="max-width:110px;">
            <span class="field-label">导出题数</span>
            <input type="number" id="gk-exp-n" min="1" max="${maxAllow}" value="${p.expCount}" />
          </div>
          <div class="field-group" style="flex:1;min-width:220px;">
            <span class="field-label">练习卷标题</span>
            <input type="text" id="gk-exp-title" value="${esc(p.expTitle)}" />
          </div>
          <label class="check-label" style="padding-bottom:6px;">
            <input type="checkbox" id="gk-exp-rand" ${p.expRandom ? "checked" : ""} /> 🔀 组卷题目随机排序
          </label>
          <button type="button" class="btn btn-primary" id="gk-exp-btn">🖨️ 生成可打印专项练习卷 (PDF)</button>
        </div>
      `;
    }

    html += `
      <div class="toolbar">
        <div class="toolbar-left" data-pager="gk-prac">
          ${buildPagerHtml(p.page, pTotal, totalCnt, "题", `排序：${p.sort}`)}
        </div>
      </div>
    `;

    html += pageRows
      .map((q) => {
        const curSt = PROGRESS.gk[q.question_id] || "未练习";
        const trTag = q.track !== "不分文理" ? `(${q.track})` : "";
        const header =
          p.mode === "stu"
            ? `${q.year} ${q.series}${trTag} · 第 ${q.qno} 题（${q.qtype} · ${fmtNum(q.points, 1)}分）`
            : `${q.year} ${q.series} 第${q.qno}题（${fmtNum(q.points, 1)}分）｜ [${q.l2_short} → ${q.l3_name}] · ${q.difficulty_band}`;
        const uinfo = tmaps.l2[q.l2_id] || {};
        const prompts = (uinfo.socratic_prompts || []).join(" ｜ ");
        const extrasHtml = gkCardExtrasHtml(q, uinfo, false);

        const bodyHtml =
          p.mode === "stu"
            ? `
              <div class="socratic-hint">💡 <strong>独立思考自检（不代劳）</strong>：${esc(prompts || "先明确题干已知条件与待求目标。")}</div>
              <details class="inner-fold">
                <summary>🔍 做完后点此核对结构归属、教材章节与官方考试分析</summary>
                <div class="inner-fold-body">
                  <div>• <strong>教材章节</strong>：${esc(uinfo.textbook_ref || "—")}</div>
                  <div>• <strong>细分母题/思路</strong>：${esc(q.l3_id)} ${esc(q.l3_name)}（<code>${esc(q.strategy_tier)}</code>）</div>
                  ${extrasHtml}
                </div>
              </details>
            `
            : `
              <div class="q-meta">教材：<code>${esc(uinfo.textbook_ref || "—")}</code> ｜ 副标签：<code>${esc((q.secondary_l2 || []).join(", ") || "无")}</code></div>
              ${extrasHtml}
            `;

        return `
          <div class="q-card">
            <div class="q-header">${statusBadgeHtml(curSt)} <span>${esc(header)}</span></div>
            <div class="q-img-wrap">
              <img class="q-img" loading="lazy" src="${esc(assetUrl(q.img))}" alt="${esc(q.question_id)}" data-zoom-title="${esc(header)}" />
            </div>
            ${bodyHtml}
            ${buildStatusButtonsHtml(q.question_id, PROGRESS.gk)}
          </div>
        `;
      })
      .join("");

    body.innerHTML = html;
    bindGkPracEvents(allSeries, filtered, pTotal, defaultExpTitle);
  }

  function bindGkPracEvents(allSeries, filtered, pTotal, defaultExpTitle) {
    const p = STATE.gk.prac;
    const rerender = () => renderGkPrac(allSeries);

    const bindVal = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", () => fn(el));
    };

    bindVal("gk-p-l1", (el) => {
      p.l1 = el.value;
      p.l2 = "ALL";
      p.l3 = "ALL";
      p.expTitle = "";
      p.page = 1;
      rerender();
    });
    bindVal("gk-p-l2", (el) => {
      p.l2 = el.value;
      p.l3 = "ALL";
      p.expTitle = "";
      p.page = 1;
      rerender();
    });
    bindVal("gk-p-l3", (el) => {
      p.l3 = el.value;
      p.expTitle = "";
      p.page = 1;
      rerender();
    });

    document.querySelectorAll("[data-gk-pmode]").forEach((b) =>
      b.addEventListener("click", () => {
        p.mode = b.getAttribute("data-gk-pmode");
        rerender();
      })
    );
    bindVal("gk-p-yrmin", (el) => {
      p.yrMin = Number(el.value);
      if (p.yrMin > p.yrMax) p.yrMax = p.yrMin;
      p.page = 1;
      rerender();
    });
    bindVal("gk-p-yrmax", (el) => {
      p.yrMax = Number(el.value);
      if (p.yrMax < p.yrMin) p.yrMin = p.yrMax;
      p.page = 1;
      rerender();
    });

    const toggleArr = (arr, val) => {
      const s = new Set(arr);
      if (s.has(val)) s.delete(val);
      else s.add(val);
      return Array.from(s);
    };

    document.querySelectorAll("[data-gk-pqt]").forEach((b) =>
      b.addEventListener("click", () => {
        p.qtypes = toggleArr(p.qtypes, b.getAttribute("data-gk-pqt"));
        p.page = 1;
        rerender();
      })
    );
    document.querySelectorAll("[data-gk-ptr]").forEach((b) =>
      b.addEventListener("click", () => {
        p.tracks = toggleArr(p.tracks, b.getAttribute("data-gk-ptr"));
        p.page = 1;
        rerender();
      })
    );
    document.querySelectorAll("[data-gk-ptier]").forEach((b) =>
      b.addEventListener("click", () => {
        p.tiers = toggleArr(p.tiers, b.getAttribute("data-gk-ptier"));
        p.page = 1;
        rerender();
      })
    );
    document.querySelectorAll("[data-gk-pseries]").forEach((b) =>
      b.addEventListener("click", () => {
        p.series = toggleArr(p.series, b.getAttribute("data-gk-pseries"));
        p.page = 1;
        rerender();
      })
    );

    const allBtn = document.getElementById("gk-p-series-all");
    if (allBtn)
      allBtn.addEventListener("click", (e) => {
        e.preventDefault();
        p.series = allSeries.slice();
        p.page = 1;
        rerender();
      });
    const natBtn = document.getElementById("gk-p-series-nat");
    if (natBtn)
      natBtn.addEventListener("click", (e) => {
        e.preventDefault();
        p.series = getGkDefaultSeriesForPreset("全部教育部全国卷（含甲/3卷）");
        p.page = 1;
        rerender();
      });

    bindVal("gk-p-prov-add", (el) => {
      if (el.value && !p.provs.includes(el.value)) p.provs.push(el.value);
      p.page = 1;
      rerender();
    });
    document.querySelectorAll("[data-gk-pprov-del]").forEach((b) =>
      b.addEventListener("click", () => {
        const val = b.getAttribute("data-gk-pprov-del");
        p.provs = p.provs.filter((x) => x !== val);
        p.page = 1;
        rerender();
      })
    );

    bindVal("gk-p-sort", (el) => {
      p.sort = el.value;
      p.page = 1;
      rerender();
    });
    const shuf = document.getElementById("gk-p-shuffle");
    if (shuf)
      shuf.addEventListener("click", () => {
        p.seed = Math.floor(Math.random() * 99999) + 1;
        rerender();
      });

    bindVal("gk-p-cross", (el) => {
      p.includeCross = el.checked;
      p.page = 1;
      rerender();
    });
    bindVal("gk-p-onlyan", (el) => {
      p.onlyAn = el.checked;
      p.page = 1;
      rerender();
    });

    document.querySelectorAll("[data-role='status-filter-chips'] [data-status-code]").forEach((b) =>
      b.addEventListener("click", () => {
        p.statusFilter = b.getAttribute("data-status-code");
        p.page = 1;
        rerender();
      })
    );

    document.querySelectorAll("[data-pager='gk-prac'] [data-page-act]").forEach((b) =>
      b.addEventListener("click", () => {
        const act = b.getAttribute("data-page-act");
        if (act === "prev" && p.page > 1) p.page--;
        if (act === "next" && p.page < pTotal) p.page++;
        rerender();
      })
    );

    document.querySelectorAll("#gk-tab-body .status-actions [data-set-status]").forEach((b) =>
      b.addEventListener("click", () => {
        const itemId = b.closest(".status-actions").getAttribute("data-item-id");
        handleStatusClick(itemId, b.getAttribute("data-set-status"), PROGRESS.gk, STORAGE_KEYS.gk);
        rerender();
      })
    );

    const expNEl = document.getElementById("gk-exp-n");
    const expTEl = document.getElementById("gk-exp-title");
    const expREl = document.getElementById("gk-exp-rand");
    if (expNEl) {
      const syncGkExpN = () => {
        const maxAllow = Math.min(50, Math.max(1, filtered.length));
        const val = Math.max(1, Math.min(Number(expNEl.value) || Math.min(15, maxAllow), maxAllow));
        p.expCount = val;
      };
      expNEl.addEventListener("input", syncGkExpN);
      expNEl.addEventListener("change", () => {
        syncGkExpN();
        expNEl.value = String(p.expCount);
      });
    }
    if (expTEl) expTEl.addEventListener("input", () => (p.expTitle = expTEl.value));
    if (expREl) expREl.addEventListener("change", () => (p.expRandom = expREl.checked));

    const expBtn = document.getElementById("gk-exp-btn");
    if (expBtn) {
      expBtn.addEventListener("click", () => {
        let pool = filtered.slice();
        if (!pool.length) {
          showToast("⚠️ 当前没有可导出的题目", "warn");
          return;
        }
        if (p.expRandom) pool = shuffleWithSeed(pool, Math.floor(Math.random() * 99999) + 1);
        const rawN = expNEl ? Number(expNEl.value) : p.expCount;
        const limitN = Math.max(1, Math.min(rawN || Math.min(15, pool.length), Math.min(50, pool.length)));
        p.expCount = limitN;
        const picked = pool.slice(0, limitN);
        const title = (p.expTitle || defaultExpTitle).trim();
        const itemsHtml = picked
          .map((q, idx) => {
            const tr = q.track !== "不分文理" ? q.track : "";
            const tag = `[${idx + 1}] ${q.year} ${q.series}${tr} 第${q.qno}题（${q.qtype} · ${fmtNum(q.points, 1)}分）`;
            return `<div class="print-item"><div class="print-item-meta">${esc(tag)}</div><img src="${esc(assetUrl(q.img))}" referrerpolicy="strict-origin-when-cross-origin" alt="" /></div>`;
          })
          .join("");
        triggerPrintSheet(`
          <div class="print-header">
            <h2>${esc(title)}</h2>
            <p>GT EDU 科学应试 · 分层分类专项突破练习（共 ${picked.length} 题 · 在浏览器打印弹窗选择「另存为 PDF」）</p>
          </div>
          ${itemsHtml}
        `);
      });
    }
  }

  // -------------------------------------------------------------------------
  // Subject B: CPA 会计
  // -------------------------------------------------------------------------

  function buildCpaMaps() {
    const tax = DATA.cpaTax;
    const l1 = {};
    const l2 = {};
    const l3 = {};
    for (const x of tax.l1_themes) l1[x.id] = x;
    for (const u of tax.l2_units) {
      l2[u.id] = u;
      for (const t of u.l3_topics) {
        l3[t.id] = Object.assign({}, t, { l2_id: u.id, l1_id: u.l1_id });
      }
    }
    return { l1, l2, l3 };
  }

  function enrichCpaList(rawList, tmaps) {
    const treeKps = (DATA.cpaTree && DATA.cpaTree.kps_by_id) || {};
    return rawList.map((q) => {
      const ov = USER_DATA.cpaKpOverrides[q.question_id];
      let l2Id = q.l2_id;
      let l3Id = q.l3_id;
      let kpIds = q.kp_ids;
      let primaryKpId = q.primary_kp_id;
      if (ov && Array.isArray(ov.kp_ids) && ov.kp_ids.length) {
        kpIds = ov.kp_ids;
        primaryKpId = ov.kp_ids[0];
        const t = treeKps[primaryKpId];
        if (t && t.chapter_id) l2Id = t.chapter_id;
      }
      const l2Info = tmaps.l2[l2Id] || { name: l2Id, l1_id: q.l1_id };
      const l1Id = l2Info.l1_id || q.l1_id;
      const l1Info = tmaps.l1[l1Id] || { name: l1Id };
      const l3Info = tmaps.l3[l3Id] || { name: l3Id, ability_level: q.ability_level || "3级-综合实务" };
      return Object.assign({}, q, {
        l1_id: l1Id,
        l2_id: l2Id,
        l3_id: l3Id,
        kp_ids: kpIds,
        primary_kp_id: primaryKpId,
        l1_name: l1Info.name,
        l2_name: `${l2Id} ${l2Info.name}`,
        l2_short: l2Info.name,
        l3_name: l3Info.name,
        ability_level: l3Info.ability_level || q.ability_level || "3级-综合实务",
      });
    });
  }

  function formatCpaTitle(q, includeTags) {
    const subTag = q.is_sub_question ? `·第(${q.sub_no})问` : "";
    const ptsTag =
      `${fmtNum(q.points, 1)}分` +
      (q.is_sub_question && q.parent_points ? ` / 母题${fmtNum(q.parent_points, 1)}分` : "");
    const base = `${q.year}年 ${q.qtype}第${q.sec_qno}题${subTag}（${ptsTag}）`;
    if (includeTags) {
      return `${base} ｜ [${q.l2_short || q.l2_id} → ${q.l3_name || q.l3_id}]`;
    }
    return base;
  }

  function getEffectiveCpaKps(q) {
    const ov = USER_DATA.cpaKpOverrides[q.question_id];
    const treeKps = (DATA.cpaTree && DATA.cpaTree.kps_by_id) || {};
    if (ov && Array.isArray(ov.kp_ids) && ov.kp_ids.length) {
      return ov.kp_ids.map((id, idx) => {
        const base = (q.knowledge_points || []).find((k) => k.kp_id === id);
        if (base) return { ...base, role: idx === 0 ? "主考点" : "综合考点" };
        const t = treeKps[id] || {};
        return {
          kp_id: id,
          role: idx === 0 ? "主考点" : "综合考点",
          chapter_id: t.chapter_id || q.chapter_id,
          chapter_name: t.chapter_name || q.chapter_name,
          section_title: t.section_title || "",
          kp_title: t.title || t.kp_title || id,
          short_path: t.short_path || t.full_path || `${t.chapter_name || t.chapter_id || ""} ${t.title || t.kp_title || id}`,
          textbook_exact_pages: t.textbook_pages || (t.start_page ? [t.start_page, t.end_page || t.start_page] : q.textbook_exact_pages || []),
          textbook_excerpts: [],
          similar_questions: q.similar_questions || [],
        };
      });
    }
    if (Array.isArray(q.knowledge_points) && q.knowledge_points.length) {
      return q.knowledge_points;
    }
    return [
      {
        kp_id: q.primary_kp_id || q.l3_id || "",
        role: "主考点",
        short_path: q.primary_kp_path || `${q.chapter_id} › ${q.l3_id}`,
        textbook_exact_pages: q.textbook_exact_pages || [],
        textbook_excerpts: q.textbook_excerpts || [],
        similar_questions: q.similar_questions || [],
      },
    ];
  }

  function buildSimilarListHtml(simList) {
    if (!simList || !simList.length) {
      return `<div class="q-meta">当前知识点暂无关联的相似真题。</div>`;
    }
    return simList
      .map((s) => {
        const isExplicit = s.source === "真题详解提及";
        const badgeCls = isExplicit ? "sim-badge sim-badge-explicit" : "sim-badge sim-badge-freq";
        const lbl = s.label || s.qid;
        return `
          <div class="sim-list-row">
            <div class="sim-list-info">
              <div class="sim-list-top">
                <strong>${esc(lbl)}</strong>
                ${s.source ? `<span class="${badgeCls}">${esc(s.source)}</span>` : ""}
              </div>
              ${s.reason ? `<span class="sim-reason">${esc(s.reason)}</span>` : ""}
            </div>
            <button type="button" class="btn btn-sm btn-ghost" data-jump-qids="${esc(s.qid)}" data-jump-title="${esc(lbl)}">直达此题 →</button>
          </div>
        `;
      })
      .join("");
  }

  function formatKpOptionLabel(k) {
    if (k.full_path) return k.full_path;
    const ch = k.chapter_name || k.chapter_id || "";
    const sec = k.section_title || "";
    const title = k.title || k.kp_title || k.kp_id || "";
    return [ch, sec, title].filter(Boolean).join(" › ");
  }

  function buildKpSelectOptionsHtml(selectedId) {
    const allKps = Object.values((DATA.cpaTree && DATA.cpaTree.kps_by_id) || {})
      .slice()
      .sort((a, b) => compareNaturalId(a.kp_id, b.kp_id));
    return allKps
      .map((k) => `<option value="${esc(k.kp_id)}" ${k.kp_id === selectedId ? "selected" : ""}>${esc(formatKpOptionLabel(k))}</option>`)
      .join("");
  }

  function buildSecondaryKpRowHtml(qid, idx, kpId) {
    return `
      <div class="kp-ov-row" data-ov-sec-row="${idx}">
        <span class="kp-ov-badge kp-ov-badge-sec">综合 ${idx + 1}</span>
        <div class="kp-ov-select-wrap">
          <select class="cpa-kp-select" data-ov-sec-item="${esc(qid)}" style="width:100%;">
            ${buildKpSelectOptionsHtml(kpId)}
          </select>
        </div>
        <button type="button" class="btn btn-sm btn-ghost" data-ov-promote="${esc(qid)}" title="与主考点互换">↑ 设为主考点</button>
        <button type="button" class="btn btn-sm btn-danger-ghost" data-ov-remove="${esc(qid)}" title="移除此综合考点">✕</button>
      </div>
    `;
  }

  function cpaCardExtrasHtml(q, tmaps, parentMap, viewMode = "stu") {
    const u = tmaps.l2[q.l2_id] || {};
    const anPages = q.analysis_pages || [];
    const anImgs = q.analysis_imgs || [];
    const anRange = anPages.length
      ? anPages.length > 1
        ? `p.${anPages[0]}–${anPages[anPages.length - 1]}`
        : `p.${anPages[0]}`
      : "—";
    const startP = u.textbook_start_page || 1;
    const endP = u.textbook_end_page || startP;

    let parentBlock = "";
    if (q.is_sub_question && q.parent_question_id && parentMap[q.parent_question_id]) {
      const pq = parentMap[q.parent_question_id];
      parentBlock = `
        <details class="inner-fold" style="margin-bottom:8px;">
          <summary>📄 查看所属完整大题全部背景与资料（${pq.year}年 ${esc(pq.qtype)}第${pq.sec_qno}题 · 共${fmtNum(pq.points, 1)}分）</summary>
          <div class="inner-fold-body">
            <div class="readable-text">${esc(pq.stem)}</div>
          </div>
        </details>
      `;
    }

    const kps = getEffectiveCpaKps(q);
    const activeKp = kps[0];
    const kpExactPages = activeKp.textbook_exact_pages && activeKp.textbook_exact_pages.length ? activeKp.textbook_exact_pages : q.textbook_exact_pages || [];
    const tbRangeTxt = kpExactPages.length ? `p.${kpExactPages.join(", p.")}` : `p.${startP}–${endP}`;
    const tbStartUse = kpExactPages.length ? kpExactPages[0] : startP;
    const tbEndUse = kpExactPages.length ? kpExactPages[kpExactPages.length - 1] : endP;
    const excerpts = (activeKp.textbook_excerpts && activeKp.textbook_excerpts.length ? activeKp.textbook_excerpts : q.textbook_excerpts || []).slice(0, 3);
    const simList = activeKp.similar_questions && activeKp.similar_questions.length ? activeKp.similar_questions : q.similar_questions || [];

    let kpSelectorHtml = `
      <div class="cpa-kp-bar">
        <strong>🎯 关联知识点（${kps.length}项）</strong>
        <select class="cpa-kp-select" data-kp-select="${esc(q.question_id)}">
          ${kps
            .map(
              (kp, idx) =>
                `<option value="${idx}">[${esc(kp.role || (idx === 0 ? "主考点" : "综合考点"))}] ${esc(kp.short_path || kp.kp_title || kp.kp_id)}</option>`
            )
            .join("")}
        </select>
      </div>
    `;

    const anPageItems = anImgs.map((img, i) => ({
      img,
      page: anPages[i] || i + 1,
      caption: `《2024会计五年真题详解》第 ${anPages[i] || i + 1} 页`,
    }));

    const anFoldHtml = anImgs.length
      ? `
        <details class="inner-fold" data-page-browser data-ocr-source="cpa_an" data-pages="${esc(JSON.stringify(anPageItems))}">
          <summary>📖 查看《真题详解》原页（${esc(anRange)}）</summary>
          <div class="inner-fold-body">
            <div class="tb-browser-slot"><div class="q-meta">展开后可按页码翻看《真题详解》原页...</div></div>
          </div>
        </details>`
      : `<div class="inner-fold"><summary>📖 暂无《真题详解》页码</summary></div>`;

    const tbFoldHtml = `
      <details class="inner-fold" data-tb-browser data-kp-tb-details="${esc(q.question_id)}" data-tb-start="${tbStartUse}" data-tb-end="${tbEndUse}" data-tb-ch-start="${startP}" data-tb-ch-end="${endP}" data-tb-exact="${esc(tbRangeTxt)}" data-tb-name="${esc(u.name || "")}">
        <summary data-kp-tb-summary="${esc(q.question_id)}">📕 查看 2026 教材（${esc(tbRangeTxt)}）</summary>
        <div class="inner-fold-body">
          <div data-kp-excerpts="${esc(q.question_id)}" style="margin-bottom:8px;">
            ${
              excerpts.length
                ? excerpts.map((ex) => `<blockquote style="margin:4px 0;padding:6px 10px;background:#f8fafc;border-left:3px solid #3b82f6;font-size:12.5px;">${esc(ex)}</blockquote>`).join("")
                : `<div class="q-meta">可翻看下方 2026 官方教材原页：</div>`
            }
          </div>
          <div class="tb-browser-slot"><div class="q-meta">展开后可按页码翻看 2026 官方教材原页...</div></div>
        </div>
      </details>
    `;

    const simFoldHtml = `
      <details class="inner-fold" data-kp-sim-box="${esc(q.question_id)}">
        <summary data-kp-sim-summary="${esc(q.question_id)}">🔗 相似真题跳转（${simList.length}题）</summary>
        <div class="inner-fold-body" data-kp-sim-list="${esc(q.question_id)}">
          ${buildSimilarListHtml(simList)}
        </div>
      </details>
    `;

    const noteBoxHtml = buildNoteBoxHtml(q.question_id, "记录本题易错分录、口径陷阱或个人感悟...");

    let overrideHtml = "";
    if (viewMode === "coach" && DATA.cpaTree && DATA.cpaTree.kps_by_id) {
      const curMain = activeKp.kp_id || "";
      const secKps = kps.slice(1).map((k) => k.kp_id).filter(Boolean);
      overrideHtml = `
        <details class="inner-fold" style="margin-top:8px;">
          <summary>🛠️ 微调本题归属知识点（本地保存至个人数据）</summary>
          <div class="inner-fold-body">
            <div class="kp-ov-editor" data-ov-editor="${esc(q.question_id)}">
              <div class="kp-ov-row">
                <span class="kp-ov-badge kp-ov-badge-main">主考点</span>
                <div class="kp-ov-select-wrap">
                  <select class="cpa-kp-select" data-ov-main="${esc(q.question_id)}" style="width:100%;">
                    ${buildKpSelectOptionsHtml(curMain)}
                  </select>
                </div>
              </div>
              <div data-ov-sec-list="${esc(q.question_id)}" style="display:flex;flex-direction:column;gap:6px;">
                ${secKps.map((kid, idx) => buildSecondaryKpRowHtml(q.question_id, idx, kid)).join("")}
              </div>
              <div class="kp-ov-actions">
                <button type="button" class="btn btn-sm btn-ghost" data-ov-add="${esc(q.question_id)}">+ 添加综合考点</button>
                <button type="button" class="btn btn-sm btn-primary" data-save-kp-ov="${esc(q.question_id)}">💾 保存本地归属调整</button>
                <button type="button" class="btn btn-sm btn-ghost" data-reset-kp-ov="${esc(q.question_id)}">↩️ 恢复默认</button>
              </div>
            </div>
          </div>
        </details>
      `;
    }

    let playsBlock = "";
    const qPlayRefs = (DATA.cpaPlaybooks && DATA.cpaPlaybooks.question_to_plays && DATA.cpaPlaybooks.question_to_plays[q.question_id]) || [];
    if (qPlayRefs.length) {
      const cardsHtml = qPlayRefs
        .map((ref) => {
          const chPb = DATA.cpaPlaybooks.chapters && DATA.cpaPlaybooks.chapters[ref.chapter_id];
          let playObj = null;
          if (chPb) {
            for (const stg of chPb.stages || []) {
              const found = (stg.plays || []).find((x) => x.play_id === ref.play_id);
              if (found) {
                playObj = found;
                break;
              }
            }
          }
          if (!playObj) return "";
          const entriesHtml = (playObj.entries || [])
            .map((e) => {
              const lines = (e.lines || []).map((ln) => ({
                side: ln.side || "借",
                account: ln.account || "",
                basis: ln.basis || "",
              }));
              return `<div style="margin-top:6px;"><div class="muted" style="font-size:12px;">${esc(e.label || "")}</div>${entryLinesToCardHtml(lines, false)}</div>`;
            })
            .join("");
          const trapsHtml = (playObj.traps || []).length
            ? `<ul class="playbook-traps">${playObj.traps.map((tr) => `<li>⚠️ ${esc(tr)}</li>`).join("")}</ul>`
            : "";
          return `
            <div class="playbook-play-card">
              <div class="playbook-play-head">
                <strong>${esc(playObj.play_id)} · ${esc(playObj.title)}</strong>
                <button type="button" class="btn btn-sm btn-ghost" data-jump-notes-ch="${esc(ref.chapter_id)}">📝 去笔记区看本章套路</button>
              </div>
              <div style="font-size:12.5px;color:#475569;"><strong>触发条件：</strong>${esc(playObj.trigger || "")}</div>
              ${entriesHtml}
              ${trapsHtml}
            </div>`;
        })
        .filter(Boolean)
        .join("");
      if (cardsHtml) {
        playsBlock = `
          <details class="inner-fold" style="margin-top:8px;">
            <summary>🧭 本题对应实战套路卡（${qPlayRefs.length}条）</summary>
            <div class="inner-fold-body">${cardsHtml}</div>
          </details>`;
      }
    }

    return `
      ${parentBlock}
      ${kpSelectorHtml}
      <div class="cpa-grid-2x2">
        <details class="inner-fold">
          <summary>✅ 查看官方答案与分录</summary>
          <div class="inner-fold-body" data-ans-wrap="${esc(q.question_id)}">
            <div style="display:flex;justify-content:flex-end;margin-bottom:4px;">
              <button type="button" class="btn btn-sm btn-ghost" data-toggle-raw-ans="${esc(q.question_id)}">📋 切换纯文本</button>
            </div>
            <div data-ans-card="${esc(q.question_id)}">${renderOfficialAnswerHtml(q.official_answer)}</div>
            <div class="readable-text hidden" data-ans-raw="${esc(q.question_id)}">${esc(q.official_answer)}</div>
          </div>
        </details>
        ${anFoldHtml}
        ${tbFoldHtml}
        ${simFoldHtml}
      </div>
      ${playsBlock}
      ${noteBoxHtml}
      ${overrideHtml}
    `;
  }

  function renderCpa() {
    const root = document.getElementById("cpa-root");
    const st = STATE.cpa;
    const exTotal = (DATA.cpaExamples.examples || []).length;

    root.innerHTML = `
      <div class="subtabs">
        <button type="button" class="subtab-btn ${st.tab === "dash" ? "active" : ""}" data-cpa-tab="dash">📊 考情占比、考点地图与点击下钻</button>
        <button type="button" class="subtab-btn ${st.tab === "prac" ? "active" : ""}" data-cpa-tab="prac">🏋️ 分层分类 CPA 真题集中练习</button>
        <button type="button" class="subtab-btn ${st.tab === "tb" ? "active" : ""}" data-cpa-tab="tb">📚 全书教材例题库（全30章·${exTotal}例）</button>
        <button type="button" class="subtab-btn ${st.tab === "notes" ? "active" : ""}" data-cpa-tab="notes">📝 结构化笔记（全30章·Markmap）</button>
        <button type="button" class="subtab-btn ${st.tab === "sgd" ? "active" : ""}" data-cpa-tab="sgd">🧭 个人 SGD 诊断与靶向清零</button>
      </div>
      <div id="cpa-tab-body"></div>
    `;

    root.querySelectorAll("[data-cpa-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        st.tab = btn.getAttribute("data-cpa-tab");
        renderCpa();
        resizeAllCharts();
      });
    });

    if (st.tab === "dash") renderCpaDash();
    else if (st.tab === "prac") renderCpaPrac();
    else if (st.tab === "tb") renderCpaTb();
    else if (st.tab === "sgd") renderCpaSgd();
    else renderCpaNotes();
  }

  function renderCpaDash() {
    const body = document.getElementById("cpa-tab-body");
    const d = STATE.cpa.dash;
    const tmaps = buildCpaMaps();
    const dfAll = enrichCpaList(DATA.cpaData.questions, tmaps);
    const parentMap = {};
    for (const pq of DATA.cpaData.parent_subjective_questions || []) {
      parentMap[pq.question_id] = pq;
    }

    const qtSet = new Set(d.qtypes);
    const abSet = new Set(d.abils);
    const dfF = dfAll.filter(
      (q) =>
        q.year >= d.yrMin &&
        q.year <= d.yrMax &&
        qtSet.has(q.qtype) &&
        abSet.has(q.ability_level)
    );

    const years = [2019, 2020, 2021, 2022, 2023];
    const laws = (DATA.cpaData.meta.exam_laws_summary || []).join(" ｜ ");

    let html = `
      <details class="filter-box" open>
        <summary>🎛️ 筛选条件与考情规律总览</summary>
        <div class="filter-body">
          <div class="filter-grid">
            <div class="field-group">
              <span class="field-label">真题年份</span>
              <div class="range-pair">
                <select id="cpa-d-yrmin">${years.map((y) => `<option value="${y}" ${d.yrMin === y ? "selected" : ""}>${y}</option>`).join("")}</select>
                <span>至</span>
                <select id="cpa-d-yrmax">${years.map((y) => `<option value="${y}" ${d.yrMax === y ? "selected" : ""}>${y}</option>`).join("")}</select>
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">题型筛选</span>
              <div class="chip-group">
                ${["单选", "多选", "计算分析", "综合"]
                  .map((qt) => `<button type="button" class="chip chip-sm ${qtSet.has(qt) ? "active" : ""}" data-cpa-dqt="${esc(qt)}">${esc(qt)}</button>`)
                  .join("")}
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">考纲能力等级</span>
              <div class="chip-group">
                ${["1级-了解", "2级-理解应用", "3级-综合实务"]
                  .map((ab) => `<button type="button" class="chip chip-sm ${abSet.has(ab) ? "active" : ""}" data-cpa-dab="${esc(ab)}">${esc(ab)}</button>`)
                  .join("")}
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">统计口径</span>
              <select id="cpa-d-metric">
                ${["分值占比（按小问分拆·总分500）", "考点项数量占比"]
                  .map((m) => `<option value="${esc(m)}" ${d.metric === m ? "selected" : ""}>${esc(m)}</option>`)
                  .join("")}
              </select>
            </div>
          </div>
          <div class="info-banner" style="margin:12px 0 0;">
            📌 <strong>五年真题命题规律摘要（摘自官方《2024会计五年真题详解》）</strong>：${esc(laws)}
          </div>
        </div>
      </details>
    `;

    if (dfF.length === 0) {
      html += `<div class="empty-state">当前条件下无匹配试题。</div>`;
      body.innerHTML = html;
      bindCpaDashEvents("L1", 1);
      return;
    }

    const nPapers = new Set(dfF.map((q) => q.paper_id)).size;
    const sumPts = dfF.reduce((s, q) => s + q.points, 0);
    const l3Pts = dfF.filter((q) => q.ability_level === "3级-综合实务").reduce((s, q) => s + q.points, 0);

    if (d.dL1 && !tmaps.l1[d.dL1]) d.dL1 = d.dL2 = d.dL3 = null;
    if (d.dL2 && (!tmaps.l2[d.dL2] || tmaps.l2[d.dL2].l1_id !== d.dL1)) d.dL2 = d.dL3 = null;
    if (d.dL3 && (!tmaps.l3[d.dL3] || tmaps.l3[d.dL3].l2_id !== d.dL2)) d.dL3 = null;

    let dfCur = dfF;
    let grpIdCol = "l1_id";
    let grpNameCol = "l1_name";
    let nextLevel = "L1";
    let chartTitle = "CPA《会计》六大板块结构占比（直接点击饼图扇区下钻）";
    if (d.dL2) {
      dfCur = dfF.filter((q) => q.l2_id === d.dL2);
      grpIdCol = "l3_id";
      grpNameCol = "l3_name";
      nextLevel = "L3";
      chartTitle = `「${tmaps.l2[d.dL2].name}」细粒度考点占比（点击扇区锁定考点）`;
    } else if (d.dL1) {
      dfCur = dfF.filter((q) => q.l1_id === d.dL1);
      grpIdCol = "l2_id";
      grpNameCol = "l2_name";
      nextLevel = "L2";
      chartTitle = `「${tmaps.l1[d.dL1].name}」下属教材章节占比（点击扇区下钻至细考点）`;
    }

    const isPts = d.metric.startsWith("分值");
    const valFn = (q) => (isPts ? q.points : 1.0);

    const aggMap = new Map();
    for (const q of dfCur) {
      const id = q[grpIdCol];
      const name = q[grpNameCol];
      if (!aggMap.has(id)) aggMap.set(id, { id, name, val: 0, qCount: 0, pts: 0 });
      const row = aggMap.get(id);
      row.val += valFn(q);
      row.qCount += 1;
      row.pts += q.points;
    }
    const aggRows = Array.from(aggMap.values()).sort((a, b) => b.val - a.val);
    const totalVal = Math.max(aggRows.reduce((s, r) => s + r.val, 0), 1e-9);
    aggRows.forEach((r) => (r.pct = Number(((r.val / totalVal) * 100).toFixed(1))));

    const crumbs = [{ label: "🌐 全部六大板块（L1）", lvl: 0 }];
    if (d.dL1) crumbs.push({ label: `📁 ${tmaps.l1[d.dL1].name}`, lvl: 1 });
    if (d.dL2) crumbs.push({ label: `📘 ${tmaps.l2[d.dL2].name}`, lvl: 2 });
    if (d.dL3) crumbs.push({ label: `🎯 ${tmaps.l3[d.dL3].name}`, lvl: 3 });

    let anchorHtml = "";
    if (d.dL2 && tmaps.l2[d.dL2]) {
      const u = tmaps.l2[d.dL2];
      anchorHtml = `
        <div class="info-banner">
          <div><strong>📚 ${esc(u.name)}</strong>（考纲最高能力 <code>${esc(u.syllabus_level)}</code> 级 ｜ 2026教材 <code>p.${u.textbook_start_page}–${u.textbook_end_page}</code>）</div>
          <div><strong>🎯 命题规律</strong>：${esc(u.exam_weight_hint)}</div>
          <div><strong>💡 审题自检提示</strong>：${esc((u.socratic_prompts || []).join(" / "))}</div>
        </div>
      `;
    } else if (d.dL1 && tmaps.l1[d.dL1]) {
      const l = tmaps.l1[d.dL1];
      anchorHtml = `
        <div class="info-banner">
          <div><strong>📖 ${esc(l.name)}</strong>：${esc(l.description)}</div>
          <div><strong>🎯 备考策略</strong>：${esc(l.exam_advice)}</div>
        </div>
      `;
    }

    const dfDetail = d.dL3 ? dfCur.filter((q) => q.l3_id === d.dL3) : dfCur;
    const dfSorted = sortQuestions(dfDetail, d.sort, CPA_DIFF_RANK, d.seed, (a, b) => a.global_qno - b.global_qno);
    const pSz = 8;
    const totPg = Math.max(1, Math.ceil(dfSorted.length / pSz));
    if (d.page > totPg) d.page = 1;
    const pageRows = dfSorted.slice((d.page - 1) * pSz, d.page * pSz);

    html += `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">已选真题卷</div><div class="kpi-value">${nPapers} 套</div></div>
        <div class="kpi-card"><div class="kpi-label">细粒度考点项（含主观小问）</div><div class="kpi-value">${dfF.length} 项</div></div>
        <div class="kpi-card"><div class="kpi-label">单卷平均筛选分值</div><div class="kpi-value">${(sumPts / Math.max(nPapers, 1)).toFixed(1)} 分</div></div>
        <div class="kpi-card"><div class="kpi-label">3级综合实务能力占比</div><div class="kpi-value">${((l3Pts / Math.max(sumPts, 1e-9)) * 100).toFixed(1)}%</div></div>
      </div>

      ${buildCpaExamMapSectionHtml()}

      <div class="breadcrumb-bar">
        <div class="crumbs">
          <strong>当前下钻路径：</strong>
          ${crumbs
            .map((c, idx) => `<button type="button" class="crumb-btn" data-cpa-crumb="${c.lvl}">${esc(c.label)}</button>${idx < crumbs.length - 1 ? '<span class="crumb-sep">›</span>' : ""}`)
            .join("")}
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-sm" id="cpa-back-btn" ${!d.dL1 ? "disabled" : ""}>⬅️ 返回上一级</button>
          <button type="button" class="btn btn-sm" id="cpa-reset-btn" ${!d.dL1 ? "disabled" : ""}>🏠 重置顶层</button>
        </div>
      </div>

      <div class="dash-split">
        <div class="card">
          <div class="chart-head">
            <h3>主图视图</h3>
            <div class="chip-group">
              <button type="button" class="chip chip-sm ${d.chartKind === "pie" ? "active" : ""}" data-cpa-ckind="pie">点击下钻环形饼图</button>
              <button type="button" class="chip chip-sm ${d.chartKind === "sun" ? "active" : ""}" data-cpa-ckind="sun">全景旭日图（三层同览）</button>
            </div>
          </div>
          <div id="cpa-main-chart" class="chart-box"></div>
        </div>
        <div class="card">
          <div class="chart-head"><h3>📋 当前层级占比明细</h3></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>模块/考点（点击下钻）</th><th class="num-col">占比%</th><th class="num-col">分值</th><th class="num-col">考点项数</th></tr></thead>
              <tbody>
                ${aggRows
                  .map(
                    (r) => `<tr class="clickable-row ${nextLevel === "L3" && d.dL3 === r.id ? "selected-row" : ""}" data-cpa-drill="${esc(r.id)}">
                      <td>${esc(r.name)}</td>
                      <td class="num-col">${r.pct.toFixed(1)}%</td>
                      <td class="num-col">${fmtNum(r.pts, 1)}</td>
                      <td class="num-col">${r.qCount}</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
          <div class="q-meta">直接点击左侧环形图扇区或表格行即可下钻；计算分析题与综合题已按小问精准分拆，同一大题下各小问分值之和严格等于该大题官方总分。</div>
        </div>
      </div>

      ${anchorHtml}

      <div class="card">
        <h3 style="margin:0 0 12px;font-size:16px;">📈 ${esc(crumbs[crumbs.length - 1].label)} —— 五年考频趋势与题型分布</h3>
        <div class="trend-grid" style="margin-bottom:0;">
          <div id="cpa-trend-chart" class="chart-box-sm"></div>
          <div id="cpa-heatmap-chart" class="chart-box-sm"></div>
        </div>
      </div>

      <div class="card">
        <div class="toolbar">
          <div class="toolbar-left">
            <h3 style="margin:0;font-size:16px;">📝 原题与官方解析透视（共 ${dfSorted.length} 项）</h3>
            <select id="cpa-d-sort" style="width:auto;">
              ${SORT_OPTIONS.map((op) => `<option value="${esc(op)}" ${d.sort === op ? "selected" : ""}>${esc(op)}</option>`).join("")}
            </select>
            ${d.sort === "🎲 随机排序" ? `<button type="button" class="btn btn-sm" id="cpa-d-shuffle">🔀 洗牌</button>` : ""}
          </div>
          <div class="toolbar-right" data-pager="cpa-dash">
            ${buildPagerHtml(d.page, totPg, dfSorted.length, "项")}
          </div>
        </div>
        <div>
          ${pageRows
            .map(
              (q) => `
              <details class="q-expander">
                <summary>${esc(formatCpaTitle(q, true))}</summary>
                <div class="q-expander-inner">
                  <div class="readable-text">${esc(q.stem)}</div>
                  ${cpaCardExtrasHtml(q, tmaps, parentMap)}
                </div>
              </details>
            `
            )
            .join("")}
        </div>
      </div>
    `;

    body.innerHTML = html;

    if (d.chartKind === "pie") {
      renderDonutChart("cpa-main-chart", aggRows, chartTitle, (clickedId) => {
        if (nextLevel === "L1" && clickedId !== d.dL1) {
          d.dL1 = clickedId;
          d.dL2 = d.dL3 = null;
          d.page = 1;
          renderCpaDash();
        } else if (nextLevel === "L2" && clickedId !== d.dL2) {
          d.dL2 = clickedId;
          d.dL3 = null;
          d.page = 1;
          renderCpaDash();
        } else if (nextLevel === "L3" && clickedId !== d.dL3) {
          d.dL3 = clickedId;
          d.page = 1;
          renderCpaDash();
        }
      });
    } else {
      renderSunburstChart(
        "cpa-main-chart",
        dfF,
        valFn,
        "2026考纲 × 官方考试分析 × 教材30章 全景旭日图"
      );
    }

    const yrAgg = new Map();
    for (const q of dfDetail) {
      if (!yrAgg.has(q.year)) yrAgg.set(q.year, { pts: 0, cnt: 0 });
      const r = yrAgg.get(q.year);
      r.pts += q.points;
      r.cnt += 1;
    }
    const trYrs = Array.from(yrAgg.keys()).sort((a, b) => a - b);
    renderTrendChart(
      "cpa-trend-chart",
      trYrs,
      trYrs.map((y) => Number(yrAgg.get(y).pts.toFixed(1))),
      trYrs.map((y) => yrAgg.get(y).cnt),
      "2019–2023 年考频与分值变化",
      "当卷累计分值",
      "命中考点项数",
      "分值",
      "项数"
    );

    const hmYrs = Array.from(new Set(dfDetail.map((q) => q.year))).sort((a, b) => a - b);
    const hmQts = Array.from(new Set(dfDetail.map((q) => q.qtype)));
    const hmPts = [];
    for (let yi = 0; yi < hmQts.length; yi++) {
      for (let xi = 0; xi < hmYrs.length; xi++) {
        const s = dfDetail
          .filter((q) => q.year === hmYrs[xi] && q.qtype === hmQts[yi])
          .reduce((acc, q) => acc + q.points, 0);
        hmPts.push([xi, yi, Number(s.toFixed(1))]);
      }
    }
    renderHeatmapChart("cpa-heatmap-chart", hmYrs, hmQts, hmPts, "年份 × 题型 分值热力矩阵", 1);

    bindCpaDashEvents(nextLevel, totPg);
    resizeAllCharts();
  }

  function bindCpaDashEvents(nextLevel, totPg) {
    const d = STATE.cpa.dash;
    const rerender = () => renderCpaDash();

    const toggleArr = (arr, val) => {
      const s = new Set(arr);
      if (s.has(val)) s.delete(val);
      else s.add(val);
      return Array.from(s);
    };

    const y1 = document.getElementById("cpa-d-yrmin");
    const y2 = document.getElementById("cpa-d-yrmax");
    if (y1 && y2) {
      y1.addEventListener("change", () => {
        d.yrMin = Number(y1.value);
        if (d.yrMin > d.yrMax) d.yrMax = d.yrMin;
        d.page = 1;
        rerender();
      });
      y2.addEventListener("change", () => {
        d.yrMax = Number(y2.value);
        if (d.yrMax < d.yrMin) d.yrMin = d.yrMax;
        d.page = 1;
        rerender();
      });
    }
    document.querySelectorAll("[data-cpa-dqt]").forEach((b) =>
      b.addEventListener("click", () => {
        d.qtypes = toggleArr(d.qtypes, b.getAttribute("data-cpa-dqt"));
        d.page = 1;
        rerender();
      })
    );
    document.querySelectorAll("[data-cpa-dab]").forEach((b) =>
      b.addEventListener("click", () => {
        d.abils = toggleArr(d.abils, b.getAttribute("data-cpa-dab"));
        d.page = 1;
        rerender();
      })
    );
    const mEl = document.getElementById("cpa-d-metric");
    if (mEl)
      mEl.addEventListener("change", () => {
        d.metric = mEl.value;
        rerender();
      });

    document.querySelectorAll("[data-cpa-crumb]").forEach((b) =>
      b.addEventListener("click", () => {
        const lvl = Number(b.getAttribute("data-cpa-crumb"));
        if (lvl === 0) d.dL1 = d.dL2 = d.dL3 = null;
        else if (lvl === 1) d.dL2 = d.dL3 = null;
        else if (lvl === 2) d.dL3 = null;
        d.page = 1;
        rerender();
      })
    );
    const bk = document.getElementById("cpa-back-btn");
    if (bk)
      bk.addEventListener("click", () => {
        if (d.dL3) d.dL3 = null;
        else if (d.dL2) d.dL2 = null;
        else d.dL1 = null;
        d.page = 1;
        rerender();
      });
    const rs = document.getElementById("cpa-reset-btn");
    if (rs)
      rs.addEventListener("click", () => {
        d.dL1 = d.dL2 = d.dL3 = null;
        d.page = 1;
        rerender();
      });
    document.querySelectorAll("[data-cpa-ckind]").forEach((b) =>
      b.addEventListener("click", () => {
        d.chartKind = b.getAttribute("data-cpa-ckind");
        rerender();
      })
    );
    document.querySelectorAll("[data-cpa-drill]").forEach((tr) =>
      tr.addEventListener("click", () => {
        const cid = tr.getAttribute("data-cpa-drill");
        if (nextLevel === "L1") {
          d.dL1 = cid;
          d.dL2 = d.dL3 = null;
        } else if (nextLevel === "L2") {
          d.dL2 = cid;
          d.dL3 = null;
        } else if (nextLevel === "L3") {
          d.dL3 = d.dL3 === cid ? null : cid;
        }
        d.page = 1;
        rerender();
      })
    );
    const sEl = document.getElementById("cpa-d-sort");
    if (sEl)
      sEl.addEventListener("change", () => {
        d.sort = sEl.value;
        d.page = 1;
        rerender();
      });
    const shuf = document.getElementById("cpa-d-shuffle");
    if (shuf)
      shuf.addEventListener("click", () => {
        d.seed = Math.floor(Math.random() * 99999) + 1;
        rerender();
      });
    document.querySelectorAll("[data-pager='cpa-dash'] [data-page-act]").forEach((b) =>
      b.addEventListener("click", () => {
        const act = b.getAttribute("data-page-act");
        if (act === "prev" && d.page > 1) d.page--;
        if (act === "next" && d.page < totPg) d.page++;
        rerender();
      })
    );
  }

  function renderCpaPrac() {
    const body = document.getElementById("cpa-tab-body");
    const p = STATE.cpa.prac;
    const tax = DATA.cpaTax;
    const tmaps = buildCpaMaps();
    const dfSub = enrichCpaList(DATA.cpaData.questions, tmaps);
    const parentSubj = DATA.cpaData.parent_subjective_questions || [];
    const parentMap = {};
    for (const pq of parentSubj) parentMap[pq.question_id] = pq;
    const objOnly = DATA.cpaData.questions.filter((q) => !q.is_sub_question);
    const dfParent = enrichCpaList(objOnly.concat(parentSubj), tmaps);

    const l2Cands = (p.l1 === "ALL" ? tax.l2_units : tax.l2_units.filter((u) => u.l1_id === p.l1))
      .slice()
      .sort((a, b) => compareNaturalId(a.id, b.id));
    if (p.l2 !== "ALL" && !l2Cands.some((u) => u.id === p.l2)) {
      p.l2 = "ALL";
      p.l3 = "ALL";
    }
    const l3Cands = (
      p.l2 === "ALL"
        ? l2Cands.flatMap((u) => u.l3_topics)
        : (tmaps.l2[p.l2] ? tmaps.l2[p.l2].l3_topics : [])
    )
      .slice()
      .sort((a, b) => compareNaturalId(a.id, b.id));
    if (p.l3 !== "ALL" && !l3Cands.some((t) => t.id === p.l3)) p.l3 = "ALL";

    const dfSrc = p.gran === "sub" ? dfSub : dfParent;
    const qtSet = new Set(p.qtypes);
    const matched = dfSrc.filter((q) => {
      if (q.year < p.yrMin || q.year > p.yrMax) return false;
      if (!qtSet.has(q.qtype)) return false;
      if (p.l3 !== "ALL") return q.l3_id === p.l3;
      if (p.l2 !== "ALL") {
        if (q.l2_id === p.l2) return true;
        return p.includeCross && (q.cross_chapters || []).includes(p.l2);
      }
      if (p.l1 !== "ALL") return q.l1_id === p.l1;
      return true;
    });

    const sortedAll = sortQuestions(matched, p.sort, CPA_DIFF_RANK, p.seed, (a, b) => a.global_qno - b.global_qno);
    const filtered = filterByStatus(sortedAll, "question_id", PROGRESS.cpa, p.statusFilter);
    const pSz = 8;
    const tot = filtered.length;
    const pTot = Math.max(1, Math.ceil(tot / pSz));
    if (p.page > pTot) p.page = 1;
    const pageRows = filtered.slice((p.page - 1) * pSz, p.page * pSz);

    const scopeName =
      p.l3 !== "ALL"
        ? `${p.l3} ${(tmaps.l3[p.l3] || {}).name || ""}`
        : p.l2 !== "ALL"
          ? `${p.l2} ${(tmaps.l2[p.l2] || {}).name || ""}`
          : p.l1 !== "ALL"
            ? `${p.l1} ${(tmaps.l1[p.l1] || {}).name || ""}`
            : "全部板块";
    const defaultExpTitle = `CPA会计专项：${scopeName}`;
    if (!p.expTitle) p.expTitle = defaultExpTitle;

    const years = [2019, 2020, 2021, 2022, 2023];

    let html = `
      <p style="margin:0 0 12px;color:var(--text-muted);font-size:14px;">
        按 <strong>2026考纲 × 官方考试分析细粒度考点 × 教材30章</strong> 把五年真题集中起来做专项突破与随机组卷。
      </p>
      <details class="filter-box" open>
        <summary>🔍 集中练习筛选器（当前命中 ${sortedAll.length} 项）</summary>
        <div class="filter-body">
          <div class="filter-grid">
            <div class="field-group" style="grid-column: span 2;">
              <span class="field-label">练习粒度（小问模式直击单考点，大题模式还原整道综合真题）</span>
              <div class="chip-group">
                <button type="button" class="chip ${p.gran === "sub" ? "active" : ""}" data-cpa-pgran="sub">🎯 按细分小问精准刷题（203项·单考点直击）</button>
                <button type="button" class="chip ${p.gran === "parent" ? "active" : ""}" data-cpa-pgran="parent">📑 按完整大题套练（139题·模拟考场综合）</button>
              </div>
            </div>
            <div class="field-group" style="grid-column: span 2;">
              <span class="field-label">练习视图模式</span>
              <div class="chip-group">
                <button type="button" class="chip ${p.mode === "stu" ? "active" : ""}" data-cpa-pmode="stu">🧑‍🎓 自练视图（隐藏答案）</button>
                <button type="button" class="chip ${p.mode === "coach" ? "active" : ""}" data-cpa-pmode="coach">🧑‍🏫 全透视 & 组卷视图</button>
              </div>
            </div>
          </div>

          <div class="filter-grid">
            <div class="field-group">
              <span class="field-label">第1层：六大板块</span>
              <select id="cpa-p-l1">
                <option value="ALL">全部板块</option>
                ${tax.l1_themes.map((x) => `<option value="${esc(x.id)}" ${p.l1 === x.id ? "selected" : ""}>${esc(x.id)} ${esc(x.name)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">第2层：教材章节</span>
              <select id="cpa-p-l2">
                <option value="ALL">全部章节</option>
                ${l2Cands.map((u) => `<option value="${esc(u.id)}" ${p.l2 === u.id ? "selected" : ""}>${esc(u.id)} ${esc(u.name)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">第3层：细粒度考点</span>
              <select id="cpa-p-l3">
                <option value="ALL">全部考点</option>
                ${l3Cands.map((t) => `<option value="${esc(t.id)}" ${p.l3 === t.id ? "selected" : ""}>${esc(t.id)} ${esc(t.name)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">题目排序方式</span>
              <div style="display:flex;gap:6px;">
                <select id="cpa-p-sort">${SORT_OPTIONS.map((op) => `<option value="${esc(op)}" ${p.sort === op ? "selected" : ""}>${esc(op)}</option>`).join("")}</select>
                ${p.sort === "🎲 随机排序" ? `<button type="button" class="btn btn-sm" id="cpa-p-shuffle">🔀 洗牌</button>` : ""}
              </div>
            </div>
          </div>

          <div class="filter-grid">
            <div class="field-group">
              <span class="field-label">年份</span>
              <div class="range-pair">
                <select id="cpa-p-yrmin">${years.map((y) => `<option value="${y}" ${p.yrMin === y ? "selected" : ""}>${y}</option>`).join("")}</select>
                <span>至</span>
                <select id="cpa-p-yrmax">${years.map((y) => `<option value="${y}" ${p.yrMax === y ? "selected" : ""}>${y}</option>`).join("")}</select>
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">题型</span>
              <div class="chip-group">
                ${["单选", "多选", "计算分析", "综合"]
                  .map((qt) => `<button type="button" class="chip chip-sm ${qtSet.has(qt) ? "active" : ""}" data-cpa-pqt="${esc(qt)}">${esc(qt)}</button>`)
                  .join("")}
              </div>
            </div>
            <div class="field-group" style="justify-content:flex-end;">
              <label class="check-label"><input type="checkbox" id="cpa-p-cross" ${p.includeCross ? "checked" : ""} /> 纳入跨章相关题</label>
            </div>
          </div>
        </div>
      </details>
    `;

    if (sortedAll.length === 0) {
      html += `<div class="empty-state">当前条件下没有匹配的 CPA 真题。</div>`;
      body.innerHTML = html;
      bindCpaPracEvents([], 1, defaultExpTitle);
      return;
    }

    html += buildStatusPanelHtml(sortedAll, "question_id", PROGRESS.cpa, p.statusFilter, "项");

    if (tot === 0) {
      html += `<div class="empty-state">当前作答状态筛选下暂无 CPA 题目，请切换上方状态标签或先练习标记。</div>`;
      body.innerHTML = html;
      bindCpaPracEvents(filtered, pTot, defaultExpTitle);
      return;
    }

    if (p.mode === "coach") {
      const maxExp = Math.min(40, tot);
      if (p._lastExpTot !== tot) {
        p.expCount = Math.min(15, tot);
        p._lastExpTot = tot;
      }
      p.expCount = Math.max(1, Math.min(Number(p.expCount) || Math.min(15, tot), maxExp));
      html += `
        <div class="coach-export-box">
          <div class="field-group" style="max-width:110px;">
            <span class="field-label">导出题数</span>
            <input type="number" id="cpa-exp-n" min="1" max="${maxExp}" value="${p.expCount}" />
          </div>
          <div class="field-group" style="flex:1;min-width:220px;">
            <span class="field-label">练习卷标题</span>
            <input type="text" id="cpa-exp-title" value="${esc(p.expTitle)}" />
          </div>
          <label class="check-label" style="padding-bottom:6px;"><input type="checkbox" id="cpa-exp-rand" ${p.expRandom ? "checked" : ""} /> 🔀 组卷随机排序</label>
          <label class="check-label" style="padding-bottom:6px;"><input type="checkbox" id="cpa-exp-ans" ${p.expAns ? "checked" : ""} /> 附参考答案</label>
          <button type="button" class="btn btn-primary" id="cpa-exp-btn">🖨️ 生成 CPA 练习卷 (PDF)</button>
        </div>
      `;
    }

    html += `
      <div class="toolbar">
        <div class="toolbar-left" data-pager="cpa-prac">
          ${buildPagerHtml(p.page, pTot, tot, "项", `排序：${p.sort}`)}
        </div>
      </div>
    `;

    html += pageRows
      .map((q) => {
        const curSt = PROGRESS.cpa[q.question_id] || "未练习";
        const hdr = formatCpaTitle(q, p.mode !== "stu");
        const extras = cpaCardExtrasHtml(q, tmaps, parentMap, p.mode);
        const bodyBlock =
          p.mode === "stu"
            ? `
              ${buildCompactHintBarHtml(q, tmaps)}
              <details class="inner-fold">
                <summary>🔍 做完后展开答案、详解原页与教材归属</summary>
                <div class="inner-fold-body">${extras}</div>
              </details>
            `
            : extras;

        return `
          <div class="q-card" data-cpa-qid="${esc(q.question_id)}">
            <div class="q-header">${statusBadgeHtml(curSt)} <span>${esc(hdr)}</span></div>
            <div class="readable-text">${esc(q.stem)}</div>
            ${bodyBlock}
            ${buildStatusButtonsHtml(q.question_id, PROGRESS.cpa)}
          </div>
        `;
      })
      .join("");

    body.innerHTML = html;
    bindCpaPracEvents(filtered, pTot, defaultExpTitle);
  }

  function bindCpaPracEvents(filtered, pTot, defaultExpTitle) {
    const p = STATE.cpa.prac;
    const rerender = () => renderCpaPrac();

    const bindVal = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", () => fn(el));
    };

    document.querySelectorAll("[data-cpa-pgran]").forEach((b) =>
      b.addEventListener("click", () => {
        p.gran = b.getAttribute("data-cpa-pgran");
        p.page = 1;
        rerender();
      })
    );
    document.querySelectorAll("[data-cpa-pmode]").forEach((b) =>
      b.addEventListener("click", () => {
        p.mode = b.getAttribute("data-cpa-pmode");
        rerender();
      })
    );
    bindVal("cpa-p-l1", (el) => {
      p.l1 = el.value;
      p.l2 = "ALL";
      p.l3 = "ALL";
      p.expTitle = "";
      p.page = 1;
      rerender();
    });
    bindVal("cpa-p-l2", (el) => {
      p.l2 = el.value;
      p.l3 = "ALL";
      p.expTitle = "";
      p.page = 1;
      rerender();
    });
    bindVal("cpa-p-l3", (el) => {
      p.l3 = el.value;
      p.expTitle = "";
      p.page = 1;
      rerender();
    });
    bindVal("cpa-p-sort", (el) => {
      p.sort = el.value;
      p.page = 1;
      rerender();
    });
    const shuf = document.getElementById("cpa-p-shuffle");
    if (shuf)
      shuf.addEventListener("click", () => {
        p.seed = Math.floor(Math.random() * 99999) + 1;
        rerender();
      });
    bindVal("cpa-p-yrmin", (el) => {
      p.yrMin = Number(el.value);
      if (p.yrMin > p.yrMax) p.yrMax = p.yrMin;
      p.page = 1;
      rerender();
    });
    bindVal("cpa-p-yrmax", (el) => {
      p.yrMax = Number(el.value);
      if (p.yrMax < p.yrMin) p.yrMin = p.yrMax;
      p.page = 1;
      rerender();
    });
    document.querySelectorAll("[data-cpa-pqt]").forEach((b) =>
      b.addEventListener("click", () => {
        const val = b.getAttribute("data-cpa-pqt");
        const s = new Set(p.qtypes);
        if (s.has(val)) s.delete(val);
        else s.add(val);
        p.qtypes = Array.from(s);
        p.page = 1;
        rerender();
      })
    );
    bindVal("cpa-p-cross", (el) => {
      p.includeCross = el.checked;
      p.page = 1;
      rerender();
    });

    document.querySelectorAll("[data-role='status-filter-chips'] [data-status-code]").forEach((b) =>
      b.addEventListener("click", () => {
        p.statusFilter = b.getAttribute("data-status-code");
        p.page = 1;
        rerender();
      })
    );
    document.querySelectorAll("[data-pager='cpa-prac'] [data-page-act]").forEach((b) =>
      b.addEventListener("click", () => {
        const act = b.getAttribute("data-page-act");
        if (act === "prev" && p.page > 1) p.page--;
        if (act === "next" && p.page < pTot) p.page++;
        rerender();
      })
    );
    document.querySelectorAll("#cpa-tab-body .status-actions [data-set-status]").forEach((b) =>
      b.addEventListener("click", () => {
        const itemId = b.closest(".status-actions").getAttribute("data-item-id");
        handleStatusClick(itemId, b.getAttribute("data-set-status"), PROGRESS.cpa, STORAGE_KEYS.cpa);
        rerender();
      })
    );

    const expN = document.getElementById("cpa-exp-n");
    const expT = document.getElementById("cpa-exp-title");
    const expR = document.getElementById("cpa-exp-rand");
    const expA = document.getElementById("cpa-exp-ans");
    if (expN) {
      const syncCpaExpN = () => {
        const maxExp = Math.min(40, Math.max(1, filtered.length));
        const val = Math.max(1, Math.min(Number(expN.value) || Math.min(15, maxExp), maxExp));
        p.expCount = val;
      };
      expN.addEventListener("input", syncCpaExpN);
      expN.addEventListener("change", () => {
        syncCpaExpN();
        expN.value = String(p.expCount);
      });
    }
    if (expT) expT.addEventListener("input", () => (p.expTitle = expT.value));
    if (expR) expR.addEventListener("change", () => (p.expRandom = expR.checked));
    if (expA) expA.addEventListener("change", () => (p.expAns = expA.checked));

    const expBtn = document.getElementById("cpa-exp-btn");
    if (expBtn) {
      expBtn.addEventListener("click", () => {
        let pool = filtered.slice();
        if (!pool.length) {
          showToast("⚠️ 当前没有可导出的 CPA 题目", "warn");
          return;
        }
        if (p.expRandom) pool = shuffleWithSeed(pool, Math.floor(Math.random() * 99999) + 1);
        const rawN = expN ? Number(expN.value) : p.expCount;
        const limitN = Math.max(1, Math.min(rawN || Math.min(15, pool.length), Math.min(40, pool.length)));
        p.expCount = limitN;
        const picked = pool.slice(0, limitN);
        const title = (p.expTitle || defaultExpTitle).trim();

        const qsHtml = picked
          .map((q, idx) => {
            const subTag = q.is_sub_question ? `·第(${q.sub_no})问` : "";
            const hdr = `第 ${idx + 1} 题｜${q.year}年 ${q.qtype_full || q.qtype}第${q.sec_qno}题${subTag}（${fmtNum(q.points, 1)}分）`;
            return `<div class="print-item"><div class="print-item-meta">${esc(hdr)}</div><div class="print-item-text">${esc(q.stem)}</div></div>`;
          })
          .join("");

        let ansHtml = "";
        if (p.expAns) {
          ansHtml =
            `<div class="print-answers-start"><div class="print-header"><h2>${esc(title)} — 参考答案与分录</h2></div>` +
            picked
              .map((q, idx) => {
                const hdr = `[第 ${idx + 1} 题答案] ${q.year}年 ${q.qtype}第${q.sec_qno}题`;
                return `<div class="print-item"><div class="print-item-meta">${esc(hdr)}</div><div class="print-item-text">${esc(q.official_answer)}</div></div>`;
              })
              .join("") +
            `</div>`;
        }

        triggerPrintSheet(`
          <div class="print-header">
            <h2>${esc(title)}</h2>
            <p>GT EDU 科学应试 · CPA《会计》分层分类专项练习（共 ${picked.length} 题 · 在浏览器打印弹窗选择「另存为 PDF」）</p>
          </div>
          ${qsHtml}
          ${ansHtml}
        `);
      });
    }
  }

  function renderCpaTb() {
    const body = document.getElementById("cpa-tab-body");
    const tb = STATE.cpa.tb;
    const tax = DATA.cpaTax;
    const tmaps = buildCpaMaps();
    const pstats = DATA.cpaExamples.stats || {};
    const exs = DATA.cpaExamples.examples || [];

    const dfCpa = enrichCpaList(DATA.cpaData.questions, tmaps);
    const qLookup = {};
    for (const q of dfCpa) qLookup[q.question_id] = q;

    const l2Cands = (tb.l1 === "ALL" ? tax.l2_units : tax.l2_units.filter((u) => u.l1_id === tb.l1))
      .slice()
      .sort((a, b) => compareNaturalId(a.id, b.id));
    if (tb.l2 !== "ALL" && !l2Cands.some((u) => u.id === tb.l2)) {
      tb.l2 = "ALL";
      tb.l3 = "ALL";
    }
    const l3Cands = (
      tb.l2 === "ALL"
        ? l2Cands.flatMap((u) => u.l3_topics)
        : (tmaps.l2[tb.l2] ? tmaps.l2[tb.l2].l3_topics : [])
    )
      .slice()
      .sort((a, b) => compareNaturalId(a.id, b.id));
    if (tb.l3 !== "ALL" && !l3Cands.some((t) => t.id === tb.l3)) tb.l3 = "ALL";

    let tmp = exs
      .filter((ex) => {
        if (tb.l1 !== "ALL" && ex.l1_id !== tb.l1) return false;
        if (tb.l2 !== "ALL" && ex.l2_id !== tb.l2) return false;
        if (tb.l3 !== "ALL" && ex.l3_id !== tb.l3) return false;
        return true;
      })
      .sort((a, b) => {
        const ca = parseChapterNum(a.chapter_id || a.l2_id, a.chapter_name);
        const cb = parseChapterNum(b.chapter_id || b.l2_id, b.chapter_name);
        if (ca !== cb) return ca - cb;
        return Number(a.ex_no || 0) - Number(b.ex_no || 0);
      });

    const secMap = new Map();
    for (const ex of tmp) {
      const secKey = ex.section_id || ex.section;
      if (!secKey) continue;
      if (!secMap.has(secKey)) {
        const title = ex.section_title || ex.section || secKey;
        const label = tb.l2 === "ALL" ? `${ex.chapter_id || ex.l2_id} · ${title}` : title;
        secMap.set(secKey, {
          key: secKey,
          label,
          chNum: parseChapterNum(ex.chapter_id || ex.l2_id, ex.chapter_name),
          secNum: parseSectionOrder(ex.section_id, ex.section_title || ex.section),
          firstPage: (ex.textbook_pages && ex.textbook_pages[0]) || 9999,
        });
      }
    }
    const secOpts = Array.from(secMap.values()).sort((a, b) => {
      if (a.chNum !== b.chNum) return a.chNum - b.chNum;
      if (a.secNum !== b.secNum) return a.secNum - b.secNum;
      if (a.firstPage !== b.firstPage) return a.firstPage - b.firstPage;
      return compareNaturalId(a.label, b.label);
    });
    if (tb.sec !== "ALL" && !secOpts.some((s) => s.key === tb.sec)) tb.sec = "ALL";
    if (tb.sec !== "ALL") tmp = tmp.filter((ex) => (ex.section_id || ex.section) === tb.sec);

    if (tb.kw.trim()) {
      const k = tb.kw.trim().toLowerCase();
      tmp = tmp.filter(
        (ex) =>
          (ex.title || "").toLowerCase().includes(k) ||
          (ex.text || "").toLowerCase().includes(k) ||
          (ex.chapter_name || "").toLowerCase().includes(k)
      );
    }

    const filtered = filterByStatus(tmp, "example_id", PROGRESS.cpaEx, tb.statusFilter);
    const pgSz = 10;
    const exTot = filtered.length;
    const pgTot = Math.max(1, Math.ceil(exTot / pgSz));
    if (tb.page > pgTot) tb.page = 1;
    const pageRows = filtered.slice((tb.page - 1) * pgSz, tb.page * pgSz);

    let html = `
      <h3 style="margin:0 0 12px;font-size:17px;">📚 2026 CPA《会计》全书教材例题库（全30章精准截尾 + 三态刷题跟踪）</h3>
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">已覆盖教材章节</div><div class="kpi-value">${pstats.chapters_with_examples || 30} / ${pstats.total_chapters || 30} 章</div></div>
        <div class="kpi-card"><div class="kpi-label">精准截尾例题总数</div><div class="kpi-value">${pstats.examples_extracted || exs.length} 道</div></div>
        <div class="kpi-card"><div class="kpi-label">全书教材总页数</div><div class="kpi-value">${pstats.full_book_pages || 883} 页</div></div>
        <div class="kpi-card"><div class="kpi-label">离线解析总耗时</div><div class="kpi-value">${pstats.elapsed_seconds || 0} 秒（0 Token）</div></div>
      </div>

      <details class="filter-box" open>
        <summary>🔍 教材例题多维筛选器（板块 × 章节 × 细分考点 × 小节 × 关键词）</summary>
        <div class="filter-body">
          <div class="filter-grid">
            <div class="field-group">
              <span class="field-label">第1层：六大板块</span>
              <select id="cpa-tb-l1">
                <option value="ALL">全部板块</option>
                ${tax.l1_themes.map((x) => `<option value="${esc(x.id)}" ${tb.l1 === x.id ? "selected" : ""}>${esc(x.id)} ${esc(x.name)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">第2层：教材章节（CH01–CH30）</span>
              <select id="cpa-tb-l2">
                <option value="ALL">全部章节</option>
                ${l2Cands.map((u) => `<option value="${esc(u.id)}" ${tb.l2 === u.id ? "selected" : ""}>${esc(u.id)} ${esc(u.name)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">第3层：细分考点</span>
              <select id="cpa-tb-l3">
                <option value="ALL">全部考点</option>
                ${l3Cands.map((t) => `<option value="${esc(t.id)}" ${tb.l3 === t.id ? "selected" : ""}>${esc(t.id)} ${esc(t.name)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">按教材小节筛选</span>
              <select id="cpa-tb-sec">
                <option value="ALL">全部小节</option>
                ${secOpts.map((s) => `<option value="${esc(s.key)}" ${tb.sec === s.key ? "selected" : ""}>${esc(s.label)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="filter-grid">
            <div class="field-group" style="grid-column: 1 / -1;">
              <span class="field-label">🔎 关键词检索（支持题号如 例17-20、科目名、业务关键词）</span>
              <input type="text" id="cpa-tb-kw" value="${esc(tb.kw)}" placeholder="输入关键词后按回车或点击筛选..." />
            </div>
          </div>
        </div>
      </details>
    `;

    if (tmp.length === 0) {
      html += `<div class="empty-state">当前条件下没有匹配的教材例题。</div>`;
      body.innerHTML = html;
      bindCpaTbEvents(1);
      return;
    }

    html += buildStatusPanelHtml(tmp, "example_id", PROGRESS.cpaEx, tb.statusFilter, "例");

    if (exTot === 0) {
      html += `<div class="empty-state">当前作答状态筛选下暂无教材例题，请切换上方状态标签或先练习标记。</div>`;
      body.innerHTML = html;
      bindCpaTbEvents(pgTot);
      return;
    }

    html += `
      <div class="toolbar">
        <div class="toolbar-left" data-pager="cpa-tb">
          ${buildPagerHtml(tb.page, pgTot, exTot, "道教材例题", "每道均可标记「已掌握 / 待二刷 / 卡壳」")}
        </div>
        <div class="toolbar-right">
          <button type="button" class="btn btn-sm" id="cpa-tb-toggle-all">${tb.expandAll ? "📁 收起本页全部例题" : "📂 展开本页全部例题"}</button>
        </div>
      </div>
    `;

    html += pageRows
      .map((ex) => {
        const curSt = PROGRESS.cpaEx[ex.example_id] || "未练习";
        const l3Name = (tmaps.l3[ex.l3_id] || {}).name || ex.l3_id;
        const pgs = ex.textbook_pages || [];
        const pSpan = pgs.length ? `p.${pgs[0]}–${pgs[pgs.length - 1]}` : "";
        const hdr = `${ex.title} ｜ ${ex.chapter_id} ${ex.chapter_name}（${pSpan}）｜ ${ex.section} ｜ [${l3Name}]`;
        const relIds = ex.related_question_ids || [];
        const autoOpen = Boolean(tb.expandAll);
        const lazyExImg = JSON.stringify([{ img: ex.img, caption: `${ex.title}（${ex.chapter_id} · ${pSpan}）` }]);

        const relHtml =
          relIds.length === 0
            ? `<div class="q-meta">暂无直接关联的 2019–2023 真题。</div>`
            : relIds
                .map((rqid) => {
                  const rq = qLookup[rqid];
                  if (!rq) return "";
                  const snippet = (rq.stem || "").length > 500 ? rq.stem.slice(0, 500) + "..." : rq.stem || "";
                  return `<div style="margin-bottom:10px;"><strong>${esc(formatCpaTitle(rq, true))}</strong> <button type="button" class="btn btn-sm btn-ghost" data-jump-qids="${esc(rqid)}" data-jump-title="${esc(formatCpaTitle(rq, false))}">弹窗查看 →</button><div class="readable-text">${esc(snippet)}</div></div>`;
                })
                .join("");

        return `
          <div class="q-card" data-cpa-exid="${esc(ex.example_id)}">
            <div class="q-header">${statusBadgeHtml(curSt)} <span>${esc(hdr)}</span></div>
            <details class="inner-fold" ${autoOpen ? "open" : ""} data-lazy-gallery data-lazy-items="${esc(lazyExImg)}">
              <summary>📖 展开例题：原书高清截图（免OCR错字） ↔ OCR 清洗文本 ↔ 关联历年真题（${relIds.length}项）</summary>
              <div class="inner-fold-body" data-ex-card="${esc(ex.example_id)}">
                <div class="card-tabs">
                  <button type="button" class="card-tab-btn active" data-ex-tab="img">🖼️ 原书高清截图（精准截尾无错字）</button>
                  <button type="button" class="card-tab-btn" data-ex-tab="txt">📝 OCR 清洗文本</button>
                  <button type="button" class="card-tab-btn" data-ex-tab="rel">🔗 关联历年真题（${relIds.length}项）</button>
                </div>
                <div data-ex-panel="img">
                  <div class="lazy-slot"><div class="q-meta">正在加载例题原书高清截图...</div></div>
                </div>
                <div data-ex-panel="txt" hidden>
                  <div class="readable-text">${esc(ex.text)}</div>
                </div>
                <div data-ex-panel="rel" hidden>
                  ${relHtml}
                </div>
              </div>
            </details>
            ${buildStatusButtonsHtml(ex.example_id, PROGRESS.cpaEx)}
            ${buildNoteBoxHtml(ex.example_id, "记录本例题的分录关键、计算陷阱或与真题对照感悟...")}
          </div>
        `;
      })
      .join("");

    body.innerHTML = html;
    // Hydrate any auto-opened example cards immediately
    body.querySelectorAll("details[open][data-lazy-gallery]").forEach((det) => hydrateScanGallery(det));
    bindCpaTbEvents(pgTot);
  }

  function bindCpaTbEvents(pgTot) {
    const tb = STATE.cpa.tb;
    const rerender = () => renderCpaTb();

    const bindVal = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", () => fn(el));
    };

    bindVal("cpa-tb-l1", (el) => {
      tb.l1 = el.value;
      tb.l2 = "ALL";
      tb.l3 = "ALL";
      tb.sec = "ALL";
      tb.expandAll = false;
      tb.page = 1;
      rerender();
    });
    bindVal("cpa-tb-l2", (el) => {
      tb.l2 = el.value;
      tb.l3 = "ALL";
      tb.sec = "ALL";
      tb.expandAll = false;
      tb.page = 1;
      rerender();
    });
    bindVal("cpa-tb-l3", (el) => {
      tb.l3 = el.value;
      tb.sec = "ALL";
      tb.expandAll = false;
      tb.page = 1;
      rerender();
    });
    bindVal("cpa-tb-sec", (el) => {
      tb.sec = el.value;
      tb.expandAll = false;
      tb.page = 1;
      rerender();
    });

    const kwEl = document.getElementById("cpa-tb-kw");
    if (kwEl) {
      kwEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          tb.kw = kwEl.value;
          tb.expandAll = false;
          tb.page = 1;
          rerender();
        }
      });
      kwEl.addEventListener("change", () => {
        tb.kw = kwEl.value;
        tb.expandAll = false;
        tb.page = 1;
        rerender();
      });
    }

    const toggleAllBtn = document.getElementById("cpa-tb-toggle-all");
    if (toggleAllBtn) {
      toggleAllBtn.addEventListener("click", () => {
        tb.expandAll = !tb.expandAll;
        toggleAllBtn.textContent = tb.expandAll ? "📁 收起本页全部例题" : "📂 展开本页全部例题";
        document
          .querySelectorAll("#cpa-tab-body [data-cpa-exid] > details.inner-fold[data-lazy-gallery]")
          .forEach((det) => {
            det.open = tb.expandAll;
            if (tb.expandAll) hydrateScanGallery(det);
          });
      });
    }

    document.querySelectorAll("[data-role='status-filter-chips'] [data-status-code]").forEach((b) =>
      b.addEventListener("click", () => {
        tb.statusFilter = b.getAttribute("data-status-code");
        tb.expandAll = false;
        tb.page = 1;
        rerender();
      })
    );
    document.querySelectorAll("[data-pager='cpa-tb'] [data-page-act]").forEach((b) =>
      b.addEventListener("click", () => {
        const act = b.getAttribute("data-page-act");
        if (act === "prev" && tb.page > 1) {
          tb.page--;
          tb.expandAll = false;
        }
        if (act === "next" && tb.page < pgTot) {
          tb.page++;
          tb.expandAll = false;
        }
        rerender();
      })
    );
    document.querySelectorAll("#cpa-tab-body .status-actions [data-set-status]").forEach((b) =>
      b.addEventListener("click", () => {
        const itemId = b.closest(".status-actions").getAttribute("data-item-id");
        handleStatusClick(itemId, b.getAttribute("data-set-status"), PROGRESS.cpaEx, STORAGE_KEYS.cpaEx);
        rerender();
      })
    );

    document.querySelectorAll("[data-ex-card]").forEach((card) => {
      const btns = card.querySelectorAll("[data-ex-tab]");
      const panels = card.querySelectorAll("[data-ex-panel]");
      btns.forEach((b) =>
        b.addEventListener("click", () => {
          const target = b.getAttribute("data-ex-tab");
          btns.forEach((x) => x.classList.toggle("active", x === b));
          panels.forEach((pn) => {
            pn.hidden = pn.getAttribute("data-ex-panel") !== target;
          });
        })
      );
    });
  }

  // -------------------------------------------------------------------------
  // Subject Lazy Loader & App Shell
  // -------------------------------------------------------------------------

  async function fetchJsonChecked(url) {
    const resp = await fetch(url);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} 加载失败: ${url}`);
    }
    return resp.json();
  }

  async function ensureSubjectData(subj) {
    if (LOADED_SUBJECTS[subj]) return;
    const lb = document.getElementById("loading-banner");
    const statusEl = document.getElementById("loading-status");
    const spin = document.getElementById("loading-spinner");
    if (lb) lb.hidden = false;
    if (spin) spin.style.display = "block";
    if (statusEl) {
      statusEl.textContent =
        subj === "gk"
          ? "正在加载高考数学结构化题库与新课标分类索引..."
          : "正在按需加载 CPA 会计真题、官方详解与 30 章教材例题库...";
    }

    if (subj === "gk") {
      const [gkTax, gkData] = await Promise.all([
        fetchJsonChecked("./data/gk_taxonomy.json"),
        fetchJsonChecked("./data/gk_data.json"),
      ]);
      DATA.gkTax = gkTax;
      DATA.gkData = gkData;
    } else {
      const [cpaTax, cpaData, cpaExamples, cpaTree, cpaExamMap, cpaNotes, cpaPlaybooks] = await Promise.all([
        fetchJsonChecked("./data/cpa_taxonomy.json"),
        fetchJsonChecked("./data/cpa_data.json"),
        fetchJsonChecked("./data/cpa_examples.json"),
        fetchJsonChecked("./data/cpa_syllabus_tree.json").catch(() => null),
        fetchJsonChecked("./data/cpa_exam_map.json").catch(() => null),
        fetchJsonChecked("./data/cpa_notes_bundle.json").catch(() => null),
        fetchJsonChecked("./data/cpa_playbooks.json").catch(() => null),
      ]);
      DATA.cpaTax = cpaTax;
      DATA.cpaData = cpaData;
      DATA.cpaExamples = cpaExamples;
      DATA.cpaTree = cpaTree;
      DATA.cpaExamMap = cpaExamMap;
      DATA.cpaNotes = cpaNotes;
      DATA.cpaPlaybooks = cpaPlaybooks;
    }
    LOADED_SUBJECTS[subj] = true;
    if (lb) lb.hidden = true;
  }

  function updateSubjectCaption() {
    const cap = document.getElementById("subject-caption");
    if (!cap) return;
    if (STATE.subject === "gk" && DATA.gkData) {
      const m = DATA.gkData.meta;
      const anStats = m.analysis_stats || {};
      const anBadge = anStats.linked_questions
        ? ` · 已关联 ${anStats.linked_questions} 题官方分析/答案（${anStats.linked_papers} 套全国卷）`
        : "";
      cap.textContent = `依据 2025 修订版新课标 × 人教 A 版 5 册教材 × 结构化思维分层 ｜ 共 ${m.total_papers} 套真题卷 · ${m.total_questions} 道原题${anBadge}`;
    } else if (STATE.subject === "cpa" && DATA.cpaData && DATA.cpaExamples) {
      const m = DATA.cpaData.meta;
      const exCnt = (DATA.cpaExamples.examples || []).length;
      const parentCnt = m.total_parent_questions || 139;
      cap.textContent = `依据 2026 CPA 官方考纲 × 《2024会计五年真题详解》 × 官方教材（全30章） ｜ 共 ${m.total_papers} 套真题（${parentCnt} 大题 / ${m.total_questions} 考点项）· ${exCnt} 道教材例题`;
    }
  }

  async function switchSubject(subj) {
    STATE.subject = subj;
    if (location.hash !== `#${subj}`) {
      history.replaceState(null, "", `#${subj}`);
    }
    document.querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-subject") === subj);
    });
    const gkRoot = document.getElementById("gk-root");
    const cpaRoot = document.getElementById("cpa-root");
    gkRoot.hidden = subj !== "gk";
    cpaRoot.hidden = subj !== "cpa";

    try {
      await ensureSubjectData(subj);
      updateSubjectCaption();
      if (subj === "gk") renderGaokao();
      else renderCpa();
      resizeAllCharts();
    } catch (err) {
      const lb = document.getElementById("loading-banner");
      const statusEl = document.getElementById("loading-status");
      const spin = document.getElementById("loading-spinner");
      if (lb) lb.hidden = false;
      if (spin) spin.style.display = "none";
      if (statusEl) {
        statusEl.innerHTML = `<span style="color:#b91c1c;">数据加载失败：${esc(err && err.message ? err.message : String(err))}</span> <button type="button" class="btn btn-primary btn-sm" id="btn-retry-load" style="margin-left:8px;">🔄 重试加载</button>`;
        const retryBtn = document.getElementById("btn-retry-load");
        if (retryBtn) retryBtn.addEventListener("click", () => switchSubject(subj));
      }
    }
  }

  function syncUnifiedLocalData() {
    try {
      const payload = {
        version: 2,
        updated_at: new Date().toISOString(),
        progress: {
          gk: PROGRESS.gk,
          cpa: PROGRESS.cpa,
          cpa_ex: PROGRESS.cpaEx,
        },
        question_notes: USER_DATA.questionNotes,
        question_meta: USER_DATA.questionMeta,
        cpa_kp_overrides: USER_DATA.cpaKpOverrides,
        cpa_notes_custom: USER_DATA.cpaNotesCustom,
        cpa_hint_log: USER_DATA.cpaHintLog,
        cpa_cloze_self: USER_DATA.cpaClozeSelf,
      };
      localStorage.setItem(STORAGE_KEYS.unified, JSON.stringify(payload));
    } catch (_) {}
  }

  function buildCpaExamMapSectionHtml() {
    const em = DATA.cpaExamMap;
    if (!em || !Array.isArray(em.rows) || !em.rows.length) return "";
    const years = ["2019", "2020", "2021", "2022", "2023"];
    const kw = (STATE.cpa.examMapFilter || "").trim().toLowerCase();
    const rows = kw
      ? em.rows.filter(
          (r) =>
            (r.chapter_name || "").toLowerCase().includes(kw) ||
            (r.topic || "").toLowerCase().includes(kw) ||
            (r.chapter_id || "").toLowerCase().includes(kw)
        )
      : em.rows;

    return `
      <details class="inner-fold" style="margin-bottom:14px;" open>
        <summary>🗺️ 官方《五年真题详解》考点地图（共 ${em.rows.length} 条 · 点击任意年份题号直接弹窗看题）</summary>
        <div class="inner-fold-body">
          <div style="display:flex;gap:10px;align-items:center;margin-bottom:10px;flex-wrap:wrap;">
            <input type="text" id="cpa-map-filter" class="gb-input" style="max-width:320px;" value="${esc(STATE.cpa.examMapFilter || "")}" placeholder="按章节或知识点关键词筛选考点地图..." />
            <span class="muted">当前显示 ${rows.length} / ${em.rows.length} 行</span>
          </div>
          <div class="cpa-exam-map-wrap" style="max-height:360px;overflow-y:auto;">
            <table class="cpa-exam-map-table">
              <thead>
                <tr>
                  <th style="min-width:130px;">章节</th>
                  <th style="min-width:160px;">考点主题</th>
                  <th>5年频次</th>
                  ${years.map((y) => `<th style="min-width:120px;">${y}</th>`).join("")}
                </tr>
              </thead>
              <tbody>
                ${rows
                  .map(
                    (r) => `
                  <tr>
                    <td><code>${esc(r.chapter_id)}</code> ${esc(r.chapter_name || "")}</td>
                    <td>${esc(r.topic || "")}</td>
                    <td><strong>${r.freq_5y || 0}</strong></td>
                    ${years
                      .map((y) => {
                        const items = (r.years && r.years[y]) || [];
                        if (!items.length) return `<td class="muted">—</td>`;
                        return `<td>${items
                          .map(
                            (it) =>
                              `<button type="button" class="map-cell-btn" data-jump-qids="${esc(it.qid)}" data-jump-title="${esc(it.note || it.label)}" title="${esc(it.note || "")}">${esc(it.label)}</button>`
                          )
                          .join("")}</td>`;
                      })
                      .join("")}
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    `;
  }

  function renderPlaybookStageCardsHtml(chPb) {
    if (!chPb || !Array.isArray(chPb.stages) || !chPb.stages.length) return "";
    const stagesHtml = chPb.stages
      .map((stg) => {
        const plays = stg.plays || [];
        if (!plays.length) return "";
        const playsHtml = plays
          .map((pl) => {
            const qids = (pl.evidence && pl.evidence.questions) || [];
            const entriesHtml = (pl.entries || [])
              .map((e) => {
                const lines = (e.lines || []).map((ln) => ({
                  side: ln.side || "借",
                  account: ln.account || "",
                  basis: ln.basis || "",
                }));
                return `<div style="margin-top:6px;"><div class="muted" style="font-size:12px;">${esc(e.label || "")}</div>${entryLinesToCardHtml(lines, false)}</div>`;
              })
              .join("");
            const trapsHtml = (pl.traps || []).length
              ? `<ul class="playbook-traps">${pl.traps.map((tr) => `<li>⚠️ ${esc(tr)}</li>`).join("")}</ul>`
              : "";
            const jumpBtn = qids.length
              ? `<button type="button" class="btn btn-sm btn-ghost" data-jump-qids="${esc(qids.join(","))}" data-jump-title="${esc(pl.play_id + " " + pl.title)}">🚀 关联真题 (${qids.length}题)</button>`
              : "";
            return `
              <div class="playbook-play-card">
                <div class="playbook-play-head">
                  <strong>${esc(pl.play_id)} · ${esc(pl.title)}</strong>
                  ${jumpBtn}
                </div>
                <div style="font-size:12.5px;color:#475569;"><strong>触发条件：</strong>${esc(pl.trigger || "")}</div>
                ${entriesHtml}
                ${trapsHtml}
              </div>`;
          })
          .join("");
        return `
          <div class="playbook-stage-card">
            <h4 class="playbook-stage-title">${esc(stg.title || stg.stage_id || "")}</h4>
            ${playsHtml}
          </div>`;
      })
      .join("");
    if (!stagesHtml) return "";
    return `
      <details class="inner-fold" open style="margin-bottom:12px;">
        <summary>🧭 本章实战套路卡片视图（按骨架阶段分组 · 支持真题直达）</summary>
        <div class="inner-fold-body">${stagesHtml}</div>
      </details>`;
  }

  function _maskAcctHint(acct) {
    const s = String(acct || "").trim();
    if (!s) return "____";
    const dashIdx = s.indexOf("——");
    if (dashIdx > 0) return `${s.slice(0, dashIdx)}——[____]`;
    if (s.length <= 2) return "____";
    return s[0] + "____" + s[s.length - 1];
  }

  function renderClozePlayPromptHtml(pl, tier) {
    if (tier === "exam") {
      return `<div class="readable-text" style="padding:8px 10px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;">
        <strong>🔴 考场盲写模式（仅给触发条件）：</strong><br/>请合书独立写出本场景涉及的全部会计分录方向、一级科目、明细科目及金额计算口径。
      </div>`;
    }
    const entries = pl.entries || [];
    return entries
      .map((e) => {
        const lines = (e.lines || []).map((ln) => {
          const rawAcct = ln.account || "";
          const rawSide = ln.side || "借";
          const rawBasis = ln.basis || "";
          if (tier === "hint") {
            return { side: rawSide, account: _maskAcctHint(rawAcct), basis: rawBasis };
          }
          if (tier === "standard") {
            return { side: "？", account: "________", basis: rawBasis ? "（口径自填）" : "" };
          }
          return { side: "？", account: "________", basis: "" };
        });
        return `<div style="margin-top:6px;"><div class="muted" style="font-size:12px;">${esc(e.label || "")}</div>${entryLinesToCardHtml(lines, false)}</div>`;
      })
      .join("");
  }

  function renderCloze2SectionHtml(chPb) {
    if (!chPb || !Array.isArray(chPb.stages)) return "";
    const st = STATE.cpa;
    const tier = st.clozeTier || "standard";
    const filterMode = st.clozeFilter || "all";

    const allPlays = [];
    for (const stg of chPb.stages) {
      for (const pl of stg.plays || []) {
        allPlays.push({ stageTitle: stg.title || stg.stage_id || "", pl });
      }
    }
    if (!allPlays.length) return "";

    let okCnt = 0;
    let forgotCnt = 0;
    for (const { pl } of allPlays) {
      const rec = USER_DATA.cpaClozeSelf[pl.play_id];
      if (rec) {
        if (rec.ok) okCnt++;
        else forgotCnt++;
      }
    }

    const filtered = allPlays.filter(({ pl }) => {
      const rec = USER_DATA.cpaClozeSelf[pl.play_id];
      if (filterMode === "forgot") return rec && rec.ok === false;
      if (filterMode === "todo") return !rec;
      return true;
    });

    const tiers = [
      ["hint", "🟢 入门（遮科目）"],
      ["standard", "🔵 标准（遮借贷+方向）"],
      ["blank", "🟠 进阶（全白板默写）"],
      ["exam", "🔴 考场（仅给触发条件）"],
    ];

    return `
      <div class="cloze-toolbar">
        <div class="chip-group">
          ${tiers
            .map(
              ([id, lbl]) =>
                `<button type="button" class="chip chip-sm ${tier === id ? "active" : ""}" data-cloze-tier="${id}">${lbl}</button>`
            )
            .join("")}
        </div>
        <div class="chip-group">
          <button type="button" class="chip chip-sm ${filterMode === "all" ? "active" : ""}" data-cloze-filter="all">全部 (${allPlays.length})</button>
          <button type="button" class="chip chip-sm ${filterMode === "forgot" ? "active" : ""}" data-cloze-filter="forgot">❌ 忘了 (${forgotCnt})</button>
          <button type="button" class="chip chip-sm ${filterMode === "todo" ? "active" : ""}" data-cloze-filter="todo">⬜ 未自测 (${allPlays.length - okCnt - forgotCnt})</button>
        </div>
      </div>
      <div class="muted" style="font-size:12.5px;margin-bottom:10px;">
        自测进度：✅ 会了 <strong>${okCnt}</strong> / ${allPlays.length} ｜ ❌ 忘了 <strong>${forgotCnt}</strong>（记录本地持久化并计入 SGD 诊断）
      </div>
      ${
        filtered.length
          ? filtered
              .map(({ stageTitle, pl }) => {
                const rec = USER_DATA.cpaClozeSelf[pl.play_id];
                const cardCls = rec ? (rec.ok ? "is-ok" : "is-forgot") : "";
                const statusTxt = rec ? (rec.ok ? "✅ 上次：会了" : "❌ 上次：忘了") : "⬜ 未自测";
                const fullEntriesHtml = (pl.entries || [])
                  .map((e) => {
                    const lines = (e.lines || []).map((ln) => ({
                      side: ln.side || "借",
                      account: ln.account || "",
                      basis: ln.basis || "",
                    }));
                    return `<div style="margin-top:6px;"><div class="muted" style="font-size:12px;">${esc(e.label || "")}</div>${entryLinesToCardHtml(lines, false)}</div>`;
                  })
                  .join("");
                const trapsHtml = (pl.traps || []).length
                  ? `<ul class="playbook-traps">${pl.traps.map((tr) => `<li>⚠️ ${esc(tr)}</li>`).join("")}</ul>`
                  : "";
                return `
                  <div class="cloze-card ${cardCls}" data-cloze-card="${esc(pl.play_id)}">
                    <div class="playbook-play-head">
                      <div>
                        <strong>${esc(pl.play_id)} · ${esc(pl.title)}</strong>
                        <span class="muted" style="font-size:12px;margin-left:6px;">[${esc(stageTitle)}]</span>
                      </div>
                      <span class="muted" style="font-size:12px;">${statusTxt}</span>
                    </div>
                    <div style="font-size:13px;color:#334155;margin-bottom:6px;"><strong>触发条件：</strong>${esc(pl.trigger || "")}</div>
                    ${renderClozePlayPromptHtml(pl, tier)}
                    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px;">
                      <button type="button" class="btn btn-sm btn-ghost" data-cloze-reveal="${esc(pl.play_id)}">👁️ 揭晓完整分录与易错坑</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-cloze-rate="${esc(pl.play_id)}" data-rate-ok="1">✅ 会了</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-cloze-rate="${esc(pl.play_id)}" data-rate-ok="0">❌ 忘了</button>
                    </div>
                    <div class="cloze-reveal-box hidden" data-cloze-answer="${esc(pl.play_id)}">
                      ${fullEntriesHtml}
                      ${trapsHtml}
                    </div>
                  </div>`;
              })
              .join("")
          : `<div class="empty-state">当前筛选下没有匹配的套路卡片。</div>`
      }
    `;
  }

  function renderCpaNotes() {
    const body = document.getElementById("cpa-tab-body");
    if (!body) return;
    const bundle = DATA.cpaNotes || { chapters: {} };
    const pbChapters = (DATA.cpaPlaybooks && DATA.cpaPlaybooks.chapters) || {};
    const st = STATE.cpa;
    if (!st.noteScope) st.noteScope = "fullbook";
    if (!st.noteEdition) st.noteEdition = "coach";

    const chOpts = (DATA.cpaTax && DATA.cpaTax.l2_units ? DATA.cpaTax.l2_units : [])
      .slice()
      .sort((a, b) => compareNaturalId(a.id, b.id))
      .map((u) => {
        const pb = pbChapters[u.id];
        const playCnt = pb
          ? (pb.stages || []).reduce((s, stg) => s + (stg.plays || []).length, 0)
          : 0;
        const badge = playCnt > 0 ? ` ⭐(${playCnt}套路)` : "";
        return {
          id: u.id,
          label: `${u.id} ${u.name}${badge}`,
        };
      });

    const activeChPb = pbChapters[st.noteScope] || null;
    const noteKey = `${st.noteScope}_${st.noteEdition}`;
    let baseEntry = null;
    if (st.noteScope === "fullbook") {
      baseEntry = bundle[st.noteEdition === "coach" ? "fullbook_coach" : "fullbook_student"];
    } else if (st.noteScope === "benchmark") {
      baseEntry = bundle[st.noteEdition === "coach" ? "benchmark_coach" : "benchmark_student"];
    } else {
      const chObj = (bundle.chapters || {})[st.noteScope] || {};
      baseEntry = chObj[st.noteEdition];
    }
    const defaultMd = (baseEntry && baseEntry.content) || "# 暂无该章节笔记\n\n可在下方直接编辑并保存到本地浏览器。";
    const filename = (baseEntry && baseEntry.filename) || `CPA_${noteKey}.md`;
    const activeMd = Object.prototype.hasOwnProperty.call(USER_DATA.cpaNotesCustom, noteKey)
      ? USER_DATA.cpaNotesCustom[noteKey]
      : defaultMd;

    const topVisualBlock =
      st.noteEdition === "coach"
        ? `<div class="markmap-toolbar">
            <span class="muted" style="font-size:12px;">思维导图视图（支持滚轮缩放 / 拖拽平移 / 点击节点展开）</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-ghost" id="cpa-mm-card-toggle">${st.mmCardMode ? "🔀 分录：多行卡" : "🔀 分录：紧凑单行"}</button>
              <button type="button" class="btn btn-sm btn-ghost" id="cpa-mm-expand-all">展开全部</button>
              <button type="button" class="btn btn-sm btn-ghost" id="cpa-mm-fold-2">折叠至2级</button>
              <button type="button" class="btn btn-sm btn-ghost" id="cpa-mm-fit">适应画布</button>
              <button type="button" class="btn btn-sm btn-ghost" id="cpa-mm-fullscreen">${st.mmFullscreen ? "✖ 退出全屏" : "⛶ 全屏"}</button>
            </div>
          </div>
          <div class="markmap-box ${st.mmFullscreen ? "is-fullscreen" : ""}" id="cpa-markmap-box"><svg id="cpa-markmap-svg"></svg></div>
          ${renderPlaybookStageCardsHtml(activeChPb)}`
        : activeChPb
          ? `${renderCloze2SectionHtml(activeChPb)}`
          : `<div class="socratic-hint" style="margin-bottom:10px;">🧠 <strong>主动回忆提示</strong>：先合书口述或默写 <code>[___]</code> 挖空处，再切换「完整版」对照思维导图复盘（注：标有 ⭐ 的试点章节已支持 Cloze 2.0 四档翻卡自测）。</div>`;

    const editorHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <strong>📝 Markdown 编辑区（<code>${esc(filename)}</code>）</strong>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-primary" id="cpa-note-save">💾 保存到本地浏览器</button>
          <button type="button" class="btn btn-sm btn-ghost" id="cpa-note-download">⬇️ 下载当前 .md</button>
          <button type="button" class="btn btn-sm btn-ghost" id="cpa-note-reset">↩️ 恢复基准版本</button>
        </div>
      </div>
      <textarea id="cpa-note-textarea" class="note-editor-area">${esc(activeMd)}</textarea>
      <p class="muted" style="margin-top:8px;font-size:12px;">💡 目前看板更新较频，请及时下载保存好自己的数据。</p>
    `;

    body.innerHTML = `
      <div class="card">
        <div class="filter-grid" style="margin-bottom:12px;">
          <div class="field-group">
            <span class="field-label">选择笔记范围（全30章 ＋ 总纲 ＋ 标杆专题）</span>
            <select id="cpa-note-scope">
              <option value="fullbook" ${st.noteScope === "fullbook" ? "selected" : ""}>📘 CPA会计全书30章结构化总纲</option>
              <option value="benchmark" ${st.noteScope === "benchmark" ? "selected" : ""}>⭐ 标杆专题：金融资产后续计量与所得税联动</option>
              ${chOpts.map((c) => `<option value="${esc(c.id)}" ${st.noteScope === c.id ? "selected" : ""}>${esc(c.label)}</option>`).join("")}
            </select>
          </div>
          <div class="field-group">
            <span class="field-label">笔记视图版本</span>
            <div class="chip-group">
              <button type="button" class="chip ${st.noteEdition === "coach" ? "active" : ""}" data-note-ed="coach">🧑‍🏫 完整版（思维导图 ＋ 套路卡）</button>
              <button type="button" class="chip ${st.noteEdition === "student" ? "active" : ""}" data-note-ed="student">🧑‍🎓 挖空自测版（Cloze 2.0）</button>
            </div>
          </div>
        </div>

        ${topVisualBlock}

        ${
          st.noteEdition === "student" && activeChPb
            ? `<details class="inner-fold" style="margin-top:10px;"><summary>📝 展开传统 Markdown 挖空文本（可编辑/下载）</summary><div class="inner-fold-body">${editorHtml}</div></details>`
            : editorHtml
        }
      </div>
    `;

    if (st.noteEdition === "coach") {
      renderMarkmapIntoSvg("cpa-markmap-svg", transformMdForMarkmap(activeMd), st.noteScope === "fullbook" ? 2 : 3);
      document.getElementById("cpa-mm-card-toggle")?.addEventListener("click", () => {
        st.mmCardMode = !st.mmCardMode;
        renderCpaNotes();
      });
      document.getElementById("cpa-mm-expand-all")?.addEventListener("click", () => {
        if (window.__gteduMarkmap) setMarkmapFold(window.__gteduMarkmap, 0);
      });
      document.getElementById("cpa-mm-fold-2")?.addEventListener("click", () => {
        if (window.__gteduMarkmap) setMarkmapFold(window.__gteduMarkmap, 2);
      });
      document.getElementById("cpa-mm-fit")?.addEventListener("click", () => {
        window.__gteduMarkmap?.fit();
      });
      document.getElementById("cpa-mm-fullscreen")?.addEventListener("click", () => {
        st.mmFullscreen = !st.mmFullscreen;
        renderCpaNotes();
      });
    } else if (activeChPb) {
      body.querySelectorAll("[data-cloze-tier]").forEach((btn) => {
        btn.addEventListener("click", () => {
          st.clozeTier = btn.getAttribute("data-cloze-tier");
          renderCpaNotes();
        });
      });
      body.querySelectorAll("[data-cloze-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          st.clozeFilter = btn.getAttribute("data-cloze-filter");
          renderCpaNotes();
        });
      });
      body.querySelectorAll("[data-cloze-reveal]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pid = btn.getAttribute("data-cloze-reveal");
          const ansEl = body.querySelector(`[data-cloze-answer="${CSS.escape(pid)}"]`);
          if (ansEl) ansEl.classList.toggle("hidden");
        });
      });
      body.querySelectorAll("[data-cloze-rate]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pid = btn.getAttribute("data-cloze-rate");
          const ok = btn.getAttribute("data-rate-ok") === "1";
          USER_DATA.cpaClozeSelf[pid] = {
            ok,
            tier: st.clozeTier || "standard",
            updated_at: new Date().toISOString().slice(0, 19).replace("T", " "),
          };
          saveStorageMap(STORAGE_KEYS.cpaClozeSelf, USER_DATA.cpaClozeSelf);
          syncUnifiedLocalData();
          bumpUnsavedChanges();
          renderCpaNotes();
          showToast(ok ? "✅ 已标记为「会了」" : "❌ 已标记为「忘了」，可在错题筛选中重点回看", ok ? "success" : "warn");
        });
      });
    }

    document.getElementById("cpa-note-scope")?.addEventListener("change", (e) => {
      st.noteScope = e.target.value;
      renderCpaNotes();
    });
    document.querySelectorAll("[data-note-ed]").forEach((btn) => {
      btn.addEventListener("click", () => {
        st.noteEdition = btn.getAttribute("data-note-ed");
        renderCpaNotes();
      });
    });
    document.getElementById("cpa-note-save")?.addEventListener("click", () => {
      const val = document.getElementById("cpa-note-textarea")?.value ?? "";
      USER_DATA.cpaNotesCustom[noteKey] = val;
      saveStorageMap(STORAGE_KEYS.cpaNotesCustom, USER_DATA.cpaNotesCustom);
      syncUnifiedLocalData();
      bumpUnsavedChanges();
      if (st.noteEdition === "coach") renderMarkmapIntoSvg("cpa-markmap-svg", transformMdForMarkmap(val), st.noteScope === "fullbook" ? 2 : 3);
      showToast("💾 结构化笔记已保存到本地浏览器（可在右上角「个人数据」统一导出）");
    });
    document.getElementById("cpa-note-download")?.addEventListener("click", () => {
      const val = document.getElementById("cpa-note-textarea")?.value ?? "";
      const blob = new Blob([val], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    });
    document.getElementById("cpa-note-reset")?.addEventListener("click", () => {
      delete USER_DATA.cpaNotesCustom[noteKey];
      saveStorageMap(STORAGE_KEYS.cpaNotesCustom, USER_DATA.cpaNotesCustom);
      syncUnifiedLocalData();
      bumpUnsavedChanges();
      renderCpaNotes();
      showToast("↩️ 已恢复为官方基准版本");
    });
  }

  function computeCpaSgdDiagnostics() {
    const tmaps = buildCpaMaps();
    const qs = enrichCpaList((DATA.cpaData && DATA.cpaData.questions) || [], tmaps);
    const byCh = new Map();
    for (const u of (DATA.cpaTax && DATA.cpaTax.l2_units) || []) {
      byCh.set(u.id, {
        chapter_id: u.id,
        chapter_name: `${u.id} ${u.name}`,
        short_name: u.name,
        total_pts: 0,
        q_cnt: 0,
        ok_cnt: 0,
        rev_cnt: 0,
        stk_cnt: 0,
        todo_cnt: 0,
        hint_dep_cnt: 0,
        multi_kp_cnt: 0,
        multi_ok_cnt: 0,
        loss_pressure: 0,
        mastery_rate: 0,
      });
    }

    let practiced = 0;
    let independentOk = 0;
    let hintDepTotal = 0;
    for (const q of qs) {
      const ch = byCh.get(q.l2_id);
      if (!ch) continue;
      const pts = Number(q.points || 0);
      const st = PROGRESS.cpa[q.question_id] || "未练习";
      const hRec = USER_DATA.cpaHintLog[q.question_id];
      const maxHint = hRec ? Number(hRec.max_hint || 0) : 0;
      const kpCount = Math.max((q.kp_ids || []).length, 1);

      ch.total_pts += pts;
      ch.q_cnt += 1;
      if (kpCount >= 2) ch.multi_kp_cnt += 1;
      if (st !== "未练习") practiced += 1;
      if (maxHint > 0) {
        ch.hint_dep_cnt += 1;
        hintDepTotal += 1;
      }

      if (st === "已掌握") {
        ch.ok_cnt += 1;
        if (maxHint === 0) independentOk += 1;
        if (kpCount >= 2) ch.multi_ok_cnt += 1;
      } else if (st === "待二刷") {
        ch.rev_cnt += 1;
      } else if (st === "卡壳") {
        ch.stk_cnt += 1;
      } else {
        ch.todo_cnt += 1;
      }

      let w = 0;
      if (st === "卡壳") w = 1.0;
      else if (st === "待二刷") w = 0.65;
      else if (st === "已掌握" && maxHint > 0) w = 0.3;
      else if (st === "未练习") w = 0.45;
      ch.loss_pressure += pts * w;
    }

    const chapters = Array.from(byCh.values()).map((c) => {
      c.mastery_rate = c.q_cnt ? Number(((c.ok_cnt / c.q_cnt) * 100).toFixed(1)) : 0;
      c.loss_pressure = Number(c.loss_pressure.toFixed(1));
      c.total_pts = Number(c.total_pts.toFixed(1));
      return c;
    });

    const layerCounts = new Map(ERROR_LAYER_META.map((m) => [m.key, 0]));
    for (const qid of Object.keys(USER_DATA.questionMeta || {})) {
      const layers = getErrorLayers(qid);
      for (const lk of layers) {
        if (layerCounts.has(lk)) layerCounts.set(lk, layerCounts.get(lk) + 1);
      }
    }

    const clozeEntries = Object.values(USER_DATA.cpaClozeSelf || {});
    const clozeTotal = clozeEntries.length;
    const clozeOk = clozeEntries.filter((x) => x && x.ok).length;

    const totalQ = qs.length || 1;
    return {
      totalQ: qs.length,
      practicedRate: Number(((practiced / totalQ) * 100).toFixed(1)),
      independentRate: practiced ? Number(((independentOk / practiced) * 100).toFixed(1)) : 0,
      hintDepRate: practiced ? Number(((hintDepTotal / practiced) * 100).toFixed(1)) : 0,
      clozeRate: clozeTotal ? Number(((clozeOk / clozeTotal) * 100).toFixed(1)) : null,
      clozeTotal,
      chapters,
      topBatch: chapters
        .filter((c) => c.q_cnt > 0 && c.loss_pressure > 0)
        .sort((a, b) => b.loss_pressure - a.loss_pressure)
        .slice(0, 5),
      layerStats: Array.from(layerCounts.entries()).map(([name, count]) => ({ name, count })),
    };
  }

  function renderCpaSgd() {
    const body = document.getElementById("cpa-tab-body");
    if (!body || !DATA.cpaData) return;
    const diag = computeCpaSgdDiagnostics();

    body.innerHTML = `
      <div class="info-banner" style="margin-bottom:14px;">
        <strong>🧭 个人 SGD（失分梯度下降）诊断与靶向清零</strong>：结合「5 年真题考分权重 × 个人作答状态 × 提示依赖度 × 挖空自测」，帮你把有限时间优先投向<strong>高分值、高失分梯度</strong>的核心章节。
      </div>
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">已练题覆盖率</div><div class="kpi-value">${diag.practicedRate}%</div></div>
        <div class="kpi-card"><div class="kpi-label">0提示独立掌握率</div><div class="kpi-value">${diag.independentRate}%</div></div>
        <div class="kpi-card"><div class="kpi-label">提示依赖占比</div><div class="kpi-value">${diag.hintDepRate}%</div></div>
        <div class="kpi-card"><div class="kpi-label">Cloze 2.0 记住率</div><div class="kpi-value">${diag.clozeRate !== null ? `${diag.clozeRate}% (${diag.clozeTotal}条)` : "待自测"}</div></div>
      </div>

      <div class="sgd-chart-grid">
        <div class="card">
          <h3 style="margin:0 0 8px;font-size:15px;">📊 30 章考分权重 × 掌握度四象限（点击气泡跳转刷题）</h3>
          <div id="cpa-sgd-scatter" class="sgd-chart-box"></div>
        </div>
        <div class="card">
          <h3 style="margin:0 0 8px;font-size:15px;">🧬 错因层级分布（点 / 线 / 面 / 态）</h3>
          <div id="cpa-sgd-layers" class="sgd-chart-box"></div>
        </div>
      </div>

      <div class="card">
        <h3 style="margin:0 0 10px;font-size:15.5px;">🎯 今日推荐 Mini-batch（Top 5 靶向清零章节）</h3>
        ${
          diag.topBatch.length
            ? diag.topBatch
                .map(
                  (c, idx) => `
              <div class="sgd-batch-card">
                <div>
                  <strong>#${idx + 1} ${esc(c.chapter_name)}</strong>
                  <div class="muted" style="font-size:12.5px;margin-top:3px;">
                    5年考分 <strong>${c.total_pts}</strong> 分（${c.q_cnt}项） ｜ 掌握率 <strong>${c.mastery_rate}%</strong> ｜ 🚩卡壳 ${c.stk_cnt} · 🔁二刷 ${c.rev_cnt} · ⬜未练 ${c.todo_cnt} · 失分梯度 <strong>${c.loss_pressure}</strong>
                  </div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm btn-ghost" data-jump-notes-ch="${esc(c.chapter_id)}">📝 查看本章笔记</button>
                  <button type="button" class="btn btn-sm btn-primary" data-sgd-drill-ch="${esc(c.chapter_id)}">🎯 刷本章卡壳/未练</button>
                </div>
              </div>`
                )
                .join("")
            : `<div class="empty-state">🎉 全书真题均已无卡壳/待二刷积压！</div>`
        }
      </div>
    `;

    body.querySelectorAll("[data-sgd-drill-ch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chId = btn.getAttribute("data-sgd-drill-ch");
        const u = (DATA.cpaTax && DATA.cpaTax.l2_units || []).find((x) => x.id === chId);
        STATE.cpa.tab = "prac";
        STATE.cpa.prac.gran = "sub";
        STATE.cpa.prac.mode = "stu";
        STATE.cpa.prac.l1 = u ? u.l1_id : "ALL";
        STATE.cpa.prac.l2 = chId;
        STATE.cpa.prac.l3 = "ALL";
        STATE.cpa.prac.statusFilter = "all";
        STATE.cpa.prac.page = 1;
        renderCpa();
      });
    });

    const scatterEl = document.getElementById("cpa-sgd-scatter");
    if (scatterEl && window.echarts) {
      const chData = diag.chapters
        .filter((c) => c.q_cnt > 0)
        .map((c) => ({
          name: c.chapter_name,
          chapterId: c.chapter_id,
          value: [c.total_pts, c.mastery_rate, Math.max(8, c.loss_pressure + 6)],
          stk: c.stk_cnt,
          rev: c.rev_cnt,
          pressure: c.loss_pressure,
        }));
      const chart = window.echarts.init(scatterEl);
      CHARTS.set("cpa-sgd-scatter", chart);
      chart.setOption({
        tooltip: {
          trigger: "item",
          formatter: (p) => {
            const d = p.data;
            return `<strong>${esc(d.name)}</strong><br/>5年考分：${d.value[0]} 分<br/>掌握率：${d.value[1]}%<br/>🚩卡壳 ${d.stk} · 🔁二刷 ${d.rev}<br/>失分梯度：${d.pressure}`;
          },
        },
        grid: { left: 46, right: 20, top: 24, bottom: 40 },
        xAxis: { name: "5年考分", nameLocation: "middle", nameGap: 24, type: "value" },
        yAxis: { name: "掌握率(%)", min: 0, max: 100, type: "value" },
        series: [
          {
            type: "scatter",
            data: chData,
            symbolSize: (val) => Math.min(36, Math.max(11, val[2] * 1.15)),
            itemStyle: {
              color: (p) => (p.data.value[0] >= 15 && p.data.value[1] < 60 ? "#dc2626" : "#2563eb"),
              opacity: 0.78,
            },
          },
        ],
      });
      chart.on("click", (params) => {
        const chId = params?.data?.chapterId;
        if (!chId) return;
        const u = (DATA.cpaTax && DATA.cpaTax.l2_units || []).find((x) => x.id === chId);
        STATE.cpa.tab = "prac";
        STATE.cpa.prac.l1 = u ? u.l1_id : "ALL";
        STATE.cpa.prac.l2 = chId;
        STATE.cpa.prac.l3 = "ALL";
        STATE.cpa.prac.page = 1;
        renderCpa();
      });
    }

    const layerEl = document.getElementById("cpa-sgd-layers");
    if (layerEl && window.echarts) {
      const totalTagged = diag.layerStats.reduce((s, x) => s + x.count, 0);
      if (totalTagged === 0) {
        layerEl.innerHTML = `<div class="empty-state" style="margin-top:80px;">暂无归因层级标记。<br/>在做题笔记框中点击「点 / 线 / 面 / 态」标签即可自动生成诊断分布。</div>`;
      } else {
        const chart = window.echarts.init(layerEl);
        CHARTS.set("cpa-sgd-layers", chart);
        chart.setOption({
          tooltip: { trigger: "axis" },
          grid: { left: 90, right: 24, top: 18, bottom: 28 },
          xAxis: { type: "value", minInterval: 1 },
          yAxis: {
            type: "category",
            data: diag.layerStats.map((x) => x.name),
          },
          series: [
            {
              type: "bar",
              data: diag.layerStats.map((x) => x.count),
              itemStyle: { color: "#f59e0b", borderRadius: [0, 6, 6, 0] },
            },
          ],
        });
      }
    }
  }

  function setMarkmapFold(mm, foldLevel) {
    if (!mm || !mm.state?.data) return;
    function walk(node, depth) {
      if (!node) return;
      node.payload = node.payload || {};
      node.payload.fold = foldLevel === 0 ? 0 : depth >= foldLevel ? 1 : 0;
      if (Array.isArray(node.children)) {
        for (const ch of node.children) walk(ch, depth + 1);
      }
    }
    walk(mm.state.data, 0);
    Promise.resolve(mm.renderData()).then(() => {
      try {
        mm.fit();
      } catch (_) {}
    });
  }

  function renderMarkmapIntoSvg(svgId, mdText, initialExpandLevel = 3) {
    const svgEl = document.getElementById(svgId);
    if (!svgEl) return;
    try {
      if (window.markmap && window.markmap.Transformer && window.markmap.Markmap) {
        const transformer = new window.markmap.Transformer();
        const { root } = transformer.transform(mdText || "");
        svgEl.innerHTML = "";
        window.__gteduMarkmap = window.markmap.Markmap.create(
          svgEl,
          { initialExpandLevel, autoFit: true, maxWidth: 440, spacingVertical: 10 },
          root
        );
        return;
      }
    } catch (_) {}
    svgEl.outerHTML = `<div class="muted" style="padding:16px;">思维导图引擎加载中或离线不可用，请直接在下方 Markdown 编辑区查看与编辑结构化笔记。</div>`;
  }

  function enhanceSearchableSelects(container) {
    if (!container) return;
    container.querySelectorAll("select").forEach((sel) => {
      if (sel.dataset.comboEnhanced === "1" || sel.closest(".gtedu-combo")) return;
      sel.dataset.comboEnhanced = "1";

      const wrap = document.createElement("div");
      wrap.className = "gtedu-combo";
      sel.parentNode.insertBefore(wrap, sel);
      sel.style.display = "none";
      wrap.appendChild(sel);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gtedu-combo-btn";
      btn.disabled = sel.disabled;

      const lblSpan = document.createElement("span");
      lblSpan.className = "gtedu-combo-label";
      const caret = document.createElement("span");
      caret.className = "gtedu-combo-caret";
      caret.textContent = "▾";
      btn.appendChild(lblSpan);
      btn.appendChild(caret);
      wrap.appendChild(btn);

      const pop = document.createElement("div");
      pop.className = "gtedu-combo-pop hidden";
      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "gtedu-combo-input";
      inp.autocomplete = "off";
      const list = document.createElement("div");
      list.className = "gtedu-combo-list";
      pop.appendChild(inp);
      pop.appendChild(list);
      wrap.appendChild(pop);

      const syncLabel = () => {
        const opt = sel.options[sel.selectedIndex];
        lblSpan.textContent = opt ? opt.textContent : "";
        btn.disabled = sel.disabled;
      };
      syncLabel();

      let focusIdx = -1;
      const renderList = (query) => {
        const tokens = String(query || "")
          .trim()
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean);
        const opts = Array.from(sel.options).map((o, i) => ({
          idx: i,
          value: o.value,
          text: o.textContent || "",
          selected: o.value === sel.value,
        }));
        const matched = tokens.length
          ? opts.filter((o) => {
              const hay = (o.text + " " + o.value).toLowerCase();
              return tokens.every((t) => hay.includes(t));
            })
          : opts;

        list.innerHTML = "";
        focusIdx = -1;
        if (!matched.length) {
          const empty = document.createElement("div");
          empty.className = "gtedu-combo-empty";
          empty.textContent = "无匹配项";
          list.appendChild(empty);
          return;
        }
        matched.forEach((o) => {
          const item = document.createElement("div");
          item.className = "gtedu-combo-opt" + (o.selected ? " is-selected" : "");
          item.textContent = o.text;
          item.dataset.optValue = o.value;
          item.addEventListener("mousedown", (ev) => {
            ev.preventDefault();
            sel.value = o.value;
            syncLabel();
            pop.classList.add("hidden");
            sel.dispatchEvent(new Event("change", { bubbles: true }));
          });
          list.appendChild(item);
        });
      };

      const openPop = () => {
        if (sel.disabled) return;
        document.querySelectorAll(".gtedu-combo-pop").forEach((p) => {
          if (p !== pop) p.classList.add("hidden");
        });
        inp.value = "";
        renderList("");
        pop.classList.remove("hidden");
        inp.focus();
      };

      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (pop.classList.contains("hidden")) openPop();
        else pop.classList.add("hidden");
      });

      inp.addEventListener("input", () => renderList(inp.value));
      inp.addEventListener("keydown", (ev) => {
        const items = Array.from(list.querySelectorAll(".gtedu-combo-opt"));
        if (ev.key === "Escape") {
          pop.classList.add("hidden");
          btn.focus();
        } else if (ev.key === "ArrowDown" && items.length) {
          ev.preventDefault();
          focusIdx = Math.min(items.length - 1, focusIdx + 1);
          items.forEach((el, i) => el.classList.toggle("is-focused", i === focusIdx));
          items[focusIdx].scrollIntoView({ block: "nearest" });
        } else if (ev.key === "ArrowUp" && items.length) {
          ev.preventDefault();
          focusIdx = Math.max(0, focusIdx - 1);
          items.forEach((el, i) => el.classList.toggle("is-focused", i === focusIdx));
          items[focusIdx].scrollIntoView({ block: "nearest" });
        } else if (ev.key === "Enter" && items.length) {
          ev.preventDefault();
          const target = items[focusIdx >= 0 ? focusIdx : 0];
          if (target) {
            sel.value = target.dataset.optValue;
            syncLabel();
            pop.classList.add("hidden");
            sel.dispatchEvent(new Event("change", { bubbles: true }));
          }
        }
      });

      sel.addEventListener("change", syncLabel);
    });
  }

  function jumpToCpaPracticeQuestion(qid) {
    if (!DATA.cpaData || !qid) return;
    document.getElementById("question-modal")?.classList.add("hidden");

    const tmaps = buildCpaMaps();
    const dfAll = enrichCpaList(DATA.cpaData.questions || [], tmaps);
    const targetQ = dfAll.find((x) => x.question_id === qid);
    if (!targetQ) {
      showToast("⚠️ 未在题库中找到该题目");
      return;
    }

    STATE.subject = "cpa";
    document.querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-subject") === "cpa");
    });
    const gkRoot = document.getElementById("gk-root");
    const cpaRoot = document.getElementById("cpa-root");
    if (gkRoot) gkRoot.hidden = true;
    if (cpaRoot) cpaRoot.hidden = false;

    const p = STATE.cpa.prac;
    STATE.cpa.tab = "prac";
    p.gran = "sub";
    p.l1 = targetQ.l1_id || "ALL";
    p.l2 = targetQ.l2_id || "ALL";
    p.l3 = targetQ.l3_id || "ALL";
    p.statusFilter = "all";
    p.yrMin = Math.min(p.yrMin, targetQ.year);
    p.yrMax = Math.max(p.yrMax, targetQ.year);
    if (!p.qtypes.includes(targetQ.qtype)) {
      p.qtypes = [...p.qtypes, targetQ.qtype];
    }

    const qtSet = new Set(p.qtypes);
    const filtered = dfAll.filter((q) => {
      if (q.year < p.yrMin || q.year > p.yrMax || !qtSet.has(q.qtype)) return false;
      if (p.l1 !== "ALL" && q.l1_id !== p.l1) return false;
      if (p.l2 !== "ALL" && !(q.l2_id === p.l2 || (p.includeCross && (q.cross_chapters || []).includes(p.l2)))) return false;
      if (p.l3 !== "ALL" && q.l3_id !== p.l3) return false;
      return true;
    });
    const sorted = sortQuestions(filtered, p.sort, CPA_DIFF_RANK, p.seed, (a, b) => a.global_qno - b.global_qno);
    const idx = sorted.findIndex((x) => x.question_id === qid);
    const pageSize = 8;
    p.page = idx >= 0 ? Math.floor(idx / pageSize) + 1 : 1;

    renderCpa();
    updateSubjectCaption();
    requestAnimationFrame(() => {
      const card = document.querySelector(`[data-cpa-qid="${CSS.escape(qid)}"]`);
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        card.classList.add("q-card-highlight");
        setTimeout(() => card.classList.remove("q-card-highlight"), 2600);
      }
    });
    showToast(`🎯 已定位至「${targetQ.l2_short || targetQ.l2_id} › ${targetQ.l3_name || targetQ.l3_id}」`);
  }

  function openQuestionModal(qids, title) {
    const modal = document.getElementById("question-modal");
    const ttlEl = document.getElementById("qmodal-title");
    const subEl = document.getElementById("qmodal-sub");
    const bodyEl = document.getElementById("qmodal-body");
    const fsBtn = document.getElementById("qmodal-fullscreen-btn");
    if (!modal || !bodyEl || !DATA.cpaData) return;

    const idList = String(qids || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const tmaps = buildCpaMaps();
    const parentMap = {};
    for (const pq of DATA.cpaData.parent_subjective_questions || []) parentMap[pq.question_id] = pq;
    const qLookup = {};
    for (const q of enrichCpaList(DATA.cpaData.questions || [], tmaps)) qLookup[q.question_id] = q;

    if (ttlEl) ttlEl.textContent = title || "真题精准直达";
    if (subEl) subEl.textContent = `原位弹窗精览（点击右上角或卡片按钮可全屏定位至分层分类主考点）`;
    STATE.cpa._lastModal = { qids, title };
    const stuBtn = document.getElementById("qmodal-stu-toggle");
    if (stuBtn) {
      stuBtn.textContent = STATE.cpa.qmodalStuMode ? "🧑‍🎓 自练遮答案：开" : "🧑‍🏫 全透视模式：开";
    }

    const matched = idList.map((id) => qLookup[id]).filter(Boolean);
    if (fsBtn) {
      if (matched.length) {
        fsBtn.classList.remove("hidden");
        fsBtn.setAttribute("data-fullscreen-qid", matched[0].question_id);
      } else {
        fsBtn.classList.add("hidden");
      }
    }

    if (!matched.length) {
      bodyEl.innerHTML = `<p class="muted">未找到对应的真题记录（${esc(idList.join(", "))}）。</p>`;
    } else {
      bodyEl.innerHTML = matched
        .map((q) => {
          const curSt = PROGRESS.cpa[q.question_id] || "未练习";
          const extras = cpaCardExtrasHtml(q, tmaps, parentMap, STATE.cpa.qmodalStuMode ? "stu" : "coach");
          const bodyHtml = STATE.cpa.qmodalStuMode
            ? `
              ${buildCompactHintBarHtml(q, tmaps)}
              <details class="inner-fold">
                <summary>🔍 做完后展开答案、详解原页与教材归属</summary>
                <div class="inner-fold-body">${extras}</div>
              </details>`
            : extras;
          return `
            <div class="q-card" data-cpa-qid="${esc(q.question_id)}" style="margin-bottom:14px;">
              <div class="q-header" style="justify-content:space-between;">
                <div>${statusBadgeHtml(curSt)} <span>${esc(formatCpaTitle(q, true))}</span></div>
                <button type="button" class="btn btn-sm btn-ghost" data-fullscreen-qid="${esc(q.question_id)}">⛶ 全屏定位至分层分类</button>
              </div>
              <div class="readable-text">${esc(q.stem)}</div>
              ${bodyHtml}
              ${buildStatusButtonsHtml(q.question_id, PROGRESS.cpa)}
            </div>`;
        })
        .join("");
      enhanceSearchableSelects(bodyEl);
    }
    modal.classList.remove("hidden");
  }

  function openPersonalDataModal() {
    const modal = document.getElementById("personal-data-modal");
    const statsEl = document.getElementById("personal-data-stats");
    if (!modal || !statsEl) return;

    const doneCount =
      Object.keys(PROGRESS.gk || {}).length +
      Object.keys(PROGRESS.cpa || {}).length +
      Object.keys(PROGRESS.cpaEx || {}).length;
    const noteCount = Object.values(USER_DATA.questionNotes || {}).filter((v) => String(v).trim()).length;
    const ovCount = Object.keys(USER_DATA.cpaKpOverrides || {}).length;
    const customNoteCount = Object.keys(USER_DATA.cpaNotesCustom || {}).length;
    const hintCount = Object.keys(USER_DATA.cpaHintLog || {}).length;
    const clozeCount = Object.keys(USER_DATA.cpaClozeSelf || {}).length;

    statsEl.innerHTML = `
      <div class="data-stat-box"><div class="data-stat-num">${doneCount}</div><div class="data-stat-label">已标记题目/例题</div></div>
      <div class="data-stat-box"><div class="data-stat-num">${noteCount}</div><div class="data-stat-label">题目感悟笔记</div></div>
      <div class="data-stat-box"><div class="data-stat-num">${ovCount}</div><div class="data-stat-label">微调归属知识点</div></div>
      <div class="data-stat-box"><div class="data-stat-num">${customNoteCount}</div><div class="data-stat-label">已编辑结构化笔记</div></div>
      <div class="data-stat-box"><div class="data-stat-num">${hintCount} / ${clozeCount}</div><div class="data-stat-label">提示轨迹 / 挖空自测</div></div>
    `;
    modal.classList.remove("hidden");
  }

  function bindGlobalEvents() {
    window.__gteduToast = showToast;

    document.querySelectorAll(".seg-btn").forEach((b) => {
      b.addEventListener("click", () => switchSubject(b.getAttribute("data-subject")));
    });

    document.addEventListener("focusin", (e) => {
      const ta = e.target && e.target.closest ? e.target.closest(".qnote-textarea") : null;
      if (ta) {
        document.querySelectorAll(".qnote-textarea.is-expanded").forEach((el) => {
          if (el !== ta) el.classList.remove("is-expanded");
        });
        ta.classList.add("is-expanded");
      }
    });

    document.addEventListener("click", (e) => {
      const activeNoteBox = e.target.closest ? e.target.closest(".cpa-note-box") : null;
      document.querySelectorAll(".qnote-textarea.is-expanded").forEach((el) => {
        if ((!activeNoteBox || !activeNoteBox.contains(el)) && document.activeElement !== el) {
          el.classList.remove("is-expanded");
        }
      });
      if (!e.target.closest(".gtedu-combo")) {
        document.querySelectorAll(".gtedu-combo-pop").forEach((p) => p.classList.add("hidden"));
      }
      const img = e.target.closest("img.q-img");
      if (img && img.getAttribute("src")) {
        openLightbox(img.src, img.getAttribute("data-zoom-title") || "原题高清大图");
        return;
      }
      const fsBtn = e.target.closest("[data-fullscreen-qid]");
      if (fsBtn) {
        jumpToCpaPracticeQuestion(fsBtn.getAttribute("data-fullscreen-qid"));
        return;
      }
      const jumpBtn = e.target.closest("[data-jump-qids]");
      if (jumpBtn) {
        openQuestionModal(jumpBtn.getAttribute("data-jump-qids"), jumpBtn.getAttribute("data-jump-title"));
        return;
      }
      const jumpNotesBtn = e.target.closest("[data-jump-notes-ch]");
      if (jumpNotesBtn) {
        const chId = jumpNotesBtn.getAttribute("data-jump-notes-ch");
        document.getElementById("question-modal")?.classList.add("hidden");
        STATE.subject = "cpa";
        STATE.cpa.tab = "notes";
        STATE.cpa.noteScope = chId;
        renderCpa();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const toggleHintBtn = e.target.closest("[data-toggle-hint]");
      if (toggleHintBtn && DATA.cpaData) {
        const qid = toggleHintBtn.getAttribute("data-toggle-hint");
        const kind = toggleHintBtn.getAttribute("data-hint-kind");
        const curUi = STATE.cpa.hintUi[qid] || { h1: false, h2: false, eye: false };
        curUi[kind] = !curUi[kind];
        STATE.cpa.hintUi[qid] = curUi;
        if (kind === "h1" && curUi.h1) recordHintUnlockLocal(qid, 1, false);
        if (kind === "h2" && curUi.h2) recordHintUnlockLocal(qid, 2, false);
        const q = (DATA.cpaData.questions || []).find((x) => x.question_id === qid);
        const wrap = toggleHintBtn.closest(`[data-hint-wrap="${CSS.escape(qid)}"]`);
        if (q && wrap) {
          wrap.outerHTML = buildCompactHintBarHtml(q, buildCpaMaps());
        }
        return;
      }
      const saveEyeBtn = e.target.closest("[data-save-eye]");
      if (saveEyeBtn) {
        const qid = saveEyeBtn.getAttribute("data-save-eye");
        const wrap = saveEyeBtn.closest(`[data-hint-wrap="${CSS.escape(qid)}"]`);
        const inp = wrap?.querySelector(`[data-eye-input="${CSS.escape(qid)}"]`);
        const txt = (inp?.value || "").trim();
        if (!txt) {
          showToast("请先输入一句你的第一眼判断", "warn");
          return;
        }
        const prev = (USER_DATA.questionNotes[qid] || "").trim();
        const eyeLine = `[第一眼题眼] ${txt}`;
        const nextVal = prev ? (prev.includes(eyeLine) ? prev : `${prev}\n\n${eyeLine}`) : eyeLine;
        USER_DATA.questionNotes[qid] = nextVal;
        saveStorageMap(STORAGE_KEYS.notes, USER_DATA.questionNotes);
        document.querySelectorAll(`[data-qnote-input="${CSS.escape(qid)}"]`).forEach((el) => {
          el.value = nextVal;
        });
        recordHintUnlockLocal(qid, 0, true);
        if (inp) inp.value = "";
        showToast("✍️ 已存入笔记并记录题眼", "success");
        return;
      }
      const errBtn = e.target.closest("[data-err-toggle]");
      if (errBtn) {
        const qid = errBtn.getAttribute("data-err-toggle");
        const key = errBtn.getAttribute("data-err-key");
        const cur = new Set(getErrorLayers(qid));
        if (cur.has(key)) cur.delete(key);
        else cur.add(key);
        USER_DATA.questionMeta[qid] = { ...(USER_DATA.questionMeta[qid] || {}), error_layers: Array.from(cur) };
        saveStorageMap(STORAGE_KEYS.questionMeta, USER_DATA.questionMeta);
        syncUnifiedLocalData();
        bumpUnsavedChanges();
        errBtn.classList.toggle("active", cur.has(key));
        return;
      }
      const rawAnsBtn = e.target.closest("[data-toggle-raw-ans]");
      if (rawAnsBtn) {
        const qid = rawAnsBtn.getAttribute("data-toggle-raw-ans");
        const wrap = rawAnsBtn.closest(`[data-ans-wrap="${CSS.escape(qid)}"]`);
        if (wrap) {
          wrap.querySelector(`[data-ans-card="${CSS.escape(qid)}"]`)?.classList.toggle("hidden");
          wrap.querySelector(`[data-ans-raw="${CSS.escape(qid)}"]`)?.classList.toggle("hidden");
        }
        return;
      }
      const saveNoteBtn = e.target.closest("[data-save-qnote]");
      if (saveNoteBtn) {
        const qid = saveNoteBtn.getAttribute("data-save-qnote");
        const box = saveNoteBtn.closest(".cpa-note-box");
        const ta = (box && box.querySelector(`[data-qnote-input="${CSS.escape(qid)}"]`)) || document.querySelector(`[data-qnote-input="${CSS.escape(qid)}"]`);
        if (ta) {
          USER_DATA.questionNotes[qid] = ta.value;
          document.querySelectorAll(`[data-qnote-input="${CSS.escape(qid)}"]`).forEach((el) => {
            if (el !== ta) el.value = ta.value;
          });
          saveStorageMap(STORAGE_KEYS.notes, USER_DATA.questionNotes);
          syncUnifiedLocalData();
          bumpUnsavedChanges();
          ta.classList.remove("is-expanded");
          showToast("💾 题目笔记已保存", "success");
        }
        return;
      }
      const addOvBtn = e.target.closest("[data-ov-add]");
      if (addOvBtn) {
        const qid = addOvBtn.getAttribute("data-ov-add");
        const listEl = document.querySelector(`[data-ov-sec-list="${CSS.escape(qid)}"]`);
        if (listEl) {
          const allKps = Object.values((DATA.cpaTree && DATA.cpaTree.kps_by_id) || {});
          const defId = allKps.length ? allKps[0].kp_id : "";
          const idx = listEl.querySelectorAll(".kp-ov-row").length;
          const temp = document.createElement("div");
          temp.innerHTML = buildSecondaryKpRowHtml(qid, idx, defId);
          const row = temp.firstElementChild;
          listEl.appendChild(row);
          enhanceSearchableSelects(row);
        }
        return;
      }
      const remOvBtn = e.target.closest("[data-ov-remove]");
      if (remOvBtn) {
        const qid = remOvBtn.getAttribute("data-ov-remove");
        const row = remOvBtn.closest(".kp-ov-row");
        const listEl = document.querySelector(`[data-ov-sec-list="${CSS.escape(qid)}"]`);
        if (row) row.remove();
        if (listEl) {
          listEl.querySelectorAll(".kp-ov-row").forEach((r, i) => {
            r.setAttribute("data-ov-sec-row", String(i));
            const b = r.querySelector(".kp-ov-badge-sec");
            if (b) b.textContent = `综合 ${i + 1}`;
          });
        }
        return;
      }
      const promOvBtn = e.target.closest("[data-ov-promote]");
      if (promOvBtn) {
        const qid = promOvBtn.getAttribute("data-ov-promote");
        const row = promOvBtn.closest(".kp-ov-row");
        const mainSel = document.querySelector(`[data-ov-main="${CSS.escape(qid)}"]`);
        const secSel = row ? row.querySelector(`[data-ov-sec-item="${CSS.escape(qid)}"]`) : null;
        if (mainSel && secSel) {
          const oldMain = mainSel.value;
          mainSel.value = secSel.value;
          secSel.value = oldMain;
          mainSel.dispatchEvent(new Event("change", { bubbles: true }));
          secSel.dispatchEvent(new Event("change", { bubbles: true }));
          showToast("↕️ 已与主考点互换（点击保存后生效）");
        }
        return;
      }
      const resetOvBtn = e.target.closest("[data-reset-kp-ov]");
      if (resetOvBtn) {
        const qid = resetOvBtn.getAttribute("data-reset-kp-ov");
        delete USER_DATA.cpaKpOverrides[qid];
        saveStorageMap(STORAGE_KEYS.kpOverrides, USER_DATA.cpaKpOverrides);
        syncUnifiedLocalData();
        if (STATE.subject === "cpa") renderCpa();
        showToast("↩️ 已恢复该题官方默认知识点归属");
        return;
      }
      const saveOvBtn = e.target.closest("[data-save-kp-ov]");
      if (saveOvBtn) {
        const qid = saveOvBtn.getAttribute("data-save-kp-ov");
        const mainSel = document.querySelector(`[data-ov-main="${CSS.escape(qid)}"]`);
        const secSels = Array.from(document.querySelectorAll(`[data-ov-sec-item="${CSS.escape(qid)}"]`));
        const mainId = mainSel ? mainSel.value : "";
        const secIds = [];
        const seen = new Set([mainId]);
        for (const s of secSels) {
          const val = (s.value || "").trim();
          if (val && !seen.has(val)) {
            seen.add(val);
            secIds.push(val);
          }
        }
        if (mainId) {
          USER_DATA.cpaKpOverrides[qid] = { kp_ids: [mainId, ...secIds] };
          saveStorageMap(STORAGE_KEYS.kpOverrides, USER_DATA.cpaKpOverrides);
          syncUnifiedLocalData();
          if (STATE.subject === "cpa") renderCpa();
          showToast("✅ 本地归属知识点已微调保存");
        }
        return;
      }
      const closeBtn = e.target.closest("[data-close-modal]");
      if (closeBtn) {
        document.getElementById(closeBtn.getAttribute("data-close-modal"))?.classList.add("hidden");
        return;
      }
      if (e.target.classList && e.target.classList.contains("modal-backdrop")) {
        e.target.classList.add("hidden");
      }
    });

    document.addEventListener("change", (e) => {
      const kpSel = e.target.closest("[data-kp-select]");
      if (kpSel && DATA.cpaData) {
        const qid = kpSel.getAttribute("data-kp-select");
        const idx = Number(kpSel.value) || 0;
        const q = (DATA.cpaData.questions || []).find((x) => x.question_id === qid);
        if (!q) return;
        const kps = getEffectiveCpaKps(q);
        const kp = kps[idx] || kps[0];
        if (!kp) return;
        const pages = kp.textbook_exact_pages && kp.textbook_exact_pages.length ? kp.textbook_exact_pages : q.textbook_exact_pages || [];
        const sumEl = document.querySelector(`[data-kp-tb-summary="${CSS.escape(qid)}"]`);
        if (sumEl) {
          sumEl.textContent = pages.length ? `📕 查看 2026 教材（p.${pages.join(", p.")}）` : "📕 查看 2026 教材对应章节";
        }
        const tbDet = document.querySelector(`[data-kp-tb-details="${CSS.escape(qid)}"]`);
        if (tbDet) {
          const chId = kp.chapter_id || q.l2_id;
          const chUnit = (DATA.cpaTax && DATA.cpaTax.l2_units || []).find((u) => u.id === chId) || {};
          const chStart = (kp.chapter_pages && kp.chapter_pages[0]) || chUnit.textbook_start_page || 1;
          const chEnd = (kp.chapter_pages && kp.chapter_pages[kp.chapter_pages.length - 1]) || chUnit.textbook_end_page || chStart;
          const startUse = pages.length ? pages[0] : chStart;
          const endUse = pages.length ? pages[pages.length - 1] : chEnd;
          tbDet.setAttribute("data-tb-start", String(startUse));
          tbDet.setAttribute("data-tb-end", String(endUse));
          tbDet.setAttribute("data-tb-ch-start", String(chStart));
          tbDet.setAttribute("data-tb-ch-end", String(chEnd));
          tbDet.setAttribute("data-tb-exact", pages.length ? `p.${pages.join(", p.")}` : `p.${chStart}–${chEnd}`);
          if (chUnit.name) tbDet.setAttribute("data-tb-name", chUnit.name);
          tbDet.dataset.loaded = "0";
          if (tbDet.open) hydratePageBrowser(tbDet);
        }
        const exEl = document.querySelector(`[data-kp-excerpts="${CSS.escape(qid)}"]`);
        if (exEl) {
          const exs = (kp.textbook_excerpts || []).slice(0, 3);
          exEl.innerHTML = exs.length
            ? exs.map((ex) => `<blockquote style="margin:4px 0;padding:6px 10px;background:#f8fafc;border-left:3px solid #3b82f6;font-size:12.5px;">${esc(ex)}</blockquote>`).join("")
            : `<div class="q-meta">可翻看下方 2026 官方教材原页：</div>`;
        }
        const simList = kp.similar_questions && kp.similar_questions.length ? kp.similar_questions : q.similar_questions || [];
        const simSum = document.querySelector(`[data-kp-sim-summary="${CSS.escape(qid)}"]`);
        if (simSum) simSum.textContent = `🔗 相似真题跳转（${simList.length}题）`;
        const simBox = document.querySelector(`[data-kp-sim-list="${CSS.escape(qid)}"]`);
        if (simBox) simBox.innerHTML = buildSimilarListHtml(simList);

        const secList = document.querySelector(`[data-ov-sec-list="${CSS.escape(qid)}"]`);
        if (secList) {
          secList.querySelectorAll(".kp-ov-row").forEach((r, rIdx) => {
            r.classList.toggle("is-active-slot", idx > 0 && rIdx === idx - 1);
          });
        }
      }
    });

    // Automatically enhance all native <select> elements into silent searchable comboboxes
    const obs = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((n) => {
          if (n.nodeType === 1) enhanceSearchableSelects(n);
        });
      }
    });
    const gkRoot = document.getElementById("gk-root");
    const cpaRoot = document.getElementById("cpa-root");
    if (gkRoot) obs.observe(gkRoot, { childList: true, subtree: true });
    if (cpaRoot) obs.observe(cpaRoot, { childList: true, subtree: true });

    document.addEventListener("input", (e) => {
      if (e.target && e.target.id === "cpa-map-filter") {
        STATE.cpa.examMapFilter = e.target.value;
        renderCpaDash();
        const inp = document.getElementById("cpa-map-filter");
        if (inp) {
          inp.focus();
          inp.setSelectionRange(inp.value.length, inp.value.length);
        }
      }
    });

    const lbClose = document.getElementById("lightbox-close");
    const lbBack = document.querySelector(".lightbox-backdrop");
    const lbPrevZ = document.getElementById("lightbox-zone-prev");
    const lbNextZ = document.getElementById("lightbox-zone-next");
    if (lbClose) lbClose.addEventListener("click", closeLightbox);
    if (lbBack) lbBack.addEventListener("click", closeLightbox);
    if (lbPrevZ) {
      lbPrevZ.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!activeLightboxPager) return;
        if (activeLightboxPager.prev()) syncLightboxFromPager();
        else showToast("已是第一页");
      });
    }
    if (lbNextZ) {
      lbNextZ.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (!activeLightboxPager) return;
        if (activeLightboxPager.next()) syncLightboxFromPager();
        else showToast("已是最后一页");
      });
    }
    document.addEventListener("keydown", (e) => {
      const lb = document.getElementById("lightbox");
      const lbOpen = lb && !lb.hidden;
      if (e.key === "Escape") {
        if (lbOpen) {
          closeLightbox();
          return;
        }
        document.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.add("hidden"));
        return;
      }
      if (lbOpen && activeLightboxPager) {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          if (activeLightboxPager.prev()) syncLightboxFromPager();
          else showToast("已是第一页");
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          if (activeLightboxPager.next()) syncLightboxFromPager();
          else showToast("已是最后一页");
        }
      }
    });

    document.getElementById("qmodal-stu-toggle")?.addEventListener("click", () => {
      STATE.cpa.qmodalStuMode = !STATE.cpa.qmodalStuMode;
      const last = STATE.cpa._lastModal;
      if (last) openQuestionModal(last.qids, last.title);
    });

    document.getElementById("btn-personal-data")?.addEventListener("click", openPersonalDataModal);

    document.getElementById("btn-export-unified")?.addEventListener("click", () => {
      const payload = {
        version: 2,
        exported_at: new Date().toISOString(),
        progress: {
          gk: PROGRESS.gk,
          cpa: PROGRESS.cpa,
          cpa_ex: PROGRESS.cpaEx,
        },
        question_notes: USER_DATA.questionNotes,
        question_meta: USER_DATA.questionMeta,
        cpa_kp_overrides: USER_DATA.cpaKpOverrides,
        cpa_notes_custom: USER_DATA.cpaNotesCustom,
        cpa_hint_log: USER_DATA.cpaHintLog,
        cpa_cloze_self: USER_DATA.cpaClozeSelf,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `gtedu_user_data_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      USER_DATA.backupMeta = {
        last_export_at: new Date().toISOString(),
        unsaved_changes: 0,
      };
      saveStorageMap(STORAGE_KEYS.backupMeta, USER_DATA.backupMeta);
      updatePersonalDataBadge();
      showToast("💾 已导出统一个人数据备份 JSON");
    });

    const impInput = document.getElementById("input-import-unified");
    if (impInput) {
      const mergeProgressMap = (cur, inc) => {
        const out = { ...(cur || {}) };
        for (const [k, v] of Object.entries(inc || {})) {
          if (v && (!out[k] || out[k] === "未练习")) out[k] = v;
        }
        return out;
      };
      const mergeStrMap = (cur, inc) => {
        const out = { ...(cur || {}) };
        for (const [k, v] of Object.entries(inc || {})) {
          const sv = String(v || "").trim();
          const cv = String(out[k] || "").trim();
          if (!sv) continue;
          if (!cv) out[k] = v;
          else if (sv !== cv && !cv.includes(sv)) out[k] = `${cv}\n\n${sv}`;
        }
        return out;
      };

      impInput.addEventListener("change", () => {
        const file = impInput.files && impInput.files[0];
        if (!file) return;
        const modeEl = document.querySelector("input[name='import-mode']:checked");
        const isMerge = !modeEl || modeEl.value === "merge";
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || "{}"));
            const prog = parsed.progress || parsed;
            if (prog.gk && typeof prog.gk === "object") {
              PROGRESS.gk = isMerge ? mergeProgressMap(PROGRESS.gk, prog.gk) : prog.gk;
              saveStorageMap(STORAGE_KEYS.gk, PROGRESS.gk);
            }
            if (prog.cpa && typeof prog.cpa === "object") {
              PROGRESS.cpa = isMerge ? mergeProgressMap(PROGRESS.cpa, prog.cpa) : prog.cpa;
              saveStorageMap(STORAGE_KEYS.cpa, PROGRESS.cpa);
            }
            if (prog.cpa_ex && typeof prog.cpa_ex === "object") {
              PROGRESS.cpaEx = isMerge ? mergeProgressMap(PROGRESS.cpaEx, prog.cpa_ex) : prog.cpa_ex;
              saveStorageMap(STORAGE_KEYS.cpaEx, PROGRESS.cpaEx);
            }
            if (parsed.question_notes && typeof parsed.question_notes === "object") {
              USER_DATA.questionNotes = isMerge
                ? mergeStrMap(USER_DATA.questionNotes, parsed.question_notes)
                : parsed.question_notes;
              saveStorageMap(STORAGE_KEYS.notes, USER_DATA.questionNotes);
            }
            if (parsed.question_meta && typeof parsed.question_meta === "object") {
              if (isMerge) {
                for (const [k, v] of Object.entries(parsed.question_meta)) {
                  const curL = getErrorLayers(k);
                  const incL = Array.isArray(v?.error_layers) ? v.error_layers : [];
                  USER_DATA.questionMeta[k] = {
                    ...(USER_DATA.questionMeta[k] || {}),
                    ...(v || {}),
                    error_layers: Array.from(new Set([...curL, ...incL])),
                  };
                }
              } else {
                USER_DATA.questionMeta = parsed.question_meta;
              }
              saveStorageMap(STORAGE_KEYS.questionMeta, USER_DATA.questionMeta);
            }
            if (parsed.cpa_kp_overrides && typeof parsed.cpa_kp_overrides === "object") {
              USER_DATA.cpaKpOverrides = isMerge
                ? { ...USER_DATA.cpaKpOverrides, ...parsed.cpa_kp_overrides }
                : parsed.cpa_kp_overrides;
              saveStorageMap(STORAGE_KEYS.kpOverrides, USER_DATA.cpaKpOverrides);
            }
            if (parsed.cpa_notes_custom && typeof parsed.cpa_notes_custom === "object") {
              USER_DATA.cpaNotesCustom = isMerge
                ? { ...USER_DATA.cpaNotesCustom, ...parsed.cpa_notes_custom }
                : parsed.cpa_notes_custom;
              saveStorageMap(STORAGE_KEYS.cpaNotesCustom, USER_DATA.cpaNotesCustom);
            }
            if (parsed.cpa_hint_log && typeof parsed.cpa_hint_log === "object") {
              if (isMerge) {
                for (const [k, v] of Object.entries(parsed.cpa_hint_log)) {
                  const cur = USER_DATA.cpaHintLog[k] || {};
                  USER_DATA.cpaHintLog[k] = {
                    max_hint: Math.max(Number(cur.max_hint || 0), Number(v?.max_hint || 0)),
                    wrote_eye: Boolean(cur.wrote_eye) || Boolean(v?.wrote_eye),
                    updated_at: v?.updated_at || cur.updated_at || "",
                  };
                }
              } else {
                USER_DATA.cpaHintLog = parsed.cpa_hint_log;
              }
              saveStorageMap(STORAGE_KEYS.cpaHintLog, USER_DATA.cpaHintLog);
            }
            if (parsed.cpa_cloze_self && typeof parsed.cpa_cloze_self === "object") {
              USER_DATA.cpaClozeSelf = isMerge
                ? { ...USER_DATA.cpaClozeSelf, ...parsed.cpa_cloze_self }
                : parsed.cpa_cloze_self;
              saveStorageMap(STORAGE_KEYS.cpaClozeSelf, USER_DATA.cpaClozeSelf);
            }
            syncUnifiedLocalData();
            openPersonalDataModal();
            switchSubject(STATE.subject);
            showToast(isMerge ? "🛡️ 个人数据已智能无损合并" : "✅ 个人数据已完全覆盖恢复", "success");
          } catch (_) {
            showToast("❌ 导入失败：请确认选择的是有效的个人数据 JSON 文件", "error");
          } finally {
            impInput.value = "";
          }
        };
        reader.readAsText(file, "utf-8");
      });
    }

    document.getElementById("btn-reset-unified")?.addEventListener("click", () => {
      if (!window.confirm("确定要清空本地保存的做题进度、题目笔记和归属微调吗？建议先导出备份。")) return;
      PROGRESS.gk = {};
      PROGRESS.cpa = {};
      PROGRESS.cpaEx = {};
      USER_DATA.questionNotes = {};
      USER_DATA.questionMeta = {};
      USER_DATA.cpaKpOverrides = {};
      USER_DATA.cpaNotesCustom = {};
      USER_DATA.cpaHintLog = {};
      USER_DATA.cpaClozeSelf = {};
      USER_DATA.backupMeta = { last_export_at: null, unsaved_changes: 0 };
      saveStorageMap(STORAGE_KEYS.gk, {});
      saveStorageMap(STORAGE_KEYS.cpa, {});
      saveStorageMap(STORAGE_KEYS.cpaEx, {});
      saveStorageMap(STORAGE_KEYS.notes, {});
      saveStorageMap(STORAGE_KEYS.questionMeta, {});
      saveStorageMap(STORAGE_KEYS.kpOverrides, {});
      saveStorageMap(STORAGE_KEYS.cpaNotesCustom, {});
      saveStorageMap(STORAGE_KEYS.cpaHintLog, {});
      saveStorageMap(STORAGE_KEYS.cpaClozeSelf, {});
      saveStorageMap(STORAGE_KEYS.backupMeta, USER_DATA.backupMeta);
      updatePersonalDataBadge();
      syncUnifiedLocalData();
      openPersonalDataModal();
      switchSubject(STATE.subject);
      showToast("🗑️ 已清空本地个人数据");
    });
  }

  function init() {
    if (!window.echarts) {
      const lb = document.getElementById("loading-banner");
      const statusEl = document.getElementById("loading-status");
      const spin = document.getElementById("loading-spinner");
      if (lb) lb.hidden = false;
      if (spin) spin.style.display = "none";
      if (statusEl) statusEl.innerHTML = `<span style="color:#b91c1c;">图表引擎加载失败，请刷新页面重试。</span>`;
      return;
    }
    updatePersonalDataBadge();
    bindGlobalEvents();
    switchSubject(STATE.subject);
  }

  init();
})();
