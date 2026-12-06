
/* ==== lesson-data/extensions.js ==== */
/* 教案生成模块扩展能力：本地文件解析、学情分析、PNG 导出。
 * 依赖浏览器原生 API；仅使用本地文件与内置素材，不发外部请求。
 */
(function () {
  'use strict';

  const NON_SCORE = /姓名|学生|学号|序号|编号|班级|name|student|id|用时|时长|时间|time|总评/i;
  const ABILITY_RULES = [
    ['概念理解', /概念|理解|基础|选择|判断|填空/i],
    ['规律应用', /应用|规律|计算|综合|分析/i],
    ['实验探究', /实验|探究|操作|数据|观察/i],
    ['迁移创新', /创新|迁移|拓展|简答|设计/i]
  ];

  function decode(bytes) { return new TextDecoder('utf-8').decode(bytes); }

  function detectDelimiter(text) {
    const line = text.split(/\r?\n/, 1)[0] || '';
    const candidates = [',', '\t', ';'];
    let best = ',', count = 0;
    candidates.forEach(d => { const n = line.split(d).length - 1; if (n > count) { count = n; best = d; } });
    return best;
  }

  function parseDelimited(text, delimiter) {
    const rows = []; let row = []; let cell = ''; let quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '"') {
        if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = !quoted;
      } else if (ch === delimiter && !quoted) {
        row.push(cell); cell = '';
      } else if ((ch === '\n' || ch === '\r') && !quoted) {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(v => String(v).trim())) rows.push(row);
        row = [];
      } else cell += ch;
    }
    row.push(cell);
    if (row.some(v => String(v).trim())) rows.push(row);
    return rows.map(r => r.map(v => String(v).trim()));
  }

  function readZip(buffer) {
    const bytes = new Uint8Array(buffer), dv = new DataView(buffer);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('不是有效的 XLSX 压缩文件');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const entries = {};
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const compSize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true);
      const extraLen = dv.getUint16(p + 30, true);
      const commentLen = dv.getUint16(p + 32, true);
      const localOffset = dv.getUint32(p + 42, true);
      const name = decode(bytes.subarray(p + 46, p + 46 + nameLen));
      entries[name] = { method, compSize, localOffset };
      p += 46 + nameLen + extraLen + commentLen;
    }
    return { bytes, dv, entries };
  }

  async function unzipEntry(zip, name) {
    const e = zip.entries[name];
    if (!e) return null;
    const p = e.localOffset;
    if (zip.dv.getUint32(p, true) !== 0x04034b50) throw new Error('XLSX 文件内部损坏：' + name);
    const nameLen = zip.dv.getUint16(p + 26, true);
    const extraLen = zip.dv.getUint16(p + 28, true);
    const start = p + 30 + nameLen + extraLen;
    const raw = zip.bytes.slice(start, start + e.compSize);
    if (e.method === 0) return decode(raw);
    if (e.method === 8) {
      if (typeof DecompressionStream === 'undefined') throw new Error('当前浏览器不支持直接解析 XLSX，请另存为 CSV 后上传');
      const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return decode(new Uint8Array(await new Response(stream).arrayBuffer()));
    }
    throw new Error('暂不支持该 XLSX 压缩方式，请另存为 CSV');
  }

  function xmlNodes(doc, name) { return [...doc.getElementsByTagNameNS('*', name)]; }
  function nodeText(node) { return node ? (node.textContent || '').trim() : ''; }
  function columnIndex(ref) {
    const letters = (String(ref || '').match(/^[A-Z]+/i) || [''])[0].toUpperCase();
    let n = 0;
    for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n ? n - 1 : 0;
  }

  async function parseXlsx(buffer) {
    const zip = readZip(buffer);
    const sharedXml = await unzipEntry(zip, 'xl/sharedStrings.xml');
    const shared = [];
    if (sharedXml) {
      const doc = new DOMParser().parseFromString(sharedXml, 'application/xml');
      xmlNodes(doc, 'si').forEach(si => shared.push(xmlNodes(si, 't').map(nodeText).join('')));
    }
    const sheetName = Object.keys(zip.entries).find(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k));
    if (!sheetName) throw new Error('XLSX 中没有找到工作表');
    const sheetXml = await unzipEntry(zip, sheetName);
    const doc = new DOMParser().parseFromString(sheetXml, 'application/xml');
    const rows = [];
    xmlNodes(doc, 'row').forEach(row => {
      const arr = [];
      xmlNodes(row, 'c').forEach(cell => {
        const idx = columnIndex(cell.getAttribute('r'));
        const type = cell.getAttribute('t');
        let value = '';
        if (type === 's') value = shared[Number(nodeText(xmlNodes(cell, 'v')[0]))] || '';
        else if (type === 'inlineStr') value = xmlNodes(cell, 't').map(nodeText).join('');
        else value = nodeText(xmlNodes(cell, 'v')[0]);
        arr[idx] = value;
      });
      for (let i = 0; i < arr.length; i++) if (arr[i] == null) arr[i] = '';
      if (arr.some(v => String(v).trim())) rows.push(arr.map(v => String(v).trim()));
    });
    return rows;
  }

  async function parseTableFile(file) {
    const name = (file.name || '').toLowerCase();
    if (/\.xlsx$/.test(name)) return parseXlsx(await file.arrayBuffer());
    if (/\.xls$/.test(name)) throw new Error('旧版 .xls 不支持，请在 Excel 中另存为 .xlsx 或 .csv');
    if (/\.(csv|txt|tsv)$/.test(name)) {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      return parseDelimited(text, detectDelimiter(text));
    }
    throw new Error('仅支持 .csv / .xlsx 成绩表');
  }

  async function parseReferenceFile(file) {
    const name = file.name || '未命名文件';
    const ext = (name.split('.').pop() || '').toLowerCase();
    if (!['txt', 'md', 'csv', 'html', 'htm', 'json'].includes(ext)) throw new Error('资料仅支持 txt / md / csv / html / json');
    const raw = await file.text();
    let content = raw;
    if (ext === 'html' || ext === 'htm') {
      const doc = new DOMParser().parseFromString(raw, 'text/html');
      content = (doc.body.textContent || '').replace(/\s{3,}/g, '\n\n').trim();
    } else if (ext === 'json') {
      try { content = JSON.stringify(JSON.parse(raw), null, 2); } catch (_) { content = raw; }
    }
    return {
      name, ext, size: file.size,
      content: content.slice(0, 12000),
      truncated: content.length > 12000,
      addedAt: new Date().toLocaleString('zh-CN', { hour12: false })
    };
  }

  function toNumber(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    const s = String(v == null ? '' : v).replace(/[%分]/g, '').trim();
    if (!s) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  function pct(v) { return Math.max(0, Math.min(100, Math.round(v))); }
  function average(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }

  function analyzeRows(rows, label) {
    if (!rows || rows.length < 2) throw new Error('成绩表至少需要表头和一行学生数据');
    const headers = rows[0].map((h, i) => String(h || '').trim() || ('第' + (i + 1) + '列'));
    const data = rows.slice(1).filter(r => r.some(v => String(v).trim()));
    const candidates = headers.map((h, i) => {
      const values = data.map(r => toNumber(r[i])).filter(v => v != null);
      const usable = values.length >= Math.max(1, Math.ceil(data.length * 0.6));
      const scores = values.filter(v => v >= 0 && v <= 100);
      return { h, i, usable: usable && scores.length >= values.length * 0.8, values: scores };
    }).filter(c => c.usable && !NON_SCORE.test(c.h));
    if (!candidates.length) throw new Error('未识别到 0—100 分数值列；请使用“知识点1得分”这类表头');
    const bars = candidates.slice(0, 12).map(c => ({ label: c.h, value: pct(average(c.values)) }));
    // 每名学生先对有效得分列取均值，达标率按学生人数统计。
    const allScores = data.map(row => candidates.map(c => toNumber(row[c.i])).filter(v => v != null && v >= 0 && v <= 100)).filter(v => v.length).map(average);
    const sorted = allScores.slice().sort((a, b) => a - b);
    const median = sorted.length ? (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2 : 0;
    const overall = {
      count: allScores.length,
      avg: pct(average(allScores)),
      median: pct(median),
      pass: pct(allScores.filter(v => v >= 60).length / allScores.length * 100),
      excellent: pct(allScores.filter(v => v >= 85).length / allScores.length * 100)
    };
    const ability = ABILITY_RULES.map(([name, re], idx) => {
      const matched = candidates.filter(c => re.test(c.h));
      const chosen = matched;
      return { label: name, value: chosen.length ? pct(average(chosen.flatMap(c => c.values))) : null };
    });
    const weak = bars.slice().sort((a, b) => a.value - b.value).slice(0, 2);
    const suggestions = [
      '优先补救“' + weak[0].label + '”（' + weak[0].value + '%）：在下节课前用 5 分钟做同类变式题并即时反馈。',
      weak[1] ? '“' + weak[1].label + '”（' + weak[1].value + '%）建议安排同伴互评，要求写出完整推理链条。' : '保持当前训练节奏，关注个体错因而非只追平均分。',
      overall.pass < 70 ? '整体达标率偏低，建议重做关键探究实验后再讲授综合应用。' : '整体达标率正常，可把课堂时间更多用于迁移应用与表达。'
    ];
    return { label: label || '成绩数据', fileName: '', headers, rowsCount: data.length, bars, ability, overall, suggestions };
  }

  function compareAnalyses(pre, post) {
    if (!pre || !post) return null;
    if (pre.bars.length !== post.bars.length || post.bars.some(b => !pre.bars.some(x => x.label === b.label))) return null;
    const rows = post.bars.filter(b => pre.bars.some(x => x.label === b.label)).map(b => {
      const old = pre.bars.find(x => x.label === b.label);
      return { label: b.label, from: old ? old.value : 0, to: b.value, gain: b.value - (old ? old.value : 0) };
    });
    if (!rows.length) return null;
    return {
      rows,
      avgGain: post.overall.avg - pre.overall.avg,
      passGain: post.overall.pass - pre.overall.pass
    };
  }

  function templateCSV(kind) {
    const head = '学生姓名,概念理解,规律应用,实验探究,迁移创新,答题用时(分钟)\n';
    return head + (kind === 'post'
      ? '学生1,86,78,72,61,9.5\n学生2,92,83,80,70,8.8\n学生3,74,66,63,52,11.2\n'
      : '学生1,68,61,55,42,10.4\n学生2,75,66,60,48,9.7\n学生3,58,52,47,36,12.1\n');
  }

  function cssText() {
    let out = '';
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          const text = rule.cssText || '';
          if (text && !/@page/.test(text)) out += text + '\n';
        }
      } catch (_) { /* 跨域样式跳过 */ }
    }
    return out;
  }
  function escapeXml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  async function exportNodePNG(node, filename) {
    if (!node) throw new Error('没有可导出的节点');
    const rect = node.getBoundingClientRect();
    const width = Math.max(600, Math.ceil(rect.width));
    const height = Math.max(400, Math.ceil(rect.height));
    const clone = node.cloneNode(true);
    clone.style.margin = '0';
    clone.style.width = width + 'px';
    clone.style.maxWidth = 'none';
    clone.style.boxShadow = 'none';
    const html = new XMLSerializer().serializeToString(clone);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">' +
      '<rect width="100%" height="100%" fill="#f5f7fc"/>' +
      '<foreignObject x="0" y="0" width="100%" height="100%">' +
      '<div xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0;background:#f5f7fc">' +
      '<style>' + escapeXml(cssText()) + '</style>' + html + '</div></foreignObject></svg>';
    // 使用 data URL：blob URL 加载的 SVG foreignObject 在部分浏览器中会污染 canvas。
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    {
      const img = new Image();
      img.decoding = 'sync';
      await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('浏览器无法栅格化此内容')); img.src = url; });
      const canvas = document.createElement('canvas');
      const scale = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#f5f7fc'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNG 编码失败');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename || 'lesson.png';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      return { width: canvas.width, height: canvas.height };
    }
  }

  window.LessonExtensions = { parseTableFile, parseReferenceFile, analyzeRows, compareAnalyses, templateCSV, exportNodePNG };
})();
