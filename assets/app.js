'use strict';
const experiments = {
  ohm: {title:'欧姆定律', tag:'电学 · 电流与电路', symbol:'I = U/R', description:'改变电压和电阻，观察电流如何随之变化。', controls:[['voltage','电压 U','V',0,12,0.5,3],['resistance','电阻 R','Ω',1,30,1,10]], calculate: v => ({value:`${(v.voltage/v.resistance).toFixed(2)} A`,formula:'I = U / R',detail:`${v.voltage} V ÷ ${v.resistance} Ω = ${(v.voltage/v.resistance).toFixed(2)} A`,explain:'在电阻不变时，电压越大，电流越大；在电压不变时，电阻越大，电流越小。'})},
  density: {title:'密度测量', tag:'物质 · 质量与密度', symbol:'ρ = m/V', description:'改变物体的质量与体积，探索密度的计算方法。', controls:[['mass','质量 m','g',10,500,10,100],['volume','体积 V','cm³',10,200,10,50]], calculate:v => ({value:`${(v.mass/v.volume).toFixed(2)} g/cm³`,formula:'ρ = m / V',detail:`${v.mass} g ÷ ${v.volume} cm³ = ${(v.mass/v.volume).toFixed(2)} g/cm³`,explain:'密度表示单位体积物质的质量。在相同条件下，同种均匀物质的密度是其物性，不能独立改变质量或体积而仍假定物质不变。'})},
  buoyancy: {title:'浮力与排液', tag:'力学 · 压强与浮力', symbol:'F = ρgV', description:'调整液体密度与排开液体的体积，观察浮力变化。', controls:[['liquid','液体密度 ρ','kg/m³',500,1500,50,1000],['displaced','排液体积 V','cm³',100,2000,100,1000]], calculate:v => ({value:`${(v.liquid*10*v.displaced/1000000).toFixed(2)} N`,formula:'F浮 = ρ液 g V排',detail:`${v.liquid} kg/m³ × 10 N/kg × ${(v.displaced/1000000).toFixed(4)} m³ = ${(v.liquid*10*v.displaced/1000000).toFixed(2)} N`,explain:'液体密度或排开液体的体积越大，浮力越大。本实验假设 g = 10 N/kg；沉浮还需要比较浮力与重力。'})}
};
const list=document.querySelector('#experiment-list');
const modules = [
  {id:'lesson',href:'platform.html#/step/1',title:'十环节智能教案',description:'围绕教学目标、重难点、课程思政与教学活动，形成结构化教学设计。'},
  {id:'tutor',href:'learning-module.html',title:'AI 智能问学',description:'通过启发式问答、概念解释和公式推导，帮助学生逐步理解物理。'},
  {id:'lab',href:'experiment-module.html',title:'虚拟实验探究',description:'联动仿真现象、参数调节、实验图像与数据处理，验证物理规律。'},
  {id:'review',href:'platform.html#/step/3',title:'学情诊断评价',description:'结合课前诊断和课后评价，识别薄弱环节，支持教学调整。'}
];
modules.forEach((module,index) => {
  const link = document.createElement('a');
  link.className = 'finale-lab';
  link.href = module.href || '#module/'+module.id;
  if (!module.href) link.setAttribute('aria-haspopup','dialog');
  link.setAttribute('aria-label', '进入'+module.title+'模块');
  link.innerHTML = `<span class="module-number" aria-hidden="true">${String(index+1).padStart(2,'0')}</span>
    <strong class="finale-lab-name">${module.title}</strong>
    <span class="finale-lab-description">${module.description}</span>
    <span class="finale-open">进入模块 ↗</span>`;
  list.append(link);
});
const dialog=document.querySelector('#lab-dialog');const content=document.querySelector('#lab-content');let activeId=null;
const moduleDialog=document.querySelector('#module-dialog');
const moduleBody=document.querySelector('#module-content');
const lessonSteps=[
  ['情境导入','同一盏小灯为什么有时亮、有时暗？'],
  ['学习目标','能用电流、电压和电阻解释亮度变化，并写出欧姆定律。'],
  ['课前诊断','说一说电流表和电压表各测什么量。'],
  ['提出问题','导体的电阻一定时，电流与电压有什么关系？'],
  ['作出预测','先画出你预想的电流与电压关系图。'],
  ['设计实验','选择一个定值电阻，确定哪些量要控制、哪些量要测量。'],
  ['采集证据','在虚拟实验中保持电阻为 10 Ω，记录三组电压和电流。'],
  ['分析归纳','比较各组电压与电流的比值，用 I = U/R 核对。'],
  ['联系生活','讨论为什么要按额定电压使用电器，以及如实记录数据的重要性。'],
  ['评价反思','电阻加倍、电压不变时，预测并验证新的电流。']
];
function showModule(module) {
  document.querySelector('#module-title').textContent=module.title;
  if (module.id==='lesson') {
    moduleBody.innerHTML='<h3>欧姆定律探究课</h3><ol class="lesson-steps">'+lessonSteps.map(([label,body])=>`<li><strong>${label}</strong> · ${body}</li>`).join('')+'</ol><a href="#lab/ohm">打开配套实验 ↗</a>';
  } else if (module.id==='tutor') {
    moduleBody.innerHTML='<p>AI 问学接口已预留。首期可先展开概念问题，再用实验验证。</p><details><summary>电阻一定时，增大电压会怎样？</summary><p>先预测电流，再将电压从 3 V 调到 6 V。比较两次读数的比值。</p><a href="#lab/ohm">验证预测 ↗</a></details>';
  } else if (module.id==='lab') {
    moduleBody.innerHTML=Object.entries(experiments).map(([id,e])=>`<a class="module-experiment" data-lab="${id}" href="#lab/${id}"><strong>${e.title} ↗</strong><span>${e.description}</span></a>`).join('');
  } else {
    moduleBody.innerHTML='<p>一个 10 Ω 的定值电阻，两端电压由 3 V 升到 6 V。此时的电流是多少？</p><div class="review-choices"><button type="button">0.15 A</button><button type="button">0.30 A</button><button type="button">0.60 A</button></div><p role="status"></p>';
    moduleBody.querySelectorAll('button').forEach((choice,i)=>choice.onclick=()=>{
      moduleBody.querySelector('[role="status"]').textContent=[
        '再想想变化方向。电阻一定时，电压升高，电流也会增大。',
        '0.30 A 是原来的电流。请用变化后的 6 V 重新计算。',
        '正确。I = 6 V ÷ 10 Ω = 0.60 A。电压加倍，电流也加倍。'
      ][i];
    });
  }
  if (!moduleDialog.open) moduleDialog.showModal();
}
function closeModule() { location.hash='experiments'; }
moduleDialog.querySelector('.close').onclick=closeModule;
moduleDialog.addEventListener('cancel',e=>{e.preventDefault();closeModule();});
moduleDialog.addEventListener('click',e=>{if(e.target===moduleDialog)closeModule();});
moduleBody.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#lab/"]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.pushState({fromModule:location.hash},'',link.hash);
  route();
});
function renderLab(id){const e=experiments[id];activeId=id;content.innerHTML=`<div class="lab"><div class="lab-header"><div><div class="kicker">INTERACTIVE LAB / 交互实验</div><h2 id="lab-title">${e.title}</h2><p class="muted">${e.description}</p></div><button class="close" type="button" aria-label="关闭实验">×</button></div><div class="lab-layout"><div class="controls"><div class="result-label">调整实验条件</div><div id="controls"></div><button class="reset" type="button">恢复初始</button></div><div class="result" aria-live="polite"><div class="result-label">计算结果</div><div class="result-value" id="result-value"></div><div class="formula" id="formula"></div><p class="explanation" id="detail"></p><p class="explanation" id="explanation"></p></div></div><p class="lab-note">理想化模型示意 · 非真实实验测量数据</p></div>`;
const controls=content.querySelector('#controls');for(const [key,label,unit,min,max,step,initial] of e.controls){const el=document.createElement('label');el.className='control';el.innerHTML=`<span>${label}<output for="${key}">${initial} ${unit}</output></span><input id="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${initial}">`;controls.append(el)}
function update(){const values={};for(const [key,,unit] of e.controls){const input=content.querySelector(`#${key}`);values[key]=Number(input.value);input.parentElement.querySelector('output').textContent=`${input.value} ${unit}`}const r=e.calculate(values);for(const key of ['value','formula','detail','explanation'])content.querySelector(key==='value'?'#result-value':`#${key}`).textContent=key==='explanation'?r.explain:r[key]}
controls.addEventListener('input',update);content.querySelector('.reset').addEventListener('click',()=>{for(const [key,,,,,,initial] of e.controls)content.querySelector(`#${key}`).value=initial;update()});content.querySelector('.close').addEventListener('click',closeLab);update();if(!dialog.open)dialog.showModal()}
function closeLab(){if(dialog.open)dialog.close();activeId=null;if(location.hash.startsWith('#lab/')){
  if(history.state?.fromTopic || history.state?.fromModule) history.back();
  else location.hash='experiments';
}}
dialog.addEventListener('cancel',event=>{event.preventDefault();closeLab()});dialog.addEventListener('click',event=>{if(event.target===dialog)closeLab()});
function route() {
  const hash=location.hash;
  const module=modules.find(item=>'#module/'+item.id===hash);
  if (module?.href) { location.replace(module.href); return; }
  if (moduleDialog.open && !module) moduleDialog.close();
  const lab=hash.startsWith('#lab/') ? hash.slice(5) : '';
  if (Object.hasOwn(experiments,lab)) {
    if (activeId!==lab) renderLab(lab);
  } else {
    if (dialog.open) dialog.close();
    activeId=null;
    if (module) showModule(module);
  }
}
window.addEventListener('hashchange',route);route();
