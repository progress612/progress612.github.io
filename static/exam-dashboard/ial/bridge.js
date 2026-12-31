// 双端使用同一 files 格式，在边界转换网页存储键和旧版 v3 记录。
(function () {
  'use strict';
  const app = 'GT_EDU_exam_dashboard';
  const fields = {
    ial_events: 'ialEvents',
    gk_progress: 'gk',
    cpa_progress: 'cpa',
    cpa_example_progress: 'cpaEx',
    cpa_overrides: 'kpOverrides',
    gk_overrides: 'gkOverrides',
    cpa_annotations: 'cpaAnnotations',
    cpa_hint_log: 'cpaHintLog',
    web_notes_custom: 'cpaNotesCustom',
    web_playbooks_custom: 'cpaPlaybooksCustom',
  };
  const notes = ['gk_notes', 'cpa_notes', 'cpa_example_notes'];
  const rank = ['', '未练习', '卡壳', '待二刷', '已掌握'];
  const isMap = (value) => value && typeof value === 'object' && !Array.isArray(value);
  const mapValues = (obj, fn) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, fn(v)]));
  function check(test) {
    if (!test) throw Error('无法识别存档版本或数据格式，请检查文件。');
  }

  function splitNotes(files, text = {}, meta = {}) {
    check(isMap(text) && isMap(meta));
    for (const id of new Set([...Object.keys(text), ...Object.keys(meta)])) {
      const group = id.startsWith('CPA_TB_') ? notes[2] : id.startsWith('CPA_') ? notes[1] : notes[0];
      const rec = meta[id] || {};
      const error_layers = (rec.error_layers || []).map((x) => x.split('·')[0]);
      (files[group] ??= {})[id] = { ...rec, note: text[id] ?? '', error_layers };
    }
  }

  function cloze(rec) {
    check(typeof rec.ok === 'boolean');
    const { ok, ...rest } = rec;
    return { ...rest, result: ok ? 'pass' : 'fail' };
  }

  function pack(p, u, version) {
    const data = { ...p, ...u, kpOverrides: u.cpaKpOverrides };
    const files = mapValues(fields, (name) => data[name] || {});
    for (const name of notes) files[name] = {};
    splitNotes(files, u.questionNotes, u.questionMeta);
    files.cpa_cloze_self = mapValues(u.cpaClozeSelf, cloze);
    return { app, app_version: version, schema_version: 1, exported_at: new Date().toISOString(), files };
  }

  function normalize(raw) {
    check(isMap(raw) && (raw.app === undefined || raw.app === app));
    let files = raw.files;
    if (raw.version === 3 && files === undefined) {
      files = {};
      const names = {
        ial_events: 'ial_events',
        cpa_notes_custom: 'web_notes_custom',
        cpa_playbooks_custom: 'web_playbooks_custom',
        cpa_kp_overrides: 'cpa_overrides',
        cpa_hint_log: 'cpa_hint_log',
        cpa_annotations: 'cpa_annotations',
      };
      for (const [name, key] of Object.entries(names)) if (name in raw) files[key] = raw[name];
      if ('progress' in raw) {
        check(isMap(raw.progress));
        for (const [name, key] of Object.entries({
          gk: 'gk_progress',
          cpa: 'cpa_progress',
          cpa_ex: 'cpa_example_progress',
        })) {
          if (name in raw.progress) files[key] = raw.progress[name];
        }
      }
      splitNotes(files, raw.question_notes, raw.question_meta);
      if ('cpa_cloze_self' in raw) {
        check(isMap(raw.cpa_cloze_self));
        files.cpa_cloze_self = mapValues(raw.cpa_cloze_self, cloze);
      }
    } else check(raw.schema_version === 1);
    check(isMap(files) && Object.keys(files).length);
    for (const [name, records] of Object.entries(files)) {
      check(
        isMap(records) &&
          (Object.hasOwn(fields, name) || notes.includes(name) || name === 'cpa_cloze_self'),
      );
      for (const rec of Object.values(records)) {
        if (name.endsWith('_progress')) check(rank.includes(rec));
        else if (name === 'web_notes_custom') check(typeof rec === 'string');
        else {
          check(isMap(rec) && typeof (rec.updated_at ?? '') === 'string');
          if (name === 'ial_events') {
            check(
              typeof rec.target === 'string' &&
                rec.updated_at &&
                ['blind', 'seen', 'regrade', 'practice', 'book', 'study', 'draft', 'whole'].includes(
                  rec.kind,
                ),
            );
            if (['blind', 'regrade', 'practice', 'whole'].includes(rec.kind)) {
              check(
                Number.isInteger(rec.score) &&
                  Number.isInteger(rec.max) &&
                  rec.score >= 0 &&
                  rec.score <= rec.max &&
                  rec.max <= 200,
              );
              if (['blind', 'regrade'].includes(rec.kind))
                check(Number.isInteger(rec.official) && rec.delta === rec.score - rec.official);
            }
          }
          if (notes.includes(name)) {
            check(typeof (rec.note ?? '') === 'string');
            for (const k of ['tags', 'error_layers'])
              check(Array.isArray(rec[k] ?? []) && (rec[k] ?? []).every((x) => typeof x === 'string'));
          }
          if (name === 'cpa_cloze_self') check(['pass', 'fail'].includes(rec.result));
          if (name === 'cpa_hint_log') check(Number.isInteger(rec.max_hint ?? 0));
          if (name === 'cpa_annotations') {
            for (const group of [rec.marks ?? [], rec.highlights ?? []]) {
              check(
                Array.isArray(group) &&
                  group.every(
                    (x) =>
                      typeof x === 'string' ||
                      (isMap(x) &&
                        typeof x.text === 'string' &&
                        Number.isInteger(x.start ?? 0) &&
                        Number.isInteger(x.end ?? 0)),
                  ),
              );
            }
          }
        }
      }
    }
    return files;
  }

  function mergeRecord(name, a, b) {
    if (a === undefined || JSON.stringify(a) === JSON.stringify(b)) return b;
    if (name === 'ial_events') throw Error('同一记录存在不同内容，已停止合并');
    if (name.endsWith('_progress')) return rank.indexOf(a) > rank.indexOf(b) ? a : b;
    const newer =
      String(a.updated_at || '').replace('T', ' ') > String(b.updated_at || '').replace('T', ' ') ? a : b;
    if (name === 'cpa_cloze_self') return newer;
    if (notes.includes(name)) {
      const result = { ...newer, note: newer.note || a.note || b.note || '' };
      for (const k of ['tags', 'error_layers'])
        result[k] = [...new Set([...(a[k] || []), ...(b[k] || [])])];
      return result;
    }
    if (name === 'cpa_hint_log')
      return {
        ...newer,
        max_hint: Math.max(a.max_hint || 0, b.max_hint || 0),
        wrote_eye: !!(a.wrote_eye || b.wrote_eye),
      };
    if (name === 'cpa_annotations') {
      const marks = new Map();
      for (const item of [...(a.marks || a.highlights || []), ...(b.marks || b.highlights || [])]) {
        const m = typeof item === 'string' ? { text: item } : item;
        const key = Number.isFinite(m.start) ? [m.start, m.end].join('-') : m.text;
        const prev = marks.get(key);
        if (!prev || (m.note && (!prev.note || newer === b))) marks.set(key, m);
      }
      return { ...newer, marks: [...marks.values()] };
    }
    return b;
  }

  function plan(current, raw, merge) {
    const incoming = normalize(raw);
    const result = { ...current.files };
    const changes = [];
    for (const [name, items] of Object.entries(incoming)) {
      const old = result[name] || {};
      const next = merge ? { ...old } : {};
      for (const [key, rec] of Object.entries(items)) {
        next[key] = merge ? mergeRecord(name, old[key], rec) : rec;
      }
      const removed = Object.keys(old).filter((k) => !Object.hasOwn(next, k)).length;
      const replaced = Object.keys(next).filter(
        (k) => Object.hasOwn(old, k) && JSON.stringify(old[k]) !== JSON.stringify(next[k]),
      ).length;
      const added = Object.keys(next).length - Object.keys(old).length + removed;
      if (added || replaced || removed)
        changes.push(name + ' 新增 ' + added + '，变更 ' + replaced + '，删除 ' + removed);
      result[name] = next;
    }
    return { result, changes };
  }

  function restore(files, keys, storage, layers) {
    const data = { notes: {}, questionMeta: {} };
    for (const [name, key] of Object.entries(fields)) data[key] = files[name] || {};
    for (const name of notes) {
      for (const [id, rec] of Object.entries(files[name] || {})) {
        const { note, ...meta } = rec;
        data.notes[id] = note || '';
        meta.error_layers = (meta.error_layers || []).map(
          (x) => layers.find((l) => l.key.startsWith(x + '·'))?.key || x,
        );
        data.questionMeta[id] = meta;
      }
    }
    data.cpaClozeSelf = mapValues(files.cpa_cloze_self || {}, (rec) => ({
      ...rec,
      ok: rec.result === 'pass',
    }));
    const undo = [];
    try {
      for (const [name, obj] of Object.entries(data)) {
        const key = keys[name];
        const old = storage.getItem(key);
        storage.setItem(key, JSON.stringify(obj));
        undo.push([key, old]);
      }
    } catch (err) {
      for (const [key, old] of undo.reverse()) {
        if (old === null) storage.removeItem(key);
        else storage.setItem(key, old);
      }
      throw err;
    }
    return data;
  }
  globalThis.IALBackup = { pack, normalize, plan, restore };
})();

// Reuse the project's v1 backup contract while the adjacent site still uses v3.
window.bindIalBackup = (storageKeys, progress, user, layers, version) => {
  const keys = {
    ...storageKeys,
    ialEvents: 'gtedu_ial_events',
    gkOverrides: storageKeys.gkOverrides || 'gtedu_gk_overrides',
  };
  const read = (key) => JSON.parse(localStorage.getItem(key) || '{}');
  const snapshot = () =>
    IALBackup.pack(
      progress,
      { ...user, ialEvents: read(keys.ialEvents), gkOverrides: read(keys.gkOverrides) },
      version,
    );
  function download(bundle, prefix) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(bundle)], { type: 'application/json' }));
    a.download = prefix + '-' + Date.now() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const modal = document.querySelector('#personal-data-stats');
  document.querySelector('#btn-personal-data')?.addEventListener('click', () => {
    if (!modal) return;
    const p = document.createElement('p');
    p.textContent =
      'Edexcel 会计 · ' + Object.keys(read(keys.ialEvents)).length + ' 条个人记录。已纳入统一备份。';
    setTimeout(() => modal.append(p), 0);
  });
  document.querySelector('#btn-export-unified')?.addEventListener(
    'click',
    (e) => {
      e.stopImmediatePropagation();
      download(snapshot(), 'GT_EDU');
      user.backupMeta = { last_export_at: new Date().toISOString(), unsaved_changes: 0 };
      localStorage.setItem(keys.backupMeta, JSON.stringify(user.backupMeta));
    },
    true,
  );
  document.querySelector('#input-import-unified')?.addEventListener(
    'change',
    async (e) => {
      e.stopImmediatePropagation();
      try {
        if (!e.target.files.length) return;
        const raw = JSON.parse(await e.target.files[0].text());
        const current = snapshot();
        const merge = document.querySelector("input[name='import-mode']:checked")?.value !== 'overwrite';
        const { result, changes } = IALBackup.plan(current, raw, merge);
        if (!changes.length) return alert('存档内容相同，无需导入');
        if (!confirm(changes.join('\n') + '\n下载恢复点并继续？')) return;
        localStorage.setItem('gtedu_before_restore', JSON.stringify(current));
        download(current, 'GT_EDU_restore');
        IALBackup.restore(result, keys, localStorage, layers);
        location.reload();
      } catch (err) {
        alert('恢复失败：' + err.message);
      } finally {
        e.target.value = '';
      }
    },
    true,
  );
};
