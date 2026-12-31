import { topics, methods, pilot, books, maps } from './content.js';
const $ = (s) => document.querySelector(s),
  main = $('main'),
  area = $('article'),
  status = $('#status');
const local = window.parent !== window && location.pathname.includes('/component/');
const storage = 'gtedu_ial_events',
  files = new Map(),
  cart = new Map();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const buttons = [],
  tabs = [
    '📊 考情占比与点击下钻看板',
    '🏋️ 分层分类真题集中练习',
    '📚 教材例题库',
    '📝 评分与失分训练',
    '📒 结构化笔记与通法',
    '🧭 个人学习记录',
  ];
let tab = 0,
  unit = 'U1',
  season = '',
  variant = '',
  topic = '',
  command = '',
  ao = '',
  mode = 0,
  weighted = false;
let bookPage = 0;
let bookType = '',
  bookTopic = '',
  issue = '前值沿用';
let events = {},
  catalog,
  pending,
  seq = 0,
  webpdf;
function send(type, data) {
  parent.postMessage({ isStreamlitMessage: true, type: 'streamlit:' + type, ...data }, '*');
}
function request(data, id = crypto.randomUUID()) {
  if (pending) throw Error('正在读取，请稍候');
  return new Promise((resolve, reject) => {
    pending = { resolve, reject, id };
    send('setComponentValue', { value: { id, ...data }, dataType: 'json' });
  });
}
function notice(message) {
  status.textContent = message;
  if (message && parent !== window && !local)
    parent.postMessage({ type: 'ial-notice', message }, location.origin);
}
window.onunhandledrejection = (e) => notice(e.reason.message);
async function save(kind, target, fields = {}) {
  const id = crypto.randomUUID(),
    event = { kind, target, ...fields, updated_at: new Date().toISOString() };
  if (local) await request({ event }, id);
  else {
    events = JSON.parse(localStorage.getItem(storage) || '{}');
    localStorage.setItem(storage, JSON.stringify({ ...events, [id]: event }));
    const key = 'gtedu_backup_meta_v1';
    const meta = JSON.parse(localStorage.getItem(key) || '{}');
    meta.unsaved_changes = (Number(meta.unsaved_changes) || 0) + 1;
    localStorage.setItem(key, JSON.stringify(meta));
  }
  events[id] = event;
  notice('已保存 · ' + event.updated_at.slice(0, 10));
}
function btn(label, action, active = false) {
  return (
    '<button class="' +
    (active ? 'active' : '') +
    '" data-index="' +
    (buttons.push(action) - 1) +
    '">' +
    esc(label) +
    '</button>'
  );
}
document.addEventListener('click', async (e) => {
  if (e.target.matches('[data-index]')) {
    notice('');
    try {
      await buttons[e.target.dataset.index](e);
    } catch (err) {
      notice(err.message);
    }
  }
});
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const pages = (key, nums) => nums.map((n) => [key, n]);
async function attach(list) {
  const lookup = new Map(Object.entries(catalog.files).map(([k, v]) => [v.hash, k]));
  notice('正在本机校验文件…');
  for (const file of list) {
    if (!Object.values(catalog.files).some((v) => v.size === file.size)) continue;
    const hash = Array.from(
      new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())),
      (n) => n.toString(16).padStart(2, '0'),
    ).join('');
    if (lookup.has(hash)) files.set(lookup.get(hash), file);
  }
  notice('');
  $('#info').textContent = '已匹配 ' + files.size + ' / ' + lookup.size + ' 份资料 · 仅本机读取';
  render();
}
async function loadPack(file) {
  if (!file || file.size > 480 * 1024 * 1024) throw Error('请选择有效的标准包');
  let size = 0;
  const zip = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (e) => {
      const k = e.name.split('.')[0];
      if (!Object.hasOwn(catalog.files, k) || e.originalSize !== catalog.files[k].size) return false;
      size += e.originalSize;
      if (size > 480 * 1024 * 1024) throw Error('资料包过大');
      return true;
    },
  });
  if (!Object.keys(zip).length) throw Error('没有匹配的标准包文件');
  await attach(Object.values(zip).map((bytes) => new Blob([bytes])));
}
async function webPages(list, token) {
  webpdf ??= await import('./pdf.min.js');
  webpdf.GlobalWorkerOptions.workerSrc = './pdf.worker.min.js';
  const docs = new Map();
  try {
    for (const [k, n] of list) {
      if (token !== seq) return;
      if (!files.has(k)) throw Error('请加载对应原目录或标准包 · 缺少或版本不符 ' + k);
      if (!docs.has(k)) {
        let data = new Uint8Array(await files.get(k).arrayBuffer());
        if (k === 'training-U1')
          data = Object.values(fflate.unzipSync(data, { filter: (x) => x.name.endsWith('.pdf') }))[0];
        docs.set(k, await webpdf.getDocument({ data, isEvalSupported: false, useSystemFonts: true }).promise);
      }
      const pg = await docs.get(k).getPage(n),
        viewport = pg.getViewport({ scale: 1.8 }),
        canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await pg.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      if (token === seq) figure(k, n, canvas);
    }
  } finally {
    for (const d of docs.values()) await d.destroy();
  }
}
function figure(key, n, node) {
  const fig = document.createElement('figure'),
    cap = document.createElement('figcaption');
  cap.textContent = key + ' · PDF ' + n;
  fig.append(cap, node);
  area.append(fig);
}
async function view(list, print = false) {
  const token = ++seq;
  area.replaceChildren();
  notice('正在读取 ' + list.length + ' 页…');
  try {
    if (local) {
      for (let i = 0; i < list.length; i += 8) {
        const result = await request({ pages: list.slice(i, i + 8) });
        if (token !== seq) return;
        for (const [j, b] of result.images.entries()) {
          const img = new Image();
          img.src = 'data:image/jpeg;base64,' + b;
          await img.decode();
          figure(...list[i + j], img);
        }
      }
    } else await webPages(list, token);
    if (seq !== token) return;
    notice('');
    requestAnimationFrame(() => requestAnimationFrame(() => area.scrollIntoView({ block: 'start' })));
    if (print) window.print();
  } catch (e) {
    if (seq === token) {
      area.replaceChildren();
      notice(e.message);
    }
  }
}
function jump(t) {
  tab = t;
  render();
  window.scrollTo(0, 0);
  if (parent !== window && !local) parent.postMessage({ type: 'ial-tab' }, location.origin);
}
function select(name, values, current, change) {
  const s = document.createElement('select');
  s.setAttribute('aria-label', name);
  s.add(new Option(name, ''));
  for (const it of values) {
    const [v, label] = Array.isArray(it) ? it : [it, it];
    s.add(new Option(label, v));
  }
  s.value = current;
  s.onchange = () => {
    change(s.value);
    if (tab === 2) bookPage = 0;
    render();
  };
  const field = document.createElement('label');
  field.textContent =
    {
      单元: '考试单元',
      全部考季: '考试考季',
      全部卷别: '试卷版本',
      全部考点: '考纲主题',
      全部指令: '指令词',
      全部目标: '考核目标',
      全部类型: '练习类型',
    }[name] || name;
  if (name === '单元') s.remove(0);
  field.append(s);
  $('#filters').append(field);
}
function matches(p) {
  return p.includes(unit) && p.startsWith(season) && p.endsWith(variant);
}
function render() {
  seq++;
  area.replaceChildren();
  buttons.length = 0;
  $('nav').innerHTML = tabs.map((name, i) => btn(name, () => jump(i), tab === i)).join('');
  const currentTab = $('nav .active');
  $('nav').scrollLeft = currentTab.offsetLeft - $('nav').offsetLeft - 12;
  currentTab.setAttribute('aria-current', 'page');
  $('#filters').replaceChildren();
  $('#filter-title').textContent = ['考情分析筛选', '真题分层筛选', '教材例题分层筛选'][tab] || '筛选条件';
  const ids = Object.keys(catalog.papers).filter(matches);
  if (tab <= 1) {
    select(
      '单元',
      [
        ['U1', 'Unit 1 · 会计系统与成本核算'],
        ['U2', 'Unit 2 · 公司与管理会计'],
      ],
      unit,
      (v) => {
        unit = v || 'U1';
        topic = '';
        season = '';
      },
    );
    select(
      '全部考季',
      [
        ...new Set(
          Object.keys(catalog.papers)
            .filter((k) => k.includes(unit))
            .map((k) => k.slice(0, 6)),
        ),
      ].reverse(),
      season,
      (v) => (season = v),
    );
    select('全部卷别', ['01', '01A'], variant, (v) => (variant = v));
    select(
      '全部考点',
      topics.filter((t) => t[0][0] === unit[1]).map((t) => [t[0], t[0] + ' ' + t[1]]),
      topic,
      (v) => (topic = v),
    );
    select(
      '全部指令',
      [
        'Calculate',
        'Comment',
        'Complete',
        'Define',
        'Evaluate',
        'Explain',
        'Identify',
        'Prepare',
        'Recommend',
        'State',
      ],
      command,
      (v) => (command = v),
    );
    select('全部目标', ['AO1', 'AO2', 'AO3', 'AO4'], ao, (v) => (ao = v));
  }
  const active = pilot.filter(
    ([p, q, l, c, m, a, t]) =>
      matches(p) &&
      (!topic || t.startsWith(topic)) &&
      (!command || command === c) &&
      (!ao || a?.[+ao[2] - 1] > 0),
  );
  main.innerHTML = [
    () => analysis(ids, active),
    () => practice(ids, active),
    textbooks,
    training,
    notes,
    historyView,
  ][tab]();
  const filters = $('#filters');
  $('#filter-panel').hidden = !filters.childElementCount;
  filters.classList.toggle('wide', tab <= 1);
  if (filters.childElementCount) {
    const reset = document.createElement('button');
    reset.textContent = '↺ 重置筛选';
    reset.onclick = () => {
      if (tab === 2) {
        bookType = bookTopic = '';
        bookPage = 0;
      } else if (tab <= 1) season = variant = topic = command = ao = '';
      else issue = '';
      render();
    };
    filters.append(reset);
  }
  main.querySelectorAll('table').forEach((table) => {
    const scroll = document.createElement('div');
    scroll.className = 'table-scroll';
    table.replaceWith(scroll);
    scroll.append(table);
  });
}
function table(head, rows) {
  return (
    '<table><thead><tr>' +
    head.map((s) => '<th>' + s + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows.map((r) => '<tr>' + r.map((x) => '<td>' + x + '</td>').join('') + '</tr>').join('') +
    '</tbody></table>'
  );
}
function analysis(ids, active) {
  const sample = ids.filter((p) =>
    ['202501-U1-01', '202505-U1-01', '202510-U1-01', '202510-U1-01A'].includes(p),
  );
  const mf = sample.filter((p) => pilot.some((r) => r[0] === p && r[6] === '1.3.20'));
  const count = (a) => new Set(a.map((p) => p.slice(0, 6))).size;
  const eligible = sample.length && !ao && (!command || command === 'Prepare') && (!topic || topic === '1.3');
  const rows = active.map(([p, q, l, c, m, a, t]) => {
    const score = ao ? a[+ao[2] - 1] : m;
    return [
      p + ' Q' + q,
      btn(l, () => {
        jump(1);
        const box = [...main.querySelectorAll('main>details')].find((d) =>
          d.querySelector('summary').textContent.startsWith(p + ' Q' + q + ' ·'),
        );
        if (box) {
          box.open = true;
          requestAnimationFrame(() => requestAnimationFrame(() => box.scrollIntoView({ block: 'center' })));
        }
      }),
      q[0] < 3 ? score : '—',
      q[0] >= 3 ? score * (weighted ? 0.75 : 1) : '—',
      c,
      a?.join(' / ') || '待核',
    ];
  });
  return (
    '<section class="metrics">' +
    [
      ['真题卷（套）', ids.length],
      ['覆盖考季（个）', count(ids)],
      ['考官报告（份）', ids.filter((p) => catalog.files[p + '-ER']).length],
      ['已定位小问（项）', active.length],
    ]
      .map(([label, n]) => '<div><span>' + label + '</span><strong>' + n + '</strong></div>')
      .join('') +
    '</section><div class="points"><h2>📊 ' +
    unit +
    ' 试卷分值构成</h2>' +
    '<div class="bar"><span>必答 110 分</span><span>选答 90 分</span></div>' +
    '<span>满分 200 分 · A 区两题必答，B 区四选三，每题 30 分。</span> ' +
    btn(weighted ? '恢复原分' : '选答按 ¾ 折算', () => {
      weighted = !weighted;
      render();
    }) +
    '</div>' +
    (unit === 'U1' && (!topic || topic === '1.3')
      ? '<div><h2>📌 已核专题 · 制造账户 1.3.20</h2>' +
        (eligible
          ? '试卷出现率 <strong>' +
            mf.length +
            '/' +
            sample.length +
            '</strong>　考季覆盖率 <strong>' +
            count(mf) +
            '/' +
            count(sample) +
            '</strong>　必答 ' +
            mf.filter((p) => p.startsWith('202505')).length +
            '/' +
            sample.length +
            '<br>纳入 ' +
            sample.length +
            ' / ' +
            ids.length +
            ' 套 · 其余考季待核'
          : '本筛选暂无已核验样本') +
        '</div>'
      : '') +
    '<div><h2>🔎 小问明细 · ' +
    rows.length +
    ' 项</h2><p>点击任务名称进入练习。考点、指令词和考核目标三项均已核验的试卷为 0 / ' +
    ids.length +
    ' 套。以下是已整理明细，不据此推算全卷分布。AO 筛选时分值列仅计所选目标。</p>' +
    (rows.length
      ? table(
          ['考季与卷别', '任务', '必答', weighted ? '选答（折算）' : '选答', '指令', 'AO1 / 2 / 3 / 4 原分'],
          rows,
        )
      : '当前筛选下暂无已定位小问。' + btn('浏览对应原卷', () => jump(1))) +
    '</div>' +
    aoTable(ids)
  );
}
function sheet(row, all) {
  const [p, q, l, c, m, a, t, src, ex] = row;
  if (all) return fullPaperQuestion(p, q[0]);
  return pages(p + '-QP', [...src, ...ex]);
}
function fullPaperQuestion(p, n) {
  const paper = catalog.papers[p];
  return pages(p + '-QP', [...paper.source[n], ...paper.group[n]]);
}
function paperQuestion(p, n) {
  const paper = catalog.papers[p],
    k = p + ' Q' + n;
  const refs = Object.entries(paper.ms).filter(([q]) => q.startsWith(n));
  const er = paper.er[n];
  return (
    '<details><summary>Q' +
    n +
    ' · ' +
    (n < 3 ? '必答 55' : '选答 30') +
    ' 分</summary>' +
    btn('资料册', () => view(pages(p + '-QP', paper.source[n]))) +
    ' ' +
    btn('完整题与答题区', () => view(fullPaperQuestion(p, n))) +
    ' ' +
    btn('加入专项卷', () => {
      cart.set(k, fullPaperQuestion(p, n));
      render();
    }) +
    ' ' +
    (er ? btn('报告定位 · 待核', () => view([[p + '-ER', er]])) : '') +
    '<p>得分 <input type=number min=0 max=' +
    (n < 3 ? 55 : 30) +
    '> ' +
    btn('保存整题记录', async (e) => {
      const input = e.target.closest('p').querySelector('input');
      if (!input.value || !input.checkValidity()) throw Error('请检查分数');
      await save('whole', k, { score: +input.value, max: +input.max });
    }) +
    '</p>' +
    (refs.length
      ? '<p class="muted">以下为 MS 页码线索与 AO1–4 读取值，待核，不计正式统计。</p>' +
        refs
          .map(([q, [page, a]]) => btn('Q' + q + ' · ' + a.join('/'), () => view([[p + '-MS', page]])))
          .join(' ')
      : '') +
    '</details>'
  );
}
function basket() {
  const unique = [...new Map([...cart.values()].flat().map((v) => [v.join('/'), v])).values()];
  return (
    '<div><b>🖨️ 专项组卷 · ' +
    cart.size +
    ' 项 / ' +
    unique.length +
    ' 页</b> ' +
    [...cart.keys()]
      .map((k) =>
        btn(k + ' ×', () => {
          cart.delete(k);
          render();
        }),
      )
      .join(' ') +
    (unique.length ? btn('预览并打印', () => view(unique, true)) : '') +
    '<p class="muted">共用页自动去重。保留原页上下文，只练所选目标；打印前请核对页面。</p></div>'
  );
}
function candidates(ids) {
  if (!topic && !command && !ao) return '';
  const results = [];
  for (const p of ids) {
    const paper = catalog.papers[p];
    for (const [n, h] of Object.entries(paper.hints)) {
      if ((topic && !h.topics.includes(topic)) || (command && !h.commands.includes(command))) continue;
      if (
        ao &&
        !Object.entries(paper.ms).some(
          ([key, [pg, allocation]]) => key.startsWith(n) && allocation[+ao[2] - 1],
        )
      )
        continue;
      results.push(
        '<details><summary>' +
          p +
          ' Q' +
          n +
          ' · ' +
          h.topics.join(' / ') +
          '　' +
          h.commands.join(' · ') +
          '</summary>' +
          paperQuestion(p, n) +
          '</details>',
      );
    }
  }
  return (
    '<div><h2>大题检索线索 · ' +
    results.length +
    ' 项</h2><small>同一大题中出现的词和 AO 可能属于不同小问，未核实前不计入正式分布。</small>' +
    results.join('') +
    '</div>'
  );
}
function practice(ids, active) {
  return (
    basket() +
    active
      .map((row) => {
        const [p, q, l, c, m, a, t, src, ex, ms, er] = row,
          k = p + ' Q' + q;
        return (
          '<details class="question"><summary>' +
          k +
          ' · ' +
          l +
          ' · ' +
          m +
          ' 分 <span class="tag">' +
          (q[0] < 3 ? '必答' : '选答') +
          '</span> <span class="tag">' +
          c +
          '</span>　' +
          t +
          '</summary><p>' +
          (k === '201705-U2-01 Q2bi' ? '原卷和 MS 为 7 分，示例点评分母为 6，暂停样卷分差比较。' : '') +
          (k === '202510-U2-01A Q4ai' ? '考纲 2.7.1 成本 4 分 + 2.7.2 贡献和临界点 4 分。' : '') +
          '</p>' +
          [false, true]
            .map(
              (full) =>
                btn(full ? '完整大题' : '小问与资料', () => view(sheet(row, full))) +
                ' ' +
                btn(full ? '＋大题' : '＋小问', () => {
                  cart.set(full ? p + ' Q' + q[0] : k, sheet(row, full));
                  render();
                }),
            )
            .join(' ') +
          ' ' +
          btn('教练 · 评分', () => view(pages(p + '-MS', ms))) +
          (er.length ? btn('考官反馈', () => view(pages(p + '-ER', er))) : '') +
          (a && a.filter(Boolean).length > 1
            ? '<details class=split><summary>可选 · 有评分证据时逐项填写 AO 实得分</summary>' +
              a
                .map((v, i) =>
                  v
                    ? ' AO' + (i + 1) + ' <input type=number min=0 max=' + v + ' data-ao=' + i + '> / ' + v
                    : '',
                )
                .join('') +
              '</details>'
            : '') +
          '<p>记录得分　<input type=number min=0 max=' +
          m +
          '> / ' +
          m +
          '　' +
          btn('保存本次作答', async (e) => {
            const input = e.target.closest('p').querySelector('input');
            if (input.value === '' || !input.checkValidity()) throw Error('请填写有效得分');
            const fields = [...e.target.closest('details').querySelectorAll('[data-ao]')];
            const losses = {};
            if (fields.some((x) => x.value !== '')) {
              if (
                fields.some((x) => x.value === '' || !x.checkValidity()) ||
                fields.reduce((v, x) => v + Number(x.value), 0) !== Number(input.value)
              )
                throw Error('分项得分与总分不符');
              for (const x of fields) losses['AO' + (+x.dataset.ao + 1)] = Number(x.max) - Number(x.value);
            }
            const byTopic =
              k === '202510-U2-01A Q4ai' && Object.keys(losses).length
                ? { '2.7.1': losses.AO1, '2.7.2': losses.AO2 + losses.AO3 }
                : null;
            await save('practice', k, {
              losses,
              byTopic,
              score: +input.value,
              max: m,
              topic: k === '202510-U2-01A Q4ai' ? '2.7 未细分' : t,
              command: c,
              ao: a?.filter(Boolean).length === 1 ? 'AO' + (a.findIndex(Boolean) + 1) : '未细分',
            });
          }) +
          '</p></details>'
        );
      })
      .join('') +
    candidates(ids) +
    '<div><h2>原卷目录 · ' +
    ids.length +
    ' 套</h2>下方按考季与卷别展示，未核实小问可先按大题翻阅。' +
    ids
      .map(
        (p) =>
          '<details><summary>' +
          p +
          '　' +
          (catalog.files[p + '-ER'] ? 'QP · MS · ER' : 'QP · MS　缺报告') +
          '</summary>' +
          Object.keys(catalog.papers[p].refs)
            .map((n) => paperQuestion(p, n))
            .join('') +
          '<p>PDF 页码 <input type=number min=1 value=1> ' +
          ['QP', 'MS', 'ER']
            .filter((k) => catalog.files[p + '-' + k])
            .map((k) =>
              btn(k, (e) => view([[p + '-' + k, +e.target.closest('p').querySelector('input').value]])),
            )
            .join(' ') +
          '</p></details>',
      )
      .join('') +
    '</div>'
  );
}

function textbooks() {
  select('全部类型', ['Worked Example', 'Activity', 'Exam Practice'], bookType, (v) => (bookType = v));
  select(
    '教材考点',
    topics.filter(([t]) => books.some((b) => b[1] === t)).map(([t, l]) => [t, t + ' ' + l]),
    bookTopic,
    (v) => (bookTopic = v),
  );
  const selected = books.filter(
    ([type, t]) => (!bookType || type === bookType) && (!bookTopic || bookTopic === t),
  );
  const pageCount = Math.ceil(selected.length / 10);
  const turn = (n) => {
    bookPage = n;
    render();
    main.querySelector('.pager').scrollIntoView({ block: 'center' });
  };
  const pager =
    '<section class="pager"><b>共 ' +
    selected.length +
    ' 项</b> ' +
    (bookPage > 0 ? btn('上一页', () => turn(bookPage - 1)) : '') +
    (pageCount ? '第 ' + (bookPage + 1) + ' / ' + pageCount + ' 页' : '当前组合暂无教材条目，请调整筛选。') +
    (bookPage + 1 < pageCount ? btn('下一页', () => turn(bookPage + 1)) : '') +
    '</section>';
  return (
    basket() +
    pager +
    selected
      .slice(bookPage * 10, bookPage * 10 + 10)
      .map(([type, t, title, q, a, ready = true, start]) => {
        const u = t.startsWith('1.') ? 'U1' : 'U2';
        return (
          '<div class=book><span class=tag>' +
          type +
          '　' +
          t +
          '</span>　<b>' +
          title +
          '</b>' +
          '　' +
          (start ? btn('章首页', () => view([['book-' + u, start]])) : '') +
          (q
            ? btn(type === 'Worked Example' ? '教练示例' : '查看练习', () => view([['book-' + u, q]]))
            : '') +
          (!ready ? ' · 原页定位，组卷待核 ' : '') +
          (ready && q && a
            ? btn('加入专项卷', () => {
                cart.set(title, [['book-' + u, q]]);
                render();
              }) + btn('记录完成', () => save('book', title))
            : '') +
          (a
            ? btn('教练 · 答案', () =>
                view(
                  pages(
                    'answers-' + u,
                    range(a, Math.min(catalog.files['answers-' + u].pages, a === 8 ? 10 : a + 1)),
                  ),
                ),
              )
            : '') +
          btn('关联真题', () => {
            unit = u;
            topic = t;
            ao = command = variant = season = '';
            jump(1);
          }) +
          '</div>'
        );
      })
      .join('') +
    (pageCount > 1 ? pager : '') +
    '<div>教材按页查阅 · 仅展示已整理练习，Book 2 正文仅有前四章。<p>PDF 页码 <input type=number value=1 min=1> ' +
    ['book-U1', 'answers-U1', 'book-U2', 'answers-U2', 'spec']
      .map((k) => btn(k, (e) => view([[k, +e.target.closest('p').querySelector('input').value]])))
      .join(' ') +
    '</p></div>'
  );
}
const samples = [
  ['201905-U1-01 Q2a', 'training-U1', 42, 43, 5, 10],
  ['201905-U1-01 Q2a', 'training-U1', 44, 45, 8, 10],
  ['201705-U2-01 Q2f', 'sample-U2-Q2', 9, 10, 3, 12],
  ['201705-U2-01 Q2f', 'sample-U2-Q2', 11, 12, 7, 12],
];
const checkpoints = [
  '营业收入',
  '销售退回',
  '折扣',
  '坏账',
  '一般费用',
  '坏账准备',
  '银行透支',
  '非流动资产',
  '资本',
  '试算平衡',
];
const awarded = [
  [0, 3, 4, 5, 6],
  [0, 1, 2, 4, 5, 6, 7, 9],
];
function comparison(e, i) {
  if (!e) return '';
  if (i >= 2)
    return (
      '你给 Level ' +
      Math.ceil(e.score / 3) +
      ' · 官方 Level ' +
      Math.ceil(e.official / 3) +
      ' · 分差 ' +
      e.delta
    );
  if (!Array.isArray(e.points)) return '本次只记录总分';
  const extra = checkpoints.filter((s, j) => e.points.includes(j) && !awarded[i].includes(j));
  const missed = checkpoints.filter((s, j) => !e.points.includes(j) && awarded[i].includes(j));
  return '多给 ' + (extra.join('、') || '无') + ' · 漏给 ' + (missed.join('、') || '无');
}
document.addEventListener('change', (e) => {
  if (e.target.matches('.criterion')) {
    const box = e.target.closest('fieldset');
    box.parentNode.querySelector('input[type=number]').value = box.querySelectorAll(':checked').length;
  }
});
function grading() {
  return (
    samples
      .map(([q, key, page, review, official, max], i) => {
        const target = q + ' · 样卷 ' + ((i % 2) + 1),
          row = pilot.find((x) => x[0] + ' Q' + x[1] === q);
        const past = Object.values(events)
          .filter((e) => e.target === target)
          .sort((a, b) => a.updated_at.localeCompare(b.updated_at));
        return (
          '<div><h2>' +
          target +
          '</h2>' +
          btn('试题', () => view(sheet(row, false))) +
          ' ' +
          btn('评分标准', () => view(pages(row[0] + '-MS', row[9]))) +
          ' ' +
          btn('未标分作答', () => view([[key, page]])) +
          '<p>独立评分 <input type=number min=0 max=' +
          max +
          '> / ' +
          max +
          '</p>' +
          (max === 10
            ? '<fieldset><legend>可选逐点给分 · 每项 1 分</legend>' +
              checkpoints
                .map(
                  (label, j) =>
                    '<label><input type=checkbox class=criterion value=' + j + '>' + label + '</label>',
                )
                .join('') +
              '</fieldset>'
            : '') +
          '<textarea placeholder="记录给分位置、判断依据或等级理由"></textarea>' +
          btn(
            past.length ? '保存复评' : '提交并揭晓',
            async (e) => {
              const box = e.target.parentNode,
                input = box.querySelector('input');
              if (!input.checkValidity() || !input.value) throw Error('请检查分数');
              const score = +input.value;
              const points = [...box.querySelectorAll('.criterion:checked')].map((x) => Number(x.value));
              if (points.length && points.length !== score) throw Error('勾选分与总分不一致');
              await save(past.length ? 'regrade' : 'blind', target, {
                score,
                official,
                max,
                delta: score - official,
                note: box.querySelector('textarea').value,
                points: max === 10 && points.length === score ? points : null,
              });
              render();
            },
            true,
          ) +
          ' ' +
          (past.length
            ? '<b>官方 ' +
              official +
              '/' +
              max +
              (max === 12 ? ' · Level ' + Math.ceil(official / 3) : '') +
              '</b> ' +
              btn('核对批阅页', () => view([[key, review]])) +
              '<p>' +
              comparison(past.filter((x) => x.kind !== 'seen').at(-1), i) +
              '</p>'
            : btn('已看过此样卷，跳过盲评', async () => {
                await save('seen', target);
                render();
              })) +
          '</div>'
        );
      })
      .join('') +
    '<details><summary>2017 示例册 · 按页查阅（含点评）</summary><p>PDF 页码 <input type=number value=1 min=1> ' +
    Object.keys(catalog.files)
      .filter((k) => k.startsWith('sample'))
      .map((k) =>
        btn(k, async (e) => {
          const n = +e.target.closest('p').querySelector('input').value;
          if (k === 'sample-U2-Q2' && [10, 12].includes(n)) {
            await save('seen', '201705-U2-01 Q2f · 样卷 ' + (n === 10 ? 1 : 2));
            render();
          }
          await view([[k, n]]);
        }),
      )
      .join(' ') +
    '</p></details>'
  );
}
function rewrite() {
  return ['U1', 'U2']
    .map((u, i) => {
      const target = i ? '2.6 · Recommend' : '1.3 · Calculate',
        k = 'teacher-' + u;
      const prev = Object.values(events)
        .filter((e) => e.target === target && e.kind === 'draft')
        .sort((a, b) => a.updated_at.localeCompare(b.updated_at));
      return (
        '<div><h2>' +
        target +
        '</h2>' +
        btn('情境与要求', () => view(pages(k, [4, 5]))) +
        ' ' +
        btn('原始作答', () => view(pages(k, i ? [6, 7] : [6]))) +
        '<p>哪些判断缺少题目中的证据？请独立改写，再比较每一稿。</p><textarea></textarea>' +
        btn('保存新稿', async (e) => {
          const note = e.target.parentNode.querySelector('textarea').value.trim();
          if (note) {
            await save('draft', target, { note });
            render();
          }
        }) +
        ' ' +
        btn('教练 · 点评与范例', () => view(pages(k, i ? range(8, 15) : range(7, 12)))) +
        ' ' +
        btn('迁移练习', () => {
          unit = u;
          topic = target.slice(0, 3);
          ao = season = variant = command = '';
          jump(1);
        }) +
        '<section class=grid>' +
        prev.map((e, n) => '<pre>第 ' + (n + 1) + ' 稿\n' + esc(e.note) + '</pre>').join('') +
        '</section></div>'
      );
    })
    .join('');
}
function pitfalls() {
  const reports = Object.entries(catalog.files).filter(([k]) => k.endsWith('-ER'));
  const choices = [...new Set(reports.flatMap(([, v]) => Object.keys(v.issues || {})))];
  select('全部报告', choices, issue, (v) => (issue = v));
  const found = reports.filter(([k, v]) => !issue || v.issues?.[issue]);
  const reportIndex =
    '<div><h2>报告检索 · ' +
    found.length +
    ' / ' +
    reports.length +
    ' 份</h2>关键词定位仅供复核，不能据此计算错误率。' +
    found
      .map(
        ([k, v]) =>
          '<details class="question"><summary>' +
          k +
          '</summary>' +
          (issue ? v.issues[issue] : [1])
            .map((page) => btn('第 ' + page + ' 页', () => view([[k, page]])))
            .join(' ') +
          '</details>',
      )
      .join('') +
    '</div>';
  const cases = [
    ['202405-U2-01', 5, 6, '最低销量 · 画作', '如何验证相邻两个销量中，哪一个能覆盖成本？'],
    ['202410-U2-01', 1, 3, '最低销量 · 座椅', '临界销量有小数时，代回相邻整数会得到怎样的利润？'],
    ['202510-U2-01A', 4, 7, '图表刻度与临界销量', '坐标轴每格代表多少？图示交点和代数结果能否相互验证？'],
    ['202510-U2-01', 2, 4, '对照 · 材料上限', '多生产一件后，所需材料是否仍在限额以内？'],
    ['202205-U2-01', 5, 33, '股数与股本', '股本金额与普通股数量之间还差哪个条件？'],
  ];
  return (
    basket() +
    '<div>教练选题 · 比较达到下限与不超过上限的区别。报告提及次数无法代表错误率。</div>' +
    cases
      .map(
        ([p, n, r, l, h]) =>
          '<div><b>' +
          l +
          '</b>　' +
          p +
          ' Q' +
          n +
          '<p>' +
          h +
          '</p>' +
          btn('完整大题', () => view(fullPaperQuestion(p, n))) +
          ' ' +
          btn('加入对照卷', () => {
            cart.set(p + ' Q' + n, fullPaperQuestion(p, n));
            render();
          }) +
          ' ' +
          btn('考官报告', () => view([[p + '-ER', r]])) +
          '</div>',
      )
      .join('') +
    reportIndex
  );
}
function training() {
  return (
    '<section>' +
    ['模拟阅卷', '答案改进', '共性失分']
      .map((l, i) =>
        btn(
          l,
          () => {
            mode = i;
            render();
          },
          mode === i,
        ),
      )
      .join('') +
    '</section>' +
    [grading, rewrite, pitfalls][mode]()
  );
}
function notes() {
  return topics
    .map(
      ([t, title, text, ask], i) =>
        '<details><summary>' +
        t +
        '　' +
        title +
        (methods[t] ? '　· 通法' : '') +
        '</summary><p>' +
        ask +
        '</p><textarea placeholder="先写下自己的判断与依据"></textarea>' +
        btn('保存自测', (e) =>
          save('study', t, { note: e.target.parentNode.querySelector('textarea').value }),
        ) +
        ' ' +
        btn('对应真题', () => {
          topic = t;
          unit = 'U' + t[0];
          command = season = variant = ao = '';
          jump(1);
        }) +
        '<p class=flow>补全关系　' +
        maps[i][0] +
        '　→　________　→　' +
        maps[i][2] +
        '</p><details><summary>教练笔记与导图</summary><section class=flow>' +
        maps[i].map((x) => '<strong>' + x + '</strong>').join(' → ') +
        '</section><p>' +
        text +
        '</p>' +
        (methods[t] || []).map((v) => '<p>' + v + '</p>').join('') +
        '</details></details>',
    )
    .join('');
}
function examTotals(list) {
  const groups = new Map();
  for (const e of list.filter((e) => e.kind === 'whole')) {
    const [p, q] = e.target.split(' Q');
    if (!groups.has(p)) groups.set(p, new Map());
    if (!groups.get(p).has(q)) groups.get(p).set(q, e);
  }
  return [...groups]
    .map(([p, scores]) => {
      const id = 'paper' + p;
      return (
        '<div id="' +
        esc(id) +
        '"><h2>' +
        esc(p) +
        ' · 按各题最近一次得分复盘</h2>' +
        [...scores]
          .map(
            ([q, e]) =>
              '<label><input type=checkbox value="' +
              Number(e.score) +
              '" ' +
              (q < 3 ? 'checked disabled' : 'checked') +
              '>Q' +
              esc(q) +
              ' · ' +
              Number(e.score) +
              '/' +
              Number(e.max) +
              '</label>',
          )
          .join(' ') +
        btn('按实选计分', (e) => {
          const box = e.target.closest('div'),
            checked = [...box.querySelectorAll(':checked')];
          box.querySelector('output').textContent =
            checked.length !== 5 || !scores.has('1') || !scores.has('2')
              ? '请先记录 Q1、Q2 及三道选答题，再勾选实际作答的 3 道选答题'
              : '实得 ' + checked.reduce((a, c) => a + Number(c.value), 0) + ' / 200';
        }) +
        ' <output></output></div>'
      );
    })
    .join('');
}
function historyView() {
  const list = Object.values(events).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const valid = (e) =>
    e.kind === 'blind' &&
    list.filter((x) => x.kind === 'blind' && x.target === e.target).length === 1 &&
    !list.some((x) => x.kind === 'seen' && x.target === e.target && x.updated_at <= e.updated_at);
  const scores = (arr) =>
    arr.length
      ? arr.length +
        ' 次，平均绝对分差 ' +
        (arr.reduce((v, e) => v + Math.abs(e.delta), 0) / arr.length).toFixed(2)
      : '暂无样本';
  const scored = list.filter((x) => x.kind === 'practice');
  const sums = ['topic', 'command', 'ao']
    .map((k, i) => {
      const tally = new Map();
      for (const e of scored) {
        const parts = k === 'topic' ? e.byTopic : k === 'ao' ? e.losses : null;
        if (parts && Object.keys(parts).length) {
          for (const [key, value] of Object.entries(parts))
            tally.set(key, (tally.get(key) || 0) + Number(value));
        } else tally.set(e[k], (tally.get(e[k]) || 0) + e.max - e.score);
      }
      return (
        '<div><b>' +
        ['考点', '指令', '考核目标'][i] +
        ' · 历次失分</b>' +
        [...tally].map(([label, value]) => '<p>' + esc(label) + '　' + esc(value) + '</p>').join('') +
        '</div>'
      );
    })
    .join('');
  return (
    examTotals(list) +
    '<div>可核实首评　' +
    scores(list.filter(valid)) +
    '　/　复评　' +
    scores(list.filter((e) => e.kind === 'regrade')) +
    '</div><section class=grid>' +
    sums +
    '</section>' +
    table(
      ['时间', '题目', '记录', '分数', '说明'],
      list.map((e) => [
        esc(e.updated_at.slice(0, 16)),
        esc(e.target),
        esc(e.kind === 'blind' && !valid(e) ? '首评待核' : e.kind),
        esc(e.score == null ? '—' : e.score + '/' + e.max + (e.delta == null ? '' : '　差 ' + e.delta)),
        esc(e.note || ''),
      ]),
    )
  );
}
async function init() {
  if (parent !== window) {
    document.body.classList.add('embedded');
    new ResizeObserver(() => {
      const height = Math.ceil(document.body.getBoundingClientRect().height) + 2;
      if (height < 10) return;
      if (local) send('setFrameHeight', { height });
      else parent.postMessage({ type: 'ial-height', height }, location.origin);
    }).observe(document.body);
  }
  catalog = await (await fetch('./catalog.json')).json();
  if (local) {
    document.body.classList.add('local');
    window.addEventListener('message', (e) => {
      if (e.source !== parent || e.data?.type !== 'streamlit:render') return;
      const args = e.data.args,
        reply = args.reply;
      const changed = JSON.stringify(events) !== JSON.stringify(args.events);
      events = args.events;
      if (pending && pending.id === reply.id) {
        const p = pending;
        pending = null;
        if (reply.error) p.reject(Error(reply.error));
        else p.resolve(reply);
      } else if (!main.childElementCount || changed) render();
    });
    send('componentReady', { apiVersion: 1 });
    send('setFrameHeight', { height: 620 });
  } else {
    $('header').hidden = parent !== window;
    $('#load').hidden = false;
    $('#choose-folder').onclick = () => $('#folder').click();
    $('#choose-pack').onclick = () => $('#pack').click();
    $('#folder').onchange = (e) => attach(e.target.files);
    $('#pack').onchange = (e) => loadPack(e.target.files[0]);
    events = JSON.parse(localStorage.getItem(storage) || '{}');
    render();
  }
}
init().catch((err) => notice('无法载入会计看板，请刷新重试。' + err.message));

function aoTable(ids) {
  if (topic || command) return '<div>已限定考点或指令，未核实的交叉分布不参与统计。</div>';
  const covered = ids.filter((id) => catalog.papers[id].ao_verified.length === 6);
  const sums = Array.from({ length: 4 }, () => [0, 0]);
  for (const p of covered) {
    for (const [key, [page, a]] of Object.entries(catalog.papers[p].ms))
      a.forEach((v, i) => (sums[i][key[0] < 3 ? 0 : 1] += v));
  }
  const rows = sums.map(([required, optional], i) => [
    'AO' + (i + 1),
    required,
    optional,
    ((required + optional * (weighted ? 0.75 : 1)) / covered.length).toFixed(2),
  ]);
  return (
    '<div><h2>AO 分值 · 原卷与评分标准逐项对数</h2><p>全卷分值序列通过 ' +
    covered.length +
    ' / ' +
    ids.length +
    ' 套，另 ' +
    (ids.length - covered.length) +
    ' 套待核。仅校验数字，归属仍需复核。</p>' +
    (covered.length
      ? table(
          ['目标', '必答合计', '选答原分合计', weighted ? '折算卷均' : '原分卷均'],
          rows.filter((r) => !ao || r[0] === ao),
        ) +
        '<small>' +
        covered.join('　') +
        '</small>'
      : '暂无已核验样本') +
    '</div>'
  );
}
