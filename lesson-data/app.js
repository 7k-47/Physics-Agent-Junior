
/* ==== lesson-data/app.js ==== */
/* 教案生成模块：渲染与交互层。
 * 依赖：PEP_CATALOG（目录与素材）、LessonEngine（十步内容）。
 * 零依赖、零网络请求；file:// 直接打开可用。所有动态文本走 textContent。
 */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const CAT = window.PEP_CATALOG, ENG = window.LessonEngine, EXT = window.LessonExtensions;
  const main = $('.frameworkCard');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const storageKey = 'pep-lesson-module-v1';
  const state = {
    lessonId: CAT.defaultLessonId, step: 1, focusMode: false, model: 'builtin', selected: null,
    noticeHidden: false, generating: false, refs: [], preData: null, postData: null, compare: null,
    dataByLesson: {}
  };
  let pack = null, popup = null, returnFocus = null, toastTimer = 0, timer = 0, generationId = 0;

  const toast = document.createElement('div');
  toast.className = 'interaction-toast'; toast.hidden = true;
  toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite');
  document.body.append(toast);
  function showToast(msg) { clearTimeout(toastTimer); toast.textContent = msg; toast.hidden = false; toastTimer = setTimeout(() => { toast.hidden = true }, 2800); }
  function signed(n) { const v = Math.round(n); return (v > 0 ? '+' : '') + v; }
  function downloadBlob(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function accessible(node, label, role) { node.setAttribute('role', role || 'button'); node.tabIndex = 0; node.setAttribute('aria-label', label || node.textContent.trim().slice(0, 40)); }
  function persist() {
    state.dataByLesson[state.lessonId] = { preData: state.preData, postData: state.postData };
    try {
      const payload = {
        lessonId: state.lessonId, step: state.step, focusMode: state.focusMode, model: state.model,
        refs: state.refs.slice(0, 10).map(r => Object.assign({}, r, { content: String(r.content || '').slice(0, 4000) })),
        preData: state.preData, postData: state.postData,
        dataByLesson: state.dataByLesson
      };
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch (_) { /* file:// 或隐私模式下降级为内存态 */ }
  }

  /* ================= 步骤内容渲染 ================= */
  function selectable(node, label) { node.dataset.select = label; accessible(node, label); node.setAttribute('aria-pressed', 'false'); }

  /* 当前步骤数据：AI 结果优先；导入成绩时前置真实分析区 */
  function currentStep() {
    const base = pack.steps[state.step];
    if (state.step === 3) return Object.assign({}, base, { sections: [dataSection('pre'), ...base.sections] });
    if (state.step === 9) return Object.assign({}, base, { sections: [dataSection('post'), ...base.sections] });
    return base;
  }
  function dataSection(kind) {
    const analysis = kind === 'pre' ? state.preData : state.postData;
    return {
      type: 'dataImport', kind, analysis,
      compare: kind === 'post' ? state.compare : null,
      heading: (kind === 'pre' ? '课前诊断数据 · ' : '课后测试数据 · ') + ((analysis && analysis.fileName) || '尚未导入')
    };
  }

  function renderFramework(sec) {
    const grid = el('div', 'triGrid');
    const side = (data, tone) => {
      const col = el('section', 'sideCol');
      col.append(el('span', 'sideBadge ' + tone, data.badge));
      data.items.forEach(t => { const item = el('div', 'sideItem' + (tone === 'green' ? ' green' : ''), t); selectable(item, t); col.append(item); });
      const rg = el('div', 'resourceGrid');
      data.resources.forEach(r => rg.append(resourceCard(r, 'resourceCard')));
      col.append(rg); return col;
    };
    grid.append(side(sec.pre, 'blue'));
    const center = el('section', 'centerCol');
    center.append(el('div', 'centerBanner', sec.in.banner));
    const pg = el('div', 'pointGrid');
    sec.in.columns.forEach(c => {
      const card = el('article', 'pointCard');
      card.append(el('div', 'pointHead', c.head));
      card.append(el('div', 'pointDesc', c.desc));
      c.steps.forEach((t, i) => {
        const row = el('div', 'pointStep');
        row.append(el('span', 'pointStepNo', String(i + 1)), el('span', null, t));
        card.append(row);
      });
      const pr = el('div', 'pointResources');
      c.resources.forEach(r => pr.append(resourceCard(r, 'miniResource')));
      card.append(pr);
      selectable(card, c.head);
      pg.append(card);
    });
    center.append(pg); grid.append(center);
    grid.append(side(sec.post, 'green'));
    const path = el('div', 'pathway');
    sec.path.forEach((t, i) => {
      const seg = el('span', 'pathSeg', t); seg.style.color = 'inherit'; seg.style.margin = '0';
      selectable(seg, '路径：' + t); path.append(seg);
      if (i < sec.path.length - 1) path.append(el('span', null, '→'));
    });
    grid.append(path);
    return grid;
  }
  function resourceCard(r, cls) {
    const card = el('div', cls);
    card.append(el('span', 'ico ' + (r.tone || 'blue'), r.icon || '◆'));
    if (cls === 'resourceCard') { card.append(el('span', 'resourceTitle', r.title), el('span', 'resourceSub', r.sub)); }
    else { card.append(document.createTextNode(r.title)); card.append(el('small', null, r.sub)); }
    selectable(card, r.title); return card;
  }

  const renderers = {
    text(sec) {
      const box = sectionBox(sec);
      sec.paragraphs.forEach(p => box.append(el('p', 'secPara', p)));
      return box;
    },
    list(sec) {
      const box = sectionBox(sec);
      const list = el(sec.ordered ? 'ol' : 'ul', 'secList');
      sec.items.forEach(t => list.append(el('li', null, t)));
      box.append(list); return box;
    },
    kv(sec) {
      const box = sectionBox(sec);
      const wrap = el('div', 'kvGrid');
      sec.pairs.forEach(p => {
        const row = el('div', 'kvRow');
        row.append(el('div', 'kvKey', p.k), el('div', 'kvVal', p.v));
        wrap.append(row);
      });
      box.append(wrap); return box;
    },
    cards(sec) {
      const box = sectionBox(sec);
      const grid = el('div', 'stepCards cols-' + (sec.columns || 3));
      sec.items.forEach(item => {
        const card = el('article', 'stepCard tone-' + (item.tone || 'blue'));
        card.append(el('h4', null, item.title));
        if (item.desc) card.append(el('p', null, item.desc));
        (item.bullets || []).forEach(b => card.append(el('p', 'bullet', '· ' + b)));
        selectable(card, item.title);
        grid.append(card);
      });
      box.append(grid); return box;
    },
    table(sec) {
      const box = sectionBox(sec);
      const wrap = el('div', 'tableWrap');
      const table = el('table', 'secTable' + (sec.compact ? ' compact' : ''));
      const thead = el('thead'), tr = el('tr');
      sec.columns.forEach(c => tr.append(el('th', null, c)));
      thead.append(tr); table.append(thead);
      const tbody = el('tbody');
      sec.rows.forEach(row => { const r = el('tr'); row.forEach(cell => r.append(el('td', null, cell))); tbody.append(r); });
      table.append(tbody); wrap.append(table); box.append(wrap); return box;
    },
    quiz(sec) {
      const box = sectionBox(sec);
      sec.questions.forEach((q, i) => {
        const item = el('article', 'quizItem');
        const head = el('div', 'quizHead');
        head.append(el('span', 'quizNo', String(i + 1)), el('span', 'quizLevel', q.level || q.type), el('span', 'quizType', q.type));
        item.append(head, el('p', 'quizQ', q.q));
        if (q.options) { const opts = el('div', 'quizOpts'); q.options.forEach(o => opts.append(el('div', null, o))); item.append(opts); }
        const detail = el('details', 'quizAnswer');
        detail.append(el('summary', null, '显示参考答案与解析'));
        detail.append(el('p', null, '【参考答案】' + q.answer), el('p', 'quizAnalysis', '【解析】' + q.analysis));
        item.append(detail);
        selectable(item, '第 ' + (i + 1) + ' 题 ' + (q.level || q.type));
        box.append(item);
      });
      return box;
    },
    board(sec) {
      const box = sectionBox(sec);
      const board = el('div', 'boardCard');
      board.append(el('div', 'boardTitle', sec.title));
      sec.lines.forEach(l => { const line = el('div', 'boardLine', l.text); line.style.paddingLeft = (l.indent * 22 + 14) + 'px'; board.append(line); });
      box.append(board); return box;
    },
    chart(sec) {
      const box = sectionBox(sec);
      const wrap = el('div', 'chartWrap');
      (sec.bars || []).forEach(b => {
        const row = el('div', 'chartRow');
        row.append(el('span', 'chartLabel', b.label));
        const track = el('div', 'chartTrack');
        const fill = el('div', 'chartFill'); fill.style.width = b.value + '%';
        track.append(fill); row.append(track, el('span', 'chartVal', b.value + (sec.unit || '')));
        wrap.append(row);
      });
      box.append(wrap); return box;
    },
    radar(sec) {
      const box = sectionBox(sec);
      const wrap = el('div', 'radarWrap');
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 240 220'); svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', (sec.values || []).map(v => v.label + v.value + '%').join('，'));
      const cx = 120, cy = 104, radius = 70;
      const values = (sec.values || []).filter(v => v.value != null); const n = Math.max(3, values.length);
      if (values.length < 3) { box.append(el('p', 'dataImportHint', '至少需要三个可识别的能力维度才能绘制雷达图。')); return box; }
      function point(i, ratio) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / n;
        return [cx + Math.cos(a) * radius * ratio, cy + Math.sin(a) * radius * ratio];
      }
      function polygon(ratio, cls) {
        const p = document.createElementNS(ns, 'polygon');
        p.setAttribute('points', Array.from({ length: n }, (_, i) => point(i, ratio).join(',')).join(' '));
        p.setAttribute('fill', cls === 'data' ? '#1d6fd833' : 'none');
        p.setAttribute('stroke', cls === 'data' ? '#1d6fd8' : '#dbe6f7');
        p.setAttribute('stroke-width', cls === 'data' ? '2' : '1');
        svg.append(p);
      }
      [0.25, 0.5, 0.75, 1].forEach(r => polygon(r));
      values.forEach((v, i) => {
        const a = point(i, 1);
        const line = document.createElementNS(ns, 'line');
        line.setAttribute('x1', cx); line.setAttribute('y1', cy);
        line.setAttribute('x2', a[0]); line.setAttribute('y2', a[1]);
        line.setAttribute('stroke', '#e2e8f2'); svg.append(line);
        const lp = point(i, 1.28);
        const text = document.createElementNS(ns, 'text');
        text.setAttribute('x', lp[0]); text.setAttribute('y', lp[1]);
        text.setAttribute('font-size', '9'); text.setAttribute('fill', '#6b7890');
        text.setAttribute('text-anchor', lp[0] < cx - 8 ? 'end' : lp[0] > cx + 8 ? 'start' : 'middle');
        text.textContent = v.label; svg.append(text);
      });
      polygon(1, 'data');
      values.forEach((v, i) => {
        const p = point(i, Math.max(0.03, Math.min(1, v.value / 100)));
        const dot = document.createElementNS(ns, 'circle');
        dot.setAttribute('cx', p[0]); dot.setAttribute('cy', p[1]); dot.setAttribute('r', '3');
        dot.setAttribute('fill', '#1d6fd8'); svg.append(dot);
      });
      wrap.append(svg); box.append(wrap); return box;
    },
    dataImport(sec) {
      const box = sectionBox(sec);
      const wrap = el('div', 'dataImport');
      const head = el('div', 'dataImportHead');
      head.append(el('span', 'dataImportTitle', sec.kind === 'pre' ? '导入课前学生数据' : '导入课后测试数据'));
      const actions = el('div', 'dataActions');
      const label = el('label', null, '↑ 选择 CSV / XLSX');
      const input = el('input'); input.type = 'file'; input.accept = '.csv,.xlsx';
      input.setAttribute('aria-label', '选择成绩表文件');
      label.append(input); actions.append(label);
      const tpl = el('button', null, '↓ 下载模板'); tpl.addEventListener('click', () => downloadBlob(new Blob([EXT.templateCSV(sec.kind === 'post' ? 'post' : 'pre')], { type: 'text/csv;charset=utf-8' }), (sec.kind === 'post' ? '课后' : '课前') + '成绩模板.csv'));
      actions.append(tpl);
      if (sec.analysis) {
        const clear = el('button', null, '清除数据');
        clear.addEventListener('click', () => {
          if (sec.kind === 'pre') { state.preData = null; state.compare = null; }
          else { state.postData = null; state.compare = null; }
          persist(); renderStep(); showToast('已清除导入的数据');
        });
        actions.append(clear);
      }
      head.append(actions); wrap.append(head);
      wrap.append(el('p', 'dataImportHint', sec.analysis
        ? '已从 ' + sec.analysis.fileName + ' 读取 ' + sec.analysis.rowsCount + ' 名学生、' + sec.analysis.bars.length + ' 个得分列。平均分及达标率按每名学生的有效得分列均值计算（各列须为百分制）。'
        : '支持 CSV / XLSX；表头示例：学生姓名 / 概念理解 / 规律应用 / 实验探究 / 迁移创新 / 答题用时。文件只在本地解析，不上传。'));
      input.addEventListener('change', () => { const f = input.files && input.files[0]; if (f) applyDataFile(sec.kind, f); });
      if (sec.analysis) {
        const a = sec.analysis;
        const stats = el('div', 'dataStats');
        [['人数', a.overall.count + ' 人'], ['平均分', a.overall.avg + '%'], ['达标率', a.overall.pass + '%'], ['优秀率', a.overall.excellent + '%']].forEach(([k, v]) => {
          const item = el('div', 'dataStat'); item.append(el('b', null, v), el('span', null, k)); stats.append(item);
        });
        wrap.append(stats);
        const charts = el('div', 'dataCharts');
        charts.append(renderers.chart({ bars: a.bars, unit: '%' }));
        charts.append(renderers.radar({ values: a.ability }));
        wrap.append(charts);
        const list = el('ul', 'suggestBox'); a.suggestions.forEach(s => list.append(el('li', null, s))); wrap.append(list);
        if (sec.compare) {
          const cmp = el('div', 'dataImport');
          cmp.append(el('div', 'dataImportTitle', '课前 → 课后班级汇总对比（非同一学生配对）：平均 ' + signed(sec.compare.avgGain) + ' 个百分点，达标率 ' + signed(sec.compare.passGain) + ' 个百分点'));
          sec.compare.rows.forEach(row => {
            const line = el('div', 'gainRow');
            line.append(el('span', null, row.label));
            const track = el('div', 'gainTrack');
            const fill = el('i'); fill.style.width = row.to + '%';
            const marker = el('em'); marker.style.left = row.from + '%'; marker.title = '课前 ' + row.from + '%';
            track.append(fill, marker);
            line.append(track, el('span', null, row.from + '→' + row.to + '（' + signed(row.gain) + '）'));
            cmp.append(line);
          });
          wrap.append(cmp);
        }
      }
      box.append(wrap); return box;
    },
    framework(sec) { return renderFramework(sec); }
  };
  function sectionBox(sec) {
    const box = el('section', 'stepSection');
    if (sec.heading) box.append(el('h3', 'secHeading', sec.heading));
    return box;
  }

  function renderStep() {
    const step = currentStep();
    $('.cardTitle', main).textContent = step.title;
    $('.cardSubtitle', main).textContent = step.subtitle;
    $$('.tag', main).forEach((n, i) => { n.textContent = step.tags[i] || step.tags[0]; });
    $('.summary', main).textContent = step.summary;
    const body = $('#stepBody');
    body.replaceChildren();
    step.sections.forEach(sec => { const fn = renderers[sec.type]; if (fn) body.append(fn(sec)); });
    body.dataset.step = state.step;
    selectionUI();
  }

  function renderChrome() {
    const ls = pack.lesson;
    $('.breadcrumb > span').textContent = '🌳 人教版初中物理章节： ' + ls.crumb;
    $('.pageTitle').lastChild.textContent = state.step === 1 ? '整体教学内容框架' : pack.steps[state.step].name;
    document.title = '教案生成 - ' + state.step + ' ' + pack.steps[state.step].name + ' - ' + ls.title + ' · Physics-Agent-Junior';
    $$('.step').forEach((n, i) => { n.classList.toggle('isActive', i + 1 === state.step); n.setAttribute('aria-selected', String(i + 1 === state.step)); });
    const gen = $('.btnPrimary');
    gen.textContent = state.generating ? '生成中…' : (state.step === 1 ? '✦ 生成框架' : '✦ 生成本环节');
    gen.disabled = state.generating;
    gen.setAttribute('aria-busy', String(state.generating));
    $('.notice').hidden = state.focusMode || state.noticeHidden;
    $('.notice span').textContent = '当前显示的是依据内置教学素材生成的示例教案（非实时 AI 生成）。点击面包屑可更换课时（人教版 2024 全册 92 节），再点击“' + (state.step === 1 ? '生成框架' : '生成本环节') + '”重新生成。';
    document.body.classList.toggle('is-focus-mode', state.focusMode);
    $$('physics-module-nav,.layer2,.breadcrumb,.pageHead,.miniMap').forEach(n => { n.hidden = state.focusMode; });
    $('.layer2Actions .toolBtn:last-child').setAttribute('aria-pressed', String(state.focusMode));
    $('.miniMap').setAttribute('aria-label', '第 ' + state.step + ' 步：' + pack.steps[state.step].name + '，滚动到主卡片');
    $$('.miniMap .miniLine,.miniMap .miniBox,.miniMap .miniBar').forEach((n, i) => n.classList.toggle('is-selected', i === (state.step - 1) % 6));
  }

  function selectionUI() { $$('[data-select]').forEach(n => { const on = n.dataset.select === state.selected; n.classList.toggle('is-selected', on); n.setAttribute('aria-pressed', String(on)); }); }

  function setState(patch, opts) {
    Object.assign(state, patch);
    renderChrome();
    if (!opts || opts.render !== false) renderStep();
    persist();
  }
  function syncHash(replace) {
    const hash = '#/lesson/' + state.lessonId + '/step/' + state.step;
    try { history[replace ? 'replaceState' : 'pushState'](null, '', hash); } catch { location.hash = hash; }
  }
  function navigate(no, fromHistory) {
    no = Math.max(1, Math.min(10, Number(no) || 1));
    cancelGeneration();
    setState({ step: no, selected: null, noticeHidden: false });
    if (!fromHistory) syncHash(false);
  }
  function restoreLessonData(id) {
    const data = state.dataByLesson[id] || {};
    state.preData = data.preData || null; state.postData = data.postData || null;
    state.compare = EXT.compareAnalyses(state.preData, state.postData);
  }
  function setLesson(id, fromHistory) {
    if (!ENG.list.some(x => x.lesson.id === id)) return;
    cancelGeneration();
    pack = ENG.build(id);
    restoreLessonData(id);
    setState({ lessonId: id, selected: null, noticeHidden: false });
    if (!fromHistory) syncHash(false);
    showToast('已切换到：' + pack.lesson.crumb);
    if (!reducedMotion.matches) main.animate([{ opacity: .55 }, { opacity: 1 }], { duration: 260 });
  }

  /* ================= 生成（本地流式模拟） ================= */
  function cancelGeneration() {
    generationId++; clearTimeout(timer);
    $$('.is-skeleton').forEach(n => { n.classList.remove('is-skeleton'); n.inert = false; n.removeAttribute('aria-hidden'); });
    if (state.generating) { state.generating = false; renderChrome(); }
  }
  async function generate() {
    if (state.generating) return;
    cancelGeneration();
    const id = generationId;
    state.generating = true; state.noticeHidden = true; state.selected = null;
    renderChrome(); renderStep();
    const parts = state.step === 1
      ? [$('#stepBody .sideCol'), $('#stepBody .centerCol'), $('#stepBody .pathway')].filter(Boolean)
      : $$('#stepBody > .stepSection', main);
    parts.forEach(n => { n.classList.add('is-skeleton'); n.inert = true; n.setAttribute('aria-hidden', 'true'); });
    let i = 0;
    const next = () => {
      if (id !== generationId) return;
      const node = parts[i++];
      if (node) { node.classList.remove('is-skeleton'); node.inert = false; node.removeAttribute('aria-hidden'); if (!reducedMotion.matches) node.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 240 }); }
      if (i < parts.length) timer = setTimeout(next, 300);
      else { state.generating = false; renderChrome(); showToast('《' + pack.lesson.title + '》' + pack.steps[state.step].name + '已生成（内置素材 · 本地模拟）'); }
    };
    if (!parts.length) { state.generating = false; renderChrome(); return; }
    timer = setTimeout(next, 300);
  }

  function refresh() {
    cancelGeneration();
    pack = ENG.build(state.lessonId);
    setState({ selected: null, noticeHidden: false });
    if (!reducedMotion.matches) main.animate([{ opacity: .6 }, { opacity: 1 }], { duration: 240 });
    showToast('已按当前课时恢复内置示例内容');
  }

  /* ================= 弹层 ================= */
  function closePopup(restore) {
    if (!popup) return;
    popup.remove(); popup = null;
    $$('[aria-expanded="true"]').forEach(n => n.setAttribute('aria-expanded', 'false'));
    if (restore !== false && returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }
  function openPanel(title, trigger, wide) {
    closePopup(false); returnFocus = trigger || null;
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    popup = el('div', 'interaction-backdrop');
    const panel = el('div', 'interaction-panel' + (wide ? ' panelWide' : ''));
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', title);
    panel.append(el('h2', null, title));
    popup.append(panel); document.body.append(popup);
    popup.addEventListener('click', e => { if (e.target === popup) closePopup(); });
    return panel;
  }
  function panelButton(panel, label, action, desc) {
    const b = el('button', null, label); b.setAttribute('aria-label', label);
    if (desc) b.append(el('small', null, desc));
    b.addEventListener('click', action); panel.append(b); return b;
  }
  function finishPanel(panel) { panelButton(panel, '关闭', () => closePopup()); const f = $('button,input', panel); if (f) f.focus(); }

  /* 章节树：三册 + 22 章 + 92 节，可搜索 */
  function chapterPicker() {
    const panel = openPanel('选择课时 · ' + CAT.version, $('.breadcrumb > span'), true);
    const search = el('input', 'pickerSearch');
    search.type = 'search'; search.placeholder = '搜索课时、概念或实验，如：熔化 / 欧姆 / 浮力';
    search.setAttribute('aria-label', '搜索课时');
    panel.append(search);
    const meta = el('p', 'pickerMeta', '共 ' + CAT.books.length + ' 册 · ' + CAT.chapters.length + ' 章 · ' + ENG.list.length + ' 节；点击课时后，十个环节内容同步切换。');
    panel.append(meta);
    const tree = el('div', 'pickerTree'); panel.append(tree);
    function draw(filter) {
      tree.replaceChildren();
      const kw = (filter || '').trim();
      let shown = 0;
      CAT.books.forEach(book => {
        const chapters = CAT.chapters.filter(c => c.book === book.name);
        const bookBox = el('div', 'pickerBook');
        const bookHead = el('div', 'pickerBookHead', '📚 ' + book.name);
        bookBox.append(bookHead);
        chapters.forEach(ch => {
          const lessons = ch.lessons.filter(ls => !kw || (ls.title + ls.core + ls.concepts.join('') + expText(ls)).includes(kw));
          if (!lessons.length) return;
          const chBox = el('div', 'pickerChapter');
          chBox.append(el('div', 'pickerChapterHead', ch.title + ' · ' + ch.theme));
          const lsWrap = el('div', 'pickerLessons');
          lessons.forEach(ls => {
            const b = el('button', 'pickerLesson' + (ls.id === state.lessonId ? ' current' : ''), '第' + ls.no + '节 ' + ls.title);
            b.title = ls.core;
            b.addEventListener('click', () => { closePopup(); setLesson(ls.id); });
            lsWrap.append(b); shown++;
          });
          chBox.append(lsWrap); bookBox.append(chBox);
        });
        if (bookBox.children.length > 1) tree.append(bookBox);
      });
      meta.textContent = kw ? '匹配到 ' + shown + ' 节课时' : '共 ' + CAT.books.length + ' 册 · ' + CAT.chapters.length + ' 章 · ' + ENG.list.length + ' 节；点击课时后，十个环节内容同步切换。';
      if (!shown) tree.append(el('p', 'pickerMeta', '没有匹配的课时，换个关键词试试。'));
    }
    search.addEventListener('input', () => draw(search.value));
    draw(''); finishPanel(panel);
  }
  function expText(ls) { return ls.experiment ? ls.experiment.name : ''; }

  /* 资料参考：当前课时素材包 */
  function references() {
    const ls = pack.lesson, ch = pack.chapter;
    const panel = openPanel('教学素材 · ' + ls.title, $('.refBtn'), true);
    panel.append(el('p', 'pickerMeta', ls.crumb + '｜以下为内置结构化素材，可直接用于对应环节；视频与动画为占位条目，后续可替换为校本资源链接。'));
    appendReferenceUploads(panel);
    ENG.materialsOf(ls, ch).forEach(group => {
      const box = el('section', 'materialGroup');
      box.append(el('h3', null, group.group));
      group.items.forEach(item => {
        const row = el('div', 'materialItem');
        const text = el('div', 'materialText');
        text.append(el('strong', null, item.title), el('span', null, item.desc));
        const go = el('button', null, '第' + item.step + '步');
        go.title = '跳转到相关环节'; go.setAttribute('aria-label', item.title + '，跳转到第 ' + item.step + ' 步');
        go.addEventListener('click', () => { closePopup(); navigate(item.step); });
        row.append(text, go); box.append(row);
      });
      panel.append(box);
    });
    finishPanel(panel);
  }

  function appendReferenceUploads(panel) {
    const box = el('section', 'dataImport');
    const head = el('div', 'dataImportHead');
    head.append(el('span', 'dataImportTitle', '我的参考资料（本地解析，不上传）'));
    const actions = el('div', 'dataActions');
    const label = el('label', null, '↑ 添加 txt / md / csv / html / json');
    const input = el('input'); input.type = 'file'; input.multiple = true;
    input.accept = '.txt,.md,.csv,.html,.htm,.json'; input.setAttribute('aria-label', '添加参考资料');
    label.append(input); actions.append(label); head.append(actions); box.append(head);
    box.append(el('p', 'dataImportHint', '可选择教材片段、校本导学案或题目文本；解析结果仅保存在本机浏览器，可预览和删除。'));
    const list = el('div', 'uploadList'); box.append(list);
    function draw() {
      list.replaceChildren();
      if (!state.refs.length) { list.append(el('p', 'dataImportHint', '尚未添加资料。')); return; }
      state.refs.forEach((r, idx) => {
        const item = el('div', 'uploadItem');
        const text = el('span', null, r.name + (r.truncated ? '（已截断）' : ''));
        text.title = r.name;
        const btn = el('button', null, '预览');
        const del = el('button', null, '删除');
        item.append(text, btn, del); list.append(item);
        const pre = el('pre', 'uploadPreview', r.content || ''); pre.hidden = true; list.append(pre);
        btn.addEventListener('click', () => { pre.hidden = !pre.hidden; btn.textContent = pre.hidden ? '预览' : '收起'; });
        del.addEventListener('click', () => { state.refs.splice(idx, 1); persist(); draw(); showToast('已删除资料：' + r.name); });
      });
    }
    input.addEventListener('change', async () => {
      const files = [...(input.files || [])];
      for (const f of files) {
        try { state.refs.push(await EXT.parseReferenceFile(f)); }
        catch (err) { showToast('资料读取失败：' + err.message); }
      }
      state.refs = state.refs.slice(0, 10); persist(); draw(); input.value = '';
      if (files.length) showToast('已添加 ' + files.length + ' 份本地资料');
    });
    draw(); panel.append(box);
  }

  async function applyDataFile(kind, file) {
    const lessonId = state.lessonId;
    try {
      const rows = await EXT.parseTableFile(file);
      if (lessonId !== state.lessonId) { showToast('课时已切换，请在目标课时重新导入'); return; }
      const analysis = EXT.analyzeRows(rows, kind === 'pre' ? '课前诊断' : '课后测试');
      analysis.fileName = file.name || '成绩表';
      if (kind === 'pre') { state.preData = analysis; state.compare = state.postData ? EXT.compareAnalyses(analysis, state.postData) : null; }
      else { state.postData = analysis; state.compare = EXT.compareAnalyses(state.preData, analysis); }
      persist(); renderStep(); showToast('已导入 ' + analysis.rowsCount + ' 名学生、' + analysis.bars.length + ' 个维度');
    } catch (err) { showToast('成绩导入失败：' + err.message); console.warn('成绩导入失败：', err); }
  }

  function searchSteps() {
    const panel = openPanel('搜索教学环节', $('.iconBtn'));
    const input = el('input', 'pickerSearch'); input.type = 'search'; input.placeholder = '输入环节名称'; input.setAttribute('aria-label', '搜索环节');
    panel.append(input);
    const results = el('div'); panel.append(results);
    const update = () => {
      results.replaceChildren();
      const matches = pack.stepNames.map((name, i) => ({ no: i + 1, name })).filter(s => s.name.includes(input.value.trim()));
      matches.forEach(s => panelButton(results, s.no + ' ' + s.name, () => { closePopup(); navigate(s.no); }, pack.steps[s.no].title));
      if (!matches.length) results.append(el('p', null, '未找到匹配环节'));
    };
    input.addEventListener('input', update); update(); finishPanel(panel);
  }
  function configure() {
    const panel = openPanel('生成设置', $('.configBtn'));
    panel.append(el('p', null, '当前使用内置教学素材，在本机生成十环节教案。参考资料与成绩表仅在本地解析，不调用 AI 或外部接口。'));
    finishPanel(panel);
  }
  function syncConfigButton() { $('.configBtn').textContent = '⚙ 生成设置'; }
  function avatarMenu() {
    const panel = openPanel('个人菜单', $('.avatar'));
    panelButton(panel, '返回粒子封面', () => { location.href = 'index.html#home'; });
    panelButton(panel, '当前课时', () => { closePopup(); chapterPicker(); }, pack.lesson.crumb);
    panelButton(panel, '使用帮助', () => showToast('← / → 切换环节；点击面包屑换课时；Esc 关闭弹层或进入专注模式'));
    panelButton(panel, '打印当前环节', () => { closePopup(); window.print(); }, '已配置 A4 横向打印样式');
    finishPanel(panel);
  }
  async function exportImage() {
    try {
      const name = '教案-' + pack.lesson.title + '-第' + state.step + '步.png';
      const info = await EXT.exportNodePNG(main, name);
      showToast('PNG 已导出：' + info.width + '×' + info.height);
    } catch (err) {
      showToast('PNG 导出失败：' + err.message);
      console.error('PNG 导出失败：', err);
    }
  }

  /* ================= 事件绑定 ================= */
  $('.steps').setAttribute('role', 'tablist');
  $$('.step').forEach((n, i) => { accessible(n, (i + 1) + ' ' + ENG.stepNames[i], 'tab'); n.addEventListener('click', () => navigate(i + 1)); });
  const crumb = $('.breadcrumb > span');
  accessible(crumb, '点击更换课时'); crumb.title = '点击更换课时（92 节）';
  crumb.addEventListener('click', chapterPicker);
  const actions = [
    ['.brand', '返回原版粒子封面', () => { location.href = 'index.html#home'; }],
    ['.iconBtn', '搜索教学环节', searchSteps],
    ['.configBtn', '生成设置', configure],
    ['.avatar', '个人菜单', avatarMenu],
    ['.refBtn', '查看本课教学素材', references],
    ['.btnPrimary', '生成本环节内容', generate],
    ['.btnDark', '导出图片', exportImage],
    ['.toolBtn[title="刷新"]', '恢复内置示例内容', refresh],
    ['.toolBtn[title="导出"]', '打印或另存为 PDF', () => window.print()],
    ['.layer2Actions .toolBtn:last-child', '专注模式（Esc 切换）', () => setState({ focusMode: !state.focusMode })],
    ['.miniMap', '滚动到主卡片', () => {
      const offset = state.focusMode ? 0 : $('physics-module-nav').offsetHeight + $('.layer2').offsetHeight;
      scrollTo({ top: main.getBoundingClientRect().top + scrollY - offset, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    }]
  ];
  actions.forEach(([sel, label, fn]) => { const n = $(sel); if (!n) return; accessible(n, label); n.addEventListener('click', fn); });
  $$('.iconBtn,.configBtn,.avatar,.refBtn').forEach(n => { n.setAttribute('aria-haspopup', 'dialog'); n.setAttribute('aria-expanded', 'false'); });
  main.tabIndex = -1;

  document.addEventListener('click', e => {
    const target = e.target.closest('[data-select]');
    if (target && !state.generating) {
      state.selected = state.selected === target.dataset.select ? null : target.dataset.select;
      selectionUI();
      showToast(state.selected ? '已选中：' + target.getAttribute('aria-label') : '已取消选择');
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (popup) { closePopup(); return; }
      if (state.selected) { state.selected = null; selectionUI(); return; }
      setState({ focusMode: !state.focusMode }); return;
    }
    if (popup) {
      const focusable = $$('button,input,select,textarea,[tabindex="0"]', popup);
      if (e.key === 'Tab' && focusable.length) {
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }
    if (e.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    if (['Enter', ' '].includes(e.key) && e.target.matches('[role="button"],[role="tab"]') && e.target.tagName !== 'BUTTON') { e.preventDefault(); e.target.click(); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); navigate(state.step + (e.key === 'ArrowLeft' ? -1 : 1)); }
  });
  function fromHash() {
    let m = /^#\/lesson\/([\w-]+)\/step\/(10|[1-9])$/.exec(location.hash);
    if (m) return { lessonId: m[1], step: Number(m[2]) };
    m = /^#\/step\/(10|[1-9])$/.exec(location.hash);
    if (m) return { lessonId: state.lessonId, step: Number(m[1]) };
    return null;
  }
  window.addEventListener('hashchange', () => {
    const h = fromHash(); if (!h) return;
    if (h.lessonId !== state.lessonId) { pack = ENG.build(h.lessonId); state.lessonId = pack.lesson.id; restoreLessonData(state.lessonId); }
    cancelGeneration(); setState({ step: h.step, selected: null });
  });
  window.addEventListener('beforeprint', () => { $$('details').forEach(d => { d.open = true; }); });

  /* ================= 启动 ================= */
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch {}
  const h = fromHash();
  const lessonId = (h && h.lessonId) || saved.lessonId || CAT.defaultLessonId;
  pack = ENG.build(lessonId);
  state.lessonId = pack.lesson.id;
  state.step = (h && h.step) || (saved.step >= 1 && saved.step <= 10 ? saved.step : 1);
  state.focusMode = saved.focusMode === true;
  state.model = saved.model || 'builtin';
  state.refs = Array.isArray(saved.refs) ? saved.refs.slice(0, 10) : [];
  state.dataByLesson = saved.dataByLesson || {};
  if (!saved.dataByLesson && saved.lessonId) state.dataByLesson[saved.lessonId] = { preData: saved.preData, postData: saved.postData };
  restoreLessonData(state.lessonId);
  syncConfigButton(); renderChrome(); renderStep(); syncHash(true);
  window.__lessonModuleDebug = { state, applyDataFile, exportImage, getPack: () => pack, renderStep };
})();

