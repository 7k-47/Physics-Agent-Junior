/* The classroom keeps one notebook per investigation. All values are simulated. */
(() => {
  const topics = {
    current: {
      short: '欧姆定律', grade: '九年级 · 电流与电压', question: '电压加倍，电流怎样变化？',
      fixed: '控制条件：电阻保持 10 Ω，改变电源电压。', variable: '电源电压', reading: '电流表示数',
      x: 'U / V', y: 'I / A', xu: 'V', yu: 'A', min: 0.5, max: 6, step: 0.5, start: 3,
      result: x => Number((x / 10).toFixed(3)), decimals: 2, analysis: 'E-01'
    },
    light: {
      short: '光的反射', grade: '八年级 · 光现象', question: '转动入射光线，反射角怎样变化？',
      fixed: '控制条件：平面镜位置固定，两个角都从法线量起。', variable: '入射角', reading: '反射角读数',
      x: '入射角 / °', y: '反射角 / °', xu: '°', yu: '°', min: 5, max: 80, step: 5, start: 35,
      result: x => x, decimals: 0, analysis: 'O-01'
    },
    water: {
      short: '浮力', grade: '八年级 · 阿基米德原理', question: '浸入水中的体积越大，浮力怎样变化？',
      fixed: '控制条件：水的密度为 1.0 g/cm³，取 g = 9.8 N/kg。', variable: '排开水的体积', reading: '浮力读数（模拟）',
      x: '排水体积 / cm³', y: '浮力 / N', xu: 'cm³', yu: 'N', min: 20, max: 200, step: 10, start: 100,
      result: x => Number((0.0098 * x).toFixed(4)), decimals: 3, analysis: 'M-09'
    }
  };
  const key = 'junior-classroom-notes-v1';
  const ui = id => document.getElementById(id);
  let selected = 'current', books = {};
  try { books = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  function book() {
    if (!books || typeof books !== 'object' || Array.isArray(books)) books = {};
    const topic = topics[selected];
    const old = books[selected] || {};
    if (!Array.isArray(old.points)) books[selected] = {points: [], prediction: '', dial: topic.start};
    return books[selected];
  }
  function save() { try {localStorage.setItem(key, JSON.stringify(books));} catch {} }
  function figure(value) {
    const tint = '#abf0c9', gold = '#ffc57e';
    let marks;
    if (selected === 'current') {
      const level = Math.round(value / 6 * 136);
      marks = `<g fill="none" stroke="${tint}" stroke-width="3" stroke-linejoin="round">
        <path d="M190 55H102V166H215 M305 166H407V138 M407 92V55H207 M215 166V206H238 M282 206H305V166"/>
        <path d="M190 34v42 M207 44v23"/><rect x="215" y="153" width="90" height="26" rx="2"/>
        <circle cx="407" cy="115" r="23"/><circle cx="260" cy="206" r="21"/></g>
        <g fill="#eefaf4" text-anchor="middle"><text x="407" y="122" font-size="21">A</text><text x="260" y="213" font-size="19">V</text>
        <text x="260" y="172">10 Ω</text><text x="198" y="25">${value.toFixed(1)} V</text></g>
        <text x="163" y="48" fill="${gold}">+</text><text x="218" y="48" fill="${gold}">−</text>
        <rect x="483" y="44" width="12" height="136" rx="6" fill="#36645c"/><rect x="483" y="${180-level}" width="12" height="${level}" rx="6" fill="${gold}"/>
        <g fill="#bed8ca" font-size="13"><text x="507" y="53">0.6 A</text><text x="507" y="182">0 A</text></g>`;
    } else if (selected === 'light') {
      const angle = value * Math.PI / 180, dx = 174 * Math.sin(angle), dy = 174 * Math.cos(angle);
      const ray = sign => `M290 191 L${290+sign*dx} ${191-dy}`;
      marks = `<path d="M75 192H505" stroke="#b5cdbe" stroke-width="6"/><path d="M290 193V15" stroke="#bdd1c8" stroke-dasharray="5 5"/>
        <path d="${ray(-1)}" stroke="${gold}" stroke-width="4"/><path d="${ray(1)}" stroke="${tint}" stroke-width="4"/>
        <circle cx="290" cy="191" r="4" fill="white"/><g fill="white" font-size="14"><text x="305" y="29">法线</text><text x="80" y="215">平面镜</text></g>
        <text x="72" y="90" fill="${gold}">入射光</text><text x="457" y="90" fill="${tint}">反射光</text>
        <path d="M${290-48*Math.sin(angle)} ${191-48*Math.cos(angle)} A48 48 0 0 1 290 143" fill="none" stroke="${gold}"/>
        <path d="M290 132 A59 59 0 0 1 ${290+59*Math.sin(angle)} ${191-59*Math.cos(angle)}" fill="none" stroke="${tint}"/>`;
    } else {
      const bottom=102+value*.45;
      marks = `<path d="M137 48V208H420V48" fill="none" stroke="#cae0d9" stroke-width="3"/>
        <rect x="140" y="102" width="277" height="104" fill="#478c94" opacity=".65"/>
        <rect x="241" y="${bottom-96}" width="65" height="96" fill="#f1bb74" stroke="#ffdda9" stroke-width="2"/>
        <path d="M274 ${bottom-96}V5" stroke="#e9e5c6" stroke-width="2"/><path d="M140 102H418" stroke="#a4e8ee" stroke-dasharray="8 3"/>
        <path d="M334 ${bottom}v-${16+value*.25}l-6 8m6-8l6 8" stroke="${tint}" stroke-width="3" fill="none"/>
        <text x="350" y="${bottom-8-value*.15}" fill="${tint}">浮力</text><text x="150" y="96" fill="#b5e6e3">水面</text>`;
    }
    ui('benchDiagram').innerHTML = `<defs><pattern id="dot-grid" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#9bcab6" opacity=".18"/></pattern></defs><rect width="580" height="234" fill="url(#dot-grid)"/>${marks}`;
    ui('benchDiagram').setAttribute('aria-label', topics[selected].short+'装置，'+ui('benchReading').textContent);
  }
  function renderReading() {
    const t=topics[selected], value=Number(ui('benchDial').value);
    ui('benchX').textContent=value+' '+t.xu;
    const measured=sampleValue(t.result(value),!!book().noise);
    const digits=t.decimals+(book().noise?2:0);
    ui('benchReading').dataset.measurement=measured.toFixed(digits);
    ui('benchReading').textContent=measured.toFixed(digits)+' '+t.yu;
    figure(value);
  }
  function renderRows() {
    const rows=book().points, t=topics[selected], body=ui('benchRows');
    body.replaceChildren();
    rows.forEach(({x,y},i)=>{
      const row=body.insertRow();
      [i+1,x,y.toFixed(t.decimals+(book().noise?2:0))].forEach(v=>row.insertCell().textContent=v);
    });
    ui('benchUndo').disabled=rows.length===0;
    ui('benchPlot').disabled=rows.length<2;
    ui('benchData').disabled=rows.length<3;
    ui('benchStatus').textContent=rows.length+' 组读数 · 两组可作图，三组可分析。';
    ui('benchNoise').disabled=rows.length>0;
    const distinct=new Set(rows.map(p=>p.x)).size;
    ui('benchPlot').disabled=distinct<2;
    ui('benchData').disabled=rows.length<3 || distinct<2;
    if(distinct>=2){
      const sorted=[...rows].sort((a,b)=>a.x-b.x);
      const start=sorted[0], end=sorted.at(-1);
      ui('benchStatus').textContent+= ' 对照预测：'+t.variable+'从 '+start.x+' 到 '+end.x+' '+t.xu+'，相应读数从 '+start.y+' 到 '+end.y+' '+t.yu+'。';
    }
    ui('benchRecord').disabled=!book().noise && rows.some(p=>p.x===Number(ui('benchDial').value));
  }
  function select(id) {
    selected=id;
    const t=topics[id], notes=book();
    document.querySelectorAll('#benchTopics button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.topic===id)));
    for(const [el,val] of Object.entries({benchGrade:t.grade,benchQuestion:t.question,benchVariable:t.variable,benchReadingLabel:t.reading,benchFixed:t.fixed,benchColX:t.x,benchColY:t.y}))ui(el).textContent=val;
    Object.assign(ui('benchDial'),{min:t.min,max:t.max,step:t.step,value:notes.dial});
    ui('benchPrediction').value=notes.prediction;ui('benchNoise').checked=!!notes.noise;
    renderReading();renderRows();
  }
  function handoff(report) {
    const t=topics[selected], notes=book();
    if(!report) {
      switchView('plot');
      loadRecordToPlot({expName:t.short,points:notes.points,xLabel:t.x,yLabel:t.y,summary:'课堂探究台 · 逐次采集的模拟读数'});
      return;
    }
    switchView('data');
    const ex=DATA_EXPS.find(e=>e.no===t.analysis); DW_CAT=ex.cat;
    dwOpen(ex);dwRenderCats();
    ui('dwTbody').innerHTML=notes.points.map(({x,y},i)=>dwRowHTML(i,2,[x,y])).join('');
    dwBindRow();
    const input=document.createElement('section');input.className='dw-card';input.dataset.readingContext='';
    const h=document.createElement('h3');h.textContent='课堂探究记录';input.append(h);
    const line=document.createElement('p');line.textContent=t.fixed+(notes.noise?' 模拟读数波动 ±1%。':' 理想模拟读数。')+' '+(notes.prediction?'预测：'+notes.prediction:'');input.append(line);
    ui('dwStage').querySelector('.dw-head').after(input);
    classroomReportContext=line.textContent;
    dwCompute();
  }
  document.addEventListener('DOMContentLoaded',()=>{
    Object.entries(topics).forEach(([id,t])=>{const b=document.createElement('button');b.textContent=t.short;b.dataset.topic=id;b.onclick=()=>select(id);ui('benchTopics').append(b);});
    ui('benchDial').oninput=()=>{book().dial=Number(ui('benchDial').value);save();renderReading();renderRows();};
    ui('benchPrediction').oninput=()=>{book().prediction=ui('benchPrediction').value;save();};
    ui('benchNoise').onchange=()=>{book().noise=ui('benchNoise').checked;save();renderReading();renderRows();};
    ui('benchRecord').onclick=()=>{const x=Number(ui('benchDial').value);book().points.push({x,y:Number(ui('benchReading').dataset.measurement)});save();renderRows();if(book().noise)renderReading();ui('benchRows').parentElement.parentElement.scrollTop=9999;};
    ui('benchUndo').onclick=()=>{book().points.pop();save();renderRows();};
    ui('benchPlot').onclick=()=>handoff(false);ui('benchData').onclick=()=>handoff(true);
    select('current');
  });
})();
