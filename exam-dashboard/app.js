(function () {
  "use strict";

  const ASSET_BASE =
    location.hostname.endsWith(".pages.dev") || location.hostname.endsWith(".workers.dev")
      ? "/r2/"
      : location.hostname === "localhost" || location.hostname === "127.0.0.1"
        ? "https://pub-20723960b1b2450c8623c91922a0f622.r2.dev/"
        : "https://progress-website.pages.dev/r2/";

  const DASHBOARD_VERSION = "3.2";
  const DISPLAY_VERSION = "V3";

  const STORAGE_KEYS = {
    gk: "gtedu_gk_progress",
    cpa: "gtedu_cpa_progress",
    cpaEx: "gtedu_cpa_ex_progress",
    notes: "gtedu_question_notes_v1",
    kpOverrides: "gtedu_cpa_kp_overrides_v1",
    cpaNotesCustom: "gtedu_cpa_notes_custom_v1",
    cpaPlaybooksCustom: "gtedu_cpa_playbooks_custom_v1",
    questionMeta: "gtedu_question_meta_v1",
    cpaHintLog: "gtedu_cpa_hint_log_v1",
    cpaClozeSelf: "gtedu_cpa_cloze_self_v1",
    cpaAnnotations: "gtedu_cpa_annotations_v1",
    backupMeta: "gtedu_backup_meta_v1",
    unified: "gtedu_user_data_v3",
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
    cpaPlaybooksCustom: loadStorageMap(STORAGE_KEYS.cpaPlaybooksCustom),
    questionMeta: loadStorageMap(STORAGE_KEYS.questionMeta),
    cpaHintLog: loadStorageMap(STORAGE_KEYS.cpaHintLog),
    cpaClozeSelf: loadStorageMap(STORAGE_KEYS.cpaClozeSelf),
    cpaAnnotations: loadStorageMap(STORAGE_KEYS.cpaAnnotations),
    backupMeta: loadStorageMap(STORAGE_KEYS.backupMeta),
  };

  const ANNOT_TEXT_REGISTRY = new Map();
  let ACTIVE_CPA_PRAC_REFRESH = null;

  const CHARTS = new Map();

  const STATE = {
    subject: location.hash === "#ial" ? "ial" : location.hash === "#gk" ? "gk" : "cpa",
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
        tableSort: { col: "pct", dir: "desc" },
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
        scope: "recent6",
        yrMin: 2019,
        yrMax: 2024,
        standardsFilter: "all",
        qtypes: ["单选", "多选", "计算分析", "综合"],
        abils: ["1级-了解", "2级-理解应用", "3级-综合实务"],
        statMode: "primary",
        metric: "分值占比（按小问分拆）",
        dL1: null,
        dL2: null,
        dL3: null,
        chartKind: "pie",
        tableSort: { col: "pct", dir: "desc" },
        sort: "时间：最新优先",
        seed: 42,
        page: 1,
      },
      prac: {
        gran: "sub",
        l1: "ALL",
        l2: "ALL",
        l3: "ALL",
        ch: "ALL",
        sec: "ALL",
        kp: "ALL",
        includeCross: false,
        scope: "recent6",
        yrMin: 2019,
        yrMax: 2024,
        standardsFilter: "all",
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
        mode: "stu",
        sort: "教材顺序",
        seed: 303,
        expandAll: false,
        includeCross: false,
        statusFilter: "all",
        page: 1,
        expCount: 15,
        expTitle: "",
        expRandom: false,
        expMeta: true,
      },
      qmodalStuMode: true,
      modalIncludeCross: false,
      simCrossByQid: {},
      mmCardMode: true,
      mmFullscreen: false,
      clozeTier: "standard",
      clozeFilter: "all",
      examMapSort: { col: "chapter", dir: "asc" },
      examMapExpanded: false,
      examMapModal: { chapter: "ALL", minFreq: 0, kw: "" },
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
    const txt = String(secText || "");
    const mCn = txt.match(/第\s*([零〇一二两三四五六七八九十百\d]+)\s*节/);
    if (mCn) {
      const n = cnNumToInt(mCn[1]);
      if (!Number.isNaN(n)) return n;
    }
    const mLead = txt.match(/^\s*([零〇一二两三四五六七八九十百\d]+)\s*[、.．]/);
    if (mLead) {
      const n = cnNumToInt(mLead[1]);
      if (!Number.isNaN(n)) return n;
    }
    return 9999;
  }

  function renderSortTh(label, colKey, sortState, attrName, extraCls = "", extraStyle = "") {
    const isActive = sortState && sortState.col === colKey;
    const ind = isActive ? (sortState.dir === "asc" ? "▲" : "▼") : "⇅";
    const cls = ["sortable-th", extraCls].filter(Boolean).join(" ");
    const styleAttr = extraStyle ? ` style="${extraStyle}"` : "";
    return `<th class="${cls}" ${attrName}="${esc(colKey)}"${styleAttr}>${esc(label)}<span class="sort-ind${isActive ? " active" : ""}">${ind}</span></th>`;
  }

  function toggleTableSort(sortState, colKey, defaultDir = "desc") {
    if (sortState.col === colKey) {
      sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
    } else {
      sortState.col = colKey;
      sortState.dir = defaultDir;
    }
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
          <strong style="font-size:13px;">✏️ 个人感悟笔记</strong>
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
  // Pixel-Faithful CICPA Annotator.js CBT Marking (Subjective 资料区 only)
  // -------------------------------------------------------------------------

  let _annotIdCounter = 1;
  function _genMarkId() {
    return `m_${Date.now().toString(36)}_${(_annotIdCounter++).toString(36)}`;
  }

  function splitSubjectiveMaterialAndReq(rawText) {
    const text = String(rawText || "");
    const m = text.match(/(?:^|\n)[ \t]*要求\s*[:：]/);
    if (!m || typeof m.index !== "number") {
      return { material: text, req: "" };
    }
    const cutIdx = m[0].startsWith("\n") ? m.index + 1 : m.index;
    const material = text.slice(0, cutIdx).replace(/\n+$/, "");
    const req = text.slice(cutIdx).trim();
    return { material, req };
  }

  function normalizeCpaMarks(rawRec, fullText) {
    const text = String(fullText || "");
    const len = text.length;
    if (!len || !rawRec || typeof rawRec !== "object") return [];
    const source = Array.isArray(rawRec.marks)
      ? rawRec.marks
      : Array.isArray(rawRec.highlights)
        ? rawRec.highlights
        : [];
    const out = [];
    for (const item of source) {
      if (typeof item === "string" && item.trim()) {
        const needle = item.trim();
        const idx = text.indexOf(needle);
        if (idx !== -1) {
          out.push({
            id: _genMarkId(),
            start: idx,
            end: idx + needle.length,
            text: needle,
            note: "",
          });
        }
      } else if (item && typeof item === "object") {
        let s = Number(item.start);
        let e = Number(item.end);
        const rawTxt = typeof item.text === "string" ? item.text : "";
        if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s || e > len) {
          if (rawTxt) {
            const idx = text.indexOf(rawTxt);
            if (idx === -1) continue;
            s = idx;
            e = idx + rawTxt.length;
          } else {
            continue;
          }
        }
        s = Math.max(0, Math.min(len, Math.floor(s)));
        e = Math.max(0, Math.min(len, Math.floor(e)));
        if (e > s) {
          out.push({
            id: String(item.id || _genMarkId()),
            start: s,
            end: e,
            text: text.slice(s, e),
            note: String(item.note || ""),
          });
        }
      }
    }
    out.sort((a, b) => a.start - b.start || a.end - b.end);
    // Deduplicate identical spans
    const dedup = [];
    for (const m of out) {
      const prev = dedup[dedup.length - 1];
      if (prev && prev.start === m.start && prev.end === m.end) {
        if (!prev.note && m.note) prev.note = m.note;
        continue;
      }
      dedup.push(m);
    }
    return dedup;
  }

  function getCpaMarks(qid, fullText) {
    const rec = USER_DATA.cpaAnnotations && USER_DATA.cpaAnnotations[qid];
    return normalizeCpaMarks(rec, fullText);
  }

  function saveCpaMarks(qid, marks) {
    const clean = Array.isArray(marks)
      ? marks
          .filter((m) => m && Number.isFinite(m.start) && Number.isFinite(m.end) && m.end > m.start)
          .map((m) => ({
            id: String(m.id || _genMarkId()),
            start: m.start,
            end: m.end,
            text: String(m.text || ""),
            note: String(m.note || ""),
          }))
      : [];
    if (!clean.length) {
      delete USER_DATA.cpaAnnotations[qid];
    } else {
      USER_DATA.cpaAnnotations[qid] = { marks: clean };
    }
    saveStorageMap(STORAGE_KEYS.cpaAnnotations, USER_DATA.cpaAnnotations);
    syncUnifiedLocalData();
    bumpUnsavedChanges();
  }

  let _annotAdderEl = null;
  let _annotEditorEl = null;
  let _annotViewerEl = null;
  let _annotPendingSel = null; // { qid, start, end, text, rect }
  let _annotEditing = null; // { qid, markId, start, end, text, isNew }
  let _annotViewing = null; // { qid, markId }
  let _annotViewerHideTimer = null;

  function renderMarkedTextHtml(fullText, marks, tempRange) {
    const text = String(fullText || "");
    if (!text) return "";
    // Build non-overlapping segments from marks + optional tempRange
    const cuts = new Set([0, text.length]);
    for (const m of marks) {
      cuts.add(Math.max(0, Math.min(text.length, m.start)));
      cuts.add(Math.max(0, Math.min(text.length, m.end)));
    }
    if (tempRange && tempRange.end > tempRange.start) {
      cuts.add(Math.max(0, Math.min(text.length, tempRange.start)));
      cuts.add(Math.max(0, Math.min(text.length, tempRange.end)));
    }
    const pts = Array.from(cuts).sort((a, b) => a - b);
    let out = "";
    for (let i = 0; i < pts.length - 1; i++) {
      const s = pts[i];
      const e = pts[i + 1];
      if (e <= s) continue;
      const slice = text.slice(s, e);
      const isTemp = Boolean(tempRange && tempRange.start <= s && tempRange.end >= e);
      if (isTemp) {
        out += `<span class="cpa-annot-temp">${esc(slice)}</span>`;
        continue;
      }
      const activeMark = marks.find((m) => m.start <= s && m.end >= e);
      if (activeMark) {
        out += `<mark class="cpa-annot-hl" data-mark-id="${esc(activeMark.id)}">${esc(slice)}</mark>`;
      } else {
        out += esc(slice);
      }
    }
    return out;
  }

  function buildAnnotatableInnerHtml(qid, materialText) {
    const marks = getCpaMarks(qid, materialText);
    const tempRange =
      _annotEditing && _annotEditing.qid === qid && _annotEditing.isNew
        ? { start: _annotEditing.start, end: _annotEditing.end }
        : null;
    return `<div class="cpa-stem-text" data-annot-slice-start="0">${renderMarkedTextHtml(materialText, marks, tempRange)}</div>`;
  }

  function renderAnnotatableCpaStemHtml(qid, rawText, qtype = "") {
    const text = String(rawText || "");
    const isObj = qtype === "单选" || qtype === "多选";
    if (!qid || isObj) {
      return `<div class="readable-text">${esc(text)}</div>`;
    }
    const { material, req } = splitSubjectiveMaterialAndReq(text);
    const matText = material || text;
    ANNOT_TEXT_REGISTRY.set(qid, { text: matText, qtype });
    const reqHtml = req
      ? `<div class="cpa-req-box"><div class="readable-text">${esc(req)}</div></div>`
      : "";
    return `<div class="cpa-annot-box" data-annot-qid="${esc(qid)}" data-annot-qtype="${esc(qtype)}">${buildAnnotatableInnerHtml(qid, matText)}</div>${reqHtml}`;
  }

  function refreshAnnotBoxesForQid(qid) {
    const reg = ANNOT_TEXT_REGISTRY.get(qid);
    if (!reg) return;
    document.querySelectorAll(`.cpa-annot-box[data-annot-qid="${CSS.escape(qid)}"]`).forEach((box) => {
      box.innerHTML = buildAnnotatableInnerHtml(qid, reg.text);
    });
  }

  function hideAnnotAdder() {
    if (_annotAdderEl) _annotAdderEl.classList.add("hidden");
    _annotPendingSel = null;
  }

  function hideAnnotViewer() {
    if (_annotViewerHideTimer) {
      clearTimeout(_annotViewerHideTimer);
      _annotViewerHideTimer = null;
    }
    if (_annotViewerEl) _annotViewerEl.classList.add("hidden");
    _annotViewing = null;
  }

  function hideAnnotEditor() {
    const prevQid = _annotEditing ? _annotEditing.qid : null;
    const wasNew = _annotEditing ? _annotEditing.isNew : false;
    _annotEditing = null;
    if (_annotEditorEl) _annotEditorEl.classList.add("hidden");
    if (prevQid && wasNew) refreshAnnotBoxesForQid(prevQid);
  }

  function hideCbtToolbar() {
    hideAnnotAdder();
    hideAnnotViewer();
    hideAnnotEditor();
  }

  function _positionPopover(el, rect, preferBelow = true) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = el.offsetWidth || 300;
    const h = el.offsetHeight || 120;
    let left = rect.left + rect.width / 2 - w / 2;
    left = Math.max(12, Math.min(vw - w - 12, left));
    let top = preferBelow ? rect.bottom + 8 : rect.top - h - 8;
    if (preferBelow && top + h > vh - 12) {
      top = Math.max(12, rect.top - h - 8);
    } else if (!preferBelow && top < 12) {
      top = Math.min(vh - h - 12, rect.bottom + 8);
    }
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }

  function ensureAnnotAdder() {
    if (_annotAdderEl) return _annotAdderEl;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "cpa-annot-adder";
    btn.className = "cpa-annot-adder hidden";
    btn.textContent = "标注";
    btn.addEventListener("mousedown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
    });
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (!_annotPendingSel) return;
      const selSnap = _annotPendingSel;
      hideAnnotAdder();
      hideAnnotViewer();
      try {
        window.getSelection()?.removeAllRanges();
      } catch (_) {}
      openAnnotEditor({
        qid: selSnap.qid,
        markId: null,
        start: selSnap.start,
        end: selSnap.end,
        text: selSnap.text,
        note: "",
        rect: selSnap.rect,
        isNew: true,
      });
    });
    document.body.appendChild(btn);
    _annotAdderEl = btn;
    return btn;
  }

  function ensureAnnotEditor() {
    if (_annotEditorEl) return _annotEditorEl;
    const el = document.createElement("div");
    el.id = "cpa-annot-editor";
    el.className = "cpa-annot-editor hidden";
    el.innerHTML = `
      <div class="cpa-annot-editor-head">
        <button type="button" class="cpa-annot-btn-cancel" data-annot-act="cancel">取消</button>
        <button type="button" class="cpa-annot-btn-save" data-annot-act="save">保存</button>
      </div>
      <textarea class="cpa-annot-textarea" placeholder="标注…"></textarea>
    `;
    const saveCurrent = () => {
      if (!_annotEditing) return;
      const ed = _annotEditing;
      const reg = ANNOT_TEXT_REGISTRY.get(ed.qid);
      if (!reg) {
        hideAnnotEditor();
        return;
      }
      const ta = el.querySelector(".cpa-annot-textarea");
      const note = String(ta ? ta.value : "").trim();
      const marks = getCpaMarks(ed.qid, reg.text);
      if (ed.isNew) {
        marks.push({
          id: _genMarkId(),
          start: ed.start,
          end: ed.end,
          text: reg.text.slice(ed.start, ed.end),
          note,
        });
      } else {
        const target = marks.find((m) => m.id === ed.markId);
        if (target) target.note = note;
      }
      _annotEditing = null;
      el.classList.add("hidden");
      saveCpaMarks(ed.qid, marks);
      refreshAnnotBoxesForQid(ed.qid);
    };
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const btn = ev.target.closest("[data-annot-act]");
      if (!btn) return;
      const act = btn.getAttribute("data-annot-act");
      if (act === "cancel") hideAnnotEditor();
      else if (act === "save") saveCurrent();
    });
    el.querySelector(".cpa-annot-textarea")?.addEventListener("keydown", (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
        ev.preventDefault();
        saveCurrent();
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        hideAnnotEditor();
      }
    });
    document.body.appendChild(el);
    _annotEditorEl = el;
    return el;
  }

  function openAnnotEditor({ qid, markId, start, end, text, note, rect, isNew }) {
    if (_annotEditing && _annotEditing.isNew && _annotEditing.qid !== qid) {
      const oldQid = _annotEditing.qid;
      _annotEditing = null;
      refreshAnnotBoxesForQid(oldQid);
    }
    _annotEditing = { qid, markId, start, end, text, isNew: Boolean(isNew) };
    if (isNew) {
      refreshAnnotBoxesForQid(qid);
    }
    const edEl = ensureAnnotEditor();
    const ta = edEl.querySelector(".cpa-annot-textarea");
    if (ta) ta.value = note || "";
    edEl.classList.remove("hidden");
    let anchorRect = rect;
    if (isNew) {
      const tempSpan = document.querySelector(
        `.cpa-annot-box[data-annot-qid="${CSS.escape(qid)}"] .cpa-annot-temp`
      );
      if (tempSpan) anchorRect = tempSpan.getBoundingClientRect();
    }
    _positionPopover(edEl, anchorRect || { left: window.innerWidth / 2, top: 120, bottom: 140, width: 0 }, true);
    if (ta) {
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }
  }

  function ensureAnnotViewer() {
    if (_annotViewerEl) return _annotViewerEl;
    const el = document.createElement("div");
    el.id = "cpa-annot-viewer";
    el.className = "cpa-annot-viewer hidden";
    el.innerHTML = `
      <div class="cpa-annot-viewer-head">
        <button type="button" class="cpa-annot-icon-btn" data-viewer-act="edit" title="编辑标注">✎</button>
        <button type="button" class="cpa-annot-icon-btn is-delete" data-viewer-act="delete" title="删除标注">×</button>
      </div>
      <div class="cpa-annot-viewer-body"></div>
    `;
    el.addEventListener("mouseenter", () => {
      if (_annotViewerHideTimer) {
        clearTimeout(_annotViewerHideTimer);
        _annotViewerHideTimer = null;
      }
    });
    el.addEventListener("mouseleave", () => {
      _annotViewerHideTimer = setTimeout(hideAnnotViewer, 180);
    });
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const btn = ev.target.closest("[data-viewer-act]");
      if (!btn || !_annotViewing) return;
      const { qid, markId } = _annotViewing;
      const reg = ANNOT_TEXT_REGISTRY.get(qid);
      if (!reg) {
        hideAnnotViewer();
        return;
      }
      const marks = getCpaMarks(qid, reg.text);
      const target = marks.find((m) => m.id === markId);
      const act = btn.getAttribute("data-viewer-act");
      if (act === "delete") {
        hideAnnotViewer();
        const next = marks.filter((m) => m.id !== markId);
        saveCpaMarks(qid, next);
        refreshAnnotBoxesForQid(qid);
      } else if (act === "edit" && target) {
        const markNode = document.querySelector(
          `.cpa-annot-box[data-annot-qid="${CSS.escape(qid)}"] mark.cpa-annot-hl[data-mark-id="${CSS.escape(markId)}"]`
        );
        const anchorRect = markNode ? markNode.getBoundingClientRect() : el.getBoundingClientRect();
        hideAnnotViewer();
        openAnnotEditor({
          qid,
          markId: target.id,
          start: target.start,
          end: target.end,
          text: target.text,
          note: target.note || "",
          rect: anchorRect,
          isNew: false,
        });
      }
    });
    document.body.appendChild(el);
    _annotViewerEl = el;
    return el;
  }

  function showAnnotViewerForMark(markEl) {
    if (!markEl || _annotEditing) return;
    const box = markEl.closest(".cpa-annot-box");
    const qid = box?.getAttribute("data-annot-qid");
    const markId = markEl.getAttribute("data-mark-id");
    const reg = qid ? ANNOT_TEXT_REGISTRY.get(qid) : null;
    if (!qid || !markId || !reg) return;
    const marks = getCpaMarks(qid, reg.text);
    const target = marks.find((m) => m.id === markId);
    if (!target) return;
    if (_annotViewerHideTimer) {
      clearTimeout(_annotViewerHideTimer);
      _annotViewerHideTimer = null;
    }
    _annotViewing = { qid, markId };
    const vEl = ensureAnnotViewer();
    const bodyEl = vEl.querySelector(".cpa-annot-viewer-body");
    if (bodyEl) {
      bodyEl.innerHTML = target.note
        ? esc(target.note)
        : `<span class="cpa-annot-viewer-empty">（已高亮，无备注）</span>`;
    }
    vEl.classList.remove("hidden");
    _positionPopover(vEl, markEl.getBoundingClientRect(), true);
  }

  function _resolvePointOffsetInBox(box, node, nodeOffset) {
    let cur = node.nodeType === 1 ? node : node.parentElement;
    const sliceEl = cur ? cur.closest("[data-annot-slice-start]") : null;
    if (!sliceEl || !box.contains(sliceEl)) return null;
    const baseStart = Number(sliceEl.getAttribute("data-annot-slice-start") || 0);
    let acc = 0;
    const walker = document.createTreeWalker(sliceEl, NodeFilter.SHOW_TEXT, null);
    let tn;
    while ((tn = walker.nextNode())) {
      if (tn === node) {
        return baseStart + acc + nodeOffset;
      }
      acc += tn.nodeValue ? tn.nodeValue.length : 0;
    }
    if (node === sliceEl || sliceEl.contains(node)) {
      const r = document.createRange();
      r.setStart(sliceEl, 0);
      try {
        r.setEnd(node, nodeOffset);
        return baseStart + r.toString().length;
      } catch (_) {
        return baseStart + acc;
      }
    }
    return null;
  }

  function maybeShowCbtToolbar() {
    if (_annotEditing) return;
    const sel = window.getSelection ? window.getSelection() : null;
    if (!sel || sel.isCollapsed || !sel.rangeCount) {
      hideAnnotAdder();
      return;
    }
    const range = sel.getRangeAt(0);
    if (!String(sel.toString() || "").trim()) {
      hideAnnotAdder();
      return;
    }
    const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    const endEl = range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentElement;
    const box = startEl?.closest(".cpa-annot-box");
    if (!box || !endEl || endEl.closest(".cpa-annot-box") !== box) {
      hideAnnotAdder();
      return;
    }
    const qid = box.getAttribute("data-annot-qid");
    const reg = qid ? ANNOT_TEXT_REGISTRY.get(qid) : null;
    if (!qid || !reg) {
      hideAnnotAdder();
      return;
    }
    const sOff = _resolvePointOffsetInBox(box, range.startContainer, range.startOffset);
    const eOff = _resolvePointOffsetInBox(box, range.endContainer, range.endOffset);
    if (sOff === null || eOff === null || eOff <= sOff) {
      hideAnnotAdder();
      return;
    }
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      hideAnnotAdder();
      return;
    }
    _annotPendingSel = { qid, start: sOff, end: eOff, text: reg.text, rect };
    const adder = ensureAnnotAdder();
    const x = Math.max(48, Math.min(window.innerWidth - 48, rect.left + rect.width / 2));
    const y = Math.max(42, rect.top - 8);
    adder.style.left = `${x}px`;
    adder.style.top = `${y}px`;
    adder.classList.remove("hidden");
  }

  // -------------------------------------------------------------------------
  // CPA Journal Entry Engine (T-style Cards for Markmap, Notes, Answers)
  // -------------------------------------------------------------------------

  const _SIDE_RE = /^(差额借或贷|差额计入|差额|借或贷|贷或借|借|贷)(?:\s*[:：]\s*|\s*)/;
  const _SIDE_HEAD_RE = /^(?:差额借或贷|差额|借或贷|贷或借|借|贷)\s*[:：]|^差额计入/;
  const _ANY_SIDE_SPLIT_RE = /(?<!或)(?=(?:差额借或贷|借或贷|贷或借|借|贷)\s*[:：]|差额\s*[:：]|差额计入)/g;

  function _stripBalancedOuterParens(str) {
    let s = String(str || "").trim();
    while (
      s.length >= 2 &&
      ((s[0] === "(" && s[s.length - 1] === ")") || (s[0] === "（" && s[s.length - 1] === "）"))
    ) {
      let depth = 0;
      let wrapsWhole = true;
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === "(" || ch === "（") depth++;
        else if (ch === ")" || ch === "）") {
          depth--;
          if (depth === 0 && i < s.length - 1) {
            wrapsWhole = false;
            break;
          }
        }
      }
      if (wrapsWhole && depth === 0) s = s.slice(1, -1).trim();
      else break;
    }
    return s;
  }

  function formatAmountBasis(raw) {
    let s = String(raw || "").trim().replace(/^\/+|\/+$/g, "").trim();
    if (!s) return "";
    s = _stripBalancedOuterParens(s);
    const m = s.match(/^[\(\（\[［](.+)[\)\）\]］]\s*([-－+]?\d[\d,\s]*(?:\.\d+)?(?:\s*(?:万元|元|%|％))?)$/);
    if (m) {
      let expr = m[1].trim();
      const openP = (expr.match(/[\(（]/g) || []).length;
      const closeP = (expr.match(/[\)）]/g) || []).length;
      if (closeP > openP && /[\)）]$/.test(expr)) {
        expr = expr.slice(0, -1).trim();
      }
      const num = m[2].trim().replace(/\s+/g, "");
      const hasInnerParen = /[\(（\)）]/.test(expr);
      return hasInnerParen ? `${num} [${expr}]` : `${num} (${expr})`;
    }
    return s;
  }

  function _isNumericAmountBasis(s) {
    return /^[-－+]?\d[\d,\s]*(?:\.\d+)?(?:\s*(?:万元|元|%|％))?(?:\s*[\(\（\[［].*[\)\）\]］])?$/.test(
      String(s || "").trim()
    );
  }

  function _splitOutsideBrackets(text, sepChars) {
    const out = [];
    let cur = "";
    let depth = 0;
    const opens = new Set(["(", "（", "[", "［", "{"]);
    const closes = new Set([")", "）", "]", "］", "}"]);
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (opens.has(ch)) {
        depth++;
        cur += ch;
      } else if (closes.has(ch)) {
        if (depth > 0) depth--;
        cur += ch;
      } else if (depth === 0 && sepChars.has(ch)) {
        out.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  }

  function _splitParallelAccounts(body) {
    const out = [];
    let cur = "";
    let depth = 0;
    const opens = new Set(["(", "（", "[", "［", "{"]);
    const closes = new Set([")", "）", "]", "］", "}"]);
    for (let i = 0; i < body.length; i++) {
      const ch = body[i];
      if (opens.has(ch)) {
        depth++;
        cur += ch;
      } else if (closes.has(ch)) {
        if (depth > 0) depth--;
        cur += ch;
      } else if (depth === 0 && ch === "、") {
        const rest = body.slice(i + 1).trimStart();
        if (/^[—\-]{1,}/.test(rest)) {
          cur += ch;
        } else {
          out.push(cur);
          cur = "";
        }
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  }

  function _extractAccountAndBasis(rawBody) {
    let s = String(rawBody || "")
      .trim()
      .replace(/^\/+|\/+$/g, "")
      .trim()
      .replace(/—{3,}/g, "——");
    if (!s) return { account: "", basis: "" };

    // 1. Official answer style separated by full-width space \u3000 or 2+ ASCII spaces
    const gapMatch = s.match(/^(.*?)(?:\u3000+|\s{2,})(.+)$/);
    if (gapMatch) {
      const acct = gapMatch[1].trim().replace(/[，,、/]+$/, "");
      const basis = formatAmountBasis(gapMatch[2]);
      return { account: acct, basis };
    }

    // 2. Single space followed by numeric or (expr)num / [expr]num / ［expr］num
    const spAmtMatch = s.match(
      /^(.+?)\s+((?:[\(\（\[［].+?[\)\）\]］]\s*)?[-－+]?\d[\d,\s]*(?:\.\d+)?(?:\s*(?:万元|元|%|％))?)$/
    );
    if (spAmtMatch) {
      const acct = spAmtMatch[1].trim().replace(/[，,、/]+$/, "");
      const basis = formatAmountBasis(spAmtMatch[2]);
      return { account: acct, basis };
    }

    // 3. Inline playbook/note style: find trailing balanced (...) or （...）
    if (s.endsWith(")") || s.endsWith("）")) {
      let depth = 0;
      let openIdx = -1;
      for (let i = s.length - 1; i >= 0; i--) {
        const ch = s[i];
        if (ch === ")" || ch === "）") depth++;
        else if (ch === "(" || ch === "（") {
          depth--;
          if (depth === 0) {
            openIdx = i;
            break;
          }
        }
      }
      if (openIdx > 0) {
        const inside = s.slice(openIdx + 1, -1).trim();
        const isAcctQualifier =
          inside.startsWith("或") ||
          /^(?:销项税额|进项税额|进项税额转出|转出未交增值税|各明细|可借可贷)$/.test(inside);
        if (!isAcctQualifier) {
          const acct = s.slice(0, openIdx).trim().replace(/[，,、/]+$/, "");
          const basis = formatAmountBasis(inside);
          return { account: acct, basis };
        }
      }
    }

    return { account: s, basis: "" };
  }

  function parseInlineEntry(raw) {
    const text = String(raw || "").trim().replace(/^`+|`+$/g, "").trim();
    if (!text) return null;
    if (!/(?:借|贷)\s*[:：]/.test(text)) return null;

    const rawChunks = _splitOutsideBrackets(text, new Set(["；", ";", "/"]));
    const tokens = [];
    for (const chunk of rawChunks) {
      const c = chunk.trim().replace(/^\/+|\/+$/g, "").trim();
      if (!c) continue;
      const parts = c.split(_ANY_SIDE_SPLIT_RE);
      for (const p of parts) {
        const ps = p.trim().replace(/^\/+|\/+$/g, "").trim();
        if (ps) tokens.push(ps);
      }
    }

    const lines = [];
    let currentSide = "";
    for (const tok of tokens) {
      let body = tok;
      if (_SIDE_HEAD_RE.test(tok)) {
        const m = tok.match(_SIDE_RE);
        if (m) {
          currentSide = m[1] === "差额计入" ? "差额" : m[1];
          body = tok.slice(m[0].length).trim();
        }
      } else if (!currentSide) {
        return null;
      }
      body = body.replace(/^\/+|\/+$/g, "").trim();
      if (!body) continue;

      const subParts = _splitParallelAccounts(body);
      for (const sp of subParts) {
        const spTrim = sp.trim().replace(/^\/+|\/+$/g, "").trim();
        if (!spTrim) continue;
        const { account, basis } = _extractAccountAndBasis(spTrim);
        if (!account) continue;
        lines.push({ side: currentSide, account, basis });
      }
    }

    if (lines.length < 2) return null;
    const sides = new Set(lines.map((l) => l.side));
    const hasDr = sides.has("借") || sides.has("借或贷") || sides.has("贷或借") || sides.has("差额借或贷");
    const hasCr = sides.has("贷") || sides.has("贷或借") || sides.has("借或贷") || sides.has("差额") || sides.has("差额借或贷");
    if (!hasDr || !hasCr) return null;
    return lines;
  }

  function _isCreditSide(side) {
    return side === "贷" || side === "贷或借" || side === "差额" || side === "差额借或贷";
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

    const rows = lines.map((ln) => {
      const isCr = _isCreditSide(ln.side);
      const sidePill = `<span class="${sideCls} ${isCr ? crCls : drCls}">${esc(ln.side)}</span>`;
      const acctSpan = `<span class="${acctCls}">${esc(String(ln.account || "").replace(/—{3,}/g, "——"))}</span>`;
      const fmtBasis = formatAmountBasis(ln.basis);
      let basisSpan = "";
      if (fmtBasis) {
        basisSpan = _isNumericAmountBasis(fmtBasis)
          ? ` <span class="${basisCls}">${esc(fmtBasis)}</span>`
          : ` <span class="${basisCls}">(${esc(fmtBasis)})</span>`;
      }
      if (compactForMarkmap) {
        return `<span class="${lineCls}${isCr ? " is-credit" : ""}">${sidePill}${acctSpan}${basisSpan}</span>`;
      }
      return `<div class="${lineCls}${isCr ? " is-credit" : ""}">${sidePill}${acctSpan}${basisSpan}</div>`;
    });

    if (compactForMarkmap) {
      return `<span class="${wrapCls}">${rows.join("<br/>")}</span>`;
    }
    return `<div class="${wrapCls}">${rows.join("")}</div>`;
  }

  function transformMdForMarkmap(mdText) {
    if (!STATE.cpa.mmCardMode) return mdText || "";
    return String(mdText || "")
      .split(/\r?\n/)
      .map((line) =>
        line.replace(/`([^`\n]+)`/g, (full, inner) => {
          const parsed = parseInlineEntry(inner);
          if (!parsed) return full;
          return entryLinesToCardHtml(parsed, true);
        })
      )
      .join("\n");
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

    const isContinuationLine = (t) => {
      if (!t || t.length > 96) return false;
      if (/[。！？]$/.test(t)) return false;
      if (/^(?:[（(]?\d+[)）.、]|【|答案|解析|注[:：]|其中|因此|综上|根据|说明|所以|故|由于|因为|注意|提示)/.test(t)) {
        return false;
      }
      if (/^[—\-]{2,}/.test(t)) return true;
      if (t.includes("\u3000") || /\s{2,}/.test(t)) return true;
      if (!t.includes("＝") && !t.includes("=") && (/[——\-]/.test(t) || /\d$/.test(t))) return true;
      return false;
    };

    for (const ln of lines) {
      const t = ln.trim();
      if (_SIDE_HEAD_RE.test(t)) {
        if (/^(?:借|借或贷)\s*[:：]/.test(t) && entryBuf.some((x) => /^(?:贷|贷或借|差额)/.test(x.trim()))) {
          flushEntries();
        }
        flushProse();
        entryBuf.push(t);
      } else if (entryBuf.length && isContinuationLine(t)) {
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

  function normalizePlay(pl) {
    if (!pl) return null;
    const id = pl.id || pl.play_id || "";
    const title = pl.name || pl.title || "";
    const trigger = Array.isArray(pl.triggers)
      ? pl.triggers.filter(Boolean).join("；")
      : String(pl.trigger || "");
    const steps = Array.isArray(pl.steps) ? pl.steps.filter(Boolean) : [];
    const entries = Array.isArray(pl.entries) ? pl.entries : [];
    const pitfalls = Array.isArray(pl.pitfalls)
      ? pl.pitfalls.filter(Boolean)
      : Array.isArray(pl.traps)
        ? pl.traps.filter(Boolean)
        : [];
    const freqTag = pl.freq_tag || "";
    const freqStats = pl.freq_stats && typeof pl.freq_stats === "object" ? pl.freq_stats : null;
    const qids = (pl.evidence && Array.isArray(pl.evidence.questions) && pl.evidence.questions) || [];
    const primaryQids = Array.isArray(pl.primary_qids)
      ? pl.primary_qids.filter(Boolean)
      : pl.evidence && Array.isArray(pl.evidence.primary_questions)
        ? pl.evidence.primary_questions.filter(Boolean)
        : null;
    const guideQuestions = Array.isArray(pl.guide_questions) ? pl.guide_questions.filter(Boolean) : [];
    return { id, title, trigger, steps, entries, pitfalls, freqTag, freqStats, qids, primaryQids, guideQuestions, raw: pl };
  }

  function renderPlayFreqBadgeHtml(np) {
    if (!np) return "";
    const fs = np.freqStats;
    const tag = np.freqTag || "";
    if (!tag && !fs) return "";
    let tip = "";
    if (fs) {
      const parts = [];
      if (fs.primary_5y != null || fs.primary_10y != null) {
        parts.push(`主考点口径：5年${fs.primary_5y ?? "—"}考 / 10年${fs.primary_10y ?? "—"}考`);
      }
      if (fs.all_5y != null || fs.all_10y != null) {
        parts.push(`全命中口径：5年${fs.all_5y ?? "—"}考 / 10年${fs.all_10y ?? "—"}考`);
      }
      if (parts.length) tip = parts.join(" ｜ ");
    }
    const label = tag || (fs ? `5年${fs.all_5y ?? fs.primary_5y ?? 0}考 · 10年${fs.all_10y ?? fs.primary_10y ?? 0}考` : "");
    const titleAttr = tip ? ` title="${esc(tip)}"` : "";
    const subTag =
      fs && fs.primary_10y != null && fs.all_10y != null && fs.all_10y !== fs.primary_10y
        ? `<span class="playbook-freq-sub" title="${esc(tip)}">主${fs.primary_5y ?? 0}/${fs.primary_10y} · 全${fs.all_5y ?? 0}/${fs.all_10y}</span>`
        : "";
    return `<span class="playbook-freq-badge"${titleAttr}>${esc(label)}</span>${subTag}`;
  }

  function getEffectiveChapterPlaybook(chId) {
    if (!chId) return null;
    if (USER_DATA.cpaPlaybooksCustom && USER_DATA.cpaPlaybooksCustom[chId]) {
      return USER_DATA.cpaPlaybooksCustom[chId];
    }
    return (DATA.cpaPlaybooks && DATA.cpaPlaybooks.chapters && DATA.cpaPlaybooks.chapters[chId]) || null;
  }

  function getEffectivePlaybooksMap() {
    const base = (DATA.cpaPlaybooks && DATA.cpaPlaybooks.chapters) || {};
    const custom = USER_DATA.cpaPlaybooksCustom || {};
    return { ...base, ...custom };
  }

  function resolvePlaysForQuestion(qid) {
    const pbData = DATA.cpaPlaybooks || {};
    const chapters = getEffectivePlaybooksMap();
    const results = [];
    const seenIds = new Set();

    const qRefs = (pbData.question_to_plays && pbData.question_to_plays[qid]) || [];
    for (const ref of qRefs) {
      const chPb = chapters[ref.chapter_id];
      if (!chPb) continue;
      const refPid = ref.play_id || ref.id || "";
      const refTitle = ref.title || ref.name || "";
      for (const stg of chPb.stages || []) {
        for (const pl of stg.plays || []) {
          const np = normalizePlay(pl);
          const matchById = refPid && np.id === refPid;
          const matchByTitle = !refPid && refTitle && np.title === refTitle;
          const matchByEv = !refPid && !refTitle && np.qids.includes(qid);
          if ((matchById || matchByTitle || matchByEv) && !seenIds.has(np.id || np.title)) {
            seenIds.add(np.id || np.title);
            results.push({ chapterId: ref.chapter_id, stageTitle: stg.title || stg.stage_id || "", play: np });
          }
        }
      }
    }
    if (!results.length) {
      for (const [chId, chPb] of Object.entries(chapters)) {
        for (const stg of chPb.stages || []) {
          for (const pl of stg.plays || []) {
            const np = normalizePlay(pl);
            if (np.qids.includes(qid) && !seenIds.has(np.id || np.title)) {
              seenIds.add(np.id || np.title);
              results.push({ chapterId: chId, stageTitle: stg.title || stg.stage_id || "", play: np });
            }
          }
        }
      }
    }
    return results;
  }

  function formatInlineMdLite(str) {
    return esc(str)
      .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
      .replace(/`([^`\n]+)`/g, "<code>$1</code>");
  }

  function stripLeadingWarn(str) {
    return String(str || "").replace(/^\s*⚠️\s*/, "").trim();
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

    const matchedPlays = resolvePlaysForQuestion(q.question_id);
    const guideQs = [];
    for (const item of matchedPlays) {
      for (const gq of item.play.guideQuestions) {
        if (gq && !guideQs.includes(gq)) guideQs.push(gq);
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
    const coordPath =
      formatKpDisplayPath(priKid ? { ...kpInfo, kp_id: priKid } : kpInfo) ||
      [kpInfo.chapter_name || uinfo.name, kpInfo.section_title, kpInfo.kp_title || q.kp_title]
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

  function matchesStatusFilter(status, filterCode) {
    const st = status || "未练习";
    if (filterCode === "all") return true;
    if (filterCode === "focus") return st === "卡壳" || st === "待二刷";
    if (filterCode === "未练习") return st !== "已掌握" && st !== "待二刷" && st !== "卡壳";
    return st === filterCode;
  }

  function snapshotOpenDetailsState(rootEl, cardAttr) {
    const saved = {};
    if (!rootEl) return saved;
    rootEl.querySelectorAll(`.q-card[${cardAttr}]`).forEach((card) => {
      const id = card.getAttribute(cardAttr);
      if (!id) return;
      const openIdxs = [];
      card.querySelectorAll("details").forEach((det, idx) => {
        if (det.open) openIdxs.push(idx);
      });
      if (openIdxs.length) saved[id] = openIdxs;
    });
    return saved;
  }

  function restoreOpenDetailsState(rootEl, cardAttr, saved) {
    if (!rootEl || !saved) return;
    for (const [id, idxs] of Object.entries(saved)) {
      const card = rootEl.querySelector(`.q-card[${cardAttr}="${CSS.escape(id)}"]`);
      if (!card) continue;
      const dets = card.querySelectorAll("details");
      for (const idx of idxs) {
        if (dets[idx]) {
          dets[idx].open = true;
          if (dets[idx].hasAttribute("data-lazy-gallery")) hydrateScanGallery(dets[idx]);
          if (dets[idx].hasAttribute("data-tb-browser") || dets[idx].hasAttribute("data-page-browser")) {
            hydratePageBrowser(dets[idx]);
          }
        }
      }
    }
  }

  function syncVisibleCardStatusDom(itemId, progressMap) {
    const cur = progressMap[itemId] || "未练习";
    document.querySelectorAll(`.status-actions[data-item-id="${CSS.escape(itemId)}"]`).forEach((actEl) => {
      const card = actEl.closest(".q-card");
      if (card) {
        const oldBadge = card.querySelector(".q-header .status-badge");
        if (oldBadge) {
          const tmp = document.createElement("span");
          tmp.innerHTML = statusBadgeHtml(cur);
          if (tmp.firstElementChild) oldBadge.replaceWith(tmp.firstElementChild);
        }
      }
      const wrap = document.createElement("div");
      wrap.innerHTML = buildStatusButtonsHtml(itemId, progressMap);
      if (wrap.firstElementChild) actEl.replaceWith(wrap.firstElementChild);
    });
  }

  function applyStatusUpdatePreserveOpen(opts) {
    const {
      itemId,
      targetStatus,
      progressMap,
      storageKey,
      allItems,
      idKey,
      statusFilter,
      unitLabel,
      rootEl,
      cardAttr,
      onFilterChipClick,
      onRebindStatusBtns,
      rerender,
    } = opts;

    handleStatusClick(itemId, targetStatus, progressMap, storageKey);
    const newStatus = progressMap[itemId] || "未练习";
    const staysVisible = matchesStatusFilter(newStatus, statusFilter);

    if (!staysVisible && rerender) {
      const scrollY = window.scrollY;
      const openSnap = snapshotOpenDetailsState(rootEl, cardAttr);
      rerender();
      restoreOpenDetailsState(rootEl, cardAttr, openSnap);
      window.scrollTo(0, scrollY);
      return;
    }

    // Pure in-place DOM update: zero <details> collapse and zero scroll jump!
    syncVisibleCardStatusDom(itemId, progressMap);
    if (rootEl && allItems) {
      const oldPanel = rootEl.querySelector(".progress-panel");
      if (oldPanel) {
        const tmp = document.createElement("div");
        tmp.innerHTML = buildStatusPanelHtml(allItems, idKey, progressMap, statusFilter, unitLabel);
        if (tmp.firstElementChild) {
          oldPanel.replaceWith(tmp.firstElementChild);
          if (onFilterChipClick) {
            rootEl.querySelectorAll("[data-role='status-filter-chips'] [data-status-code]").forEach((chip) => {
              chip.addEventListener("click", () => onFilterChipClick(chip.getAttribute("data-status-code")));
            });
          }
        }
      }
    }
    if (onRebindStatusBtns) onRebindStatusBtns();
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

  let exampleLayers;
  async function enableExampleCopy(card, image) {
    const ex = DATA.cpaExamples.examples.find(x => x.example_id === card.dataset.exCard);
    if (!ex || !image) return;
    const button = card.querySelector("[data-copy-example]");
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(ex.text);
        button.textContent = "已复制全文";
      } catch {
        const fallback = card.querySelector("[data-copy-fallback]");
        fallback.open = true;
        const range = document.createRange();
        range.selectNodeContents(fallback.querySelector(".readable-text"));
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.textContent = "已选中，请手动复制";
      }
    };
    const layer = await (exampleLayers ??= fetchJsonChecked("./data/cpa_example_layers.json").catch(() => ({})));
    const coords = layer[ex.example_id];
    const fallback = card.querySelector("[data-copy-fallback]");
    try { await image.decode(); } catch { fallback.open = true; return; }
    if (!coords || coords[0] !== image.naturalWidth || coords[1] !== image.naturalHeight || !coords[2].length) {
      fallback.open = true;
      return;
    }
    const [w,h,rows] = coords;
    const wrap = document.createElement("div");
    wrap.style.cssText = "position:relative;width:100%";
    image.replaceWith(wrap);
    image.style.cssText = "width:100%;user-select:none";
    image.draggable = false;
    wrap.append(image);
    const text = Array.from(ex.text);
    const lines = rows.map(([a,b,x,y,width,height]) =>
      `<text x="${x}" y="${y+height*.83}" font-size="${height*.88}" textLength="${width}" lengthAdjust="spacingAndGlyphs">${esc(text.slice(a,b).join(""))}</text>`
    ).join("");
    wrap.insertAdjacentHTML("beforeend", `<svg class="cpa-copy" viewBox="0 0 ${w} ${h}" style="position:absolute;inset:0;width:100%;height:100%;fill:transparent;cursor:text;user-select:text">${lines}</svg>`);
    const zoom = card.querySelector("[data-zoom-example]");
    zoom.hidden = false;
    zoom.onclick = () => openLightbox(image.src, image.alt);
  }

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
    const card = detailsEl.querySelector("[data-ex-card]");
    if (card) enableExampleCopy(card, slot.querySelector("img"));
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

  function syncGkKnowledge(l1, l2, l3) {
    const tmaps = buildGkTaxonomyMaps(STATE.gk.dash.u07InL13);
    let v1 = l1 && l1 !== "ALL" ? l1 : "ALL";
    let v2 = l2 && l2 !== "ALL" ? l2 : "ALL";
    let v3 = l3 && l3 !== "ALL" ? l3 : "ALL";
    if (v3 !== "ALL" && tmaps.l3[v3]) {
      if (v2 === "ALL") v2 = tmaps.l3[v3].l2_id;
      if (v1 === "ALL") v1 = tmaps.l3[v3].l1_id;
    }
    if (v2 !== "ALL" && tmaps.l2[v2] && v1 === "ALL") {
      v1 = tmaps.l2[v2].l1_id;
    }
    STATE.gk.dash.dL1 = v1 === "ALL" ? null : v1;
    STATE.gk.dash.dL2 = v2 === "ALL" ? null : v2;
    STATE.gk.dash.dL3 = v3 === "ALL" ? null : v3;
    STATE.gk.dash.page = 1;

    STATE.gk.prac.l1 = v1;
    STATE.gk.prac.l2 = v2;
    STATE.gk.prac.l3 = v3;
    STATE.gk.prac.expTitle = "";
    STATE.gk.prac.page = 1;
  }

  function syncGkSharedFilters(patch) {
    const d = STATE.gk.dash;
    const p = STATE.gk.prac;
    if (patch.yrMin !== undefined) {
      d.yrMin = patch.yrMin;
      p.yrMin = patch.yrMin;
    }
    if (patch.yrMax !== undefined) {
      d.yrMax = patch.yrMax;
      p.yrMax = patch.yrMax;
    }
    if (patch.series !== undefined) {
      d.series = patch.series.slice();
      p.series = patch.series.slice();
    }
    if (patch.tracks !== undefined) {
      d.tracks = patch.tracks.slice();
      p.tracks = patch.tracks.slice();
    }
    d.page = 1;
    p.page = 1;
  }

  function resetGkGlobalFilters() {
    const d = STATE.gk.dash;
    const p = STATE.gk.prac;
    const defPreset = "默认：全国卷（一二文理）";
    const defSeries = getGkDefaultSeriesForPreset(defPreset);
    d.preset = defPreset;
    d.onlyCurrent = false;
    d.u07InL13 = false;
    d.dL1 = d.dL2 = d.dL3 = null;
    d.yrMin = 2017;
    d.yrMax = 2026;
    d.tracks = ["理科", "文科", "不分文理"];
    d.series = defSeries.slice();
    d.onlyAn = false;
    d.page = 1;

    p.l1 = "ALL";
    p.l2 = "ALL";
    p.l3 = "ALL";
    p.yrMin = 2017;
    p.yrMax = 2026;
    p.tracks = ["理科", "文科", "不分文理"];
    p.series = defSeries.slice();
    p.qtypes = ["单选题", "多选题", "填空题", "解答题"];
    p.tiers = ["S1-直接概念公式", "S2-衍生性质通法", "S3-母题策略拆解"];
    p.provs = [];
    p.onlyAn = false;
    p.statusFilter = "all";
    p.expTitle = "";
    p.page = 1;
  }

  function updateGkGlobalFilterBar() {
    // v3.0: top cross-module sync filter bar removed; underlying cross-module state sync remains intact.
  }

  function renderGaokao() {
    const root = document.getElementById("gk-root");
    const st = STATE.gk;
    const allSeries = sortGkSeries(Array.from(new Set(DATA.gkData.papers.map((p) => p.series))));
    if (!st.dash.series.length) {
      st.dash.series = getGkDefaultSeriesForPreset(st.dash.preset);
    }
    if (!st.prac.series.length) {
      st.prac.series = st.dash.series.slice();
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

    updateGkGlobalFilterBar();
    if (st.tab === "dash") renderGkDash(allSeries);
    else renderGkPrac(allSeries);
  }

  function renderGkDash(allSeries) {
    const body = document.getElementById("gk-tab-body");
    const d = STATE.gk.dash;
    updateGkGlobalFilterBar();
    const tax = DATA.gkTax;
    const meta = DATA.gkData.meta;
    const sortedProvs = (meta.provinces || []).slice().sort((a, b) => String(a).localeCompare(String(b), "zh-CN"));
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
                ${sortedProvs.map((pr) => `<option value="${esc(pr)}" ${d.province === pr ? "selected" : ""}>${esc(pr)}</option>`).join("")}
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
    aggRows.forEach((r) => {
      const hrs = nextLevel === "L1" && tmaps.l1[r.id] ? tmaps.l1[r.id].curriculum_hours : 0;
      r.stdPct = hrs > 0 ? Number(((hrs / totalHrs) * 100).toFixed(1)) : 0;
      r.dev = hrs > 0 ? Number((r.pct - r.stdPct).toFixed(1)) : null;
    });

    if (!d.tableSort) d.tableSort = { col: "pct", dir: "desc" };
    if (nextLevel !== "L1" && (d.tableSort.col === "stdPct" || d.tableSort.col === "dev")) {
      d.tableSort = { col: "pct", dir: "desc" };
    }
    if (nextLevel === "L1" && d.tableSort.col === "pts") {
      d.tableSort = { col: "pct", dir: "desc" };
    }
    const ts = d.tableSort;
    const tableRows = aggRows.slice().sort((a, b) => {
      let cmp = 0;
      if (ts.col === "name") cmp = compareNaturalId(a.id || a.name, b.id || b.name);
      else if (ts.col === "pct") cmp = a.pct - b.pct || a.val - b.val;
      else if (ts.col === "stdPct") cmp = a.stdPct - b.stdPct;
      else if (ts.col === "dev") cmp = (a.dev === null ? -9999 : a.dev) - (b.dev === null ? -9999 : b.dev);
      else if (ts.col === "pts") cmp = a.pts - b.pts;
      else if (ts.col === "qCount") cmp = a.qCount - b.qCount;
      return ts.dir === "asc" ? cmp : -cmp;
    });

    let tableHtml = "";
    if (nextLevel === "L1") {
      tableHtml = `
        <table class="data-table">
          <thead><tr>
            ${renderSortTh("模块（点击行可下钻）", "name", ts, "data-gk-tsort")}
            ${renderSortTh("真题占比%", "pct", ts, "data-gk-tsort", "num-col")}
            ${renderSortTh("课标课时%", "stdPct", ts, "data-gk-tsort", "num-col")}
            ${renderSortTh("偏差", "dev", ts, "data-gk-tsort", "num-col")}
            ${renderSortTh("题数", "qCount", ts, "data-gk-tsort", "num-col")}
          </tr></thead>
          <tbody>
            ${tableRows
              .map((r) => {
                const devHtml =
                  r.dev === null
                    ? "—"
                    : `<span class="${r.dev >= 0 ? "dev-pos" : "dev-neg"}">${r.dev > 0 ? "+" : ""}${r.dev}</span>`;
                return `<tr class="clickable-row" data-drill-id="${esc(r.id)}">
                  <td>${esc(r.name)}</td>
                  <td class="num-col">${r.pct.toFixed(1)}%</td>
                  <td class="num-col">${r.stdPct.toFixed(1)}%</td>
                  <td class="num-col">${devHtml}</td>
                  <td class="num-col">${r.qCount}</td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
        <div class="q-meta">注：直接点击左侧环形图扇区或上方表格行即可下钻，点击表头可排序；「课标课时%」依据 2025 修订版新课标第 5/7 章。</div>
      `;
    } else {
      tableHtml = `
        <table class="data-table">
          <thead><tr>
            ${renderSortTh("子分类（点击行可下钻/锁定）", "name", ts, "data-gk-tsort")}
            ${renderSortTh("占比%", "pct", ts, "data-gk-tsort", "num-col")}
            ${renderSortTh("总分值", "pts", ts, "data-gk-tsort", "num-col")}
            ${renderSortTh("题数", "qCount", ts, "data-gk-tsort", "num-col")}
          </tr></thead>
          <tbody>
            ${tableRows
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
          syncGkKnowledge(clickedId, "ALL", "ALL");
          renderGkDash(allSeries);
        } else if (nextLevel === "L2" && clickedId !== d.dL2) {
          syncGkKnowledge(d.dL1, clickedId, "ALL");
          renderGkDash(allSeries);
        } else if (nextLevel === "L3" && clickedId !== d.dL3) {
          syncGkKnowledge(d.dL1, d.dL2, clickedId);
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
        syncGkSharedFilters({ series: getGkDefaultSeriesForPreset(d.preset) });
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
        syncGkSharedFilters({ tracks: Array.from(set) });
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
        const mn = Number(yrMinEl.value);
        const mx = mn > d.yrMax ? mn : d.yrMax;
        syncGkSharedFilters({ yrMin: mn, yrMax: mx });
        rerender();
      });
      yrMaxEl.addEventListener("change", () => {
        const mx = Number(yrMaxEl.value);
        const mn = mx < d.yrMin ? mx : d.yrMin;
        syncGkSharedFilters({ yrMin: mn, yrMax: mx });
        rerender();
      });
    }
    document.querySelectorAll("[data-gk-d-series]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-gk-d-series");
        const set = new Set(d.series);
        if (set.has(val)) set.delete(val);
        else set.add(val);
        syncGkSharedFilters({ series: Array.from(set) });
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
        if (lvl === 0) syncGkKnowledge("ALL", "ALL", "ALL");
        else if (lvl === 1) syncGkKnowledge(d.dL1, "ALL", "ALL");
        else if (lvl === 2) syncGkKnowledge(d.dL1, d.dL2, "ALL");
        rerender();
      });
    });
    const backBtn = document.getElementById("gk-back-btn");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        if (d.dL3) syncGkKnowledge(d.dL1, d.dL2, "ALL");
        else if (d.dL2) syncGkKnowledge(d.dL1, "ALL", "ALL");
        else syncGkKnowledge("ALL", "ALL", "ALL");
        rerender();
      });
    }
    const resetBtn = document.getElementById("gk-reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        syncGkKnowledge("ALL", "ALL", "ALL");
        rerender();
      });
    }
    document.querySelectorAll("[data-gk-ckind]").forEach((btn) => {
      btn.addEventListener("click", () => {
        d.chartKind = btn.getAttribute("data-gk-ckind");
        rerender();
      });
    });
    document.querySelectorAll("[data-gk-tsort]").forEach((th) => {
      th.addEventListener("click", () => {
        const col = th.getAttribute("data-gk-tsort");
        if (!d.tableSort) d.tableSort = { col: "pct", dir: "desc" };
        toggleTableSort(d.tableSort, col, col === "name" ? "asc" : "desc");
        rerender();
      });
    });
    document.querySelectorAll("[data-drill-id]").forEach((tr) => {
      tr.addEventListener("click", () => {
        const cid = tr.getAttribute("data-drill-id");
        if (nextLevel === "L1") {
          syncGkKnowledge(cid, "ALL", "ALL");
        } else if (nextLevel === "L2") {
          syncGkKnowledge(d.dL1, cid, "ALL");
        } else if (nextLevel === "L3") {
          syncGkKnowledge(d.dL1, d.dL2, d.dL3 === cid ? "ALL" : cid);
        }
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
    updateGkGlobalFilterBar();
    const tax = DATA.gkTax;
    const meta = DATA.gkData.meta;
    const tmaps = buildGkTaxonomyMaps(STATE.gk.dash.u07InL13);
    const dfBase = enrichGkQuestions(tmaps, STATE.gk.dash.u07InL13);
    const l1Sorted = (tax.l1_themes || []).slice().sort((a, b) => compareNaturalId(a.id, b.id));
    const sortedProvs = (meta.provinces || []).slice().sort((a, b) => String(a).localeCompare(String(b), "zh-CN"));

    const allL2List = Object.values(tmaps.l2);
    const l2Candidates = (p.l1 === "ALL" ? allL2List : allL2List.filter((u) => u.l1_id === p.l1))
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
                ${l1Sorted.map((x) => `<option value="${esc(x.id)}" ${p.l1 === x.id ? "selected" : ""}>${esc(x.id)} ${esc(x.name)}</option>`).join("")}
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
              <span class="field-label">模式</span>
              <div class="chip-group">
                <button type="button" class="chip ${p.mode === "stu" ? "active" : ""}" data-gk-pmode="stu">🧑‍🎓 刷题模式</button>
                <button type="button" class="chip ${p.mode === "coach" ? "active" : ""}" data-gk-pmode="coach">🧑‍🏫 教师/组卷模式</button>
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
                ${sortedProvs.map((pr) => `<option value="${esc(pr)}">${esc(pr)}</option>`).join("")}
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
            <button type="button" class="btn btn-sm btn-ghost" id="gk-p-reset-filters" style="margin-left:auto;">↺ 重置筛选</button>
          </div>
        </div>
      </details>
    `;

    if (sortedAll.length === 0) {
      html += `<div class="empty-state">当前条件下没有匹配的题目。</div>`;
      body.innerHTML = html;
      bindGkPracEvents(allSeries, [], [], 1, defaultExpTitle);
      return;
    }

    html += buildStatusPanelHtml(sortedAll, "question_id", PROGRESS.gk, p.statusFilter, "题");

    if (totalCnt === 0) {
      html += `<div class="empty-state">当前作答状态筛选下暂无题目，请切换上方状态标签或先练习标记。</div>`;
      body.innerHTML = html;
      bindGkPracEvents(allSeries, sortedAll, filtered, pTotal, defaultExpTitle);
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
          ${buildPagerHtml(p.page, pTotal, totalCnt, "题")}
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
          <div class="q-card" data-gk-qid="${esc(q.question_id)}">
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
    bindGkPracEvents(allSeries, sortedAll, filtered, pTotal, defaultExpTitle);
  }

  function bindGkPracEvents(allSeries, sortedAll, filtered, pTotal, defaultExpTitle) {
    const p = STATE.gk.prac;
    const rerender = () => renderGkPrac(allSeries);

    document.getElementById("gk-p-reset-filters")?.addEventListener("click", () => {
      resetGkGlobalFilters();
      rerender();
      showToast("↺ 已重置筛选条件");
    });

    const bindVal = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", () => fn(el));
    };

    bindVal("gk-p-l1", (el) => {
      syncGkKnowledge(el.value, "ALL", "ALL");
      rerender();
    });
    bindVal("gk-p-l2", (el) => {
      syncGkKnowledge(p.l1, el.value, "ALL");
      rerender();
    });
    bindVal("gk-p-l3", (el) => {
      syncGkKnowledge(p.l1, p.l2, el.value);
      rerender();
    });

    document.querySelectorAll("[data-gk-pmode]").forEach((b) =>
      b.addEventListener("click", () => {
        p.mode = b.getAttribute("data-gk-pmode");
        rerender();
      })
    );
    bindVal("gk-p-yrmin", (el) => {
      const mn = Number(el.value);
      const mx = mn > p.yrMax ? mn : p.yrMax;
      syncGkSharedFilters({ yrMin: mn, yrMax: mx });
      rerender();
    });
    bindVal("gk-p-yrmax", (el) => {
      const mx = Number(el.value);
      const mn = mx < p.yrMin ? mx : p.yrMin;
      syncGkSharedFilters({ yrMin: mn, yrMax: mx });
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
        syncGkSharedFilters({ tracks: toggleArr(p.tracks, b.getAttribute("data-gk-ptr")) });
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
        syncGkSharedFilters({ series: toggleArr(p.series, b.getAttribute("data-gk-pseries")) });
        rerender();
      })
    );

    const allBtn = document.getElementById("gk-p-series-all");
    if (allBtn)
      allBtn.addEventListener("click", (e) => {
        e.preventDefault();
        syncGkSharedFilters({ series: allSeries.slice() });
        rerender();
      });
    const natBtn = document.getElementById("gk-p-series-nat");
    if (natBtn)
      natBtn.addEventListener("click", (e) => {
        e.preventDefault();
        syncGkSharedFilters({ series: getGkDefaultSeriesForPreset("全部教育部全国卷（含甲/3卷）") });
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

    const bindGkStatusBtns = () => {
      const bodyEl = document.getElementById("gk-tab-body");
      document.querySelectorAll("#gk-tab-body .status-actions [data-set-status]").forEach((b) => {
        if (b.dataset.gkBound === "1") return;
        b.dataset.gkBound = "1";
        b.addEventListener("click", () => {
          const itemId = b.closest(".status-actions").getAttribute("data-item-id");
          applyStatusUpdatePreserveOpen({
            itemId,
            targetStatus: b.getAttribute("data-set-status"),
            progressMap: PROGRESS.gk,
            storageKey: STORAGE_KEYS.gk,
            allItems: sortedAll,
            idKey: "question_id",
            statusFilter: p.statusFilter,
            unitLabel: "题",
            rootEl: bodyEl,
            cardAttr: "data-gk-qid",
            onFilterChipClick: (code) => {
              p.statusFilter = code;
              p.page = 1;
              rerender();
            },
            onRebindStatusBtns: bindGkStatusBtns,
            rerender,
          });
        });
      });
    };
    bindGkStatusBtns();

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
      let kpIds = Array.isArray(q.kp_ids) ? q.kp_ids.slice() : q.primary_kp_id ? [q.primary_kp_id] : [];
      let primaryKpId = q.primary_kp_id || kpIds[0] || "";
      let chapterId = q.chapter_id || l2Id;
      let sectionId = q.section_id || "";
      let sectionTitle = q.section_title || "";
      let primaryKpTitle = q.primary_kp_title || "";
      if (ov && Array.isArray(ov.kp_ids) && ov.kp_ids.length) {
        kpIds = ov.kp_ids.slice();
        primaryKpId = ov.kp_ids[0];
        const t = treeKps[primaryKpId];
        if (t && t.chapter_id) {
          l2Id = t.chapter_id;
          chapterId = t.chapter_id;
        }
        if (t && t.section_id) sectionId = t.section_id;
        if (t && t.section_title) sectionTitle = t.section_title;
        if (t && (t.title || t.kp_title)) primaryKpTitle = t.title || t.kp_title;
      } else if (primaryKpId && treeKps[primaryKpId]) {
        const t = treeKps[primaryKpId];
        if (!chapterId && t.chapter_id) chapterId = t.chapter_id;
        if (!sectionId && t.section_id) sectionId = t.section_id;
        if (!sectionTitle && t.section_title) sectionTitle = t.section_title;
        if (!primaryKpTitle && (t.title || t.kp_title)) primaryKpTitle = t.title || t.kp_title;
      }
      const l2Info = tmaps.l2[l2Id] || { name: l2Id, l1_id: q.l1_id };
      const l1Id = l2Info.l1_id || q.l1_id;
      const l1Info = tmaps.l1[l1Id] || { name: l1Id };
      const l3Info = tmaps.l3[l3Id] || { name: l3Id, ability_level: q.ability_level || "3级-综合实务" };
      return Object.assign({}, q, {
        l1_id: l1Id,
        l2_id: l2Id,
        l3_id: l3Id,
        chapter_id: chapterId,
        section_id: sectionId,
        section_title: sectionTitle,
        primary_kp_title: primaryKpTitle,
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

  function hasCpaTextbookTree() {
    return Boolean(DATA.cpaTree && Array.isArray(DATA.cpaTree.chapters) && DATA.cpaTree.chapters.length);
  }

  function getCpaTreeChaptersSorted() {
    if (!hasCpaTextbookTree()) return [];
    return DATA.cpaTree.chapters
      .slice()
      .sort(
        (a, b) =>
          (Number(a.chapter_no) || parseChapterNum(a.chapter_id, a.title)) -
            (Number(b.chapter_no) || parseChapterNum(b.chapter_id, b.title)) ||
          compareNaturalId(a.chapter_id, b.chapter_id)
      );
  }

  function matchesCpaTreeFilter(q, ch, sec, kp, includeCross) {
    const treeKps = (DATA.cpaTree && DATA.cpaTree.kps_by_id) || {};
    const priKp = q.primary_kp_id || "";
    const allKps = Array.isArray(q.kp_ids) ? q.kp_ids : priKp ? [priKp] : [];
    const priSec = q.section_id || (priKp && treeKps[priKp] ? treeKps[priKp].section_id : "") || "";
    const priCh = q.chapter_id || q.l2_id || (priKp && treeKps[priKp] ? treeKps[priKp].chapter_id : "") || "";

    if (kp && kp !== "ALL") {
      if (!includeCross) return priKp === kp;
      return priKp === kp || allKps.includes(kp);
    }
    if (sec && sec !== "ALL") {
      if (!includeCross) return priSec === sec;
      if (priSec === sec) return true;
      return allKps.some((kid) => treeKps[kid] && treeKps[kid].section_id === sec);
    }
    if (ch && ch !== "ALL") {
      if (!includeCross) return priCh === ch;
      if (priCh === ch) return true;
      if ((q.cross_chapters || []).includes(ch)) return true;
      return allKps.some((kid) => treeKps[kid] && treeKps[kid].chapter_id === ch);
    }
    return true;
  }

  function explodeCpaForFreq(dfF, tmaps) {
    const treeKps = (DATA.cpaTree && DATA.cpaTree.kps_by_id) || {};
    const out = [];
    for (const q of dfF) {
      const rawKps = Array.isArray(q.kp_ids) && q.kp_ids.length ? q.kp_ids : q.primary_kp_id ? [q.primary_kp_id] : [];
      const uniqKps = [];
      const seen = new Set();
      for (const k of rawKps) {
        if (k && !seen.has(k)) {
          seen.add(k);
          uniqKps.push(k);
        }
      }
      const priKid = q.primary_kp_id || uniqKps[0] || "";
      if (!uniqKps.length) {
        out.push(
          Object.assign({}, q, {
            _hit_kp_id: priKid || q.l3_id || "",
            _hit_kp_name: formatKpDisplayPath(priKid) || q.l3_name || q.l3_id || "",
            _hit_role: "主考点",
          })
        );
        continue;
      }
      for (const kid of uniqKps) {
        const kpInfo = treeKps[kid] || {};
        const chId = kpInfo.chapter_id || q.l2_id;
        const l2Info = tmaps.l2[chId] || { name: chId, l1_id: q.l1_id };
        const l1Id = l2Info.l1_id || kpInfo.block_id || q.l1_id;
        const l1Info = tmaps.l1[l1Id] || { name: l1Id };
        const isPri = kid === priKid;
        out.push(
          Object.assign({}, q, {
            l1_id: l1Id,
            l1_name: l1Info.name,
            l2_id: chId,
            l2_name: `${chId} ${l2Info.name}`,
            l2_short: l2Info.name,
            l3_id: kid,
            l3_name: kpInfo.title || kpInfo.kp_title || formatKpDisplayPath(kid) || kid,
            _hit_kp_id: kid,
            _hit_kp_name: formatKpDisplayPath(kpInfo.kp_id ? kpInfo : kid) || kid,
            _hit_role: isPri ? "主考点" : "综合/跨章联动",
          })
        );
      }
    }
    return out;
  }

  const CPA_STANDARDS_FILTER_OPTIONS = [
    { key: "all", label: "全部口径" },
    { key: "compliant", label: "仅看符合现行准则" },
    { key: "non_compliant", label: "仅看与现行准则不符" },
  ];

  function getCpaYearBounds() {
    const qs = (DATA.cpaData && DATA.cpaData.questions) || [];
    const yrSet = new Set();
    for (const q of qs) {
      const y = Number(q.year);
      if (Number.isFinite(y) && y > 2000) yrSet.add(y);
    }
    if (!yrSet.size) {
      return { minYear: 2019, maxYear: 2024, years: [2019, 2020, 2021, 2022, 2023, 2024] };
    }
    const sorted = Array.from(yrSet).sort((a, b) => a - b);
    const minYear = sorted[0];
    const maxYear = sorted[sorted.length - 1];
    const years = [];
    for (let y = minYear; y <= maxYear; y++) years.push(y);
    return { minYear, maxYear, years };
  }

  function getCpaScopePresetOptions() {
    const { minYear, maxYear } = getCpaYearBounds();
    return [
      { key: "recent6", label: "近6年（2019–2024 · 默认）" },
      { key: "all", label: `全部已入库（${minYear}–${maxYear}）` },
      { key: "official5", label: "仅官方核心5套（2019–2023）" },
      { key: "legacy", label: "早期老真题（2013–2018）" },
    ];
  }

  function resolveCpaScopeRange(scopeKey) {
    const { minYear, maxYear } = getCpaYearBounds();
    if (scopeKey === "all") {
      return { scope: "all", yrMin: minYear, yrMax: maxYear };
    }
    if (scopeKey === "official5") {
      return { scope: "official5", yrMin: 2019, yrMax: Math.min(maxYear, 2023) };
    }
    if (scopeKey === "legacy") {
      return { scope: "legacy", yrMin: Math.min(minYear, 2013), yrMax: 2018 };
    }
    const rMin = Math.max(minYear, 2019);
    const rMax = Math.min(maxYear, 2024);
    return {
      scope: "recent6",
      yrMin: rMin <= rMax ? rMin : minYear,
      yrMax: rMin <= rMax ? rMax : maxYear,
    };
  }

  function matchesCpaScopeAndStandards(q, scope, yrMin, yrMax, standardsFilter) {
    if (q.year < yrMin || q.year > yrMax) return false;
    if (scope === "official5" && q.is_official_core === false) return false;
    if (standardsFilter === "compliant" && q.compliant_current === false) return false;
    if (standardsFilter === "non_compliant" && q.compliant_current !== false) return false;
    return true;
  }

  function resolveCpaStandardsStatus(q) {
    if (!q) return "current";
    if (q.standards_status) return String(q.standards_status);
    const adapted = Boolean(q.adapted_2020);
    const nonCompliant = q.compliant_current === false;
    if (adapted && nonCompliant) return "adapted_2020_non_compliant";
    if (nonCompliant) return "non_compliant";
    if (adapted) return "adapted_2020_compliant";
    return "current";
  }

  function renderCpaBatchBadgeHtml(q) {
    if (!q) return "";
    if (q.is_official_core !== false) {
      return `<span class="cpa-batch-badge cpa-batch-official">官方底本</span>`;
    }
    const lbl = q.set_label || q.source_label || "增补真题";
    return `<span class="cpa-batch-badge cpa-batch-supp">${esc(lbl)}</span>`;
  }

  function renderCpaStandardsBannerHtml(q) {
    const st = resolveCpaStandardsStatus(q);
    if (st === "current") return "";
    const note = String((q && q.standards_note) || "").trim();
    if (st === "adapted_2020_compliant") {
      return `<div class="cpa-std-strip"><span class="cpa-std-pill cpa-std-pill-info">ℹ️ 已按2020年准则适配，符合现行准则。</span></div>`;
    }
    if (st === "non_compliant") {
      return `<div class="cpa-std-banner cpa-std-warn"><span class="cpa-std-pill cpa-std-pill-warn">⚠️ 与现行准则不符${note ? "：" : ""}</span>${note ? `<span class="cpa-std-note">${esc(note)}</span>` : ""}</div>`;
    }
    if (st === "adapted_2020_non_compliant") {
      return `<div class="cpa-std-banner cpa-std-warn"><div class="cpa-std-badges"><span class="cpa-std-pill cpa-std-pill-info">ℹ️ 曾按2020年准则适配</span><span class="cpa-std-pill cpa-std-pill-warn">⚠️ 与现行准则不符${note ? "：" : ""}</span></div>${note ? `<span class="cpa-std-note">${esc(note)}</span>` : ""}</div>`;
    }
    return "";
  }

  function formatCpaTitle(q, includeTags) {
    const isMultiSub = Boolean(q.is_sub_question) && Number(q.sub_total) !== 1;
    const subTag = isMultiSub ? `·第（${q.sub_no}）问` : "";
    const ptsTag =
      `${fmtNum(q.points, 1)}分` +
      (isMultiSub && q.parent_points ? ` / 母题${fmtNum(q.parent_points, 1)}分` : "");
    const rawSet = q.is_official_core === false && q.set_label ? String(q.set_label).trim() : "";
    const yearTag = rawSet
      ? rawSet.startsWith(`${q.year}年`)
        ? rawSet.replaceAll("(", "（").replaceAll(")", "）")
        : `${q.year}年（${rawSet}）`
      : `${q.year}年`;
    const base = `${yearTag} ${q.qtype}第${q.sec_qno}题${subTag}（${ptsTag}）`;
    if (includeTags) {
      const kps = Array.isArray(q.knowledge_points) ? q.knowledge_points : [];
      const priKp =
        (q.primary_kp_id && kps.find((k) => k.kp_id === q.primary_kp_id)) ||
        kps[0] ||
        (q.primary_kp_id ? { kp_id: q.primary_kp_id } : null);
      const kpLabel = priKp ? formatKpDisplayPath(priKp) : "";
      const tagTxt = kpLabel || `${q.l2_short || q.l2_id} → ${q.l3_name || q.l3_id}`;
      return `${base} ｜ [${tagTxt}]`;
    }
    return base;
  }

  function _stripChPrefix(chId, chName) {
    let name = String(chName || "").trim();
    if (!name) return "";
    if (chId) {
      const reId = new RegExp(`^${chId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`);
      name = name.replace(reId, "").trim();
    }
    name = name.replace(/^第[零〇一二两三四五六七八九十百\d]+章\s*/, "").trim();
    return name;
  }

  function formatKpDisplayPath(kp) {
    if (!kp) return "";
    const treeKps = (DATA.cpaTree && DATA.cpaTree.kps_by_id) || {};
    const kid = typeof kp === "string" ? kp : kp.kp_id || "";
    const t = (kid && treeKps[kid]) || {};
    const obj = typeof kp === "string" ? t : kp;

    const chId = String(obj.chapter_id || t.chapter_id || "").trim();
    const rawChName = obj.chapter_name || t.chapter_name || "";
    const taxChName =
      !rawChName && chId && DATA.cpaTax && Array.isArray(DATA.cpaTax.l2_units)
        ? (DATA.cpaTax.l2_units.find((u) => u.id === chId) || {}).name || ""
        : "";
    const chTitle = _stripChPrefix(chId, rawChName || taxChName);
    const chPart = chId ? (chTitle ? `${chId} ${chTitle}` : chId) : chTitle;

    const secPart = String(obj.section_title || t.section_title || "").trim();
    const kpTitle = String(obj.kp_title || obj.title || t.title || t.kp_title || "").trim();

    if (chPart && secPart && kpTitle) {
      return `${chPart} › ${secPart} › ${kpTitle}`;
    }
    if (chPart && kpTitle) {
      return `${chPart} › ${kpTitle}`;
    }

    const rawPath = String(obj.short_path || obj.full_path || t.full_path || t.short_path || "").trim();
    if (rawPath) {
      if (chPart && /^CH\d+\s+第[零〇一二两三四五六七八九十百\d]+节\s*›/.test(rawPath)) {
        const parts = rawPath.split(/\s*›\s*/);
        const tail = parts.slice(1).join(" › ");
        return [chPart, secPart || parts[0].replace(/^CH\d+\s+/, ""), tail].filter(Boolean).join(" › ");
      }
      return rawPath;
    }
    return kid || "";
  }

  function getEffectiveCpaKps(q) {
    const ov = USER_DATA.cpaKpOverrides[q.question_id];
    const treeKps = (DATA.cpaTree && DATA.cpaTree.kps_by_id) || {};
    if (ov && Array.isArray(ov.kp_ids) && ov.kp_ids.length) {
      return ov.kp_ids.map((id, idx) => {
        const base = (q.knowledge_points || []).find((k) => k.kp_id === id);
        if (base) {
          return {
            ...base,
            role: idx === 0 ? "主考点" : "综合考点",
            short_path: formatKpDisplayPath(base),
          };
        }
        const t = treeKps[id] || {};
        return {
          kp_id: id,
          role: idx === 0 ? "主考点" : "综合考点",
          chapter_id: t.chapter_id || q.chapter_id,
          chapter_name: t.chapter_name || q.chapter_name,
          section_id: t.section_id || "",
          section_title: t.section_title || "",
          kp_title: t.title || t.kp_title || id,
          short_path: formatKpDisplayPath({ ...t, kp_id: id }),
          textbook_exact_pages: t.textbook_pages || (t.start_page ? [t.start_page, t.end_page || t.start_page] : q.textbook_exact_pages || []),
          textbook_excerpts: [],
          similar_questions: q.similar_questions || [],
        };
      });
    }
    if (Array.isArray(q.knowledge_points) && q.knowledge_points.length) {
      return q.knowledge_points.map((kp) => ({
        ...kp,
        short_path: formatKpDisplayPath(kp),
      }));
    }
    const fallbackKp = {
      kp_id: q.primary_kp_id || q.l3_id || "",
      role: "主考点",
      chapter_id: q.chapter_id || q.l2_id || "",
      chapter_name: q.chapter_name || "",
      section_title: q.section_title || "",
      kp_title: q.primary_kp_title || "",
      short_path: q.primary_kp_path || `${q.chapter_id} › ${q.l3_id}`,
      textbook_exact_pages: q.textbook_exact_pages || [],
      textbook_excerpts: q.textbook_excerpts || [],
      similar_questions: q.similar_questions || [],
    };
    fallbackKp.short_path = formatKpDisplayPath(fallbackKp);
    return [fallbackKp];
  }

  let _cpaQIndexCache = { srcRef: null, map: {} };
  function getCpaRawQuestionMap() {
    const src = (DATA.cpaData && DATA.cpaData.questions) || [];
    if (_cpaQIndexCache.srcRef === src) return _cpaQIndexCache.map;
    const m = {};
    for (const q of src) m[q.question_id] = q;
    _cpaQIndexCache = { srcRef: src, map: m };
    return m;
  }

  function resolveSimRole(s, activeKp, qMap) {
    if (s && s.role) {
      return String(s.role).includes("主") ? "primary" : "cross";
    }
    const targetQ = qMap && s && s.qid ? qMap[s.qid] : null;
    if (targetQ && activeKp && activeKp.kp_id && targetQ.primary_kp_id) {
      return targetQ.primary_kp_id === activeKp.kp_id ? "primary" : "cross";
    }
    return "unknown";
  }

  function filterSimListForMode(simList, activeKp, includeCross) {
    const list = Array.isArray(simList) ? simList : [];
    const qMap = getCpaRawQuestionMap();
    const annotated = list.map((s) => ({ item: s, role: resolveSimRole(s, activeKp, qMap) }));
    const priOnly = annotated.filter((x) => x.role === "primary" || x.role === "unknown");
    const shown = includeCross ? annotated : priOnly;
    return { annotated, priOnly, shown };
  }

  function buildSimilarListHtml(simList, activeKp = null, includeCross = false, qid = "") {
    const allList = Array.isArray(simList) ? simList : [];
    if (!allList.length) {
      return `<div class="q-meta">当前知识点暂无关联的相似真题。</div>`;
    }
    const { annotated, priOnly, shown } = filterSimListForMode(allList, activeKp, includeCross);
    const hasToggle = Boolean(qid) && annotated.length > 0;
    const toggleHtml = hasToggle
      ? `
        <div class="chip-group" style="margin-bottom:8px;">
          <button type="button" class="chip chip-sm ${!includeCross ? "active" : ""}" data-sim-cross-qid="${esc(qid)}" data-sim-cross="0">🎯 只看主考点（${priOnly.length}）</button>
          <button type="button" class="chip chip-sm ${includeCross ? "active" : ""}" data-sim-cross-qid="${esc(qid)}" data-sim-cross="1">🔗 含综合与跨章联动（${annotated.length}）</button>
        </div>
      `
      : "";
    if (!shown.length) {
      return `
        ${toggleHtml}
        <div class="q-meta">
          当前知识点暂无「主考点」直接命中的相似真题。
          ${hasToggle ? `<button type="button" class="btn btn-sm btn-ghost" data-sim-cross-qid="${esc(qid)}" data-sim-cross="1" style="margin-left:6px;">切换含综合与跨章联动（${annotated.length}题）</button>` : ""}
        </div>
      `;
    }
    const rowsHtml = shown
      .map(({ item: s, role }) => {
        const isExplicit = s.source === "真题详解提及";
        const badgeCls = isExplicit ? "sim-badge sim-badge-explicit" : "sim-badge sim-badge-freq";
        const roleBadge =
          role === "primary"
            ? `<span class="sim-role-badge sim-role-pri">主考点</span>`
            : role === "cross"
              ? `<span class="sim-role-badge sim-role-cross">综合联动</span>`
              : "";
        const lbl = s.label || s.qid;
        return `
          <div class="sim-list-row">
            <div class="sim-list-info">
              <div class="sim-list-top">
                <strong>${esc(lbl)}</strong>
                ${roleBadge}
                ${s.source ? `<span class="${badgeCls}">${esc(s.source)}</span>` : ""}
              </div>
              ${s.reason ? `<span class="sim-reason">${esc(s.reason)}</span>` : ""}
            </div>
            <button type="button" class="btn btn-sm btn-ghost" data-jump-qids="${esc(s.qid)}" data-jump-title="${esc(lbl)}">直达此题 →</button>
          </div>
        `;
      })
      .join("");
    return `${toggleHtml}${rowsHtml}`;
  }

  function formatKpOptionLabel(k) {
    return formatKpDisplayPath(k);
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
    const anImgs = (q.analysis_imgs || []).filter(Boolean);
    const anRange = anPages.length
      ? anPages.length > 1
        ? `p.${anPages[0]}–${anPages[anPages.length - 1]}`
        : `p.${anPages[0]}`
      : "—";
    const startP = u.textbook_start_page || 1;
    const endP = u.textbook_end_page || startP;

    let parentBlock = "";
    if (q.is_sub_question && Number(q.sub_total) !== 1 && q.parent_question_id && parentMap[q.parent_question_id]) {
      const pq = parentMap[q.parent_question_id];
      parentBlock = `
        <details class="inner-fold" style="margin-bottom:8px;">
          <summary>📄 查看所属完整大题全部背景与资料（${pq.year}年 ${esc(pq.qtype)}第${pq.sec_qno}题 · 共${fmtNum(pq.points, 1)}分）</summary>
          <div class="inner-fold-body">
            ${renderAnnotatableCpaStemHtml(pq.question_id, pq.stem, pq.qtype || "")}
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
    const simIncludeCross = Boolean(STATE.cpa.simCrossByQid && STATE.cpa.simCrossByQid[q.question_id]);
    const simCounts = filterSimListForMode(simList, activeKp, simIncludeCross);
    const simSumLabel = !simIncludeCross && simCounts.annotated.length > simCounts.shown.length
      ? `${simCounts.shown.length}/${simCounts.annotated.length}题`
      : `${simCounts.shown.length}题`;

    let kpSelectorHtml = `
      <div class="cpa-kp-bar">
        <strong>🎯 关联知识点（${kps.length}项）</strong>
        <select class="cpa-kp-select" data-kp-select="${esc(q.question_id)}">
          ${kps
            .map(
              (kp, idx) =>
                `<option value="${idx}">[${esc(kp.role || (idx === 0 ? "主考点" : "综合考点"))}] ${esc(formatKpDisplayPath(kp))}</option>`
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
      : "";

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
        <summary data-kp-sim-summary="${esc(q.question_id)}">🔗 相似真题跳转（${simSumLabel}）</summary>
        <div class="inner-fold-body" data-kp-sim-list="${esc(q.question_id)}">
          ${buildSimilarListHtml(simList, activeKp, simIncludeCross, q.question_id)}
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
    const resolvedPlays = resolvePlaysForQuestion(q.question_id);
    if (resolvedPlays.length) {
      const cardsHtml = resolvedPlays
        .map(({ chapterId, play: np }) => {
          const titleTxt = np.id ? `${np.id} ${np.title}` : np.title;
          const stepsHtml = np.steps.length
            ? `<ol class="playbook-steps">${np.steps.map((st) => `<li>${formatInlineMdLite(st)}</li>`).join("")}</ol>`
            : "";
          const entriesHtml = np.entries
            .map((e) => {
              const lines = (e.lines || []).map((ln) => ({
                side: ln.side || "借",
                account: ln.account || "",
                basis: ln.basis || "",
              }));
              return `<div style="margin-top:6px;"><div class="muted" style="font-size:12px;">${esc(e.label || "")}</div>${entryLinesToCardHtml(lines, false)}</div>`;
            })
            .join("");
          const pitfallsHtml = np.pitfalls.length
            ? `<ul class="playbook-traps">${np.pitfalls.map((tr) => `<li>⚠️ ${formatInlineMdLite(stripLeadingWarn(tr))}</li>`).join("")}</ul>`
            : "";
          return `
            <div class="playbook-play-card">
              <div class="playbook-play-head">
                <strong>${esc(titleTxt)}</strong>
                ${renderPlayFreqBadgeHtml(np)}
                <button type="button" class="btn btn-sm btn-ghost" data-jump-notes-ch="${esc(chapterId)}">📝 去笔记区看本章套路</button>
              </div>
              ${np.trigger ? `<div style="font-size:12.5px;color:#475569;margin-bottom:4px;"><strong>触发条件：</strong>${formatInlineMdLite(np.trigger)}</div>` : ""}
              ${stepsHtml}
              ${entriesHtml}
              ${pitfallsHtml}
            </div>`;
        })
        .filter(Boolean)
        .join("");
      if (cardsHtml) {
        playsBlock = `
          <details class="inner-fold" style="margin-top:8px;">
            <summary>🧭 本题对应实战套路卡（${resolvedPlays.length}条）</summary>
            <div class="inner-fold-body">${cardsHtml}</div>
          </details>`;
      }
    }

    return `
      ${parentBlock}
      ${kpSelectorHtml}
      <div class="${anImgs.length ? "cpa-grid-2x2" : "cpa-grid-3"}">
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

  function syncCpaKnowledge(l1, l2, l3, source = "") {
    if (!DATA.cpaTax) return;
    const tmaps = buildCpaMaps();
    let v1 = l1 && l1 !== "ALL" ? l1 : "ALL";
    let v2 = l2 && l2 !== "ALL" ? l2 : "ALL";
    let v3 = l3 && l3 !== "ALL" ? l3 : "ALL";
    if (v3 !== "ALL" && tmaps.l3[v3]) {
      if (v2 === "ALL") v2 = tmaps.l3[v3].l2_id;
      if (v1 === "ALL") v1 = tmaps.l3[v3].l1_id;
    }
    if (v2 !== "ALL" && tmaps.l2[v2] && v1 === "ALL") {
      v1 = tmaps.l2[v2].l1_id;
    }
    STATE.cpa.dash.dL1 = v1 === "ALL" ? null : v1;
    STATE.cpa.dash.dL2 = v2 === "ALL" ? null : v2;
    STATE.cpa.dash.dL3 = v3 === "ALL" ? null : v3;
    STATE.cpa.dash.page = 1;

    STATE.cpa.prac.l1 = v1;
    STATE.cpa.prac.l2 = v2;
    STATE.cpa.prac.l3 = v3;
    if (source !== "prac-tree") {
      const treeKps = (DATA.cpaTree && DATA.cpaTree.kps_by_id) || {};
      if (v3 !== "ALL" && treeKps[v3]) {
        STATE.cpa.prac.ch = treeKps[v3].chapter_id || v2;
        STATE.cpa.prac.sec = treeKps[v3].section_id || "ALL";
        STATE.cpa.prac.kp = v3;
      } else {
        STATE.cpa.prac.ch = v2;
        STATE.cpa.prac.sec = "ALL";
        STATE.cpa.prac.kp = "ALL";
      }
    }
    STATE.cpa.prac.expTitle = "";
    STATE.cpa.prac.page = 1;

    STATE.cpa.tb.l1 = v1;
    STATE.cpa.tb.l2 = v2;
    STATE.cpa.tb.l3 = v3;
    STATE.cpa.tb.sec = "ALL";
    STATE.cpa.tb.expandAll = false;
    STATE.cpa.tb.page = 1;

    if (source !== "notes" && v2 !== "ALL") {
      STATE.cpa.noteScope = v2;
    }
  }

  function syncCpaSharedFilters(patch) {
    const d = STATE.cpa.dash;
    const p = STATE.cpa.prac;
    if (patch.scope !== undefined) {
      d.scope = patch.scope;
      p.scope = patch.scope;
    }
    if (patch.yrMin !== undefined) {
      d.yrMin = patch.yrMin;
      p.yrMin = patch.yrMin;
    }
    if (patch.yrMax !== undefined) {
      d.yrMax = patch.yrMax;
      p.yrMax = patch.yrMax;
    }
    if (patch.standardsFilter !== undefined) {
      d.standardsFilter = patch.standardsFilter;
      p.standardsFilter = patch.standardsFilter;
    }
    if (patch.qtypes !== undefined) {
      d.qtypes = patch.qtypes.slice();
      p.qtypes = patch.qtypes.slice();
    }
    d.page = 1;
    p.page = 1;
  }

  function resetCpaGlobalFilters() {
    const d = STATE.cpa.dash;
    const p = STATE.cpa.prac;
    const tb = STATE.cpa.tb;
    const defRange = resolveCpaScopeRange("recent6");
    d.dL1 = d.dL2 = d.dL3 = null;
    d.scope = defRange.scope;
    d.yrMin = defRange.yrMin;
    d.yrMax = defRange.yrMax;
    d.standardsFilter = "all";
    d.statMode = "primary";
    d.qtypes = ["单选", "多选", "计算分析", "综合"];
    d.abils = ["1级-了解", "2级-理解应用", "3级-综合实务"];
    d.page = 1;

    p.l1 = "ALL";
    p.l2 = "ALL";
    p.l3 = "ALL";
    p.ch = "ALL";
    p.sec = "ALL";
    p.kp = "ALL";
    p.includeCross = false;
    p.scope = defRange.scope;
    p.yrMin = defRange.yrMin;
    p.yrMax = defRange.yrMax;
    p.standardsFilter = "all";
    p.qtypes = ["单选", "多选", "计算分析", "综合"];
    p.statusFilter = "all";
    p.expTitle = "";
    p.page = 1;

    tb.l1 = "ALL";
    tb.l2 = "ALL";
    tb.l3 = "ALL";
    tb.sec = "ALL";
    tb.kw = "";
    tb.includeCross = false;
    tb.statusFilter = "all";
    tb.expandAll = false;
    tb.page = 1;

    STATE.cpa.noteScope = "fullbook";
    STATE.cpa.examMapFilter = "";
  }

  function updateCpaGlobalFilterBar() {
    // v3.0: top cross-module sync filter bar removed; underlying cross-module state sync remains intact.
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
        if (STATE.cpa.mmFullscreen) {
          STATE.cpa.mmFullscreen = false;
          document.body.style.overflow = "";
        }
        ACTIVE_CPA_PRAC_REFRESH = null;
        st.tab = btn.getAttribute("data-cpa-tab");
        renderCpa();
        resizeAllCharts();
      });
    });

    updateCpaGlobalFilterBar();
    if (st.tab === "dash") renderCpaDash();
    else if (st.tab === "prac") renderCpaPrac();
    else if (st.tab === "tb") renderCpaTb();
    else if (st.tab === "sgd") renderCpaSgd();
    else renderCpaNotes();
  }

  function renderCpaDash() {
    const body = document.getElementById("cpa-tab-body");
    const d = STATE.cpa.dash;
    updateCpaGlobalFilterBar();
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
        matchesCpaScopeAndStandards(q, d.scope, d.yrMin, d.yrMax, d.standardsFilter) &&
        qtSet.has(q.qtype) &&
        abSet.has(q.ability_level)
    );

    const { years } = getCpaYearBounds();
    const scopePresets = getCpaScopePresetOptions();
    const laws = (DATA.cpaData.meta.exam_laws_summary || []).join(" ｜ ");

    let html = `
      <details class="filter-box" open>
        <summary>🎛️ 筛选条件与考情规律总览</summary>
        <div class="filter-body">
          <div class="filter-grid">
            <div class="field-group" style="grid-column: span 2;">
              <span class="field-label">真题范围预设</span>
              <div class="chip-group">
                ${scopePresets
                  .map((sp) => `<button type="button" class="chip chip-sm ${d.scope === sp.key ? "active" : ""}" data-cpa-dscope="${esc(sp.key)}">${esc(sp.label)}</button>`)
                  .join("")}
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">现行准则口径</span>
              <select id="cpa-d-standards">
                ${CPA_STANDARDS_FILTER_OPTIONS.map((op) => `<option value="${esc(op.key)}" ${d.standardsFilter === op.key ? "selected" : ""}>${esc(op.label)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">真题年份</span>
              <div class="range-pair">
                <select id="cpa-d-yrmin">${years.map((y) => `<option value="${y}" ${d.yrMin === y ? "selected" : ""}>${y}</option>`).join("")}</select>
                <span>至</span>
                <select id="cpa-d-yrmax">${years.map((y) => `<option value="${y}" ${d.yrMax === y ? "selected" : ""}>${y}</option>`).join("")}</select>
              </div>
            </div>
          </div>
          <div class="filter-grid">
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
              <span class="field-label">${d.statMode === "freq" ? "度量指标（考频口径固定按命中频次）" : "度量指标"}</span>
              <select id="cpa-d-metric" ${d.statMode === "freq" ? "disabled" : ""}>
                ${["分值占比（按小问分拆）", "考点项数量占比"]
                  .map((m) => `<option value="${esc(m)}" ${d.metric === m ? "selected" : ""}>${esc(m)}</option>`)
                  .join("")}
              </select>
            </div>
          </div>
          <div class="filter-grid">
            <div class="field-group" style="grid-column: 1 / -1;">
              <span class="field-label">统计口径切换</span>
              <div class="chip-group">
                <button type="button" class="chip chip-sm ${d.statMode !== "freq" ? "active" : ""}" data-cpa-dstat="primary">🎯 按主考点统计（分值闭合=试卷满分）</button>
                <button type="button" class="chip chip-sm ${d.statMode === "freq" ? "active" : ""}" data-cpa-dstat="freq">📊 按考频统计（含综合/跨章命中）</button>
              </div>
              ${
                d.statMode === "freq"
                  ? `<div class="cpa-stat-note">ℹ️ 当前为「按考频统计」口径：多考点题会展开到全部关联知识点跨考点计频，真实反映考查频率（不同于闭合分值 100 分/卷）；底部原题透视同步召回主考点与综合/跨章联动题。</div>`
                  : ""
              }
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

    const isFreqMode = d.statMode === "freq";
    const treeKps = (DATA.cpaTree && DATA.cpaTree.kps_by_id) || {};
    const dfWork = isFreqMode ? explodeCpaForFreq(dfF, tmaps) : dfF;

    const nPapers = new Set(dfF.map((q) => q.paper_id)).size;
    const sumPts = dfF.reduce((s, q) => s + q.points, 0);
    const l3Pts = dfF.filter((q) => q.ability_level === "3级-综合实务").reduce((s, q) => s + q.points, 0);

    if (d.dL1 && !tmaps.l1[d.dL1]) d.dL1 = d.dL2 = d.dL3 = null;
    if (d.dL2 && (!tmaps.l2[d.dL2] || tmaps.l2[d.dL2].l1_id !== d.dL1)) d.dL2 = d.dL3 = null;
    if (d.dL3) {
      const validLegacyL3 = tmaps.l3[d.dL3] && tmaps.l3[d.dL3].l2_id === d.dL2;
      const validTreeKp = treeKps[d.dL3] && treeKps[d.dL3].chapter_id === d.dL2;
      if (isFreqMode ? !validTreeKp && !validLegacyL3 : !validLegacyL3) {
        d.dL3 = null;
      }
    }

    let dfCur = dfWork;
    let grpIdCol = "l1_id";
    let grpNameCol = "l1_name";
    let nextLevel = "L1";
    let chartTitle = isFreqMode
      ? "CPA《会计》六大板块考频占比（含综合/跨章命中）"
      : "CPA《会计》六大板块结构占比（直接点击饼图扇区下钻）";
    if (d.dL2) {
      dfCur = dfWork.filter((q) => q.l2_id === d.dL2);
      grpIdCol = isFreqMode ? "_hit_kp_id" : "l3_id";
      grpNameCol = isFreqMode ? "l3_name" : "l3_name";
      nextLevel = "L3";
      chartTitle = isFreqMode
        ? `「${tmaps.l2[d.dL2].name}」知识点考频命中占比（含综合/跨章联动）`
        : `「${tmaps.l2[d.dL2].name}」细粒度考点占比（点击扇区锁定考点）`;
    } else if (d.dL1) {
      dfCur = dfWork.filter((q) => q.l1_id === d.dL1);
      grpIdCol = "l2_id";
      grpNameCol = "l2_name";
      nextLevel = "L2";
      chartTitle = isFreqMode
        ? `「${tmaps.l1[d.dL1].name}」下属章节考频占比（含综合/跨章命中）`
        : `「${tmaps.l1[d.dL1].name}」下属教材章节占比（点击扇区下钻至细考点）`;
    }

    const isPts = !isFreqMode && d.metric.startsWith("分值");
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

    if (!d.tableSort) d.tableSort = { col: "pct", dir: "desc" };
    const ts = d.tableSort;
    const tableRows = aggRows.slice().sort((a, b) => {
      let cmp = 0;
      if (ts.col === "name") cmp = compareNaturalId(a.id || a.name, b.id || b.name);
      else if (ts.col === "pct") cmp = a.pct - b.pct || a.val - b.val;
      else if (ts.col === "pts") cmp = a.pts - b.pts;
      else if (ts.col === "qCount") cmp = a.qCount - b.qCount;
      return ts.dir === "asc" ? cmp : -cmp;
    });

    const crumbs = [{ label: "🌐 全部六大板块（L1）", lvl: 0 }];
    if (d.dL1) crumbs.push({ label: `📁 ${tmaps.l1[d.dL1].name}`, lvl: 1 });
    if (d.dL2) crumbs.push({ label: `📘 ${tmaps.l2[d.dL2].name}`, lvl: 2 });
    if (d.dL3) {
      const l3Label =
        (tmaps.l3[d.dL3] && tmaps.l3[d.dL3].name) ||
        (treeKps[d.dL3] && formatKpDisplayPath(treeKps[d.dL3])) ||
        d.dL3;
      crumbs.push({ label: `🎯 ${l3Label}`, lvl: 3 });
    }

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

    let dfDetailRaw = d.dL3
      ? dfCur.filter((q) => (isFreqMode ? q._hit_kp_id === d.dL3 || q.l3_id === d.dL3 : q.l3_id === d.dL3))
      : dfCur;
    // Deduplicate bottom question list by question_id in freq mode while preserving whether primary hit exists
    let dfDetail = dfDetailRaw;
    const hitRoleByQid = {};
    if (isFreqMode) {
      const dedup = [];
      const seenQ = new Set();
      for (const row of dfDetailRaw) {
        const qid = row.question_id;
        const role = row._hit_role || "主考点";
        if (!hitRoleByQid[qid] || role === "主考点") {
          hitRoleByQid[qid] = role;
        }
        if (!seenQ.has(qid)) {
          seenQ.add(qid);
          dedup.push(row);
        }
      }
      dfDetail = dedup;
    }
    const dfSorted = sortQuestions(dfDetail, d.sort, CPA_DIFF_RANK, d.seed, (a, b) => a.global_qno - b.global_qno);
    const pSz = 8;
    const totPg = Math.max(1, Math.ceil(dfSorted.length / pSz));
    if (d.page > totPg) d.page = 1;
    const pageRows = dfSorted.slice((d.page - 1) * pSz, d.page * pSz);

    html += `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">已选真题卷</div><div class="kpi-value">${nPapers} 套</div></div>
        <div class="kpi-card"><div class="kpi-label">${isFreqMode ? "展开命中总频次（源自 " + dfF.length + " 项）" : "细粒度考点项（含主观小问）"}</div><div class="kpi-value">${isFreqMode ? dfWork.length + " 次" : dfF.length + " 项"}</div></div>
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
              <thead><tr>
                ${renderSortTh("模块/考点（点击下钻）", "name", ts, "data-cpa-tsort")}
                ${renderSortTh("占比%", "pct", ts, "data-cpa-tsort", "num-col")}
                ${renderSortTh("分值", "pts", ts, "data-cpa-tsort", "num-col")}
                ${renderSortTh(isFreqMode ? "命中频次" : "考点项数", "qCount", ts, "data-cpa-tsort", "num-col")}
              </tr></thead>
              <tbody>
                ${tableRows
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
          <div class="q-meta">${
            isFreqMode
              ? "当前为「按考频统计」口径：多考点题会展开到全部 kp_ids 跨考点计频，表中「命中频次」统计真实出现次数，不同于闭合分值。"
              : "直接点击左侧环形图扇区或表格行即可下钻，点击表头可排序；计算分析题与综合题已按小问精准分拆，同一大题下各小问分值之和严格等于该大题官方总分。"
          }</div>
        </div>
      </div>

      ${anchorHtml}

      <div class="card">
        <h3 style="margin:0 0 12px;font-size:16px;">📈 ${esc(crumbs[crumbs.length - 1].label)} —— ${d.yrMin}–${d.yrMax} 年考频趋势与题型分布</h3>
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
            .map((q) => {
              const hitRole = isFreqMode ? hitRoleByQid[q.question_id] || "" : "";
              const rolePill =
                hitRole === "主考点"
                  ? `<span class="sim-role-badge sim-role-pri">主考点</span>`
                  : hitRole === "综合/跨章联动"
                    ? `<span class="sim-role-badge sim-role-cross">综合/跨章联动</span>`
                    : "";
              return `
              <details class="q-expander">
                <summary>
                  <span>${esc(formatCpaTitle(q, true))}</span>
                  ${rolePill}
                  ${renderCpaBatchBadgeHtml(q)}
                </summary>
                <div class="q-expander-inner">
                  ${renderCpaStandardsBannerHtml(q)}
                  ${renderAnnotatableCpaStemHtml(q.question_id, q.stem, q.qtype)}
                  ${cpaCardExtrasHtml(q, tmaps, parentMap)}
                </div>
              </details>
            `;
            })
            .join("")}
        </div>
      </div>
    `;

    body.innerHTML = html;

    if (d.chartKind === "pie") {
      renderDonutChart("cpa-main-chart", aggRows, chartTitle, (clickedId) => {
        if (nextLevel === "L1" && clickedId !== d.dL1) {
          syncCpaKnowledge(clickedId, "ALL", "ALL", "dash");
          renderCpaDash();
        } else if (nextLevel === "L2" && clickedId !== d.dL2) {
          syncCpaKnowledge(d.dL1, clickedId, "ALL", "dash");
          renderCpaDash();
        } else if (nextLevel === "L3" && clickedId !== d.dL3) {
          syncCpaKnowledge(d.dL1, d.dL2, clickedId, "dash");
          renderCpaDash();
        }
      });
    } else {
      renderSunburstChart(
        "cpa-main-chart",
        dfWork,
        valFn,
        isFreqMode
          ? "2026考纲 × 官方考试分析 × 教材30章 全景旭日图（考频口径）"
          : "2026考纲 × 官方考试分析 × 教材30章 全景旭日图"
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
      `${d.yrMin}–${d.yrMax} 年考频与分值变化`,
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

    document.querySelectorAll("[data-cpa-dscope]").forEach((b) =>
      b.addEventListener("click", () => {
        const range = resolveCpaScopeRange(b.getAttribute("data-cpa-dscope"));
        syncCpaSharedFilters(range);
        rerender();
      })
    );
    const stdEl = document.getElementById("cpa-d-standards");
    if (stdEl) {
      stdEl.addEventListener("change", () => {
        syncCpaSharedFilters({ standardsFilter: stdEl.value });
        rerender();
      });
    }
    const y1 = document.getElementById("cpa-d-yrmin");
    const y2 = document.getElementById("cpa-d-yrmax");
    if (y1 && y2) {
      y1.addEventListener("change", () => {
        const mn = Number(y1.value);
        const mx = mn > d.yrMax ? mn : d.yrMax;
        syncCpaSharedFilters({ scope: "custom", yrMin: mn, yrMax: mx });
        rerender();
      });
      y2.addEventListener("change", () => {
        const mx = Number(y2.value);
        const mn = mx < d.yrMin ? mx : d.yrMin;
        syncCpaSharedFilters({ scope: "custom", yrMin: mn, yrMax: mx });
        rerender();
      });
    }
    document.querySelectorAll("[data-cpa-dqt]").forEach((b) =>
      b.addEventListener("click", () => {
        syncCpaSharedFilters({ qtypes: toggleArr(d.qtypes, b.getAttribute("data-cpa-dqt")) });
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
    document.querySelectorAll("[data-cpa-dstat]").forEach((b) =>
      b.addEventListener("click", () => {
        const nextMode = b.getAttribute("data-cpa-dstat") === "freq" ? "freq" : "primary";
        if (d.statMode !== nextMode) {
          d.statMode = nextMode;
          d.dL3 = null;
          d.page = 1;
          rerender();
        }
      })
    );

    document.querySelectorAll("[data-cpa-crumb]").forEach((b) =>
      b.addEventListener("click", () => {
        const lvl = Number(b.getAttribute("data-cpa-crumb"));
        if (lvl === 0) syncCpaKnowledge("ALL", "ALL", "ALL", "dash");
        else if (lvl === 1) syncCpaKnowledge(d.dL1, "ALL", "ALL", "dash");
        else if (lvl === 2) syncCpaKnowledge(d.dL1, d.dL2, "ALL", "dash");
        rerender();
      })
    );
    const bk = document.getElementById("cpa-back-btn");
    if (bk)
      bk.addEventListener("click", () => {
        if (d.dL3) syncCpaKnowledge(d.dL1, d.dL2, "ALL", "dash");
        else if (d.dL2) syncCpaKnowledge(d.dL1, "ALL", "ALL", "dash");
        else syncCpaKnowledge("ALL", "ALL", "ALL", "dash");
        rerender();
      });
    const rs = document.getElementById("cpa-reset-btn");
    if (rs)
      rs.addEventListener("click", () => {
        syncCpaKnowledge("ALL", "ALL", "ALL", "dash");
        rerender();
      });
    document.querySelectorAll("[data-cpa-ckind]").forEach((b) =>
      b.addEventListener("click", () => {
        d.chartKind = b.getAttribute("data-cpa-ckind");
        rerender();
      })
    );
    document.querySelectorAll("[data-cpa-tsort]").forEach((th) =>
      th.addEventListener("click", () => {
        const col = th.getAttribute("data-cpa-tsort");
        if (!d.tableSort) d.tableSort = { col: "pct", dir: "desc" };
        toggleTableSort(d.tableSort, col, col === "name" ? "asc" : "desc");
        rerender();
      })
    );
    document.querySelectorAll("[data-cpa-mapsort]").forEach((th) =>
      th.addEventListener("click", () => {
        const col = th.getAttribute("data-cpa-mapsort");
        if (!STATE.cpa.examMapSort) STATE.cpa.examMapSort = { col: "chapter", dir: "asc" };
        toggleTableSort(STATE.cpa.examMapSort, col, col === "chapter" || col === "topic" ? "asc" : "desc");
        rerender();
      })
    );
    document.getElementById("btn-cpa-map-fullscreen")?.addEventListener("click", () => {
      openCpaExamMapModal();
    });
    document.getElementById("btn-cpa-map-expand")?.addEventListener("click", () => {
      STATE.cpa.examMapExpanded = !STATE.cpa.examMapExpanded;
      rerender();
    });
    document.querySelectorAll("[data-cpa-drill]").forEach((tr) =>
      tr.addEventListener("click", () => {
        const cid = tr.getAttribute("data-cpa-drill");
        if (nextLevel === "L1") {
          syncCpaKnowledge(cid, "ALL", "ALL", "dash");
        } else if (nextLevel === "L2") {
          syncCpaKnowledge(d.dL1, cid, "ALL", "dash");
        } else if (nextLevel === "L3") {
          syncCpaKnowledge(d.dL1, d.dL2, d.dL3 === cid ? "ALL" : cid, "dash");
        }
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
    updateCpaGlobalFilterBar();
    const tax = DATA.cpaTax;
    const tmaps = buildCpaMaps();
    const l1Sorted = (tax.l1_themes || []).slice().sort((a, b) => compareNaturalId(a.id, b.id));
    const dfSub = enrichCpaList(DATA.cpaData.questions, tmaps);
    const parentSubj = DATA.cpaData.parent_subjective_questions || [];
    const parentMap = {};
    for (const pq of parentSubj) parentMap[pq.question_id] = pq;
    const objOnly = DATA.cpaData.questions.filter((q) => !q.is_sub_question);
    const dfParent = enrichCpaList(objOnly.concat(parentSubj), tmaps);

    const useTree = hasCpaTextbookTree();
    const treeChapters = useTree ? getCpaTreeChaptersSorted() : [];
    const treeKps = (DATA.cpaTree && DATA.cpaTree.kps_by_id) || {};

    let secCands = [];
    let kpCands = [];
    if (useTree) {
      if (p.ch !== "ALL" && !treeChapters.some((c) => c.chapter_id === p.ch)) {
        p.ch = "ALL";
        p.sec = "ALL";
        p.kp = "ALL";
      }
      const selectedChObj = p.ch !== "ALL" ? treeChapters.find((c) => c.chapter_id === p.ch) : null;
      secCands = (selectedChObj ? selectedChObj.sections || [] : treeChapters.flatMap((c) => c.sections || []))
        .slice()
        .sort((a, b) => {
          const ca = parseChapterNum(a.chapter_id || (a.section_id || "").split("-")[0], "");
          const cb = parseChapterNum(b.chapter_id || (b.section_id || "").split("-")[0], "");
          if (ca !== cb) return ca - cb;
          return (
            (Number(a.section_no) || parseSectionOrder(a.section_id, a.title)) -
              (Number(b.section_no) || parseSectionOrder(b.section_id, b.title)) ||
            compareNaturalId(a.section_id, b.section_id)
          );
        });
      if (p.sec !== "ALL" && !secCands.some((s) => s.section_id === p.sec)) {
        p.sec = "ALL";
        p.kp = "ALL";
      }
      const selectedSecObj = p.sec !== "ALL" ? secCands.find((s) => s.section_id === p.sec) : null;
      kpCands = (selectedSecObj ? selectedSecObj.kps || [] : secCands.flatMap((s) => s.kps || []))
        .slice()
        .sort((a, b) => compareNaturalId(a.kp_id, b.kp_id));
      if (p.kp !== "ALL" && !kpCands.some((k) => k.kp_id === p.kp)) {
        p.kp = "ALL";
      }
    }

    const l2Cands = (p.l1 === "ALL" ? tax.l2_units : tax.l2_units.filter((u) => u.l1_id === p.l1))
      .slice()
      .sort((a, b) => compareNaturalId(a.id, b.id));
    if (!useTree && p.l2 !== "ALL" && !l2Cands.some((u) => u.id === p.l2)) {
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
    if (!useTree && p.l3 !== "ALL" && !l3Cands.some((t) => t.id === p.l3)) p.l3 = "ALL";

    const dfSrc = p.gran === "sub" ? dfSub : dfParent;
    const qtSet = new Set(p.qtypes);
    const matched = dfSrc.filter((q) => {
      if (!matchesCpaScopeAndStandards(q, p.scope, p.yrMin, p.yrMax, p.standardsFilter)) return false;
      if (!qtSet.has(q.qtype)) return false;
      if (useTree) {
        return matchesCpaTreeFilter(q, p.ch, p.sec, p.kp, Boolean(p.includeCross));
      }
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

    const scopeName = useTree
      ? p.kp !== "ALL"
        ? formatKpDisplayPath(treeKps[p.kp] || p.kp)
        : p.sec !== "ALL"
          ? `${p.ch !== "ALL" ? p.ch + " " : ""}${(secCands.find((s) => s.section_id === p.sec) || {}).title || p.sec}`
          : p.ch !== "ALL"
            ? `${p.ch} ${(treeChapters.find((c) => c.chapter_id === p.ch) || {}).title || ""}`
            : "全部章节"
      : p.l3 !== "ALL"
        ? `${p.l3} ${(tmaps.l3[p.l3] || {}).name || ""}`
        : p.l2 !== "ALL"
          ? `${p.l2} ${(tmaps.l2[p.l2] || {}).name || ""}`
          : p.l1 !== "ALL"
            ? `${p.l1} ${(tmaps.l1[p.l1] || {}).name || ""}`
            : "全部板块";
    const defaultExpTitle = `CPA会计专项：${scopeName}`;
    if (!p.expTitle) p.expTitle = defaultExpTitle;

    const { years } = getCpaYearBounds();
    const scopePresets = getCpaScopePresetOptions();

    let html = `
      <p style="margin:0 0 12px;color:var(--text-muted);font-size:14px;">
        按 <strong>2026考纲 × 官方考试分析细粒度考点 × 教材30章</strong> 把历年真题集中起来做专项突破与随机组卷。
      </p>
      <details class="filter-box" open>
        <summary>🔍 集中练习筛选器（当前命中 ${sortedAll.length} 项）</summary>
        <div class="filter-body">
          <div class="filter-grid">
            <div class="field-group" style="grid-column: span 2;">
              <span class="field-label">练习粒度（小问模式直击单考点，大题模式还原整道综合真题）</span>
              <div class="chip-group">
                <button type="button" class="chip ${p.gran === "sub" ? "active" : ""}" data-cpa-pgran="sub">🎯 按细分小问精准刷题（${dfSub.length}项·单考点直击）</button>
                <button type="button" class="chip ${p.gran === "parent" ? "active" : ""}" data-cpa-pgran="parent">📑 按完整大题套练（${dfParent.length}题·模拟考场综合）</button>
              </div>
            </div>
            <div class="field-group" style="grid-column: span 2;">
              <span class="field-label">模式</span>
              <div class="chip-group">
                <button type="button" class="chip ${p.mode === "stu" ? "active" : ""}" data-cpa-pmode="stu">🧑‍🎓 刷题模式</button>
                <button type="button" class="chip ${p.mode === "coach" ? "active" : ""}" data-cpa-pmode="coach">🧑‍🏫 教师/组卷模式</button>
              </div>
            </div>
          </div>

          <div class="filter-grid">
            <div class="field-group" style="grid-column: span 2;">
              <span class="field-label">真题范围预设</span>
              <div class="chip-group">
                ${scopePresets
                  .map((sp) => `<button type="button" class="chip chip-sm ${p.scope === sp.key ? "active" : ""}" data-cpa-pscope="${esc(sp.key)}">${esc(sp.label)}</button>`)
                  .join("")}
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">现行准则口径</span>
              <select id="cpa-p-standards">
                ${CPA_STANDARDS_FILTER_OPTIONS.map((op) => `<option value="${esc(op.key)}" ${p.standardsFilter === op.key ? "selected" : ""}>${esc(op.label)}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">年份</span>
              <div class="range-pair">
                <select id="cpa-p-yrmin">${years.map((y) => `<option value="${y}" ${p.yrMin === y ? "selected" : ""}>${y}</option>`).join("")}</select>
                <span>至</span>
                <select id="cpa-p-yrmax">${years.map((y) => `<option value="${y}" ${p.yrMax === y ? "selected" : ""}>${y}</option>`).join("")}</select>
              </div>
            </div>
          </div>

          <div class="filter-grid">
            ${
              useTree
                ? `
            <div class="field-group">
              <span class="field-label">第1层：教材章节（CH01–CH30）</span>
              <select id="cpa-p-ch">
                <option value="ALL">全部章节（30章）</option>
                ${treeChapters.map((c) => `<option value="${esc(c.chapter_id)}" ${p.ch === c.chapter_id ? "selected" : ""}>${esc(c.chapter_id)} ${esc(_stripChPrefix(c.chapter_id, c.title))}</option>`).join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">第2层：教材小节</span>
              <select id="cpa-p-sec">
                <option value="ALL">全部小节</option>
                ${secCands
                  .map((s) => {
                    const secChId = (s.section_id || "").split("-")[0];
                    const lbl = p.ch === "ALL" && secChId ? `${secChId} › ${s.title}` : s.title;
                    return `<option value="${esc(s.section_id)}" ${p.sec === s.section_id ? "selected" : ""}>${esc(lbl)}</option>`;
                  })
                  .join("")}
              </select>
            </div>
            <div class="field-group">
              <span class="field-label">第3层：核心知识点</span>
              <select id="cpa-p-kp">
                <option value="ALL">全部知识点</option>
                ${kpCands
                  .map((k) => {
                    const lbl = p.sec === "ALL" ? formatKpDisplayPath(k) : `${k.title || k.kp_title || k.kp_id}`;
                    return `<option value="${esc(k.kp_id)}" ${p.kp === k.kp_id ? "selected" : ""}>${esc(lbl)}</option>`;
                  })
                  .join("")}
              </select>
            </div>
            `
                : `
            <div class="field-group">
              <span class="field-label">第1层：六大板块</span>
              <select id="cpa-p-l1">
                <option value="ALL">全部板块</option>
                ${l1Sorted.map((x) => `<option value="${esc(x.id)}" ${p.l1 === x.id ? "selected" : ""}>${esc(x.id)} ${esc(x.name)}</option>`).join("")}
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
            `
            }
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
              <span class="field-label">题型</span>
              <div class="chip-group">
                ${["单选", "多选", "计算分析", "综合"]
                  .map((qt) => `<button type="button" class="chip chip-sm ${qtSet.has(qt) ? "active" : ""}" data-cpa-pqt="${esc(qt)}">${esc(qt)}</button>`)
                  .join("")}
              </div>
            </div>
            <div class="field-group" style="grid-column: span 2;">
              <span class="field-label">考点命中口径（章/节/知识点三级均生效）</span>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <div class="chip-group">
                  <button type="button" class="chip chip-sm ${!p.includeCross ? "active" : ""}" data-cpa-pcross="0">🎯 只看主考点</button>
                  <button type="button" class="chip chip-sm ${p.includeCross ? "active" : ""}" data-cpa-pcross="1">🔗 含综合与跨章联动</button>
                </div>
                <button type="button" class="btn btn-sm btn-ghost" id="cpa-p-reset-filters">↺ 重置筛选</button>
              </div>
            </div>
          </div>
        </div>
      </details>
    `;

    if (sortedAll.length === 0) {
      html += `<div class="empty-state">当前条件下没有匹配的 CPA 真题。</div>`;
      body.innerHTML = html;
      bindCpaPracEvents([], [], 1, defaultExpTitle);
      return;
    }

    html += buildStatusPanelHtml(sortedAll, "question_id", PROGRESS.cpa, p.statusFilter, "项");

    if (tot === 0) {
      html += `<div class="empty-state">当前作答状态筛选下暂无 CPA 题目，请切换上方状态标签或先练习标记。</div>`;
      body.innerHTML = html;
      bindCpaPracEvents(sortedAll, filtered, pTot, defaultExpTitle);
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
          ${buildPagerHtml(p.page, pTot, tot, "项")}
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
            <div class="q-header">${statusBadgeHtml(curSt)} <span>${esc(hdr)}</span> ${renderCpaBatchBadgeHtml(q)}</div>
            ${renderCpaStandardsBannerHtml(q)}
            ${renderAnnotatableCpaStemHtml(q.question_id, q.stem, q.qtype)}
            ${bodyBlock}
            ${buildStatusButtonsHtml(q.question_id, PROGRESS.cpa)}
          </div>
        `;
      })
      .join("");

    body.innerHTML = html;
    bindCpaPracEvents(sortedAll, filtered, pTot, defaultExpTitle);
  }

  function bindCpaPracEvents(sortedAll, filtered, pTot, defaultExpTitle) {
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
    bindVal("cpa-p-ch", (el) => {
      const chVal = el.value;
      p.ch = chVal;
      p.sec = "ALL";
      p.kp = "ALL";
      const chObj = getCpaTreeChaptersSorted().find((c) => c.chapter_id === chVal);
      syncCpaKnowledge(chObj ? chObj.block_id || "ALL" : "ALL", chVal, "ALL", "prac-tree");
      rerender();
    });
    bindVal("cpa-p-sec", (el) => {
      const secVal = el.value;
      p.sec = secVal;
      p.kp = "ALL";
      if (secVal !== "ALL" && p.ch === "ALL") {
        const chId = secVal.split("-")[0];
        const chObj = getCpaTreeChaptersSorted().find((c) => c.chapter_id === chId);
        if (chObj) {
          p.ch = chId;
          syncCpaKnowledge(chObj.block_id || "ALL", chId, "ALL", "prac-tree");
        }
      }
      p.expTitle = "";
      p.page = 1;
      rerender();
    });
    bindVal("cpa-p-kp", (el) => {
      const kpVal = el.value;
      p.kp = kpVal;
      if (kpVal !== "ALL") {
        const kObj = ((DATA.cpaTree && DATA.cpaTree.kps_by_id) || {})[kpVal];
        if (kObj) {
          if (kObj.chapter_id && p.ch !== kObj.chapter_id) {
            p.ch = kObj.chapter_id;
            syncCpaKnowledge(kObj.block_id || "ALL", kObj.chapter_id, "ALL", "prac-tree");
          }
          if (kObj.section_id) p.sec = kObj.section_id;
        }
      }
      p.expTitle = "";
      p.page = 1;
      rerender();
    });
    bindVal("cpa-p-l1", (el) => {
      syncCpaKnowledge(el.value, "ALL", "ALL", "prac");
      rerender();
    });
    bindVal("cpa-p-l2", (el) => {
      syncCpaKnowledge(p.l1, el.value, "ALL", "prac");
      rerender();
    });
    bindVal("cpa-p-l3", (el) => {
      syncCpaKnowledge(p.l1, p.l2, el.value, "prac");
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
    document.querySelectorAll("[data-cpa-pscope]").forEach((b) =>
      b.addEventListener("click", () => {
        const range = resolveCpaScopeRange(b.getAttribute("data-cpa-pscope"));
        syncCpaSharedFilters(range);
        rerender();
      })
    );
    bindVal("cpa-p-standards", (el) => {
      syncCpaSharedFilters({ standardsFilter: el.value });
      rerender();
    });
    bindVal("cpa-p-yrmin", (el) => {
      const mn = Number(el.value);
      const mx = mn > p.yrMax ? mn : p.yrMax;
      syncCpaSharedFilters({ scope: "custom", yrMin: mn, yrMax: mx });
      rerender();
    });
    bindVal("cpa-p-yrmax", (el) => {
      const mx = Number(el.value);
      const mn = mx < p.yrMin ? mx : p.yrMin;
      syncCpaSharedFilters({ scope: "custom", yrMin: mn, yrMax: mx });
      rerender();
    });
    document.querySelectorAll("[data-cpa-pqt]").forEach((b) =>
      b.addEventListener("click", () => {
        const val = b.getAttribute("data-cpa-pqt");
        const s = new Set(p.qtypes);
        if (s.has(val)) s.delete(val);
        else s.add(val);
        syncCpaSharedFilters({ qtypes: Array.from(s) });
        rerender();
      })
    );
    document.querySelectorAll("[data-cpa-pcross]").forEach((b) =>
      b.addEventListener("click", () => {
        const nextVal = b.getAttribute("data-cpa-pcross") === "1";
        if (Boolean(p.includeCross) !== nextVal) {
          p.includeCross = nextVal;
          p.page = 1;
          rerender();
        }
      })
    );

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
    const bindCpaPracStatusBtns = () => {
      const bodyEl = document.getElementById("cpa-tab-body");
      document.querySelectorAll("#cpa-tab-body .status-actions [data-set-status]").forEach((b) => {
        if (b.dataset.pracBound === "1") return;
        b.dataset.pracBound = "1";
        b.addEventListener("click", () => {
          const itemId = b.closest(".status-actions").getAttribute("data-item-id");
          applyStatusUpdatePreserveOpen({
            itemId,
            targetStatus: b.getAttribute("data-set-status"),
            progressMap: PROGRESS.cpa,
            storageKey: STORAGE_KEYS.cpa,
            allItems: sortedAll,
            idKey: "question_id",
            statusFilter: p.statusFilter,
            unitLabel: "项",
            rootEl: bodyEl,
            cardAttr: "data-cpa-qid",
            onFilterChipClick: (code) => {
              p.statusFilter = code;
              p.page = 1;
              rerender();
            },
            onRebindStatusBtns: bindCpaPracStatusBtns,
            rerender,
          });
        });
      });
    };
    bindCpaPracStatusBtns();
    ACTIVE_CPA_PRAC_REFRESH = () => {
      const bodyEl = document.getElementById("cpa-tab-body");
      if (bodyEl && STATE.subject === "cpa" && STATE.cpa.tab === "prac") {
        const oldPanel = bodyEl.querySelector(".progress-panel");
        if (oldPanel) {
          const tmp = document.createElement("div");
          tmp.innerHTML = buildStatusPanelHtml(sortedAll, "question_id", PROGRESS.cpa, p.statusFilter, "项");
          if (tmp.firstElementChild) {
            oldPanel.replaceWith(tmp.firstElementChild);
            bodyEl.querySelectorAll("[data-role='status-filter-chips'] [data-status-code]").forEach((chip) => {
              chip.addEventListener("click", () => {
                p.statusFilter = chip.getAttribute("data-status-code");
                p.page = 1;
                rerender();
              });
            });
          }
        }
        bindCpaPracStatusBtns();
      }
    };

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

    document.getElementById("cpa-p-reset-filters")?.addEventListener("click", () => {
      resetCpaGlobalFilters();
      rerender();
      showToast("↺ 已重置筛选条件");
    });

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
            const subTag = q.is_sub_question && Number(q.sub_total) !== 1 ? `·第（${q.sub_no}）问` : "";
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
                const subTag = q.is_sub_question && Number(q.sub_total) !== 1 ? `·第（${q.sub_no}）问` : "";
                const hdr = `[第 ${idx + 1} 题答案] ${q.year}年 ${q.qtype}第${q.sec_qno}题${subTag}`;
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
    updateCpaGlobalFilterBar();
    const tax = DATA.cpaTax;
    const tmaps = buildCpaMaps();
    const l1Sorted = (tax.l1_themes || []).slice().sort((a, b) => compareNaturalId(a.id, b.id));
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

    const EX_SORT_OPTIONS = ["教材顺序", "按章号倒序", "未做优先", "🎲 随机排序"];
    if (!EX_SORT_OPTIONS.includes(tb.sort)) tb.sort = "教材顺序";
    if (tb.mode !== "stu" && tb.mode !== "coach") tb.mode = "stu";

    if (tb.sort === "按章号倒序") {
      tmp = tmp.slice().reverse();
    } else if (tb.sort === "未做优先") {
      const stOrder = { "未练习": 0, "卡壳": 1, "待二刷": 2, "已掌握": 3 };
      tmp = tmp.slice().sort((a, b) => {
        const sa = stOrder[PROGRESS.cpaEx[a.example_id] || "未练习"] ?? 0;
        const sb = stOrder[PROGRESS.cpaEx[b.example_id] || "未练习"] ?? 0;
        if (sa !== sb) return sa - sb;
        const ca = parseChapterNum(a.chapter_id || a.l2_id, a.chapter_name);
        const cb = parseChapterNum(b.chapter_id || b.l2_id, b.chapter_name);
        if (ca !== cb) return ca - cb;
        return Number(a.ex_no || 0) - Number(b.ex_no || 0);
      });
    } else if (tb.sort === "🎲 随机排序") {
      tmp = shuffleWithSeed(tmp, tb.seed || 303);
    }

    const filtered = filterByStatus(tmp, "example_id", PROGRESS.cpaEx, tb.statusFilter);
    const pgSz = 10;
    const exTot = filtered.length;
    const pgTot = Math.max(1, Math.ceil(exTot / pgSz));
    if (tb.page > pgTot) tb.page = 1;
    const pageRows = filtered.slice((tb.page - 1) * pgSz, tb.page * pgSz);

    const scopeName =
      tb.l3 !== "ALL"
        ? `${tb.l3} ${(tmaps.l3[tb.l3] || {}).name || ""}`
        : tb.l2 !== "ALL"
          ? `${tb.l2} ${(tmaps.l2[tb.l2] || {}).name || ""}`
          : tb.l1 !== "ALL"
            ? `${tb.l1} ${(tmaps.l1[tb.l1] || {}).name || ""}`
            : "全书30章";
    const defaultExExpTitle = `CPA会计教材例题专项：${scopeName}`;
    if (!tb.expTitle || tb._lastScopeTitle !== defaultExExpTitle) {
      if (!tb.expTitle || tb.expTitle === tb._lastScopeTitle) {
        tb.expTitle = defaultExExpTitle;
      }
      tb._lastScopeTitle = defaultExExpTitle;
    }

    let html = `
      <h3 style="margin:0 0 12px;font-size:17px;">📚 2026 CPA《会计》全书教材例题库（全30章精准截尾 + 分层双模式练习与组卷）</h3>
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">已覆盖教材章节</div><div class="kpi-value">${pstats.chapters_with_examples || 30} / ${pstats.total_chapters || 30} 章</div></div>
        <div class="kpi-card"><div class="kpi-label">精准截尾例题总数</div><div class="kpi-value">${pstats.examples_extracted || exs.length} 道</div></div>
        <div class="kpi-card"><div class="kpi-label">全书教材总页数</div><div class="kpi-value">${pstats.full_book_pages || 883} 页</div></div>
        <div class="kpi-card"><div class="kpi-label">离线解析总耗时</div><div class="kpi-value">${pstats.elapsed_seconds || 0} 秒（0 Token）</div></div>
      </div>

      <details class="filter-box" open>
        <summary>🔍 教材例题多维筛选器（当前命中 ${tmp.length} 例 · 板块 × 章节 × 细分考点 × 小节 × 排序 × 双模式）</summary>
        <div class="filter-body">
          <div class="filter-grid">
            <div class="field-group" style="grid-column: span 2;">
              <span class="field-label">练习模式</span>
              <div class="chip-group">
                <button type="button" class="chip ${tb.mode === "stu" ? "active" : ""}" data-cpa-tbmode="stu">🎯 刷题模式</button>
                <button type="button" class="chip ${tb.mode === "coach" ? "active" : ""}" data-cpa-tbmode="coach">👨‍🏫 教师/组卷模式</button>
              </div>
            </div>
            <div class="field-group">
              <span class="field-label">例题排序方式</span>
              <div style="display:flex;gap:6px;">
                <select id="cpa-tb-sort">${EX_SORT_OPTIONS.map((op) => `<option value="${esc(op)}" ${tb.sort === op ? "selected" : ""}>${esc(op)}</option>`).join("")}</select>
                ${tb.sort === "🎲 随机排序" ? `<button type="button" class="btn btn-sm" id="cpa-tb-shuffle">🔀 洗牌</button>` : ""}
              </div>
            </div>
            <div class="field-group" style="justify-content:flex-end;align-items:flex-end;">
              <button type="button" class="btn btn-sm btn-ghost" id="cpa-tb-reset-filters">↺ 重置筛选</button>
            </div>
          </div>

          <div class="filter-grid">
            <div class="field-group">
              <span class="field-label">第1层：六大板块</span>
              <select id="cpa-tb-l1">
                <option value="ALL">全部板块</option>
                ${l1Sorted.map((x) => `<option value="${esc(x.id)}" ${tb.l1 === x.id ? "selected" : ""}>${esc(x.id)} ${esc(x.name)}</option>`).join("")}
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
      bindCpaTbEvents([], [], 1, tmaps, defaultExExpTitle);
      return;
    }

    html += buildStatusPanelHtml(tmp, "example_id", PROGRESS.cpaEx, tb.statusFilter, "例");

    if (exTot === 0) {
      html += `<div class="empty-state">当前作答状态筛选下暂无教材例题，请切换上方状态标签或先练习标记。</div>`;
      body.innerHTML = html;
      bindCpaTbEvents(tmp, filtered, pgTot, tmaps, defaultExExpTitle);
      return;
    }

    if (tb.mode === "coach") {
      const maxExp = Math.min(40, exTot);
      if (tb._lastExpTot !== exTot) {
        tb.expCount = Math.min(15, exTot);
        tb._lastExpTot = exTot;
      }
      tb.expCount = Math.max(1, Math.min(Number(tb.expCount) || Math.min(15, exTot), maxExp));
      html += `
        <div class="coach-export-box">
          <div class="field-group" style="max-width:110px;">
            <span class="field-label">导出例题数</span>
            <input type="number" id="cpa-tb-exp-n" min="1" max="${maxExp}" value="${tb.expCount}" />
          </div>
          <div class="field-group" style="flex:1;min-width:220px;">
            <span class="field-label">例题练习卷标题</span>
            <input type="text" id="cpa-tb-exp-title" value="${esc(tb.expTitle)}" />
          </div>
          <label class="check-label" style="padding-bottom:6px;"><input type="checkbox" id="cpa-tb-exp-rand" ${tb.expRandom ? "checked" : ""} /> 🔀 随机抽题</label>
          <label class="check-label" style="padding-bottom:6px;"><input type="checkbox" id="cpa-tb-exp-meta" ${tb.expMeta !== false ? "checked" : ""} /> 显示章节/考点题头</label>
          <button type="button" class="btn btn-primary" id="cpa-tb-exp-btn">🖨️ 导出/打印例题练习卷 (PDF)</button>
        </div>
      `;
    }

    html += `
      <div class="toolbar">
        <div class="toolbar-left" data-pager="cpa-tb">
          ${buildPagerHtml(tb.page, pgTot, exTot, "道教材例题", tb.mode === "stu" ? "刷题模式：默认折叠卡片，按需展开核对" : "教师/组卷模式：支持高清原书截图一键排版导出")}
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
        const kpFull = ex.kp_id ? formatKpDisplayPath(ex.kp_id) : "";
        const hdr = kpFull
          ? `${ex.title} ｜ ${kpFull}${pSpan ? `（${pSpan}）` : ""}`
          : `${ex.title} ｜ ${ex.chapter_id} ${ex.chapter_name}（${pSpan}）｜ ${ex.section} ｜ [${l3Name}]`;
        const allRelIds = ex.related_question_ids || [];
        const priRelIds = Array.isArray(ex.related_primary_question_ids)
          ? ex.related_primary_question_ids
          : allRelIds.filter((rqid) => qLookup[rqid] && ex.kp_id && qLookup[rqid].primary_kp_id === ex.kp_id);
        const priSet = new Set(priRelIds);
        const activeRelIds = tb.includeCross ? allRelIds : priRelIds;
        const relCountLabel =
          !tb.includeCross && allRelIds.length > priRelIds.length
            ? `${activeRelIds.length}/${allRelIds.length}项`
            : `${activeRelIds.length}项`;
        const autoOpen = Boolean(tb.expandAll);
        const lazyExImg = JSON.stringify([{ img: ex.img, caption: `${ex.title}（${ex.chapter_id} · ${pSpan}）` }]);

        const relToggleBar = allRelIds.length
          ? `
            <div class="chip-group" style="margin-bottom:8px;">
              <button type="button" class="chip chip-sm ${!tb.includeCross ? "active" : ""}" data-cpa-tbcross="0">🎯 只看主考点（${priRelIds.length}）</button>
              <button type="button" class="chip chip-sm ${tb.includeCross ? "active" : ""}" data-cpa-tbcross="1">🔗 含综合与跨章联动（${allRelIds.length}）</button>
            </div>`
          : "";

        const relRowsHtml =
          allRelIds.length === 0
            ? `<div class="q-meta">暂无直接关联的历年真题。</div>`
            : activeRelIds.length === 0
              ? `<div class="q-meta">当前考点暂无「主考点」直接命中的历年真题。<button type="button" class="btn btn-sm btn-ghost" data-cpa-tbcross="1" style="margin-left:6px;">切换含综合与跨章联动（${allRelIds.length}题）</button></div>`
              : activeRelIds
                  .map((rqid) => {
                    const rq = qLookup[rqid];
                    if (!rq) return "";
                    const isPri = priSet.has(rqid) || (ex.kp_id && rq.primary_kp_id === ex.kp_id);
                    const roleBadge = isPri
                      ? `<span class="sim-role-badge sim-role-pri">主考点</span>`
                      : `<span class="sim-role-badge sim-role-cross">综合联动</span>`;
                    const snippet = (rq.stem || "").length > 500 ? rq.stem.slice(0, 500) + "..." : rq.stem || "";
                    return `<div style="margin-bottom:10px;"><strong>${esc(formatCpaTitle(rq, true))}</strong> ${roleBadge} <button type="button" class="btn btn-sm btn-ghost" data-jump-qids="${esc(rqid)}" data-jump-title="${esc(formatCpaTitle(rq, false))}">弹窗查看 →</button><div class="readable-text">${esc(snippet)}</div></div>`;
                  })
                  .join("");
        const relHtml = `${relToggleBar}${relRowsHtml}`;

        return `
          <div class="q-card" data-cpa-exid="${esc(ex.example_id)}">
            <div class="q-header">${statusBadgeHtml(curSt)} <span>${esc(hdr)}</span></div>
            <details class="inner-fold" ${autoOpen ? "open" : ""} data-lazy-gallery data-lazy-items="${esc(lazyExImg)}">
              <summary>📖 展开例题：可选字原图 ↔ 关联历年真题（${relCountLabel}）</summary>
              <div class="inner-fold-body" data-ex-card="${esc(ex.example_id)}">
                <div class="card-tabs">
                  <button type="button" class="card-tab-btn active" data-ex-tab="img">🖼️ 原书例题 · 可选字</button>
                  <button type="button" class="card-tab-btn" data-ex-tab="rel">🔗 关联历年真题（${relCountLabel}）</button>
                </div>
                <div data-ex-panel="img">
                  <button type="button" class="btn btn-sm btn-ghost" data-copy-example>复制全文</button>
                  <button type="button" class="btn btn-sm btn-ghost" data-zoom-example hidden>放大原图</button>
                  <span class="q-meta">拖选文字即可复制，数字请以原图为准。</span>
                  <div class="lazy-slot"><div class="q-meta">正在加载例题原书高清截图...</div></div>
                  <details data-copy-fallback><summary>查看 OCR 清洗全文</summary>
                    <div class="readable-text">${esc(ex.text)}</div>
                  </details>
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
    bindCpaTbEvents(tmp, filtered, pgTot, tmaps, defaultExExpTitle);
  }

  function bindCpaTbEvents(allMatched, filtered, pgTot, tmaps, defaultExExpTitle) {
    const tb = STATE.cpa.tb;
    const rerender = () => renderCpaTb();

    const bindVal = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", () => fn(el));
    };

    document.querySelectorAll("[data-cpa-tbmode]").forEach((b) =>
      b.addEventListener("click", () => {
        tb.mode = b.getAttribute("data-cpa-tbmode");
        rerender();
      })
    );
    bindVal("cpa-tb-sort", (el) => {
      tb.sort = el.value;
      tb.expandAll = false;
      tb.page = 1;
      rerender();
    });
    document.getElementById("cpa-tb-shuffle")?.addEventListener("click", () => {
      tb.seed = Math.floor(Math.random() * 99999) + 1;
      tb.page = 1;
      rerender();
    });
    document.getElementById("cpa-tb-reset-filters")?.addEventListener("click", () => {
      resetCpaGlobalFilters();
      tb.sort = "教材顺序";
      tb.expandAll = false;
      rerender();
      showToast("↺ 已重置例题筛选条件");
    });

    const expN = document.getElementById("cpa-tb-exp-n");
    const expT = document.getElementById("cpa-tb-exp-title");
    const expR = document.getElementById("cpa-tb-exp-rand");
    const expM = document.getElementById("cpa-tb-exp-meta");
    if (expN) {
      expN.addEventListener("change", () => {
        const cap = Math.min(40, Math.max(1, filtered.length));
        tb.expCount = Math.max(1, Math.min(Number(expN.value) || 1, cap));
        expN.value = String(tb.expCount);
      });
    }
    if (expT) expT.addEventListener("input", () => (tb.expTitle = expT.value));
    if (expR) expR.addEventListener("change", () => (tb.expRandom = expR.checked));
    if (expM) expM.addEventListener("change", () => (tb.expMeta = expM.checked));

    document.getElementById("cpa-tb-exp-btn")?.addEventListener("click", () => {
      let pool = filtered.slice();
      if (!pool.length) {
        showToast("⚠️ 当前没有可导出的教材例题", "warn");
        return;
      }
      if (tb.expRandom) pool = shuffleWithSeed(pool, Math.floor(Math.random() * 99999) + 1);
      const rawN = expN ? Number(expN.value) : tb.expCount;
      const limitN = Math.max(1, Math.min(rawN || Math.min(15, pool.length), Math.min(40, pool.length)));
      tb.expCount = limitN;
      const picked = pool.slice(0, limitN);
      const title = (tb.expTitle || defaultExExpTitle || "CPA会计教材例题专项").trim();
      const showMeta = tb.expMeta !== false;

      const itemsHtml = picked
        .map((ex, idx) => {
          const l3Name = (tmaps && tmaps.l3 && tmaps.l3[ex.l3_id] ? tmaps.l3[ex.l3_id].name : "") || ex.kp_title || ex.l3_id || "";
          const pgs = ex.textbook_pages || [];
          const pSpan = pgs.length ? `p.${pgs[0]}–${pgs[pgs.length - 1]}` : "";
          const metaParts = [`例 ${idx + 1}`, ex.title, `${ex.chapter_id} ${ex.chapter_name}${pSpan ? `（${pSpan}）` : ""}`];
          if (l3Name) metaParts.push(l3Name);
          const hdrHtml = showMeta
            ? `<div class="print-item-meta">${esc(metaParts.join(" ｜ "))}</div>`
            : `<div class="print-item-meta">例 ${idx + 1} ｜ ${esc(ex.title)}</div>`;
          const bodyHtml = ex.img
            ? `<img src="${esc(assetUrl(ex.img))}" referrerpolicy="strict-origin-when-cross-origin" alt="${esc(ex.title)}" />`
            : `<div class="print-item-text">${esc(ex.text || "")}</div>`;
          return `<div class="print-ex-item">${hdrHtml}${bodyHtml}</div>`;
        })
        .join("");

      triggerPrintSheet(`
        <div class="print-header">
          <h2>${esc(title)}</h2>
          <p>GT EDU 科学应试 ${DISPLAY_VERSION} · CPA《会计》2026官方教材例题专项练习（共 ${picked.length} 例 · 原书高清截图排版 · 在打印弹窗选择「另存为 PDF」）</p>
        </div>
        ${itemsHtml}
      `);
    });

    bindVal("cpa-tb-l1", (el) => {
      syncCpaKnowledge(el.value, "ALL", "ALL", "tb");
      rerender();
    });
    bindVal("cpa-tb-l2", (el) => {
      syncCpaKnowledge(tb.l1, el.value, "ALL", "tb");
      rerender();
    });
    bindVal("cpa-tb-l3", (el) => {
      syncCpaKnowledge(tb.l1, tb.l2, el.value, "tb");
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
    const bindCpaTbStatusBtns = () => {
      const bodyEl = document.getElementById("cpa-tab-body");
      document.querySelectorAll("#cpa-tab-body .status-actions [data-set-status]").forEach((b) => {
        if (b.dataset.tbBound === "1") return;
        b.dataset.tbBound = "1";
        b.addEventListener("click", () => {
          const itemId = b.closest(".status-actions").getAttribute("data-item-id");
          applyStatusUpdatePreserveOpen({
            itemId,
            targetStatus: b.getAttribute("data-set-status"),
            progressMap: PROGRESS.cpaEx,
            storageKey: STORAGE_KEYS.cpaEx,
            allItems: allMatched,
            idKey: "example_id",
            statusFilter: tb.statusFilter,
            unitLabel: "例",
            rootEl: bodyEl,
            cardAttr: "data-cpa-exid",
            onFilterChipClick: (code) => {
              tb.statusFilter = code;
              tb.expandAll = false;
              tb.page = 1;
              rerender();
            },
            onRebindStatusBtns: bindCpaTbStatusBtns,
            rerender,
          });
        });
      });
    };
    bindCpaTbStatusBtns();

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
    document.querySelectorAll("[data-cpa-tbcross]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextVal = btn.getAttribute("data-cpa-tbcross") === "1";
        if (Boolean(tb.includeCross) === nextVal) return;
        const bodyEl = document.getElementById("cpa-tab-body");
        const scrollY = window.scrollY;
        const openSnap = snapshotOpenDetailsState(bodyEl, "data-cpa-exid");
        const activeTabs = {};
        if (bodyEl) {
          bodyEl.querySelectorAll(".q-card[data-cpa-exid]").forEach((c) => {
            const exid = c.getAttribute("data-cpa-exid");
            const activeBtn = c.querySelector("[data-ex-tab].active");
            if (exid && activeBtn) activeTabs[exid] = activeBtn.getAttribute("data-ex-tab");
          });
        }
        tb.includeCross = nextVal;
        rerender();
        restoreOpenDetailsState(bodyEl, "data-cpa-exid", openSnap);
        if (bodyEl) {
          for (const [exid, tName] of Object.entries(activeTabs)) {
            const card = bodyEl.querySelector(`.q-card[data-cpa-exid="${CSS.escape(exid)}"]`);
            if (!card) continue;
            card.querySelectorAll("[data-ex-tab]").forEach((x) => x.classList.toggle("active", x.getAttribute("data-ex-tab") === tName));
            card.querySelectorAll("[data-ex-panel]").forEach((pn) => {
              pn.hidden = pn.getAttribute("data-ex-panel") !== tName;
            });
          }
        }
        window.scrollTo(0, scrollY);
      });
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
      const initRange = resolveCpaScopeRange(STATE.cpa.dash.scope || "recent6");
      STATE.cpa.dash.yrMin = initRange.yrMin;
      STATE.cpa.dash.yrMax = initRange.yrMax;
      STATE.cpa.prac.yrMin = initRange.yrMin;
      STATE.cpa.prac.yrMax = initRange.yrMax;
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
    if (STATE.cpa.mmFullscreen) {
      STATE.cpa.mmFullscreen = false;
      document.body.style.overflow = "";
    }
    ACTIVE_CPA_PRAC_REFRESH = null;
    STATE.subject = subj;
    if (location.hash !== `#${subj}`) {
      history.replaceState(null, "", `#${subj}`);
    }
    document.querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-subject") === subj);
    });
    const gkRoot = document.getElementById("gk-root");
    const cpaRoot = document.getElementById("cpa-root");
    const ialRoot = document.getElementById("ial-root");
    ialRoot.hidden = subj !== "ial";
    gkRoot.hidden = subj !== "gk";
    cpaRoot.hidden = subj !== "cpa";

    try {
      document.getElementById("loading-banner").hidden = true;
      if (subj === "ial") {
        document.getElementById("subject-caption").textContent =
          "依据 Edexcel IAL Accounting 官方考纲 × Unit 1 与 Unit 2 ｜ 67 套试卷 · 402 道大题 · 53 份考官报告 · 15 个考纲主题";
        if (!ialRoot.hasAttribute("src")) ialRoot.src = "./ial/index.html";
        return;
      }
      await ensureSubjectData(subj);
      if (STATE.subject !== subj) return;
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
        version: 3,
        app_version: DASHBOARD_VERSION,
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
        cpa_playbooks_custom: USER_DATA.cpaPlaybooksCustom,
        cpa_hint_log: USER_DATA.cpaHintLog,
        cpa_cloze_self: USER_DATA.cpaClozeSelf,
        cpa_annotations: USER_DATA.cpaAnnotations,
      };
      localStorage.setItem(STORAGE_KEYS.unified, JSON.stringify(payload));
    } catch (_) {}
  }

  function getSortedCpaExamMapRows(rawRows, sortState) {
    const ms = sortState || { col: "chapter", dir: "asc" };
    return (rawRows || [])
      .map((r, origIdx) => ({ r, origIdx }))
      .sort((a, b) => {
        const ra = a.r;
        const rb = b.r;
        let cmp = 0;
        if (ms.col === "chapter") {
          cmp =
            parseChapterNum(ra.chapter_id, ra.chapter_name) -
              parseChapterNum(rb.chapter_id, rb.chapter_name) || a.origIdx - b.origIdx;
        } else if (ms.col === "topic") {
          cmp = String(ra.topic || "").localeCompare(String(rb.topic || ""), "zh-CN", { numeric: true });
        } else if (ms.col === "freq_5y") {
          cmp = Number(ra.freq_5y || 0) - Number(rb.freq_5y || 0);
        } else if (ms.col.startsWith("y")) {
          const yr = ms.col.slice(1);
          const ia = (ra.years && ra.years[yr]) || [];
          const ib = (rb.years && rb.years[yr]) || [];
          cmp = ia.length - ib.length;
          if (cmp === 0 && ia.length && ib.length) {
            cmp = compareNaturalId(ia[0].label || "", ib[0].label || "");
          }
        }
        if (cmp === 0) cmp = a.origIdx - b.origIdx;
        return ms.dir === "asc" ? cmp : -cmp;
      })
      .map((x) => x.r);
  }

  function buildCpaExamMapTableHtml(rows, sortState, sortAttr) {
    const years = ["2019", "2020", "2021", "2022", "2023"];
    return `
      <table class="cpa-exam-map-table">
        <thead>
          <tr>
            ${renderSortTh("章节", "chapter", sortState, sortAttr, "", "min-width:130px;")}
            ${renderSortTh("考点主题", "topic", sortState, sortAttr, "", "min-width:160px;")}
            ${renderSortTh("5年频次", "freq_5y", sortState, sortAttr)}
            ${years.map((y) => renderSortTh(y, `y${y}`, sortState, sortAttr, "", "min-width:120px;")).join("")}
          </tr>
        </thead>
        <tbody>
          ${
            rows.length
              ? rows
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
                  .join("")
              : `<tr><td colspan="8" class="muted" style="text-align:center;padding:24px;">当前筛选条件下无匹配考点。</td></tr>`
          }
        </tbody>
      </table>
    `;
  }

  function buildCpaExamMapSectionHtml() {
    const em = DATA.cpaExamMap;
    if (!em || !Array.isArray(em.rows) || !em.rows.length) return "";
    const kw = (STATE.cpa.examMapFilter || "").trim().toLowerCase();
    const filteredRows = kw
      ? em.rows.filter(
          (r) =>
            (r.chapter_name || "").toLowerCase().includes(kw) ||
            (r.topic || "").toLowerCase().includes(kw) ||
            (r.chapter_id || "").toLowerCase().includes(kw)
        )
      : em.rows.slice();

    if (!STATE.cpa.examMapSort) STATE.cpa.examMapSort = { col: "chapter", dir: "asc" };
    const ms = STATE.cpa.examMapSort;
    const rows = getSortedCpaExamMapRows(filteredRows, ms);
    const isExpanded = Boolean(STATE.cpa.examMapExpanded);

    return `
      <details class="inner-fold" style="margin-bottom:14px;" open>
        <summary>🗺️ 官方《五年真题详解》考点地图（2019–2023 · 共 ${em.rows.length} 条 · 点击表头排序，点击任意年份题号直接弹窗看题）</summary>
        <div class="inner-fold-body">
          <div style="display:flex;gap:10px;align-items:center;justify-content:space-between;margin-bottom:10px;flex-wrap:wrap;">
            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;flex:1;min-width:240px;">
              <input type="text" id="cpa-map-filter" class="gb-input" style="max-width:320px;" value="${esc(STATE.cpa.examMapFilter || "")}" placeholder="按章节或知识点关键词筛选考点地图..." />
              <span class="muted">当前显示 ${rows.length} / ${em.rows.length} 行</span>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-ghost" id="btn-cpa-map-expand">${isExpanded ? "↕ 收起紧凑高度" : "↕ 展开完整高度"}</button>
              <button type="button" class="btn btn-sm btn-primary" id="btn-cpa-map-fullscreen">⛶ 全屏全景地图</button>
            </div>
          </div>
          <div class="cpa-exam-map-wrap${isExpanded ? " expanded" : ""}">
            ${buildCpaExamMapTableHtml(rows, ms, "data-cpa-mapsort")}
          </div>
        </div>
      </details>
    `;
  }

  function openCpaExamMapModal() {
    const modal = document.getElementById("exam-map-modal");
    if (!modal || !DATA.cpaExamMap || !Array.isArray(DATA.cpaExamMap.rows)) return;
    if (!STATE.cpa.examMapModal) {
      STATE.cpa.examMapModal = { chapter: "ALL", minFreq: 0, kw: "" };
    }
    if (!STATE.cpa.examMapModal.kw && STATE.cpa.examMapFilter) {
      STATE.cpa.examMapModal.kw = STATE.cpa.examMapFilter;
    }
    renderCpaExamMapModalBody();
    modal.classList.remove("hidden");
  }

  function renderCpaExamMapModalBody() {
    const bodyEl = document.getElementById("exam-map-modal-body");
    const em = DATA.cpaExamMap;
    if (!bodyEl || !em || !Array.isArray(em.rows)) return;

    if (!STATE.cpa.examMapModal) STATE.cpa.examMapModal = { chapter: "ALL", minFreq: 0, kw: "" };
    if (!STATE.cpa.examMapSort) STATE.cpa.examMapSort = { col: "chapter", dir: "asc" };
    const st = STATE.cpa.examMapModal;

    const chMap = new Map();
    for (const r of em.rows) {
      const cid = r.chapter_id || "";
      if (!cid || chMap.has(cid)) continue;
      chMap.set(cid, {
        id: cid,
        name: r.chapter_name || "",
        num: parseChapterNum(cid, r.chapter_name),
      });
    }
    const chapters = Array.from(chMap.values()).sort(
      (a, b) => a.num - b.num || compareNaturalId(a.id, b.id)
    );

    const getFilteredModalRows = () => {
      const kw = (st.kw || "").trim().toLowerCase();
      const minF = Number(st.minFreq || 0);
      const filtered = em.rows.filter((r) => {
        if (st.chapter !== "ALL" && r.chapter_id !== st.chapter) return false;
        if (Number(r.freq_5y || 0) < minF) return false;
        if (kw) {
          const hit =
            (r.chapter_name || "").toLowerCase().includes(kw) ||
            (r.topic || "").toLowerCase().includes(kw) ||
            (r.chapter_id || "").toLowerCase().includes(kw);
          if (!hit) return false;
        }
        return true;
      });
      return getSortedCpaExamMapRows(filtered, STATE.cpa.examMapSort);
    };

    const renderTableOnly = () => {
      const rows = getFilteredModalRows();
      const host = bodyEl.querySelector("#cpa-map-modal-table-host");
      const cntEl = bodyEl.querySelector("#cpa-map-modal-count");
      if (cntEl) cntEl.textContent = `当前显示 ${rows.length} / ${em.rows.length} 行`;
      if (host) {
        host.innerHTML = buildCpaExamMapTableHtml(rows, STATE.cpa.examMapSort, "data-cpa-mapmodal-sort");
        host.querySelectorAll("[data-cpa-mapmodal-sort]").forEach((th) => {
          th.addEventListener("click", () => {
            const col = th.getAttribute("data-cpa-mapmodal-sort");
            toggleTableSort(STATE.cpa.examMapSort, col, col === "chapter" || col === "topic" ? "asc" : "desc");
            renderTableOnly();
          });
        });
      }
    };

    bodyEl.innerHTML = `
      <div class="exam-map-modal-controls">
        <label class="exam-map-modal-control-group">
          <span>章节</span>
          <select id="cpa-map-modal-ch" style="min-width:200px;">
            <option value="ALL">全部章节（${chapters.length}章）</option>
            ${chapters
              .map(
                (c) =>
                  `<option value="${esc(c.id)}" ${st.chapter === c.id ? "selected" : ""}>${esc(c.id)} ${esc(c.name)}</option>`
              )
              .join("")}
          </select>
        </label>
        <label class="exam-map-modal-control-group">
          <span>最低5年考频</span>
          <input type="range" id="cpa-map-modal-minfreq" min="0" max="5" step="1" value="${Number(st.minFreq || 0)}" style="width:120px;" />
          <strong id="cpa-map-modal-minfreq-val" style="min-width:44px;color:var(--primary);">≥ ${Number(st.minFreq || 0)} 次</strong>
        </label>
        <label class="exam-map-modal-control-group" style="flex:1;min-width:220px;">
          <span>关键词</span>
          <input type="text" id="cpa-map-modal-kw" class="gb-input" style="flex:1;min-width:180px;" value="${esc(st.kw || "")}" placeholder="搜索章节、考点主题..." />
        </label>
        <button type="button" class="btn btn-sm btn-ghost" id="cpa-map-modal-reset">↺ 重置</button>
        <span class="muted" id="cpa-map-modal-count" style="margin-left:auto;font-size:12.5px;"></span>
      </div>
      <div class="exam-map-modal-table-wrap" id="cpa-map-modal-table-host"></div>
    `;

    enhanceSearchableSelects(bodyEl);
    renderTableOnly();

    const chEl = bodyEl.querySelector("#cpa-map-modal-ch");
    const freqEl = bodyEl.querySelector("#cpa-map-modal-minfreq");
    const freqValEl = bodyEl.querySelector("#cpa-map-modal-minfreq-val");
    const kwEl = bodyEl.querySelector("#cpa-map-modal-kw");
    const resetEl = bodyEl.querySelector("#cpa-map-modal-reset");

    if (chEl) {
      chEl.addEventListener("change", () => {
        st.chapter = chEl.value;
        renderTableOnly();
      });
    }
    if (freqEl) {
      freqEl.addEventListener("input", () => {
        st.minFreq = Number(freqEl.value) || 0;
        if (freqValEl) freqValEl.textContent = `≥ ${st.minFreq} 次`;
        renderTableOnly();
      });
    }
    if (kwEl) {
      kwEl.addEventListener("input", () => {
        st.kw = kwEl.value;
        renderTableOnly();
      });
    }
    if (resetEl) {
      resetEl.addEventListener("click", () => {
        st.chapter = "ALL";
        st.minFreq = 0;
        st.kw = "";
        STATE.cpa.examMapSort = { col: "chapter", dir: "asc" };
        renderCpaExamMapModalBody();
      });
    }
  }

  const PB_VALID_SIDES = ["借", "贷", "借或贷", "贷或借", "差额", "差额借或贷"];

  function _yamlQuote(str) {
    const s = String(str == null ? "" : str);
    if (!s) return '""';
    const needsQuote =
      /^[\s\-?:,\[\]{}#&*!|>'"%@`]|[\s]$|[:#\n\r\t"]|\b(?:true|false|null|yes|no|on|off)\b/i.test(s) ||
      /^\d+(?:\.\d+)?$/.test(s);
    if (!needsQuote) return s;
    return '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "") + '"';
  }

  function serializePlaybookToYaml(pb) {
    if (!pb || typeof pb !== "object") return "";
    const out = [];
    out.push(`chapter_id: ${_yamlQuote(pb.chapter_id || "")}`);
    out.push(`chapter_title: ${_yamlQuote(pb.chapter_title || "")}`);
    out.push(`skeleton: ${_yamlQuote(pb.skeleton || "")}`);
    out.push("stages:");
    for (const stg of pb.stages || []) {
      out.push(`  - stage_id: ${_yamlQuote(stg.stage_id || "")}`);
      out.push(`    title: ${_yamlQuote(stg.title || stg.stage_id || "")}`);
      const plays = stg.plays || [];
      if (!plays.length) {
        out.push("    plays: []");
        continue;
      }
      out.push("    plays:");
      for (const pl of plays) {
        const pid = pl.id || pl.play_id || "";
        const pname = pl.name || pl.title || "";
        out.push(`      - id: ${_yamlQuote(pid)}`);
        out.push(`        name: ${_yamlQuote(pname)}`);
        if (pl.freq_tag) out.push(`        freq_tag: ${_yamlQuote(pl.freq_tag)}`);
        const triggers = Array.isArray(pl.triggers)
          ? pl.triggers.filter(Boolean)
          : pl.trigger
            ? [String(pl.trigger)]
            : [];
        if (triggers.length) {
          out.push("        triggers:");
          for (const t of triggers) out.push(`          - ${_yamlQuote(t)}`);
        } else {
          out.push("        triggers: []");
        }
        const gqs = Array.isArray(pl.guide_questions) ? pl.guide_questions.filter(Boolean) : [];
        if (gqs.length) {
          out.push("        guide_questions:");
          for (const g of gqs) out.push(`          - ${_yamlQuote(g)}`);
        }
        const steps = Array.isArray(pl.steps) ? pl.steps.filter(Boolean) : [];
        if (steps.length) {
          out.push("        steps:");
          for (const st of steps) out.push(`          - ${_yamlQuote(st)}`);
        } else {
          out.push("        steps: []");
        }
        const entries = Array.isArray(pl.entries) ? pl.entries.filter((e) => e && Array.isArray(e.lines) && e.lines.length) : [];
        if (entries.length) {
          out.push("        entries:");
          for (const en of entries) {
            out.push(`          - label: ${_yamlQuote(en.label || "核心分录")}`);
            out.push("            lines:");
            for (const ln of en.lines || []) {
              const parts = [
                `side: ${_yamlQuote(ln.side || "借")}`,
                `account: ${_yamlQuote(ln.account || "")}`,
              ];
              if (ln.basis) parts.push(`basis: ${_yamlQuote(ln.basis)}`);
              out.push(`              - {${parts.join(", ")}}`);
            }
          }
        } else {
          out.push("        entries: []");
        }
        const pitfalls = Array.isArray(pl.pitfalls)
          ? pl.pitfalls.filter(Boolean)
          : Array.isArray(pl.traps)
            ? pl.traps.filter(Boolean)
            : [];
        if (pitfalls.length) {
          out.push("        pitfalls:");
          for (const pf of pitfalls) out.push(`          - ${_yamlQuote(pf)}`);
        } else {
          out.push("        pitfalls: []");
        }
        const ev = pl.evidence || {};
        const evQs = Array.isArray(ev.questions) ? ev.questions.filter(Boolean) : [];
        const evExs = Array.isArray(ev.examples) ? ev.examples.filter(Boolean) : [];
        out.push("        evidence:");
        if (evQs.length) {
          out.push(`          questions: [${evQs.map((q) => _yamlQuote(q)).join(", ")}]`);
        } else {
          out.push("          questions: []");
        }
        if (evExs.length) {
          out.push(`          examples: [${evExs.map((x) => _yamlQuote(x)).join(", ")}]`);
        } else {
          out.push("          examples: []");
        }
        out.push(`        status: ${_yamlQuote(pl.status || "verified")}`);
      }
    }
    return out.join("\n") + "\n";
  }

  function _cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function _saveCustomChapterPlaybook(chId, pbObj) {
    USER_DATA.cpaPlaybooksCustom[chId] = pbObj;
    saveStorageMap(STORAGE_KEYS.cpaPlaybooksCustom, USER_DATA.cpaPlaybooksCustom);
    syncUnifiedLocalData();
    bumpUnsavedChanges();
  }

  function _nextPlayIdForChapter(chPb, chId) {
    let maxN = 0;
    const re = new RegExp(`^${chId}-P(\\d+)$`, "i");
    for (const stg of chPb.stages || []) {
      for (const pl of stg.plays || []) {
        const m = String(pl.id || pl.play_id || "").match(re);
        if (m) maxN = Math.max(maxN, parseInt(m[1], 10));
      }
    }
    return `${chId}-P${String(maxN + 1).padStart(2, "0")}`;
  }

  function _buildEntryLineEditorRowHtml(line) {
    const side = (line && line.side) || "借";
    const acct = (line && line.account) || "";
    const basis = (line && line.basis) || "";
    return `
      <div class="pb-entry-line-row" data-pb-line-row>
        <select data-pb-line-side>
          ${PB_VALID_SIDES.map((s) => `<option value="${esc(s)}" ${side === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
        </select>
        <input type="text" data-pb-line-acct value="${esc(acct)}" placeholder="会计科目（如：银行存款）" />
        <input type="text" data-pb-line-basis value="${esc(basis)}" placeholder="金额口径/算式（可选）" />
        <button type="button" class="btn btn-sm btn-danger-ghost" data-pb-del-line title="删除此行">×</button>
      </div>`;
  }

  function _buildEntryBlockEditorHtml(entry) {
    const lbl = (entry && entry.label) || "";
    const lines = entry && Array.isArray(entry.lines) && entry.lines.length
      ? entry.lines
      : [{ side: "借", account: "", basis: "" }, { side: "贷", account: "", basis: "" }];
    return `
      <div class="pb-entry-editor-card" data-pb-entry-block>
        <div class="pb-entry-editor-head">
          <input type="text" data-pb-entry-label value="${esc(lbl)}" placeholder="分录块标题（如：取得控制权初始确认）" />
          <button type="button" class="btn btn-sm btn-danger-ghost" data-pb-del-entry>🗑️ 删除分录块</button>
        </div>
        <div class="pb-entry-lines-list" data-pb-lines-list>
          ${lines.map((ln) => _buildEntryLineEditorRowHtml(ln)).join("")}
        </div>
        <div>
          <button type="button" class="btn btn-sm btn-ghost" data-pb-add-line>➕ 添加分录行</button>
        </div>
      </div>`;
  }

  function openPlaybookCardEditor(chId, stageId, playId) {
    const modal = document.getElementById("playbook-card-modal");
    const titleEl = document.getElementById("pb-modal-title");
    const subEl = document.getElementById("pb-modal-sub");
    const bodyEl = document.getElementById("pb-modal-body");
    const basePb = getEffectiveChapterPlaybook(chId);
    if (!modal || !bodyEl || !basePb) return;

    const pbCopy = _cloneJson(basePb);
    const stageObj = (pbCopy.stages || []).find((s) => s.stage_id === stageId) || (pbCopy.stages || [])[0];
    if (!stageObj) return;
    const existingIdx = playId
      ? (stageObj.plays || []).findIndex((p) => (p.id || p.play_id) === playId)
      : -1;
    const isEdit = existingIdx >= 0;
    const playObj = isEdit
      ? stageObj.plays[existingIdx]
      : {
          id: _nextPlayIdForChapter(pbCopy, chId),
          name: "",
          freq_tag: "",
          triggers: [],
          guide_questions: [],
          steps: [],
          entries: [],
          pitfalls: [],
          evidence: { questions: [], examples: [] },
          status: "verified",
        };

    const np = normalizePlay(playObj);
    const triggerLines = Array.isArray(playObj.triggers)
      ? playObj.triggers.filter(Boolean).join("\n")
      : playObj.trigger
        ? String(playObj.trigger)
        : "";
    const guideLines = (np.guideQuestions || []).join("\n");
    const stepLines = (np.steps || []).join("\n");
    const pitfallLines = (np.pitfalls || []).join("\n");

    if (titleEl) {
      titleEl.textContent = isEdit
        ? `✏️ 编辑卡片 · ${playObj.id || playObj.play_id || ""}`
        : `➕ 新增实战套路卡片 · ${playObj.id}`;
    }
    if (subEl) {
      subEl.textContent = `${chId} ${pbCopy.chapter_title || ""} ｜ ${stageObj.title || stageObj.stage_id}`;
    }

    bodyEl.innerHTML = `
      <form id="pb-card-edit-form" class="pb-edit-form">
        <div class="pb-edit-grid-2">
          <div class="field-group">
            <span class="field-label">卡片名称（name）*</span>
            <input type="text" id="pb-f-name" value="${esc(np.title)}" placeholder="请输入通用准则通法标题..." required />
          </div>
          <div class="field-group">
            <span class="field-label">考频标签（freq_tag）</span>
            <input type="text" id="pb-f-freq" value="${esc(np.freqTag)}" placeholder="如：5年5考 · 必考" />
          </div>
        </div>

        <div class="field-group">
          <span class="field-label">触发信号（triggers，每行一条）</span>
          <textarea id="pb-f-triggers" rows="2" placeholder="每行一条触发条件/常见考法语境...">${esc(triggerLines)}</textarea>
        </div>

        <div class="field-group">
          <span class="field-label">苏格拉底引导提问（guide_questions，每行一条）</span>
          <textarea id="pb-f-guides" rows="2" placeholder="每行一条审题反问提示（供刷题提示阶梯使用）...">${esc(guideLines)}</textarea>
        </div>

        <div class="field-group">
          <span class="field-label">解题通法与核心思路（steps，每行一步）</span>
          <textarea id="pb-f-steps" rows="4" placeholder="每行一步判断逻辑或计算步骤...">${esc(stepLines)}</textarea>
        </div>

        <div class="field-group">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
            <span class="field-label" style="margin:0;">会计分录块（entries，纯判断/计算类可留空）</span>
            <button type="button" class="btn btn-sm btn-ghost" id="pb-add-entry-btn">➕ 新增分录块</button>
          </div>
          <div id="pb-entries-editor" class="pb-entries-editor">
            ${(np.entries || []).map((en) => _buildEntryBlockEditorHtml(en)).join("")}
          </div>
        </div>

        <div class="field-group">
          <span class="field-label">考场刹车与易错坑（pitfalls，每行一条）</span>
          <textarea id="pb-f-pitfalls" rows="3" placeholder="每行一条易错点/准则红线...">${esc(pitfallLines)}</textarea>
        </div>

        <div class="pb-modal-footer">
          ${isEdit ? `<button type="button" class="btn btn-danger-ghost btn-sm" id="pb-delete-card-btn">🗑️ 删除本卡</button>` : `<span></span>`}
          <div class="pb-modal-footer-right">
            <button type="button" class="btn btn-ghost btn-sm" data-close-modal="playbook-card-modal">取消</button>
            <button type="submit" class="btn btn-primary btn-sm">💾 保存卡片</button>
          </div>
        </div>
      </form>
    `;

    const entriesWrap = document.getElementById("pb-entries-editor");
    document.getElementById("pb-add-entry-btn")?.addEventListener("click", () => {
      if (!entriesWrap) return;
      const tmpDiv = document.createElement("div");
      tmpDiv.innerHTML = _buildEntryBlockEditorHtml({ label: "", lines: [{ side: "借", account: "", basis: "" }, { side: "贷", account: "", basis: "" }] });
      entriesWrap.appendChild(tmpDiv.firstElementChild);
    });

    entriesWrap?.addEventListener("click", (ev) => {
      const addLineBtn = ev.target.closest("[data-pb-add-line]");
      if (addLineBtn) {
        const block = addLineBtn.closest("[data-pb-entry-block]");
        const list = block?.querySelector("[data-pb-lines-list]");
        if (list) {
          const tmpDiv = document.createElement("div");
          tmpDiv.innerHTML = _buildEntryLineEditorRowHtml({ side: "借", account: "", basis: "" });
          list.appendChild(tmpDiv.firstElementChild);
        }
        return;
      }
      const delLineBtn = ev.target.closest("[data-pb-del-line]");
      if (delLineBtn) {
        delLineBtn.closest("[data-pb-line-row]")?.remove();
        return;
      }
      const delEntryBtn = ev.target.closest("[data-pb-del-entry]");
      if (delEntryBtn) {
        delEntryBtn.closest("[data-pb-entry-block]")?.remove();
      }
    });

    document.getElementById("pb-delete-card-btn")?.addEventListener("click", () => {
      if (!window.confirm(`确定删除卡片「${playObj.id} ${np.title}」吗？可随时通过「恢复默认卡片」撤销。`)) return;
      stageObj.plays.splice(existingIdx, 1);
      _saveCustomChapterPlaybook(chId, pbCopy);
      modal.classList.add("hidden");
      renderCpaNotes();
      showToast(`🗑️ 已删除卡片 ${playObj.id}`);
    });

    document.getElementById("pb-card-edit-form")?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const splitLines = (id) =>
        String(document.getElementById(id)?.value || "")
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);

      const newName = String(document.getElementById("pb-f-name")?.value || "").trim();
      if (!newName) {
        showToast("⚠️ 卡片名称不能为空", "warn");
        return;
      }
      const newFreq = String(document.getElementById("pb-f-freq")?.value || "").trim();
      const newTriggers = splitLines("pb-f-triggers");
      const newGuides = splitLines("pb-f-guides");
      const newSteps = splitLines("pb-f-steps");
      const newPitfalls = splitLines("pb-f-pitfalls");

      const newEntries = [];
      entriesWrap?.querySelectorAll("[data-pb-entry-block]").forEach((blk) => {
        const lbl = String(blk.querySelector("[data-pb-entry-label]")?.value || "").trim() || "核心分录";
        const lines = [];
        blk.querySelectorAll("[data-pb-line-row]").forEach((row) => {
          const side = String(row.querySelector("[data-pb-line-side]")?.value || "借").trim();
          const account = String(row.querySelector("[data-pb-line-acct]")?.value || "").trim();
          const basis = String(row.querySelector("[data-pb-line-basis]")?.value || "").trim();
          if (account) {
            const lnObj = { side, account };
            if (basis) lnObj.basis = basis;
            lines.push(lnObj);
          }
        });
        if (lines.length) {
          newEntries.push({ label: lbl, lines });
        }
      });

      const updatedPlay = {
        ...playObj,
        id: playObj.id || playObj.play_id || _nextPlayIdForChapter(pbCopy, chId),
        name: newName,
        freq_tag: newFreq,
        triggers: newTriggers,
        guide_questions: newGuides,
        steps: newSteps,
        entries: newEntries,
        pitfalls: newPitfalls,
        evidence: playObj.evidence || { questions: [], examples: [] },
        status: playObj.status || "verified",
      };
      delete updatedPlay.title;
      delete updatedPlay.trigger;
      delete updatedPlay.traps;

      if (isEdit) {
        stageObj.plays[existingIdx] = updatedPlay;
      } else {
        if (!Array.isArray(stageObj.plays)) stageObj.plays = [];
        stageObj.plays.push(updatedPlay);
      }
      _saveCustomChapterPlaybook(chId, pbCopy);
      modal.classList.add("hidden");
      renderCpaNotes();
      showToast(`💾 已保存卡片 ${updatedPlay.id}（卡片视图与挖空自测已实时同步）`, "success");
    });

    modal.classList.remove("hidden");
  }

  function renderPlaybookStageCardsHtml(chPb, chId) {
    if (!chPb || !Array.isArray(chPb.stages) || !chPb.stages.length) return "";
    const resolvedChId = chId || chPb.chapter_id || "";
    const hasCustomPb = Boolean(resolvedChId && USER_DATA.cpaPlaybooksCustom && USER_DATA.cpaPlaybooksCustom[resolvedChId]);
    const stagesHtml = chPb.stages
      .map((stg) => {
        const plays = stg.plays || [];
        const playsHtml = plays.length
          ? plays
              .map((pl) => {
                const np = normalizePlay(pl);
                const titleTxt = np.id ? `${np.id} ${np.title}` : np.title;
                const stepsHtml = np.steps.length
                  ? `<ol class="playbook-steps">${np.steps.map((st) => `<li>${formatInlineMdLite(st)}</li>`).join("")}</ol>`
                  : "";
                const entriesHtml = np.entries.length
                  ? np.entries
                      .map((e) => {
                        const lines = (e.lines || []).map((ln) => ({
                          side: ln.side || "借",
                          account: ln.account || "",
                          basis: ln.basis || "",
                        }));
                        const lblHtml = e.label ? `<div class="je-block-title">${esc(e.label)}</div>` : "";
                        return `<div class="je-block-wrap">${lblHtml}${entryLinesToCardHtml(lines, false)}</div>`;
                      })
                      .join("")
                  : "";
                const pitfallsHtml = np.pitfalls.length
                  ? `<ul class="playbook-traps">${np.pitfalls.map((tr) => `<li>⚠️ ${formatInlineMdLite(stripLeadingWarn(tr))}</li>`).join("")}</ul>`
                  : "";
                const priAttr = Array.isArray(np.primaryQids)
                  ? ` data-jump-primary-qids="${esc(np.primaryQids.join(","))}"`
                  : "";
                const chAttr = resolvedChId ? ` data-jump-pb-ch="${esc(resolvedChId)}"` : "";
                const jumpBtn = np.qids.length
                  ? `<button type="button" class="btn btn-sm btn-ghost" data-jump-qids="${esc(np.qids.join(","))}" data-jump-title="${esc(titleTxt)}"${priAttr}${chAttr}>🚀 关联真题 (${np.qids.length}题)</button>`
                  : "";
                const editBtn = resolvedChId
                  ? `<button type="button" class="btn btn-sm btn-ghost pb-edit-btn" data-pb-edit-play="${esc(np.id)}" data-pb-stage="${esc(stg.stage_id || "")}" data-pb-ch="${esc(resolvedChId)}">✏️ 编辑</button>`
                  : "";
                return `
                  <div class="playbook-play-card">
                    <div class="playbook-play-head">
                      <strong>${esc(titleTxt)}</strong>
                      ${renderPlayFreqBadgeHtml(np)}
                      ${jumpBtn}
                      ${editBtn}
                    </div>
                    ${np.trigger ? `<div style="font-size:12.5px;color:#475569;margin-bottom:4px;"><strong>触发条件：</strong>${formatInlineMdLite(np.trigger)}</div>` : ""}
                    ${stepsHtml}
                    ${entriesHtml}
                    ${pitfallsHtml}
                  </div>`;
              })
              .join("")
          : `<div class="muted" style="font-size:12.5px;padding:4px 2px;">本阶段暂无套路卡片，可点击右上角「➕ 新增卡片」创建。</div>`;
        const addBtn = resolvedChId
          ? `<button type="button" class="btn btn-sm btn-ghost" data-pb-add-stage="${esc(stg.stage_id || "")}" data-pb-ch="${esc(resolvedChId)}">➕ 新增卡片</button>`
          : "";
        return `
          <div class="playbook-stage-card">
            <div class="playbook-stage-head">
              <h4 class="playbook-stage-title">${esc(stg.title || stg.stage_id || "")}</h4>
              ${addBtn}
            </div>
            ${playsHtml}
          </div>`;
      })
      .join("");
    if (!stagesHtml) return "";
    const toolbarHtml = resolvedChId
      ? `<div class="pb-card-toolbar">
          <span class="muted" style="font-size:12.5px;">${hasCustomPb ? "✨ 当前显示本机自定义编辑后的套路卡片（已同步至挖空自测）" : "💡 点击任意卡片右上角「✏️ 编辑」可可视化修改，支持导出标准 YAML"}</span>
          <div class="pb-card-toolbar-actions">
            <button type="button" class="btn btn-sm btn-primary" id="pb-export-yaml-btn" data-pb-ch="${esc(resolvedChId)}">⬇️ 导出本章 YAML</button>
            ${hasCustomPb ? `<button type="button" class="btn btn-sm btn-ghost" id="pb-reset-custom-btn" data-pb-ch="${esc(resolvedChId)}">↺ 恢复默认卡片</button>` : ""}
          </div>
        </div>`
      : "";
    return `
      <details class="inner-fold" open style="margin-bottom:12px;">
        <summary>🧭 本章实战套路卡片视图（解题通法与核心思路 · 支持真题直达与可视化编辑）</summary>
        <div class="inner-fold-body">${toolbarHtml}${stagesHtml}</div>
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

  function renderClozePlayPromptHtml(np, tier) {
    const hasEntries = np.entries && np.entries.length > 0;
    if (tier === "exam") {
      return `<div class="readable-text" style="padding:8px 10px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;">
        <strong>🔴 考场盲写模式（仅给触发条件）：</strong><br/>${
          hasEntries
            ? "请合书独立写出本场景的核心解题思路、会计分录方向、科目及金额计算口径。"
            : "请合书独立复述本场景的判定标准、计算公式或核心解题步骤与考场红线。"
        }
      </div>`;
    }
    if (!hasEntries) {
      if (tier === "hint" && np.steps.length) {
        return `<div class="readable-text" style="padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
          <strong>🟢 核心思路提纲提示（共 ${np.steps.length} 步，请补全要点）：</strong>
          <ol class="playbook-steps" style="margin-top:4px;">${np.steps
            .map((st) => {
              const plain = String(st).replace(/\*\*|`/g, "");
              const colonIdx = plain.search(/[:：]/);
              const lead = colonIdx > 0 && colonIdx <= 18 ? plain.slice(0, colonIdx + 1) : plain.slice(0, 10);
              return `<li>${esc(lead)} <code>________</code></li>`;
            })
            .join("")}</ol>
        </div>`;
      }
      if (tier === "standard") {
        return `<div class="readable-text" style="padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
          <strong>🔵 核心通法自测：</strong>请合书按步骤口述/默写本考点的判定逻辑与核心思路（共 <strong>${Math.max(np.steps.length, 1)}</strong> 步）及常见易错坑。
        </div>`;
      }
      return `<div class="readable-text" style="padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
        <strong>🟠 全白板默写：</strong>请独立写出完整解题思路、口径公式与考场刹车红线。
      </div>`;
    }
    return np.entries
      .map((e) => {
        const lines = (e.lines || []).map((ln) => {
          const rawAcct = ln.account || "";
          const rawSide = ln.side || "借";
          const rawBasis = ln.basis || "";
          if (tier === "hint") {
            return { side: rawSide, account: _maskAcctHint(rawAcct), basis: rawBasis };
          }
          if (tier === "standard") {
            return { side: "？", account: "________", basis: rawBasis ? "口径自填" : "" };
          }
          return { side: "？", account: "________", basis: "" };
        });
        const lblHtml = e.label ? `<div class="je-block-title">${esc(e.label)}</div>` : "";
        return `<div class="je-block-wrap">${lblHtml}${entryLinesToCardHtml(lines, false)}</div>`;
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
        allPlays.push({ stageTitle: stg.title || stg.stage_id || "", np: normalizePlay(pl) });
      }
    }
    if (!allPlays.length) return "";

    let okCnt = 0;
    let forgotCnt = 0;
    for (const { np } of allPlays) {
      const rec = USER_DATA.cpaClozeSelf[np.id];
      if (rec) {
        if (rec.ok) okCnt++;
        else forgotCnt++;
      }
    }

    const filtered = allPlays.filter(({ np }) => {
      const rec = USER_DATA.cpaClozeSelf[np.id];
      if (filterMode === "forgot") return rec && rec.ok === false;
      if (filterMode === "todo") return !rec;
      return true;
    });

    const tiers = [
      ["hint", "🟢 入门（遮科目/要点）"],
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
        解题通法与核心思路自测进度：✅ 会了 <strong>${okCnt}</strong> / ${allPlays.length} ｜ ❌ 忘了 <strong>${forgotCnt}</strong>（记录本地持久化并计入 SGD 诊断）
      </div>
      ${
        filtered.length
          ? filtered
              .map(({ stageTitle, np }) => {
                const pid = np.id || np.title;
                const titleTxt = np.id ? `${np.id} ${np.title}` : np.title;
                const rec = USER_DATA.cpaClozeSelf[pid];
                const cardCls = rec ? (rec.ok ? "is-ok" : "is-forgot") : "";
                const statusTxt = rec ? (rec.ok ? "✅ 上次：会了" : "❌ 上次：忘了") : "⬜ 未自测";
                const stepsHtml = np.steps.length
                  ? `<div style="font-size:12.5px;font-weight:600;color:#166534;margin-bottom:4px;">🧭 解题通法与核心思路：</div><ol class="playbook-steps">${np.steps.map((s) => `<li>${formatInlineMdLite(s)}</li>`).join("")}</ol>`
                  : "";
                const fullEntriesHtml = np.entries
                  .map((e) => {
                    const lines = (e.lines || []).map((ln) => ({
                      side: ln.side || "借",
                      account: ln.account || "",
                      basis: ln.basis || "",
                    }));
                    const lblHtml = e.label ? `<div class="je-block-title">${esc(e.label)}</div>` : "";
                    return `<div class="je-block-wrap">${lblHtml}${entryLinesToCardHtml(lines, false)}</div>`;
                  })
                  .join("");
                const pitfallsHtml = np.pitfalls.length
                  ? `<ul class="playbook-traps">${np.pitfalls.map((tr) => `<li>⚠️ ${formatInlineMdLite(stripLeadingWarn(tr))}</li>`).join("")}</ul>`
                  : "";
                const revealLabel = np.entries.length ? "👁️ 揭晓核心思路与分录" : "👁️ 揭晓核心思路与易错坑";
                return `
                  <div class="cloze-card ${cardCls}" data-cloze-card="${esc(pid)}">
                    <div class="playbook-play-head space-between">
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <strong>${esc(titleTxt)}</strong>
                        ${renderPlayFreqBadgeHtml(np)}
                        <span class="muted" style="font-size:12px;">[${esc(stageTitle)}]</span>
                      </div>
                      <span class="muted" style="font-size:12px;">${statusTxt}</span>
                    </div>
                    ${np.trigger ? `<div style="font-size:13px;color:#334155;margin-bottom:6px;"><strong>触发条件：</strong>${formatInlineMdLite(np.trigger)}</div>` : ""}
                    ${renderClozePlayPromptHtml(np, tier)}
                    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px;">
                      <button type="button" class="btn btn-sm btn-ghost" data-cloze-reveal="${esc(pid)}">${revealLabel}</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-cloze-rate="${esc(pid)}" data-rate-ok="1">✅ 会了</button>
                      <button type="button" class="btn btn-sm btn-ghost" data-cloze-rate="${esc(pid)}" data-rate-ok="0">❌ 忘了</button>
                    </div>
                    <div class="cloze-reveal-box hidden" data-cloze-answer="${esc(pid)}">
                      ${stepsHtml}
                      ${fullEntriesHtml}
                      ${pitfallsHtml}
                    </div>
                  </div>`;
              })
              .join("")
          : `<div class="empty-state">当前筛选下没有匹配的套路卡片。</div>`
      }
    `;
  }

  function toggleMarkmapFullscreen(forceVal) {
    const st = STATE.cpa;
    const next = typeof forceVal === "boolean" ? forceVal : !st.mmFullscreen;
    st.mmFullscreen = next;
    const shell = document.getElementById("cpa-markmap-shell");
    const btn = document.getElementById("cpa-mm-fullscreen");
    if (shell) shell.classList.toggle("is-fullscreen", next);
    if (btn) {
      btn.textContent = next ? "✖ 退出全屏 (Esc)" : "⛶ 全屏";
      btn.classList.toggle("btn-danger-solid", next);
      btn.classList.toggle("btn-ghost", !next);
    }
    document.body.style.overflow = next ? "hidden" : "";
    setTimeout(() => {
      try {
        window.__gteduMarkmap?.fit();
      } catch (_) {}
    }, 60);
  }

  function renderCpaNotes() {
    const body = document.getElementById("cpa-tab-body");
    if (!body) return;
    updateCpaGlobalFilterBar();
    const bundle = DATA.cpaNotes || { chapters: {} };
    const pbChapters = getEffectivePlaybooksMap();
    const st = STATE.cpa;
    if (!st.noteScope) st.noteScope = "fullbook";
    if (!st.noteEdition) st.noteEdition = "coach";

    const chOpts = (DATA.cpaTax && DATA.cpaTax.l2_units ? DATA.cpaTax.l2_units : [])
      .slice()
      .sort((a, b) => parseChapterNum(a.id, a.name) - parseChapterNum(b.id, b.name) || compareNaturalId(a.id, b.id))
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

    const activeChPb = getEffectiveChapterPlaybook(st.noteScope);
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
    const hasCustom = Object.prototype.hasOwnProperty.call(USER_DATA.cpaNotesCustom, noteKey);
    const activeMd = hasCustom ? USER_DATA.cpaNotesCustom[noteKey] : defaultMd;
    const customDiffers = hasCustom && USER_DATA.cpaNotesCustom[noteKey] !== defaultMd;

    const customBannerHtml = customDiffers
      ? `<div class="note-update-banner">
          <span>ℹ️ 当前显示的是你在本机自定义保存的版本；官方基准笔记可能已更新（含最新解题通法与核心思路）。</span>
          <button type="button" class="btn btn-sm btn-ghost" id="cpa-note-reset-banner">↩️ 恢复基准版本</button>
        </div>`
      : "";

    const topVisualBlock =
      st.noteEdition === "coach"
        ? `<div class="markmap-shell ${st.mmFullscreen ? "is-fullscreen" : ""}" id="cpa-markmap-shell">
            <div class="markmap-toolbar">
              <span class="muted" style="font-size:12px;">思维导图视图（默认折叠至第2层 · 支持滚轮缩放 / 拖拽平移 / 点击节点展开）</span>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-ghost" id="cpa-mm-card-toggle">${st.mmCardMode ? "🔀 分录：多行卡" : "🔀 分录：紧凑单行"}</button>
                <button type="button" class="btn btn-sm btn-ghost" id="cpa-mm-expand-all">展开全部</button>
                <button type="button" class="btn btn-sm btn-ghost" id="cpa-mm-fold-2">折叠至2级</button>
                <button type="button" class="btn btn-sm btn-ghost" id="cpa-mm-fit">适应画布</button>
                <button type="button" class="btn btn-sm ${st.mmFullscreen ? "btn-danger-solid" : "btn-ghost"}" id="cpa-mm-fullscreen">${st.mmFullscreen ? "✖ 退出全屏 (Esc)" : "⛶ 全屏"}</button>
              </div>
            </div>
            <div class="markmap-box" id="cpa-markmap-box"><svg id="cpa-markmap-svg"></svg></div>
          </div>
          ${renderPlaybookStageCardsHtml(activeChPb, st.noteScope)}`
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

        ${customBannerHtml}
        ${topVisualBlock}

        ${
          st.noteEdition === "student" && activeChPb
            ? `<details class="inner-fold" style="margin-top:10px;"><summary>📝 展开传统 Markdown 挖空文本（可编辑/下载）</summary><div class="inner-fold-body">${editorHtml}</div></details>`
            : editorHtml
        }
      </div>
    `;

    if (st.noteEdition === "coach") {
      document.body.style.overflow = st.mmFullscreen ? "hidden" : "";
      renderMarkmapIntoSvg("cpa-markmap-svg", transformMdForMarkmap(activeMd), 2);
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
        toggleMarkmapFullscreen();
      });

      // Playbook card-level visual editor & YAML export bindings
      body.querySelectorAll("[data-pb-edit-play]").forEach((btn) => {
        btn.addEventListener("click", () => {
          openPlaybookCardEditor(
            btn.getAttribute("data-pb-ch"),
            btn.getAttribute("data-pb-stage"),
            btn.getAttribute("data-pb-edit-play")
          );
        });
      });
      body.querySelectorAll("[data-pb-add-stage]").forEach((btn) => {
        btn.addEventListener("click", () => {
          openPlaybookCardEditor(
            btn.getAttribute("data-pb-ch"),
            btn.getAttribute("data-pb-add-stage"),
            null
          );
        });
      });
      document.getElementById("pb-export-yaml-btn")?.addEventListener("click", (ev) => {
        const chId = ev.currentTarget.getAttribute("data-pb-ch");
        const curPb = getEffectiveChapterPlaybook(chId);
        if (!curPb) return;
        const yamlStr = serializePlaybookToYaml(curPb);
        const blob = new Blob([yamlStr], { type: "text/yaml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${chId}.yaml`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`⬇️ 已导出 ${chId}.yaml`, "success");
      });
      document.getElementById("pb-reset-custom-btn")?.addEventListener("click", (ev) => {
        const chId = ev.currentTarget.getAttribute("data-pb-ch");
        if (!chId) return;
        if (!window.confirm(`确定恢复 ${chId} 为官方默认套路卡片吗？当前本机编辑将被清除。`)) return;
        delete USER_DATA.cpaPlaybooksCustom[chId];
        saveStorageMap(STORAGE_KEYS.cpaPlaybooksCustom, USER_DATA.cpaPlaybooksCustom);
        syncUnifiedLocalData();
        bumpUnsavedChanges();
        renderCpaNotes();
        showToast(`↺ 已恢复 ${chId} 默认套路卡片`);
      });
    } else {
      if (st.mmFullscreen) {
        st.mmFullscreen = false;
        document.body.style.overflow = "";
      }
      if (activeChPb) {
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
    }

    const doResetNote = () => {
      delete USER_DATA.cpaNotesCustom[noteKey];
      saveStorageMap(STORAGE_KEYS.cpaNotesCustom, USER_DATA.cpaNotesCustom);
      syncUnifiedLocalData();
      bumpUnsavedChanges();
      renderCpaNotes();
      showToast("↩️ 已恢复为官方基准版本");
    };

    document.getElementById("cpa-note-scope")?.addEventListener("change", (e) => {
      const nextScope = e.target.value;
      st.noteScope = nextScope;
      if (/^CH\d+$/i.test(nextScope)) {
        const u = ((DATA.cpaTax && DATA.cpaTax.l2_units) || []).find((x) => x.id === nextScope);
        syncCpaKnowledge(u ? u.l1_id : "ALL", nextScope, "ALL", "notes");
      }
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
      if (st.noteEdition === "coach") {
        renderMarkmapIntoSvg("cpa-markmap-svg", transformMdForMarkmap(val), 2);
      }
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
    document.getElementById("cpa-note-reset")?.addEventListener("click", doResetNote);
    document.getElementById("cpa-note-reset-banner")?.addEventListener("click", doResetNote);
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
        STATE.cpa.prac.statusFilter = "all";
        syncCpaKnowledge(u ? u.l1_id : "ALL", chId, "ALL", "sgd");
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
        syncCpaKnowledge(u ? u.l1_id : "ALL", chId, "ALL", "sgd");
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

  function renderMarkmapIntoSvg(svgId, mdText, initialExpandLevel = 2) {
    const svgEl = document.getElementById(svgId);
    if (!svgEl) return;
    try {
      if (window.markmap && window.markmap.Transformer && window.markmap.Markmap) {
        const transformer = new window.markmap.Transformer();
        const { root } = transformer.transform(mdText || "");
        svgEl.innerHTML = "";
        window.__gteduMarkmap = window.markmap.Markmap.create(
          svgEl,
          {
            initialExpandLevel,
            autoFit: true,
            maxWidth: 460,
            spacingVertical: 10,
          },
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
    document.getElementById("exam-map-modal")?.classList.add("hidden");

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
    p.statusFilter = "all";
    syncCpaKnowledge(targetQ.l1_id || "ALL", targetQ.l2_id || "ALL", targetQ.l3_id || "ALL", "jump");
    const nextYrMin = Math.min(p.yrMin, targetQ.year);
    const nextYrMax = Math.max(p.yrMax, targetQ.year);
    const nextQtypes = p.qtypes.includes(targetQ.qtype) ? p.qtypes : [...p.qtypes, targetQ.qtype];
    const nextScope = p.scope === "official5" && targetQ.is_official_core === false ? "all" : (nextYrMin !== p.yrMin || nextYrMax !== p.yrMax ? "custom" : p.scope);
    let nextStd = p.standardsFilter || "all";
    if (nextStd === "compliant" && targetQ.compliant_current === false) nextStd = "all";
    if (nextStd === "non_compliant" && targetQ.compliant_current !== false) nextStd = "all";
    syncCpaSharedFilters({ scope: nextScope, yrMin: nextYrMin, yrMax: nextYrMax, standardsFilter: nextStd, qtypes: nextQtypes });

    const qtSet = new Set(p.qtypes);
    const useTree = hasCpaTextbookTree();
    const filtered = dfAll.filter((q) => {
      if (!matchesCpaScopeAndStandards(q, p.scope, p.yrMin, p.yrMax, p.standardsFilter) || !qtSet.has(q.qtype)) return false;
      if (useTree) return matchesCpaTreeFilter(q, p.ch, p.sec, p.kp, Boolean(p.includeCross));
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
    const toastPath = (targetQ.primary_kp_id && formatKpDisplayPath(targetQ.primary_kp_id)) || `${targetQ.l2_short || targetQ.l2_id} › ${targetQ.l3_name || targetQ.l3_id}`;
    showToast(`🎯 已定位至「${toastPath}」`);
  }

  function openQuestionModal(qids, title, opts = {}) {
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

    const hasExplicitPri = Array.isArray(opts.primaryQids);
    const pbChId = opts.chapterId || "";
    const showFilterBar = Boolean(opts.isPlaybookModal || hasExplicitPri);

    if (ttlEl) ttlEl.textContent = title || "真题精准直达";
    if (subEl) subEl.textContent = `原位弹窗精览（点击右上角或卡片按钮可全屏定位至分层分类主考点）`;
    STATE.cpa._lastModal = { qids, title, opts };
    const stuBtn = document.getElementById("qmodal-stu-toggle");
    if (stuBtn) {
      stuBtn.textContent = STATE.cpa.qmodalStuMode ? "🧑‍🎓 刷题模式" : "🧑‍🏫 教师模式";
    }

    const allMatched = idList.map((id) => qLookup[id]).filter(Boolean);
    const priIdSet = hasExplicitPri ? new Set(opts.primaryQids) : null;
    const priMatched = showFilterBar
      ? priIdSet
        ? allMatched.filter((q) => priIdSet.has(q.question_id))
        : pbChId
          ? allMatched.filter((q) => (q.chapter_id || q.l2_id) === pbChId)
          : allMatched
      : allMatched;
    const includeCross = Boolean(STATE.cpa.modalIncludeCross);
    const matched = showFilterBar ? (includeCross ? allMatched : priMatched) : allMatched;

    if (fsBtn) {
      if (matched.length) {
        fsBtn.classList.remove("hidden");
        fsBtn.setAttribute("data-fullscreen-qid", matched[0].question_id);
      } else {
        fsBtn.classList.add("hidden");
      }
    }

    const filterBarHtml = showFilterBar && allMatched.length
      ? `
        <div class="cpa-qmodal-filterbar">
          <div class="chip-group">
            <button type="button" class="chip chip-sm ${!includeCross ? "active" : ""}" data-qmodal-cross="0">🎯 只看主考点（${priMatched.length}）</button>
            <button type="button" class="chip chip-sm ${includeCross ? "active" : ""}" data-qmodal-cross="1">🔗 含综合与跨章联动（${allMatched.length}）</button>
          </div>
          <span class="muted" style="font-size:12px;">${!includeCross ? "当前仅展示主考点命中题" : "当前展示全部命中题（含综合/跨章联动）"}</span>
        </div>`
      : "";

    if (!allMatched.length) {
      bodyEl.innerHTML = `<p class="muted">未找到对应的真题记录（${esc(idList.join(", "))}）。</p>`;
    } else if (!matched.length) {
      bodyEl.innerHTML = `
        ${filterBarHtml}
        <div class="empty-state">
          当前套路暂无「主考点」直接命中的真题。
          <div style="margin-top:10px;">
            <button type="button" class="btn btn-sm btn-primary" data-qmodal-cross="1">🔗 一键切换「含综合与跨章联动」查看全部 ${allMatched.length} 道命中题</button>
          </div>
        </div>`;
    } else {
      bodyEl.innerHTML =
        filterBarHtml +
        matched
          .map((q) => {
            const curSt = PROGRESS.cpa[q.question_id] || "未练习";
            const isPri = priIdSet ? priIdSet.has(q.question_id) : pbChId ? (q.chapter_id || q.l2_id) === pbChId : true;
            const roleBadge = showFilterBar
              ? isPri
                ? `<span class="sim-role-badge sim-role-pri">主考点</span>`
                : `<span class="sim-role-badge sim-role-cross">综合联动</span>`
              : "";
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
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">${statusBadgeHtml(curSt)} <span>${esc(formatCpaTitle(q, true))}</span> ${roleBadge} ${renderCpaBatchBadgeHtml(q)}</div>
                  <button type="button" class="btn btn-sm btn-ghost" data-fullscreen-qid="${esc(q.question_id)}">⛶ 全屏定位至分层分类</button>
                </div>
                ${renderCpaStandardsBannerHtml(q)}
                ${renderAnnotatableCpaStemHtml(q.question_id, q.stem, q.qtype)}
                ${bodyHtml}
                ${buildStatusButtonsHtml(q.question_id, PROGRESS.cpa)}
              </div>`;
          })
          .join("");
      enhanceSearchableSelects(bodyEl);
      const bindModalStatusBtns = () => {
        bodyEl.querySelectorAll(".status-actions [data-set-status]").forEach((b) => {
          if (b.dataset.modalBound === "1") return;
          b.dataset.modalBound = "1";
          b.addEventListener("click", () => {
            const itemId = b.closest(".status-actions")?.getAttribute("data-item-id");
            if (!itemId) return;
            handleStatusClick(itemId, b.getAttribute("data-set-status"), PROGRESS.cpa, STORAGE_KEYS.cpa);
            syncVisibleCardStatusDom(itemId, PROGRESS.cpa);
            bindModalStatusBtns();
            if (typeof ACTIVE_CPA_PRAC_REFRESH === "function") ACTIVE_CPA_PRAC_REFRESH();
          });
        });
      };
      bindModalStatusBtns();
    }
    bodyEl.querySelectorAll("[data-qmodal-cross]").forEach((btn) => {
      btn.addEventListener("click", () => {
        STATE.cpa.modalIncludeCross = btn.getAttribute("data-qmodal-cross") === "1";
        openQuestionModal(qids, title, opts);
      });
    });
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
    const customPbCount = Object.keys(USER_DATA.cpaPlaybooksCustom || {}).length;
    const hintCount = Object.keys(USER_DATA.cpaHintLog || {}).length;
    const clozeCount = Object.keys(USER_DATA.cpaClozeSelf || {}).length;
    const annotCount = Object.keys(USER_DATA.cpaAnnotations || {}).length;

    statsEl.innerHTML = `
      <div class="data-stat-box"><div class="data-stat-num">${doneCount}</div><div class="data-stat-label">已标记题目/例题</div></div>
      <div class="data-stat-box"><div class="data-stat-num">${noteCount}</div><div class="data-stat-label">题目感悟笔记</div></div>
      <div class="data-stat-box"><div class="data-stat-num">${annotCount}</div><div class="data-stat-label">主观题机考标注</div></div>
      <div class="data-stat-box"><div class="data-stat-num">${ovCount}</div><div class="data-stat-label">微调归属知识点</div></div>
      <div class="data-stat-box"><div class="data-stat-num">${customNoteCount} / ${customPbCount}</div><div class="data-stat-label">结构化笔记 / 套路卡</div></div>
      <div class="data-stat-box"><div class="data-stat-num">${hintCount} / ${clozeCount}</div><div class="data-stat-label">提示轨迹 / 挖空自测</div></div>
    `;
    modal.classList.remove("hidden");
  }

  function bindGlobalEvents() {
    window.bindIalBackup?.(STORAGE_KEYS, PROGRESS, USER_DATA, ERROR_LAYER_META, DASHBOARD_VERSION);
    window.__gteduToast = showToast;
    const frame = document.getElementById("ial-root");
    window.addEventListener("message", (event) => {
      if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
      const data = event.data;
      if (data?.type === "ial-height" && Number.isFinite(data.height) && data.height > 0) {
        frame.style.height = Math.ceil(data.height) + "px";
      }
      if (data?.type === "ial-tab" && !frame.hidden) window.scrollTo(0, 0);
      if (data?.type === "ial-notice" && !frame.hidden) showToast(data.message);
    });
    window.addEventListener("storage", event => {
      if (event.key !== STORAGE_KEYS.backupMeta) return;
      USER_DATA.backupMeta = loadStorageMap(STORAGE_KEYS.backupMeta);
      updatePersonalDataBadge();
    });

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
      const markEl = e.target.closest("mark.cpa-annot-hl");
      if (markEl) {
        const sel = window.getSelection ? window.getSelection() : null;
        if (!sel || sel.isCollapsed) {
          hideAnnotAdder();
          showAnnotViewerForMark(markEl);
          return;
        }
      }
      if (
        !e.target.closest("#cpa-annot-adder") &&
        !e.target.closest("#cpa-annot-editor") &&
        !e.target.closest("#cpa-annot-viewer") &&
        !e.target.closest(".cpa-annot-box")
      ) {
        hideCbtToolbar();
      } else if (
        !e.target.closest("#cpa-annot-editor") &&
        !e.target.closest("#cpa-annot-adder")
      ) {
        hideAnnotEditor();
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
      const simCrossBtn = e.target.closest("[data-sim-cross-qid]");
      if (simCrossBtn && DATA.cpaData) {
        const qid = simCrossBtn.getAttribute("data-sim-cross-qid");
        const nextCross = simCrossBtn.getAttribute("data-sim-cross") === "1";
        if (!STATE.cpa.simCrossByQid) STATE.cpa.simCrossByQid = {};
        STATE.cpa.simCrossByQid[qid] = nextCross;
        const q = (DATA.cpaData.questions || []).find((x) => x.question_id === qid);
        if (q) {
          const scopeRoot = simCrossBtn.closest(".q-card") || simCrossBtn.closest(".q-expander") || document;
          const kpSelEl = scopeRoot.querySelector(`[data-kp-select="${CSS.escape(qid)}"]`);
          const idx = kpSelEl ? Number(kpSelEl.value) || 0 : 0;
          const kps = getEffectiveCpaKps(q);
          const kp = kps[idx] || kps[0];
          const simList = kp && kp.similar_questions && kp.similar_questions.length ? kp.similar_questions : q.similar_questions || [];
          const counts = filterSimListForMode(simList, kp, nextCross);
          const lbl = !nextCross && counts.annotated.length > counts.shown.length
            ? `${counts.shown.length}/${counts.annotated.length}题`
            : `${counts.shown.length}题`;
          const simSum = scopeRoot.querySelector(`[data-kp-sim-summary="${CSS.escape(qid)}"]`);
          if (simSum) simSum.textContent = `🔗 相似真题跳转（${lbl}）`;
          const simBox = scopeRoot.querySelector(`[data-kp-sim-list="${CSS.escape(qid)}"]`);
          if (simBox) simBox.innerHTML = buildSimilarListHtml(simList, kp, nextCross, qid);
        }
        return;
      }
      const jumpBtn = e.target.closest("[data-jump-qids]");
      if (jumpBtn) {
        const opts = {};
        if (jumpBtn.hasAttribute("data-jump-primary-qids")) {
          const rawPri = jumpBtn.getAttribute("data-jump-primary-qids") || "";
          opts.primaryQids = rawPri ? rawPri.split(",").map((s) => s.trim()).filter(Boolean) : [];
          opts.isPlaybookModal = true;
        }
        if (jumpBtn.hasAttribute("data-jump-pb-ch")) {
          opts.chapterId = jumpBtn.getAttribute("data-jump-pb-ch") || "";
          opts.isPlaybookModal = true;
        }
        openQuestionModal(jumpBtn.getAttribute("data-jump-qids"), jumpBtn.getAttribute("data-jump-title"), opts);
        return;
      }
      const jumpNotesBtn = e.target.closest("[data-jump-notes-ch]");
      if (jumpNotesBtn) {
        const chId = jumpNotesBtn.getAttribute("data-jump-notes-ch");
        document.getElementById("question-modal")?.classList.add("hidden");
        document.getElementById("exam-map-modal")?.classList.add("hidden");
        STATE.subject = "cpa";
        STATE.cpa.tab = "notes";
        STATE.cpa.noteScope = chId;
        if (/^CH\d+$/i.test(chId || "")) {
          const u = ((DATA.cpaTax && DATA.cpaTax.l2_units) || []).find((x) => x.id === chId);
          syncCpaKnowledge(u ? u.l1_id : "ALL", chId, "ALL", "notes");
        }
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
          const cardEl = wrap.querySelector(`[data-ans-card="${CSS.escape(qid)}"]`);
          const rawEl = wrap.querySelector(`[data-ans-raw="${CSS.escape(qid)}"]`);
          cardEl?.classList.toggle("hidden");
          rawEl?.classList.toggle("hidden");
          const showingRaw = rawEl && !rawEl.classList.contains("hidden");
          rawAnsBtn.textContent = showingRaw ? "🎴 切换分录卡片" : "📋 切换纯文本";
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
        const simCross = Boolean(STATE.cpa.simCrossByQid && STATE.cpa.simCrossByQid[qid]);
        const simCounts = filterSimListForMode(simList, kp, simCross);
        const simSumLbl = !simCross && simCounts.annotated.length > simCounts.shown.length
          ? `${simCounts.shown.length}/${simCounts.annotated.length}题`
          : `${simCounts.shown.length}题`;
        const simSum = document.querySelector(`[data-kp-sim-summary="${CSS.escape(qid)}"]`);
        if (simSum) simSum.textContent = `🔗 相似真题跳转（${simSumLbl}）`;
        const simBox = document.querySelector(`[data-kp-sim-list="${CSS.escape(qid)}"]`);
        if (simBox) simBox.innerHTML = buildSimilarListHtml(simList, kp, simCross, qid);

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
    document.addEventListener("mouseover", (e) => {
      const markEl = e.target && e.target.closest ? e.target.closest("mark.cpa-annot-hl") : null;
      if (markEl && !_annotEditing) {
        showAnnotViewerForMark(markEl);
      }
    });
    document.addEventListener("mouseout", (e) => {
      const markEl = e.target && e.target.closest ? e.target.closest("mark.cpa-annot-hl") : null;
      if (markEl && _annotViewing) {
        const rel = e.relatedTarget;
        if (rel && rel.closest && (rel.closest("#cpa-annot-viewer") || rel.closest("mark.cpa-annot-hl") === markEl)) {
          return;
        }
        _annotViewerHideTimer = setTimeout(hideAnnotViewer, 200);
      }
    });
    document.addEventListener("mouseup", (e) => {
      if (
        e.target &&
        e.target.closest &&
        (e.target.closest("#cpa-annot-adder") ||
          e.target.closest("#cpa-annot-editor") ||
          e.target.closest("#cpa-annot-viewer"))
      ) {
        return;
      }
      setTimeout(maybeShowCbtToolbar, 10);
    });
    document.addEventListener("touchend", (e) => {
      if (
        e.target &&
        e.target.closest &&
        (e.target.closest("#cpa-annot-adder") ||
          e.target.closest("#cpa-annot-editor") ||
          e.target.closest("#cpa-annot-viewer"))
      ) {
        return;
      }
      setTimeout(maybeShowCbtToolbar, 20);
    });
    window.addEventListener(
      "scroll",
      (e) => {
        if (e.target && e.target.closest && e.target.closest("#cpa-annot-editor")) return;
        hideAnnotAdder();
        hideAnnotViewer();
      },
      true
    );

    document.addEventListener("keydown", (e) => {
      const lb = document.getElementById("lightbox");
      const lbOpen = lb && !lb.hidden;
      if (e.key === "Escape") {
        hideCbtToolbar();
        if (STATE.cpa.mmFullscreen) {
          toggleMarkmapFullscreen(false);
          return;
        }
        if (lbOpen) {
          closeLightbox();
          return;
        }
        const qModal = document.getElementById("question-modal");
        if (qModal && !qModal.classList.contains("hidden")) {
          qModal.classList.add("hidden");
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
      if (last) openQuestionModal(last.qids, last.title, last.opts || {});
    });

    document.getElementById("btn-personal-data")?.addEventListener("click", openPersonalDataModal);

    document.getElementById("btn-export-unified")?.addEventListener("click", () => {
      const payload = {
        version: 3,
        app_version: DASHBOARD_VERSION,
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
        cpa_playbooks_custom: USER_DATA.cpaPlaybooksCustom,
        cpa_hint_log: USER_DATA.cpaHintLog,
        cpa_cloze_self: USER_DATA.cpaClozeSelf,
        cpa_annotations: USER_DATA.cpaAnnotations,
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
            if (parsed.cpa_playbooks_custom && typeof parsed.cpa_playbooks_custom === "object") {
              USER_DATA.cpaPlaybooksCustom = isMerge
                ? { ...USER_DATA.cpaPlaybooksCustom, ...parsed.cpa_playbooks_custom }
                : parsed.cpa_playbooks_custom;
              saveStorageMap(STORAGE_KEYS.cpaPlaybooksCustom, USER_DATA.cpaPlaybooksCustom);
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
            if (parsed.cpa_annotations && typeof parsed.cpa_annotations === "object") {
              if (isMerge) {
                for (const [k, v] of Object.entries(parsed.cpa_annotations)) {
                  if (!v || typeof v !== "object") continue;
                  const curRaw = USER_DATA.cpaAnnotations[k] || {};
                  const curList = Array.isArray(curRaw.marks)
                    ? curRaw.marks
                    : Array.isArray(curRaw.highlights)
                      ? curRaw.highlights
                      : [];
                  const incList = Array.isArray(v.marks)
                    ? v.marks
                    : Array.isArray(v.highlights)
                      ? v.highlights
                      : [];
                  const seenKeys = new Set();
                  const mergedMarks = [];
                  for (const h of [...curList, ...incList]) {
                    if (typeof h === "string" && h.trim()) {
                      const hk = `s:${h.trim()}`;
                      if (!seenKeys.has(hk)) {
                        seenKeys.add(hk);
                        mergedMarks.push({ id: _genMarkId(), text: h.trim(), note: "" });
                      }
                    } else if (h && typeof h === "object") {
                      const hk =
                        Number.isFinite(Number(h.start)) && Number.isFinite(Number(h.end))
                          ? `r:${h.start}-${h.end}`
                          : `t:${h.text || ""}`;
                      if (!seenKeys.has(hk)) {
                        seenKeys.add(hk);
                        mergedMarks.push({
                          id: String(h.id || _genMarkId()),
                          ...(Number.isFinite(Number(h.start)) ? { start: Number(h.start) } : {}),
                          ...(Number.isFinite(Number(h.end)) ? { end: Number(h.end) } : {}),
                          text: String(h.text || ""),
                          note: String(h.note || ""),
                        });
                      }
                    }
                  }
                  if (mergedMarks.length) {
                    USER_DATA.cpaAnnotations[k] = { marks: mergedMarks };
                  }
                }
              } else {
                USER_DATA.cpaAnnotations = parsed.cpa_annotations;
              }
              saveStorageMap(STORAGE_KEYS.cpaAnnotations, USER_DATA.cpaAnnotations);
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
      USER_DATA.cpaPlaybooksCustom = {};
      USER_DATA.cpaHintLog = {};
      USER_DATA.cpaClozeSelf = {};
      USER_DATA.cpaAnnotations = {};
      USER_DATA.backupMeta = { last_export_at: null, unsaved_changes: 0 };
      saveStorageMap(STORAGE_KEYS.gk, {});
      saveStorageMap(STORAGE_KEYS.cpa, {});
      saveStorageMap(STORAGE_KEYS.cpaEx, {});
      saveStorageMap(STORAGE_KEYS.notes, {});
      saveStorageMap(STORAGE_KEYS.questionMeta, {});
      saveStorageMap(STORAGE_KEYS.kpOverrides, {});
      saveStorageMap(STORAGE_KEYS.cpaNotesCustom, {});
      saveStorageMap(STORAGE_KEYS.cpaPlaybooksCustom, {});
      saveStorageMap(STORAGE_KEYS.cpaHintLog, {});
      saveStorageMap(STORAGE_KEYS.cpaClozeSelf, {});
      saveStorageMap(STORAGE_KEYS.cpaAnnotations, {});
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
