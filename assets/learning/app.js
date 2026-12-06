/* ============================================================
   初中物理智能问学 · 应用逻辑
   设计要点（相对参考站的针对性改进）：
   1. 阶段为真实状态机（stage 1-4），学生可主动推进，不再按轮次推断
   2. 使用本地知识库进行离线演示
   3. 学习数据本地持久化（localStorage），形成错题本与掌握度
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- 0. 工具 ---------------- */
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const now = () => Date.now();
  const fmtTime = ts => new Date(ts).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  const fmtDate = ts => new Date(ts).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  let toastTimer = null;
  function toast(msg) {
    let t = $('#toast');
    if (!t) { t = el('div', 'toast'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------------- 1. 持久化 ---------------- */
  const STORE_KEY = 'jn-physics-ask-v1';
  const DEFAULT_STORE = {
    settings: {
      
      freedom: 'guided',          // guided | direct
      grade: '八年级', textbook: 'renjiao', chapter: '',
      readMode: false,
      offlineDemo: true
    },
    sessions: [],                 // 对话会话
    wrongs: [],                   // 错题本
    mastery: {},                  // 概念掌握度
    stats: { askCount: 0, solveCount: 0, variantCount: 0, correctCount: 0 }
  };

  let store = loadStore();
  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return structuredClone(DEFAULT_STORE);
      const parsed = JSON.parse(raw);
      return {
        settings: Object.assign({}, DEFAULT_STORE.settings, parsed.settings || {}),
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        wrongs: Array.isArray(parsed.wrongs) ? parsed.wrongs : [],
        mastery: parsed.mastery || {},
        stats: Object.assign({}, DEFAULT_STORE.stats, parsed.stats || {})
      };
    } catch (_) { return structuredClone(DEFAULT_STORE); }
  }
  window.addEventListener('pagehide', () => {
    clearTimeout(saveTimer);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (_) {}
  });
  let saveTimer = null;
  function saveStore() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (_) { toast('本地存储空间不足，旧数据可能未保存'); }
    }, 180);
  }

  function renderMarkdown(src) {
    const store = [];
    const withPlaceholder = String(src || '').replace(
      /(\$\$[\s\S]+?\$\$)|(\\\[[\s\S]+?\\\])|(\\\([\s\S]+?\\\))|(\$[^$\n]+?\$)/g,
      m => { store.push(m); return '\u2983M' + (store.length - 1) + '\u2984'; }
    );
    /* 关键：结构标记必须在“未转义”的文本上识别。
       旧实现先 esc() 把 > 变成 &gt;，导致引用块永远匹配不到。 */
    const lines = withPlaceholder.split('\n');
    const blocks = [];
    let cur = null;
    const flush = () => { if (cur) { blocks.push(cur); cur = null; } };
    for (const raw of lines) {
      const line = raw.replace(/\s+$/, '');
      let m;
      if ((m = line.match(/^>\s?(.*)$/))) {
        if (!cur || cur.t !== 'quote') { flush(); cur = { t: 'quote', items: [] }; }
        cur.items.push(m[1]);
      } else if ((m = line.match(/^###\s+(.*)$/))) {
        flush(); blocks.push({ t: 'h3', text: m[1] });
      } else if ((m = line.match(/^##\s+(.*)$/))) {
        flush(); blocks.push({ t: 'h2', text: m[1] });
      } else if ((m = line.match(/^[-*]\s+(.*)$/))) {
        if (!cur || cur.t !== 'ul') { flush(); cur = { t: 'ul', items: [] }; }
        cur.items.push(m[1]);
      } else if ((m = line.match(/^\d+\.\s+(.*)$/))) {
        if (!cur || cur.t !== 'ol') { flush(); cur = { t: 'ol', items: [] }; }
        cur.items.push(m[1]);
      } else if (!line.trim()) {
        flush(); blocks.push({ t: 'gap' });
      } else {
        if (!cur || cur.t !== 'p') { flush(); cur = { t: 'p', items: [] }; }
        cur.items.push(line);
      }
    }
    flush();

    const inline = s => esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

    let html = '';
    for (const b of blocks) {
      if (b.t === 'gap') continue;
      if (b.t === 'h2') html += '<h2>' + inline(b.text) + '</h2>';
      else if (b.t === 'h3') html += '<h3>' + inline(b.text) + '</h3>';
      else if (b.t === 'quote') html += '<blockquote>' + b.items.map(inline).join('<br>') + '</blockquote>';
      else if (b.t === 'ul') html += '<ul>' + b.items.map(i => '<li>' + inline(i) + '</li>').join('') + '</ul>';
      else if (b.t === 'ol') html += '<ol>' + b.items.map(i => '<li>' + inline(i) + '</li>').join('') + '</ol>';
      else html += '<p>' + b.items.map(inline).join('<br>') + '</p>';
    }

    html = html.replace(/\u2983M(\d+)\u2984/g, (_, i) => esc(store[i]));
    return html;
  }

  function typeset(node) {
    if (!node) return;
    /* 幂等：跳过已渲染的子树，避免重复调用导致公式三重叠加 */
    if (node.nodeType === 1 && node.classList && node.classList.contains('katex')) return;
    if (node.querySelectorAll && node.querySelectorAll('.katex').length &&
        node.querySelectorAll('*').length && !/[\$]/.test(node.textContent || '')) return;
    if (window.renderMathInElement) {
      try {
        window.renderMathInElement(node, {
          delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
          throwOnError: false, ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
        });
      } catch (_) { }
    }
  }

  /* ---------------- 4. 阶段状态机 ---------------- */
  const STAGES = [
    { id: 1, key: 'p1', label: '方向指引', hint: '只给方向，不给步骤' },
    { id: 2, key: 'p2', label: '半步提示', hint: '指出用哪个规律' },
    { id: 3, key: 'p3', label: '完整讲解', hint: '分步讲透' },
    { id: 4, key: 'p4', label: '校验纠错', hint: '检查你的答案' }
  ];

  /* ---------------- 5. 会话模型 ---------------- */
  let currentSession = null;

  function newSession(prompt) {
    const s = {
      id: 's' + now(),
      title: '新对话',
      createdAt: now(),
      updatedAt: now(),
      stage: 1,
      concept: null,
      chapter: store.settings.chapter || '',
      messages: [],
      followups: []
    };
    store.sessions.unshift(s);
    currentSession = s;
    saveStore();
    return s;
  }

  function touchSession(s) { s.updatedAt = now(); saveStore(); }

  /* ---------------- 6. 视图切换 ---------------- */
  const VIEWS = ['home', 'chat', 'concept', 'solve', 'lab', 'wrong', 'teacher'];
  function showView(id, updateHistory = true) {
    if (!VIEWS.includes(id)) id = 'home';
    VIEWS.forEach(v => {
      const node = $('#view-' + v);
      if (node) node.classList.toggle('active', v === id);
    });
    $$('.tab').forEach(t => t.setAttribute('aria-selected', String(t.dataset.view === id)));
    if (id === 'home') renderSessionList();
    if (id === 'wrong') renderWrongBook();
    if (id === 'teacher') renderTeacher();
    if (id === 'concept') renderConceptList();
    if (id === 'chat') renderChat();
    if (id === 'lab') setTimeout(ensureLabDrawn, 40);
    if (updateHistory && location.hash !== '#/' + id) history.pushState(null, '', '#/' + id);
    document.title = document.querySelector('.tab[data-view="' + id + '"]').textContent.trim() + ' · 智能问学 · Physics-Agent-Junior';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------------- 7. 对话渲染 ---------------- */
  function stageBarHTML() {
    const cur = currentSession ? currentSession.stage : 1;
    return STAGES.map((st, i) => {
      const done = st.id < cur;
      const on = st.id === cur;
      return `${i ? '<span class="stage-arrow">›</span>' : ''}
        <button class="stage-item ${done ? 'done' : ''} ${on ? 'current' : ''} ${on ? '' : 'reachable'}"
          data-stage="${st.id}" aria-pressed="${on}" title="${esc(st.hint)}（点击切换）">
          <span class="st-num">${done ? '✓' : st.id}</span>
          <span class="st-label">${esc(st.label)}</span>
        </button>`;
    }).join('') + `<span class="stage-hint">P${cur} · 点任意阶段可切换</span>`;
  }

  function renderChat() {
    if (!currentSession) {
      const recent = store.sessions[0];
      if (recent) currentSession = recent;
      else {
        $('#chatMessages').innerHTML = '';
        $('#chatEmpty').style.display = '';
        $('#stageBar').innerHTML = stageBarHTML();
        bindStageBar();
        renderRail();
        return;
      }
    }
    $('#chatEmpty').style.display = 'none';
    const box = $('#chatMessages');
    box.innerHTML = '';
    (currentSession.messages || []).forEach(m => box.appendChild(msgNode(m)));
    $('#stageBar').innerHTML = stageBarHTML();
    bindStageBar();
    renderRail();
    renderFollowups();
    scrollToBottom(false);
    updateChatHeader();
  }

  function updateChatHeader() {
    if (!currentSession) return;
    $('#chatTitle').textContent = currentSession.title || '新对话';
    const c = currentSession.concept;
    $('#chatConcept').textContent = c ? '当前概念：' + c : '';
    $('#ctxChapter').value = currentSession.chapter || '';
  }

  function msgNode(m) {
    const wrap = el('div', 'msg ' + (m.role === 'user' ? 'user' : 'ai'));
    const avatar = el('div', 'msg-avatar', m.role === 'user' ? '我' : '凯');
    const body = el('div', 'msg-body');
    const head = el('div', 'msg-head');
    head.appendChild(el('span', 'msg-name', m.role === 'user' ? '我' : '小凯'));
    if (m.stage) {
      const st = STAGES.find(x => x.id === m.stage);
      if (st) head.appendChild(el('span', 'msg-tag ' + st.key, 'P' + st.id + ' ' + st.label));
    }
    if (m.offline) head.appendChild(el('span', 'msg-tag offline', '离线'));
    body.appendChild(head);

    const bubble = el('div', 'bubble');
    const md = el('div', 'md');
    md.innerHTML = renderMarkdown(m.content || '');
    bubble.appendChild(md);
    if (m.error) {
      const e = el('div', 'err-box');
      e.textContent = m.error;
      bubble.appendChild(e);
    }
    body.appendChild(bubble);

    if (m.role !== 'user') {
      const acts = el('div', 'msg-actions');
      const b1 = el('button', 'mini-btn', '复制');
      b1.onclick = async () => {
        try { await navigator.clipboard.writeText(m.content || ''); toast('已复制'); }
        catch (_) { toast('复制失败，请选中文字后复制'); }
      };
      acts.appendChild(b1);
      if (m.stage && m.stage < 3) {
        const b2 = el('button', 'mini-btn', '再看细一点 →');
        b2.onclick = () => advanceStage(m.stage + 1, true);
        acts.appendChild(b2);
      }
      const concept = m.concept || currentSession?.concept;
      if (m.stage === 3 && CONCEPT_CARDS[concept]) {
        const cardButton = el('button', 'mini-btn', '查看七维概念卡');
        cardButton.onclick = () => { showView('concept'); openConcept(concept); };
        acts.appendChild(cardButton);
      }
      body.appendChild(acts);
    }

    wrap.appendChild(avatar);
    wrap.appendChild(body);
    typeset(md);
    return wrap;
  }

  function scrollToBottom(smooth = true) {
    const composer = document.querySelector('.composer');
    if (!composer || !$('#view-chat').classList.contains('active')) return;
    composer.scrollIntoView({ block: 'end', behavior: smooth ? 'smooth' : 'auto' });
  }

  function bindStageBar() {
    $$('#stageBar .stage-item').forEach(btn => {
      btn.onclick = () => {
        const st = +btn.dataset.stage;
        if (!currentSession) { toast('先输入一个问题，再选择讲解阶段'); return; }
        if (st === currentSession.stage) return;
        advanceStage(st, st > currentSession.stage);
      };
    });
  }

  /* 推进阶段：真实状态机 —— 修改会话状态并触发一次针对性的新提问 */
  function advanceStage(stage, autoAsk) {
    if (!currentSession) return;
    const prev = currentSession.stage;
    currentSession.stage = clamp(stage, 1, 4);
    saveStore();
    $('#stageBar').innerHTML = stageBarHTML();
    bindStageBar();
    if (autoAsk) {
      /* 关键：把"最初那道题"作为 basis 带上，否则阶段推进后丢失题目上下文，
         回复会退化为泛泛而谈 —— 这是参考站 P1/P2/P3 最典型的问题。 */
      const firstUser = currentSession.messages.find(m => m.role === 'user');
      const basis = currentSession.concept && firstUser
        ? firstUser.content
        : (firstUser ? firstUser.content : '');
      sendMessage(askTextForStage(currentSession.stage, basis), { silent: true, stage: currentSession.stage, basis });
    } else if (prev !== currentSession.stage) {
      toast('已切到 P' + currentSession.stage + '：' + STAGES[currentSession.stage - 1].hint);
    }
  }

  /* 每个阶段的“继续讲”用不同的自然语言，避免机械重复 */
  function askTextForStage(stage, topic) {
    const base = topic && topic.length > 44 ? topic.slice(0, 44) + '…' : (topic || '这道题');
    return {
      2: '我还是没想通，给我一点提示就好，别直接说答案。',
      3: '好，请完整讲一遍这道题的思路，每一步说明依据。',
      4: '我算完了，帮我检查一下哪里可能有问题。'
    }[stage] || ('接着「' + base + '」继续。');
  }

  /* ---------------- 8. 发送消息 ---------------- */
  function sendMessage(text, opts = {}) {
    const content = String(text || '').trim();
    if (!content) return;

    if (!currentSession) newSession();
    const s = currentSession;

    /* 记录用户消息 */
    s.messages.push({ role: 'user', content, ts: now() });
    if (s.title === '新对话') s.title = content.slice(0, 22) + (content.length > 22 ? '…' : '');

    /* 话题切换检测：如果新问题换了一个概念，阶段回到 P1。
       理由：学生换了一道新题，就应该重新从方向引导开始，
       而不是沿用上一题已经推到 P3 的深度。 */
    const detected = OFFLINE_ENGINE.detectConcept(content);
    if (!s.concept) {
      if (detected) s.concept = detected;
    } else if (detected && detected !== s.concept) {
      s.concept = detected;
      s.stage = 1;
      s.followups = [];
    }

    s.stage = opts.stage || (store.settings.freedom === 'direct' && /完整|直接讲|讲一遍/.test(content) ? 3 : s.stage) || 1;
    touchSession(s);
    $('#chatEmpty').style.display = 'none';
    /* 每次发送后重建并重新绑定阶段条，避免按钮停留在未绑定的旧 DOM 上 */
    $('#stageBar').innerHTML = stageBarHTML();
    bindStageBar();
    const box = $('#chatMessages');
    box.appendChild(msgNode({ role: 'user', content }));
    updateChatHeader();
    renderRail();

    const reply = { role: 'assistant', content: '', stage: s.stage, concept: s.concept, ts: now(), offline: true };
    try {
      reply.content = OFFLINE_ENGINE.reply({
        text: opts.basis || content, stage: s.stage, concept: s.concept, grade: store.settings.grade
      });
      reply.followups = OFFLINE_ENGINE.followups(s.concept, s.stage);
      s.followups = reply.followups;
      store.stats.askCount++;
      bumpMastery(s.concept, 'ask');
    } catch (error) {
      reply.error = '读取本地讲解失败：' + error.message;
    }
    s.messages.push(reply);
    touchSession(s);
    renderChat();
    renderSessionList();
  }

  /* ---------------- 9. 推荐追问 ---------------- */
  function renderFollowups() {
    const box = $('#followupChips');
    if (!box) return;
    const list = (currentSession && currentSession.followups) || [];
    box.innerHTML = '';
    if (!list.length) {
      $('#followupZone').style.display = 'none';
      return;
    }
    $('#followupZone').style.display = '';
    list.forEach(q => {
      const b = el('button', 'chip', esc(q));
      b.onclick = () => sendMessage(q, { stage: currentSession.stage });
      box.appendChild(b);
    });
  }

  /* ---------------- 11. 掌握度与侧栏 ---------------- */
  function masteryOf(concept) {
    const m = store.mastery[concept] || { ask: 0, correct: 0, wrong: 0 };
    const score = m.correct * 2 + m.ask * 0.5 - m.wrong;
    /* 只要问过，就不该显示“未接触”：以“问过 1 次”为下限进入“待加强” */
    let level = MASTERY_LEVELS[0];
    if (m.ask > 0) level = MASTERY_LEVELS[1];
    for (const lv of MASTERY_LEVELS) {
      if (lv.id !== 'new' && score >= lv.min && (m.ask > 0 || m.correct > 0)) level = lv;
    }
    return { score: Math.max(0, Math.round(score * 10) / 10), level, detail: m };
  }

  function renderRail() {
    const box = $('#masteryList');
    if (!box) return;
    const concepts = Object.keys(store.mastery).filter(c => store.mastery[c].ask > 0);
    if (!concepts.length) {
      box.innerHTML = '<div class="rail-empty">还没有学习记录。<br>问过 1 个概念后，这里会显示你的掌握度。</div>';
      return;
    }
    box.innerHTML = '';
    concepts.slice(0, 6).forEach(c => {
      const { level, detail } = masteryOf(c);
      const pct = level.id === 'good' ? 100 : level.id === 'ok' ? 72 : level.id === 'weak' ? 38 : 12;
      const row = el('div', 'mastery-item');
      row.innerHTML = `
        <div class="mastery-row"><b>${esc(c)}</b>
          <span class="mastery-lv" style="color:${level.color}">${level.name}</span></div>
        <div class="mastery-bar"><i style="width:${pct}%;background:${level.color}"></i></div>
        <div class="muted" style="font-size:10.5px">问 ${detail.ask} 次 · 变式对 ${detail.correct} · 错 ${detail.wrong}</div>`;
      box.appendChild(row);
    });
  }

  function bumpMastery(concept, field, delta = 1) {
    if (!concept) return;
    const m = store.mastery[concept] || { ask: 0, correct: 0, wrong: 0 };
    m[field] = (m[field] || 0) + delta;
    store.mastery[concept] = m;
    saveStore();
    renderRail();
  }

  /* ---------------- 12. 概念卡 ---------------- */
  function renderConceptList() {
    const box = $('#conceptList');
    if (!box) return;
    const q = ($('#conceptSearch').value || '').trim();
    const names = Object.keys(CONCEPT_CARDS);
    const all = CONCEPT_INDEX.map(c => c.conceptName);
    const merged = [...new Set([...names, ...all])].filter(n => !q || n.includes(q)).slice(0, 120);
    box.innerHTML = '';
    if (!merged.length) {
      box.innerHTML = '<div class="empty"><b>没有匹配的概念</b><small>试试搜索「密度」「压强」「浮力」「欧姆定律」</small></div>';
      return;
    }
    merged.forEach(n => {
      const has = !!CONCEPT_CARDS[n];
      const idx = CONCEPT_INDEX.find(c => c.conceptName === n);
      const b = el('button', 'concept-pill');
      b.innerHTML = `<strong>${esc(n)}</strong><small>${has ? '✓ 七维卡已收录' : esc((idx && idx.chapter) || '待生成')}</small>`;
      b.onclick = () => openConcept(n);
      box.appendChild(b);
    });
  }

  function openConcept(name) {
    $('#conceptDetail').style.display = '';
    $('#conceptHome').style.display = 'none';
    const card = CONCEPT_CARDS[name];
    $('#conceptTitle').textContent = name;
    $('#conceptMeta').textContent = card ? '七维概念卡 · 本地知识库' : '未收录概念';
    const out = $('#conceptDoc');
    out.innerHTML = '';

    if (!card) {
      const idx = CONCEPT_INDEX.find(c => c.conceptName === name);
      out.innerHTML = `
        <div class="dim-card"><div class="dim-head"><span class="dim-num">!</span><strong>该概念尚未收录七维卡</strong></div>
        <div class="dim-body">「${esc(name)}」${idx ? '属于 ' + esc(idx.chapter) : ''}，本地知识库暂未收录。
        你可以：<ul>
          <li>点击下方按钮，让小凯在对话中带你理解这个概念；</li>
          <li>查看教材中的对应章节，或返回列表选择已收录的七维卡。</li>
        </ul></div></div>`;
      const btn = el('button', 'icon-btn primary', '去对话里问小凯 →');
      btn.style.marginTop = '4px';
      btn.onclick = () => startChatWith('我不太懂「' + name + '」是什么意思');
      out.appendChild(btn);
      return;
    }

    const dims = [
      ['1', '一句话本质', card.essence],
      ['2', '生活实例', card.analogy, card.analogyLimit],
      ['3', '课本定义', card.definition],
      ['4', '身边小实验', card.experiment],
      ['5', '常见易错', null],
      ['6', '概念图', null],
      ['7', '中考怎么考', card.exam]
    ];

    dims.forEach(([num, title, text, limit]) => {
      const c = el('div', 'dim-card');
      const head = el('div', 'dim-head', `<span class="dim-num">${num}</span><strong>${title}</strong>`);
      c.appendChild(head);
      const body = el('div', 'dim-body');
      if (title === '常见易错') {
        body.innerHTML = '<ul>' + card.mistakes.map(m => `<li>${renderMarkdown(m).replace(/^<p>|<\/p>$/g, '')}</li>`).join('') + '</ul>';
        typeset(body);
      } else if (title === '概念图') {
        body.innerHTML = '<ul>' + card.map.map(([k, v]) => `<li><strong>${esc(k)}</strong>：${renderMarkdown(v).replace(/^<p>|<\/p>$/g, '')}</li>`).join('') + '</ul>';
        typeset(body);
      } else {
        body.innerHTML = `<div>${renderMarkdown(text)}</div>`;
        if (limit) body.innerHTML += `<div class="limit-tag"><strong>失效边界：</strong>${renderMarkdown(limit.replace(/^失效边界：/, ''))}</div>`;
        typeset(body);
      }
      c.appendChild(body);
      out.appendChild(c);
    });

    const actions = el('div', 'quick-row');
    const b1 = el('button', 'icon-btn primary', '就这个概念问小凯 →');
    b1.onclick = () => startChatWith('我想弄懂「' + name + '」，先帮我理一理重点');
    const b2 = el('button', 'icon-btn', '打印/存为 PDF');
    b2.onclick = () => window.print();
    actions.appendChild(b1); actions.appendChild(b2);
    out.appendChild(actions);
    $('#conceptDetail').style.display = '';
    $('#conceptHome').style.display = 'none';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------------- 13. 解题引导 ---------------- */
  function renderSolveCheck() {
    const known = ($('#svKnown').value || '').trim();
    const find = ($('#svFind').value || '').trim();
    const formula = ($('#svFormula').value || '').trim();
    const answer = ($('#svAnswer').value || '').trim();
    const box = $('#solveCheck');
    const lines = [];

    lines.push(known ? { m: 'ok', t: '已知量已填写' } : { m: 'bad', t: '已知量还没写：先把题目给的数字和单位抄下来' });
    lines.push(find ? { m: 'ok', t: '求解目标已明确' } : { m: 'bad', t: '还没写求什么：中考很多失分就是看错问法' });
    lines.push(formula ? { m: 'ok', t: '已选出规律' } : { m: 'warn', t: '还没选规律：想一想这道题涉及哪个物理量关系' });

    /* 单位检查 */
    const unitBad = /[^a-zA-Z](\d+(\.\d+)?)\s*(g|cm|mm|km|mA|kW·h|min|h)\b/.test(known) && !/kg|m\/s|cm³|Pa/.test(known + formula);
    if (known) lines.push(unitBad
      ? { m: 'warn', t: '单位提醒：出现 g / cm / km 等非国际单位，代入前先换算成 kg / m / s' }
      : { m: 'ok', t: '单位看起来是国际单位制' });

    /* 数量级检查 */
    const nums = (answer.match(/-?\d+(\.\d+)?/g) || []).map(Number).filter(n => Number.isFinite(n));
    if (nums.length) {
      const big = nums.some(n => Math.abs(n) > 1e7);
      const tiny = nums.some(n => n !== 0 && Math.abs(n) < 1e-6);
      lines.push(big || tiny
        ? { m: 'warn', t: '数量级可疑：结果特别大或特别小，检查是否漏了单位换算（如 1 g/cm³ = 1000 kg/m³）' }
        : { m: 'ok', t: '数量级在常见范围内' });
    }

    box.innerHTML = lines.map(l => `
      <div class="check-line">
        <span class="check-mark ${l.m}">${l.m === 'ok' ? '✓' : l.m === 'warn' ? '!' : '×'}</span>
        <span>${esc(l.t)}</span>
      </div>`).join('');

    /* 记录错题 */
    if (answer && (unitBad || !formula)) {
      // 仅提示，不自动归档
    }
  }

  function submitSolve() {
    const known = $('#svKnown').value.trim();
    const find = $('#svFind').value.trim();
    const answer = $('#svAnswer').value.trim();
    const formula = $('#svFormula').value.trim();
    if (!known) { toast('先把已知条件填上'); $('#svKnown').focus(); return; }

    const concept = OFFLINE_ENGINE.detectConcept(known + ' ' + formula + ' ' + find) || '未识别';
    store.stats.solveCount++;

    saveStore();
    renderSolveCheck();

    /* 带上下文去对话 */
    const prompt = `我在做一道题：\n已知：${known}\n求：${find || '（我还没想清楚）'}\n我选的规律：${formula || '（还没选）'}\n我的答案：${answer || '（还没算出来）'}\n请按 P1 方向指引帮我看第一步该往哪想。`;
    startChatWith(prompt, 1);
  }

  function recordSolve() {
    const known = $('#svKnown').value.trim();
    if (!known) { toast('先填写要复盘的题目'); $('#svKnown').focus(); return; }
    const find = $('#svFind').value.trim();
    const answer = $('#svAnswer').value.trim();
    const formula = $('#svFormula').value.trim();
    const concept = OFFLINE_ENGINE.detectConcept(known + ' ' + formula + ' ' + find) || '未识别';
    store.wrongs.unshift({
      id: crypto.randomUUID(), concept, type: 'review',
      question: known + (find ? '　求：' + find : ''), myAnswer: answer,
      createdAt: now(), resolved: false
    });
    saveStore();
    renderWrongBook();
    toast('已记录为待复盘题');
  }

  /* ---------------- 14. 实验问学（真实可交互仿真） ---------------- */
  const simState = { height: 30, liquid: 'water', running: true, t: 0 };
  const LIQUIDS = { water: { name: '水', rho: 1000, color: '#2f7fd4' }, brine: { name: '盐水', rho: 1100, color: '#3f9e8f' }, oil: { name: '食用油', rho: 900, color: '#c9a227' } };

  function drawSim() {
    const cv = $('#simCanvas');
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = cv.getBoundingClientRect();
    if (rect.width === 0) return;
    cv.width = rect.width * dpr;
    cv.height = rect.height * dpr;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = rect.width, H = rect.height;

    ctx.clearRect(0, 0, W, H);

    /* 容器：左侧留边、右侧为压强条预留空间，避免探针被挤出画布 */
    const padL = W * 0.09, padR = W * 0.10;
    const tankW = W - padL - padR, tankH = H * 0.66;
    const tx = padL, ty = H * 0.17;
    const liquid = LIQUIDS[simState.liquid];
    const fill = 0.72;

    /* 液体 */
    ctx.save();
    ctx.beginPath();
    ctx.rect(tx, ty + tankH * (1 - fill), tankW, tankH * fill);
    ctx.clip();
    const grad = ctx.createLinearGradient(tx, ty, tx, ty + tankH);
    grad.addColorStop(0, liquid.color + '55');
    grad.addColorStop(1, liquid.color + 'cc');
    ctx.fillStyle = grad;
    ctx.fillRect(tx, ty, tankW, tankH);

    /* 液面波动 */
    ctx.beginPath();
    const surfY = ty + tankH * (1 - fill);
    ctx.moveTo(tx, surfY);
    for (let x = 0; x <= tankW; x += 6) {
      const y = surfY + Math.sin((x / 40) + simState.t / 380) * 2.4;
      ctx.lineTo(tx + x, y);
    }
    ctx.lineTo(tx + tankW, ty + tankH);
    ctx.lineTo(tx, ty + tankH);
    ctx.closePath();
    ctx.fillStyle = liquid.color;
    ctx.fill();
    ctx.restore();

    /* 容器边框 */
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx, ty, tankW, tankH);

    /* 压强探针：随深度变化的压强条 */
    const probeX = Math.min(tx + tankW + 26, W - 22);
    const depthPx = tankH * fill * (simState.height / 50);
    const p = liquid.rho * 9.8 * (simState.height / 100);
    const maxP = 1100 * 9.8 * 0.5;
    const barH = (p / maxP) * (tankH * 0.85);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.fillRect(probeX, ty, 14, tankH);
    const g2 = ctx.createLinearGradient(0, ty + tankH - barH, 0, ty + tankH);
    g2.addColorStop(0, '#6fa8ff');
    g2.addColorStop(1, '#218eff');
    ctx.fillStyle = g2;
    ctx.fillRect(probeX, ty + tankH - barH, 14, barH);

    /* 探针标记 */
    const probeY = ty + tankH * (1 - fill) + depthPx;
    ctx.beginPath();
    ctx.arc(probeX + 7, Math.min(probeY, ty + tankH - 4), 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    /* 深度标注 */
    ctx.strokeStyle = 'rgba(255,255,255,.3)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(tx + tankW, probeY);
    ctx.lineTo(probeX + 7, probeY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.font = '12px ' + getComputedStyle(document.body).fontFamily;
    ctx.textAlign = 'center';
    ctx.fillText('h = ' + simState.height + ' cm', probeX + 7, ty - 10);
    ctx.textAlign = 'left';
    ctx.fillText(liquid.name + ' ρ=' + liquid.rho + ' kg/m³', tx, ty - 12);

    $('#simReadout').textContent = 'p = ρgh = ' + Math.round(p) + ' Pa';
  }

  function bindLab() {
    const slider = $('#simHeight');
    if (!slider) return;
    slider.oninput = () => { simState.height = +slider.value; $('#simHeightVal').textContent = slider.value + ' cm'; drawSim(); };
    $('#simLiquid').onchange = e => { simState.liquid = e.target.value; drawSim(); };
    setInterval(() => {
      const v = $('#view-lab');
      if (document.hidden || !v || !v.classList.contains('active')) return;   /* 只在可见时重绘，省电 */
      simState.t += 16;
      drawSim();
    }, 380);
    window.addEventListener('resize', () => drawSim());
    /* 首次可见时绘制（canvas 在隐藏容器里尺寸为 0，必须等显示后再画） */
    requestAnimationFrame(() => setTimeout(drawSim, 60));
  }
  /* 视图切换后若进入实验页且画布未绘制，补一次 */
  function ensureLabDrawn() {
    const cv = $('#simCanvas');
    if (!cv) return;
    drawSim();
  }

  /* ---------------- 15. 错题本 ---------------- */
  function renderWrongBook() {
    const box = $('#wrongList');
    if (!box) return;
    const list = store.wrongs;
    $('#wStatTotal').textContent = list.length;
    $('#wStatOpen').textContent = list.filter(w => !w.resolved).length;
    const byType = {};
    list.forEach(w => { byType[w.type] = (byType[w.type] || 0) + 1; });
    const top = Object.entries(byType).sort((a, b) => b[1] - a[1])[0];
    $('#wStatType').textContent = top ? (ERROR_TYPES.find(t => t.id === top[0]) || {}).name || '—' : '—';

    if (!list.length) {
      box.innerHTML = '<div class="empty"><b>错题本还是空的</b><small>在「解题检查」填写题目，再点击「记录待复盘题」。</small></div>';
      return;
    }
    box.innerHTML = '';
    list.slice(0, 40).forEach(w => {
      const t = ERROR_TYPES.find(x => x.id === w.type) || ERROR_TYPES[0];
      const item = el('div', 'wrong-item');
      item.innerHTML = `
        <div class="wrong-top">
          <span class="wrong-type">${esc(t.name)}</span>
          <span class="wrong-conc">${esc(w.concept)} · ${fmtDate(w.createdAt)}</span>
          ${w.resolved ? '<span class="muted">已复盘</span>' : ''}
        </div>
        <div class="wrong-q">${esc(w.question)}</div>
        ${w.myAnswer ? `<div class="muted" style="margin-top:6px">我的答案：${esc(w.myAnswer)}</div>` : ''}
      `;
      const acts = el('div', 'wrong-actions');
      const b1 = el('button', 'mini-btn', '让小凯讲讲');
      b1.onclick = () => startChatWith('这道题我做错了，帮我看看错在哪：\n' + w.question, 4);
      const b2 = el('button', 'mini-btn', w.resolved ? '标记未复盘' : '标记已复盘');
      b2.onclick = () => { w.resolved = !w.resolved; saveStore(); renderWrongBook(); };
      const b3 = el('button', 'mini-btn', '删除');
      b3.onclick = () => { store.wrongs = store.wrongs.filter(x => x.id !== w.id); saveStore(); renderWrongBook(); };
      acts.appendChild(b1); acts.appendChild(b2); acts.appendChild(b3);
      item.appendChild(acts);
      box.appendChild(item);
    });
  }

  /* ---------------- 16. 教师看板 ---------------- */
  function renderTeacher() {
    const s = store.stats;
    $('#dStatAsk').textContent = s.askCount;
    $('#dStatSolve').textContent = s.solveCount;
    $('#dStatWrong').textContent = store.wrongs.length;
    const rate = s.variantCount > 0 ? Math.round((s.correctCount / s.variantCount) * 100) : null;
    $('#dStatRate').textContent = rate == null ? '—' : rate + '%';

    /* 热点概念 */
    const hot = Object.entries(store.mastery)
      .map(([k, v]) => [k, v.ask || 0])
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const max = hot.length ? hot[0][1] : 1;
    $('#hotList').innerHTML = hot.length
      ? hot.map(([k, n]) => `<div class="hot-row"><span class="hot-name">${esc(k)}</span>
          <span class="hot-bar"><i style="width:${Math.round(n / max * 100)}%"></i></span>
          <span class="hot-num">${n}</span></div>`).join('')
      : '<div class="rail-empty">暂无数据。学生提问后，这里会按提问次数排行。</div>';

    /* 错误类型分布 */
    const byType = ERROR_TYPES.map(t => ({ t, n: store.wrongs.filter(w => w.type === t.id).length }));
    const maxE = Math.max(1, ...byType.map(x => x.n));
    $('#errDist').innerHTML = byType.map(({ t, n }) => `
      <div class="hot-row"><span class="hot-name">${esc(t.name)}</span>
        <span class="hot-bar"><i style="width:${Math.round(n / maxE * 100)}%;background:linear-gradient(90deg,#e2694a,#d9a441)"></i></span>
        <span class="hot-num">${n}</span></div>`).join('');
  }

  /* ---------------- 17. 设置 ---------------- */
  function openSettings() {
    const s = store.settings;
    $('#setFreedom').setAttribute('aria-checked', String(s.freedom === 'direct'));
    $('#setReadMode').setAttribute('aria-checked', String(s.readMode));
    $('#settingsMask').showModal();
  }
  function closeSettings() { $('#settingsMask').close(); }
  function saveSettings() {
    store.settings.readMode = $('#setReadMode').getAttribute('aria-checked') === 'true';
    store.settings.freedom = $('#setFreedom').getAttribute('aria-checked') === 'true' ? 'direct' : 'guided';
    document.body.classList.toggle('read-mode', store.settings.readMode);
    $('#btnRead').setAttribute('aria-pressed', String(store.settings.readMode));
    saveStore();
    closeSettings();
    toast('学习设置已保存');
  }

  /* ---------------- 18. 会话列表与历史 ---------------- */
  function startChatWith(prompt, stage = 1) {
    newSession();
    currentSession.stage = stage;
    showView('chat');
    renderChat();
    if (prompt) sendMessage(prompt, { stage });
  }

  function renderSessionList() {
    const box = $('#sessionList');
    if (!box) return;
    const list = store.sessions.slice(0, 24);
    if (!list.length) {
      box.innerHTML = '<div class="rail-empty">还没有对话记录。</div>';
      return;
    }
    box.innerHTML = '';
    list.forEach(s => {
      const b = el('button', 'concept-pill');
      b.style.padding = '10px 13px';
      b.innerHTML = `<strong style="font-size:13px">${esc(s.title || '未命名')}</strong>
        <small>${s.messages.length} 条 · ${fmtDate(s.updatedAt)} ${fmtTime(s.updatedAt)}</small>`;
      b.onclick = () => { currentSession = s; showView('chat'); renderChat(); };
      box.appendChild(b);
    });
  }

  /* ---------------- 19. 事件绑定 ---------------- */
  function bindEvents() {
    /* 顶部标签 */
    $$('.tab').forEach(t => t.onclick = () => showView(t.dataset.view));

    /* 阅读模式 */
    $('#btnRead').onclick = () => {
      store.settings.readMode = !store.settings.readMode;
      document.body.classList.toggle('read-mode', store.settings.readMode);
      $('#btnRead').setAttribute('aria-pressed', String(store.settings.readMode));
      saveStore();
    };

    /* 设置 */
    $('#btnSettings').onclick = openSettings;
    $('#settingsMask').onclick = e => { if (e.target.id === 'settingsMask') closeSettings(); };
    $('#setClose').onclick = closeSettings;
    $('#setSave').onclick = saveSettings;
    $('#setFreedom').onclick = e => {
      const n = e.currentTarget;
      n.setAttribute('aria-checked', String(n.getAttribute('aria-checked') !== 'true'));
    };
    $('#setReadMode').onclick = e => {
      const n = e.currentTarget;
      n.setAttribute('aria-checked', String(n.getAttribute('aria-checked') !== 'true'));
    };
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeSettings();
    });

    /* 场景卡 */
    $$('.scene-card').forEach(c => c.onclick = () => startChatWith(c.dataset.prompt, 1));

    /* 首页快捷 */
    $$('#homeQuick .chip').forEach(c => c.onclick = () => startChatWith(c.dataset.prompt || c.textContent, 1));

    /* 对话发送 */
    $('#sendBtn').onclick = () => {
      const t = $('#chatInput').value;
      $('#chatInput').value = '';
      $('#chatInput').style.height = 'auto';
      sendMessage(t);
    };
    $('#chatInput').addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#sendBtn').click(); }
    });
    $('#chatInput').addEventListener('input', e => {
      e.target.style.height = 'auto';
      e.target.style.height = Math.min(e.target.scrollHeight, 150) + 'px';
    });
    $$('.quick-inline button').forEach(b => b.onclick = () => {
      $('#chatInput').value = b.dataset.fill || b.textContent;
      $('#chatInput').focus();
    });

    /* 新对话 */
    $('#btnNewChat').onclick = () => { newSession(); renderChat(); toast('已开始新对话'); };

    /* 章节上下文 */
    $('#ctxChapter').onchange = e => {
      if (!currentSession) return;
      currentSession.chapter = e.target.value;
      saveStore();
      toast(currentSession.chapter ? '已锚定：' + currentSession.chapter : '已取消章节锚定');
    };

    /* 概念卡 */
    $('#conceptSearch').addEventListener('input', renderConceptList);
    $('#conceptBack').onclick = () => {
      $('#conceptDetail').style.display = 'none';
      $('#conceptHome').style.display = '';
    };

    /* 解题引导 */
    ['#svKnown', '#svFind', '#svFormula', '#svAnswer'].forEach(sel => {
      const n = $(sel);
      if (n) n.addEventListener('input', renderSolveCheck);
    });
    $('#solveSubmit').onclick = submitSolve;
    $('#solveRecord').onclick = recordSolve;
    $('#solveCheckBtn').onclick = renderSolveCheck;

    /* 实验 */
    bindLab();

    /* 教师看板刷新 */
    $('#teacherRefresh').onclick = () => { renderTeacher(); toast('已刷新'); };
    $('#btnExportAll').onclick = exportAll;
  }

  /* ---------------- 20. 导出 ---------------- */
  function exportAll() {
    const lines = ['# 初中物理智能问学 · 学习记录', '', '导出时间：' + new Date().toLocaleString('zh-CN'), ''];
    lines.push('## 学习统计', '');
    lines.push('- 提问次数：' + store.stats.askCount);
    lines.push('- 解题次数：' + store.stats.solveCount);
    lines.push('- 错题数量：' + store.wrongs.length);
    lines.push('');
    lines.push('## 概念掌握度', '');
    Object.keys(store.mastery).forEach(c => {
      const m = masteryOf(c);
      lines.push(`- ${c}：${m.level.name}（问 ${m.detail.ask} 次 / 对 ${m.detail.correct} / 错 ${m.detail.wrong}）`);
    });
    lines.push('');
    lines.push('## 对话记录', '');
    store.sessions.slice(0, 20).forEach(s => {
      lines.push('### ' + (s.title || '未命名'));
      (s.messages || []).forEach(m => {
        lines.push('**' + (m.role === 'user' ? '我' : '小凯') + '**：' + (m.content || '').replace(/\n/g, ' '));
      });
      lines.push('');
    });
    lines.push('## 错题本', '');
    store.wrongs.forEach(w => {
      const t = ERROR_TYPES.find(x => x.id === w.type) || ERROR_TYPES[0];
      lines.push(`- [${t.name}] ${w.concept}：${w.question.replace(/\n/g, ' ')}`);
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '初中物理问学记录-' + new Date().toISOString().slice(0, 10) + '.md';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('已导出学习记录');
  }

  /* ---------------- 21. 章节下拉 ---------------- */
  function fillChapterSelect() {
    const sel = $('#ctxChapter');
    if (!sel) return;
    sel.innerHTML = '<option value="">不锚定章节</option>' + TEXTBOOK.renjiao.grades.map(g =>
      `<optgroup label="${esc(g.grade)}">` +
      g.chapters.map(c => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('') +
      '</optgroup>'
    ).join('');
    sel.value = store.settings.chapter || '';
  }

  /* ---------------- 22. 初始化 ---------------- */
  function init() {
    document.body.classList.toggle('read-mode', !!store.settings.readMode);
    $('#btnRead').setAttribute('aria-pressed', String(!!store.settings.readMode));
    fillChapterSelect();
    bindEvents();
    renderSessionList();

    /* 路由 */
    const hash = (location.hash || '').replace('#/', '');
    const start = VIEWS.includes(hash) ? hash : 'home';
    showView(start, false);
    window.addEventListener('popstate', () => showView(location.hash.replace('#/', ''), false));

    /* 若上次有会话，恢复到对话页内容 */
    if (store.sessions.length) {
      currentSession = store.sessions[0];
      if (start === 'chat') renderChat();
    } else {
      renderChat();
    }
    renderConceptList();
    renderWrongBook();
    renderTeacher();
    renderRail();

    /* 静态页面里的公式：只渲染标记过的 .tex，避免把整页扫描一遍造成重复渲染 */
    $$('.tex').forEach(n => {
      if (n.querySelector('.katex')) return;
      const raw = n.textContent.trim();
      if (window.katex) {
        try { n.innerHTML = window.katex.renderToString(raw.replace(/^\$|\$$/g, ''), { throwOnError: false }); } catch (_) { }
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* 暴露给内联事件（如概念卡跳转） */
  window.JN = { startChatWith, showView, sendMessage, openConcept };
})();
