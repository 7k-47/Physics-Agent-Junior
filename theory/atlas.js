import '../lesson-data/catalog.js?v=70764e8f22';
import {atlasTypes,thematicTree,relatedAtlasCases} from './themes.js?v=1181dc8f8b';
import {curriculumNetwork,branchColors} from './network.js?v=144d76039f';
import {sphereLayout,nebulaDust} from './geometry.js?v=6d7eb73c4a';
import {lessonRelations,courseBridges} from './relations.js?v=48b029d4c9';
const chapters=window.PEP_CATALOG.chapters;
const lessons=new Map(chapters.flatMap(c=>c.lessons.map(l=>[l.id,l])));
const subjects=[
  ['motion','运动与力',['8a-1','8b-7','8b-8','8b-9','8b-10','8b-11','8b-12']],
  ['sound','声现象',['8a-2']],
  ['light','光与成像',['8a-4','8a-5']],
  ['heat','物态与热',['8a-3','9-13','9-14']],
  ['matter','质量与密度',['8a-6']],
  ['electric','电与磁',['9-15','9-16','9-17','9-18','9-19','9-20']],
  ['energy','信息与能源',['9-21','9-22']]
];
const experimentLinks={
 '8a-2-2':[['s1','音调与频率'],['s2','响度与振幅']],
 '8a-3-2':[['t2','观察物态变化曲线']], '8a-4-2':[['o1','光的反射']],
 '8a-4-3':[['o2','平面镜成像']], '8a-5-3':[['o3','凸透镜成像']],
 '8a-6-2':[['density','密度关系']], '8a-6-3':[['density','质量与体积']],
 '8b-7-2':[['spring','弹簧伸长与拉力']], '8b-7-3':[['m2','重力与质量']],
 '8b-8-3':[['m4','摩擦力']], '8b-9-2':[['m6','液体压强']],
 '8b-10-2':[['m7','阿基米德原理']], '8b-12-1':[['m5','杠杆平衡']],
 '9-17-1':[['e1','电流与电压'],['e2','电流与电阻']], '9-17-2':[['e1','欧姆定律']],
 '9-18-2':[['e3','测量电功率']], '9-18-4':[['e4','焦耳定律']],
 '9-20-2':[['g1','通电螺线管的磁场']], '9-20-6':[['g2','电磁感应']]
};
const palette=['#68bbff','#9a9afd','#62dbd2','#ffbc77','#a0ca86','#e7a0d5','#8bc2f2'];
const node=(key,title,body,children=[],extra={})=>({key,title,body,children,...extra});
function lessonNode(lesson){
  const id=lesson.id;
  const children=lesson.concepts.map((term,i)=>node(id+'-k'+i,term,lesson.core,[],{lesson:id,term}));
  const subject={lesson:id,resource:'生活与技术应用'};
  for(const [i,title] of lesson.applications.entries()){
    children.push(node(id+'-a'+i,title,lesson.core,[],subject));
  }
  const exp=lesson.experiment;
  if(exp?.name){
    children.push(node(id+'-exp',exp.name,exp.type+' · '+exp.materials,[],{lesson:id,resource:'课内实验'}));
  }
  return node(id,lesson.title,lesson.core,children,{lesson:id});
}
function courseTree(){
  return node('root','初中物理','沿知识板块、教材章节和课时逐层展开。选中概念，可查看它在本课中的含义及出现于哪些课时。',
    subjects.map(([id,name,ids])=>{
      const list=ids.map(id=>chapters.find(c=>c.id===id));
      return node(id,name,list.map(c=>c.title.replace(/^第.+?章 /,'')).join('、'),list.map(c=>
        node(c.id,c.title,c.book+' · '+c.theme,c.lessons.map(lessonNode))));
    }));
}
const svgNS='http://www.w3.org/2000/svg';
function shape(tag,attrs,parent){const n=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);parent.append(n);return n;}
function button(label,action,props={}){const b=document.createElement('button');b.textContent=label;b.onclick=action;Object.assign(b,props);return b;}
function txt(tag,str,box){const el=document.createElement(tag);el.textContent=str;box.append(el);return el;}
function mountAtlas(host){
  host.innerHTML='<section class="atlas"><div class="atlas-title"><div class="atlas-tab"><b>课程图谱</b><small>Course</small></div><label><span>⌕</span><input type="search" aria-label="搜索课程节点" placeholder="搜索章节、课时或概念"></label><div class="matches" hidden></div></div><div class="atlas-body"><section class="space"><div class="layout-picker" aria-label="布局"></div><div class="network-level" role="group" aria-label="网络层级" hidden><span>层级</span></div><canvas class="cloud" aria-label="可旋转的三维课程星云"></canvas><svg class="graph" viewBox="0 0 820 560" aria-label="知识节点图"></svg><button class="toggle-panel" aria-expanded="true">收起详情</button><div class="graph-tools"></div><div class="hud"><strong></strong><div class="hud-description"></div><p></p><small>拖动调整视角 · 滚轮缩放 · 点击节点查看详情</small></div></section><aside class="inspector"><header><h2></h2><small></small></header><div class="panel-body"></div></aside></div></section>';
  const $=s=>host.querySelector(s),svg=$('.graph'),info=$('.panel-body');
  const requested=new URLSearchParams(location.search).get('atlas');
  const atlasType=Object.hasOwn(atlasTypes,requested)?requested:'course',config=atlasTypes[atlasType];
  const themed=atlasType==='course'?null:thematicTree(atlasType,lessons,node);
  const root=themed?.root||courseTree(),colors=config.colors||branchColors,treeColors=config.colors||palette;
  host.dataset.atlas=atlasType;host.style.setProperty('--accent',config.color);
  document.title=config.title+' · Physics-Agent-Junior';
  const tabs=document.createElement('nav');tabs.className='atlas-tabs';tabs.setAttribute('aria-label','图谱类型');
  for(const [id,item] of Object.entries(atlasTypes)){
    const a=document.createElement('a'),url=new URL(location.href);
    url.searchParams.set('atlas',id);url.hash='/tool/graph';
    a.href=url.href;a.dataset.atlas=id;a.className='atlas-tab';a.style.setProperty('--tab-color',item.color);
    a.setAttribute('aria-current',String(id===atlasType));
    txt('b',item.title,a);txt('small',item.english,a);tabs.append(a);
  }
  $('.atlas-tab').replaceWith(tabs);
  $('.atlas-title input').placeholder='搜索当前图谱';
  $('.atlas-title input').setAttribute('aria-label','搜索图谱节点');
  const byKey=new Map(),terms=new Map();let mode='星云',current,zoom=1,yaw=0,pitch=0,pan=[0,0],drag=null,moved=false,frame=0;
  function index(n,parent=null){
    if(n.resource)n.networkLevel=n.resource==='课内实验'?4:5;
    else n.networkLevel=n.term?3:n.lesson?2:parent?1:0;
    if(n.atlasLevel!==undefined)n.networkLevel=n.atlasLevel;
    n.parent=parent;byKey.set(n.key,n);
    if(n.term){if(!terms.has(n.term))terms.set(n.term,[]);terms.get(n.term).push(n);}
    n.size=1+n.children.reduce((sum,c)=>sum+index(c,n),0);return n.size;
  }
  index(root);
  const adjacency=new Map(),relations=[];
  const lookupTerm=(lesson,title)=>byKey.get(lesson)?.children.find(n=>n.term===title);
  function connect(from,to,label,note){
    if(!from||!to)throw Error('未找到关系节点：'+label);
    const edge={from,to,label,note};relations.push(edge);
    for(const n of [from,to]){if(!adjacency.has(n))adjacency.set(n,[]);adjacency.get(n).push(edge);}
  }
  if(themed){for(const args of themed.links)connect(...args);}
  else {
  for(const [lesson,anchor,items] of lessonRelations){
    for(const [label,term] of items)connect(lookupTerm(lesson,anchor),lookupTerm(lesson,term),label,'');
  }
  for(const [a,from,b,to,label,note] of courseBridges)connect(lookupTerm(a,from),lookupTerm(b,to),label,note);
  }
  for(const occurrences of terms.values()){
    const [first,...rest]=occurrences;
    for(const other of rest){
      if(first.lesson!==other.lesson)connect(first,other,'同一概念', '在《'+first.parent.title+'》和《'+other.parent.title+'》中对照这个概念的使用情境。');
    }
  }
  function relationDetails(box,edges,origin){
    if(!edges.length)return;
    txt('h3',origin?'知识点关联':'跨课时知识联系',box);
    for(const edge of edges){
      const dest=edge.to===origin || (!origin && current.lesson===edge.to.lesson && current.lesson!==edge.from.lesson)?edge.from:edge.to;
      const b=button('',()=>select(dest),{className:'relation-row'});
      txt('strong',edge.from.title+' → '+edge.to.title,b);
      txt('span',edge.label,b);
      if(edge.note)txt('small',edge.note,b);
      b.title='前往'+dest.parent.title+' · '+dest.title;box.append(b);
    }
  }
  const search=$('.atlas-title input'),matches=$('.matches');
  function closeSearch(){matches.hidden=true;matches.replaceChildren();}
  function searchNodes(){
    const q=search.value.trim().toLowerCase();closeSearch();if(!q)return;
    const hits=[...byKey.values()].filter(n=>n.title.toLowerCase().includes(q));matches.hidden=false;
    txt('small','匹配 '+hits.length+' 个节点'+(hits.length>40?' · 显示前 40 项':''),matches);
    for(const n of hits.slice(0,40)){
      const b=button(n.title,()=>{search.value='';closeSearch();select(n);});
      txt('small',n.term?n.parent.parent.title+' · '+n.parent.title:n.parent?.title||'课程总览',b);matches.append(b);
    }
  }
  search.oninput=searchNodes;search.onfocus=searchNodes;
  host.addEventListener('focusout',e=>{if(!e.relatedTarget?.closest('.atlas-title'))closeSearch();});
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.atlas-title'))closeSearch();});
  const panelButton=$('.toggle-panel');
  panelButton.onclick=()=>{const hidden=host.classList.toggle('wide-graph');panelButton.setAttribute('aria-expanded',String(!hidden));panelButton.textContent=hidden?'展开详情':'收起详情';};
  function reset(){zoom=1;yaw=pitch=0;pan=[0,0];}
  let networkLevel='2',preserveCamera=false;
  const depthBar=$('.network-level');
  const chosenLimit=()=>networkLevel==='all'?5:Number(networkLevel);
  function reflectDepth(url){
    if(networkLevel==='2')url.searchParams.delete('depth');else url.searchParams.set('depth',networkLevel);
  }
  function show(n,preserve=false){
    if(mode==='网络'&&n.networkLevel>chosenLimit()){
      networkLevel=n.networkLevel===5?'all':String(n.networkLevel);
      const url=new URL(location.href);reflectDepth(url);history.replaceState(null,'',url);
    }
    current=n;preserveCamera=preserve;reset();detail();draw();preserveCamera=false;
  }
  function select(n,preserve=false){const target='#/tool/graph'+(n===root?'':'/'+n.key);if(location.hash!==target)history.pushState(null,'',target);show(n,preserve);}
  const viewNames={nebula:'星云',tree:'树状',network:'网络'};
  function route(){
    const params=new URLSearchParams(location.search),id=params.get('view');
    networkLevel=['2','3','4','all'].includes(params.get('depth'))?params.get('depth'):'2';
    mode=Object.hasOwn(viewNames,id)?viewNames[id]:'星云';
    show(byKey.get(location.hash.split('/')[3])||root);
  }
  addEventListener('hashchange',route);
  const viewIcons={
    nebula:'<ellipse cx="10" cy="10" rx="9" ry="4" transform="rotate(32 10 10)"/><ellipse cx="10" cy="10" rx="4" ry="9" transform="rotate(-12 10 10)"/>',
    tree:'<path d="M4 10h5m0-6v12m0-12h6M9 16h6"/><circle cx="3" cy="10" r="2"/><circle cx="17" cy="4" r="2"/><circle cx="17" cy="16" r="2"/>',
    network:'<path d="M4 5l12 10M4 15L16 5M4 5h12"/><circle cx="3" cy="4" r="2"/><circle cx="17" cy="4" r="2"/><circle cx="3" cy="16" r="2"/><circle cx="17" cy="16" r="2"/>'
  };
  for(const [id,label] of Object.entries(viewNames)){
    const toggle=button(label,()=>{
      const url=new URL(location.href);if(id==='nebula')url.searchParams.delete('view');else url.searchParams.set('view',id);
      history.replaceState(null,'',url);mode=label;show(current);
    });
    toggle.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">'+viewIcons[id]+'</svg>');
    $('.layout-picker').append(toggle);
  }
  for(const [id,label] of [['2','2'],['3','3'],['4','4'],['all','全部']]){
    const b=button(label,()=>{
      networkLevel=id;
      let target=current;while(target.networkLevel>chosenLimit())target=target.parent;
      const url=new URL(location.href);reflectDepth(url);url.hash='/tool/graph'+(target===root?'':'/'+target.key);
      history.replaceState(null,'',url);show(target);
    });
    b.dataset.depth=id;depthBar.append(b);
  }
  const countLabel=document.createElement('small');countLabel.className='layer-count';depthBar.append(countLabel);
  const network=curriculumNetwork({svg,root,relations,countLabel,onSelect:select,onRelation:(a,b,items)=>{
    if(host.classList.contains('wide-graph'))panelButton.click();
    detail();info.replaceChildren(button('‹ 返回节点详情',detail,{className:'back-node'}));
    $('.inspector h2').textContent=a.title+' · '+b.title;
    relationDetails(info,items,current.term?current:null);info.scrollTop=0;
  }});
  const linksButton=button('全部关联',()=>{
    const on=linksButton.getAttribute('aria-pressed')!=='true';
    linksButton.setAttribute('aria-pressed',String(on));
    network.setAllLinks(on);
  },{className:'all-links',title:'显示所有知识关联线'});
  linksButton.setAttribute('aria-pressed','false');depthBar.append(linksButton);
  const changeZoom=n=>{if(mode==='网络'){network.zoomBy(n);return;}zoom=Math.min(4,Math.max(.55,zoom*n));draw();};
  $('.graph-tools').append(button('−',()=>changeZoom(0.8),{ariaLabel:'缩小图谱'}),button('复位',()=>{if(mode==='网络')network.restore();else{reset();draw();}}),button('＋',()=>changeZoom(1.25),{ariaLabel:'放大图谱'}));
  function detail(){
    $('.inspector h2').textContent=current===root?config.title:current.title;
    $('.inspector header small').textContent=config.english.toUpperCase()+' ATLAS';
    info.replaceChildren();
    if(current.parent)info.append(button('‹ '+current.parent.title,()=>select(current.parent),{className:'back-node'}));
    if(current.resource)txt('h3',current.resource,info);
    if(current.term)txt('h3','课内语境 · '+current.parent.title,info);
    const overview=current===root&&mode==='网络';
    if(!overview)txt('p',current.body,info);
    if(current.lesson){
      const l=lessons.get(current.lesson);
      if(themed)addLink('课程图谱 · '+l.title,'theory-module.html?atlas=course&view='+(new URLSearchParams(location.search).get('view')||'nebula')+'#/tool/graph/'+l.id);
      const related=relatedAtlasCases(l.id).filter(item=>item.type!==atlasType);
      if(related.length){
        txt('h3','相关图谱',info);
        for(const item of related)addLink(atlasTypes[item.type].title+' · '+item.title,'theory-module.html?atlas='+item.type+'&view='+(new URLSearchParams(location.search).get('view')||'nebula')+'#/tool/graph/'+item.key);
      }
      txt('h3','生活与技术应用',info);txt('p',l.applications.join('、'),info);
      addLink('打开《'+l.title+'》教案','platform.html#/lesson/'+l.id+'/step/1');
      for(const [id,name] of experimentLinks[l.id]||[])addLink('实验 · '+name,'experiment-module.html#/lab/'+id);
      if(current.term){
        const others=terms.get(current.term).filter(n=>n.lesson!==current.lesson);
        if(others.length){txt('h3','同一概念出现的其他课时',info);
          for(const n of others)info.append(button(n.parent.title,()=>select(n.parent),{className:'node-row'}));}
      }
    }
    function directoryRow(n,color){
      const b=button(n.title,()=>select(n),{className:'node-row'});
      if(color)b.style.setProperty('--branch-color',color);
      txt('small',n.children.length?(n.size-1)+' 个要素':'查看 ›',b);
      info.append(b);
    }
    if(overview){
      for(const [i,subject] of root.children.entries()){
        const group=button(subject.title,()=>select(subject),{className:'directory-group'});
        txt('small',subject.children.length+(themed?' 个主题':' 章'),group);info.append(group);
        for(const chapter of subject.children)directoryRow(chapter,colors[i%colors.length]);
      }
    }else if(current.children.length){
      txt('h3',current===root?'知识模块':'下一级节点',info);
      current.children.forEach((n,i)=>directoryRow(n,current===root?colors[i%colors.length]:null));
    }
    if(current.term)relationDetails(info,adjacency.get(current)||[],current);
    else if(current.lesson)relationDetails(info,relations.filter(e=>e.note && (e.from.lesson===current.lesson||e.to.lesson===current.lesson)),null);
    $('.hud strong').textContent=current===root?config.title:current.title;const metrics=$('.hud p');metrics.replaceChildren();
    for(const [number,label] of [[root.size,'节点'],[root.size-1,'层级关联'],[relations.length,'知识关联']]){
      const item=document.createElement('span');txt('b',number,item);item.append(' '+label);metrics.append(item);
    }
    $('.hud-description').textContent=overview?(config.description||'从七个知识板块出发，沿教材章节和课时探索物理概念，追踪它们与实验、生活应用的联系。'):'';
    info.scrollTop=0;
  }
  function addLink(label,href){const a=document.createElement('a');a.textContent=label+' ↗';a.href=href;info.append(a);}
  const canvas=$('.cloud'),space=$('.space');
  let cloudNodes=[],hits=[],labels=[],cloudFocus=null;
  const glowColors=config.colors?[config.colors[2],...config.colors.slice(0,4)]:['#effaff','#ade3ff','#bcaeff','#869bff','#69bbff'];
  const sprites=glowColors.map(color=>{
    const sprite=document.createElement('canvas');sprite.width=sprite.height=64;
    const ctx=sprite.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#ffffff');g.addColorStop(.12,color);g.addColorStop(.3,color+'70');g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return sprite;
  });
  const dust=themed?nebulaDust():[];
  function bindDust(focus,extent){
    const branches=cloudNodes.filter(p=>p.level===3);
    for(const p of dust){
      p.anchor=null;
      if(focus!==root||!branches.length)continue;
      let nearest=Infinity;
      for(const branch of branches){
        const dx=p.x*extent-branch.x,dy=p.y*extent-branch.y,dz=p.z*extent-branch.z;
        const distance=dx*dx+dy*dy+dz*dz;
        if(distance<nearest){nearest=distance;p.anchor=branch;}
      }
    }
  }
  function paintDust(ctx,w,h,r,cy,sy,cx,sx){
    // Dim the far hemisphere so rotation reads as depth around the brighter core.
    ctx.fillStyle=config.color;
    ctx.beginPath();
    for(const p of dust){
      const x=p.x*cy-p.z*sy,z=p.x*sy+p.z*cy;
      const depth=p.y*sx+z*cx,factor=r/(1-depth/3.6);
      p.screenX=w/2+x*factor;p.screenY=h/2+(p.y*cx-z*sx)*factor;p.depth=depth;
      if(p.anchor){ctx.moveTo(p.anchor.sx,p.anchor.sy);ctx.lineTo(p.screenX,p.screenY);}
    }
    ctx.lineWidth=.78;ctx.strokeStyle=config.color;ctx.globalAlpha=.24;ctx.stroke();
    for(const p of dust){
      const depth=p.depth;
      const size=Math.max(.65,Math.min(3,r/113)*(.56+p.size*.50));
      ctx.globalAlpha=(p.outer?.71:.52)+.22*depth;
      ctx.beginPath();
      ctx.arc(p.screenX,p.screenY,size,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let animation=0,previous=0,rotating=!motion.matches;
  const rotationButton=button('',()=>{
    rotating=!rotating;syncMotion();
  });
  $('.graph-tools').prepend(rotationButton);
  function animate(time){
    animation=0;
    if(mode!=='星云'||document.hidden||!rotating||drag)return;
    if(time-previous>=32){yaw+=Math.min(time-previous,50)*.000042;previous=time;paintCloud(current.children.length?current:current.parent);}
    animation=requestAnimationFrame(animate);
  }
  function syncMotion(){
    rotationButton.hidden=mode!=='星云';rotationButton.textContent=rotating?'暂停旋转':'开始旋转';
    cancelAnimationFrame(animation);previous=performance.now();
    if(mode==='星云'&&!document.hidden&&rotating&&!drag)animation=requestAnimationFrame(animate);
  }
  motion.addEventListener('change',()=>{rotating=!motion.matches;syncMotion();});document.addEventListener('visibilitychange',syncMotion);
  function paintCloud(focus){
    if(current.term)focus=current;
    if(focus!==cloudFocus){
      if(focus.term){
        const neighbors=[...new Set((adjacency.get(focus)||[]).map(e=>e.from===focus?e.to:e.from))];
        cloudNodes=sphereLayout(focus,n=>n===focus?neighbors:[]);
      }else cloudNodes=sphereLayout(focus);
      if(themed){const last=cloudNodes.at(-1);bindDust(focus,Math.max(23,Math.hypot(last.x,last.y,last.z)));}
      cloudFocus=focus;
    }
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
    const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const extent=Math.max(23,Math.hypot(cloudNodes.at(-1).x,cloudNodes.at(-1).y,cloudNodes.at(-1).z));
    const scale=.46*Math.min(w,h)*zoom/extent;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch+.11),sx=Math.sin(pitch+.11);
    for(const p of cloudNodes){
      const x=p.x*cy-p.z*sy,z=p.x*sy+p.z*cy,y=p.y*cx-z*sx;p.depth=p.y*sx+z*cx;
      const perspective=1/(1-p.depth/(extent*3.6));
      p.sx=w/2+x*perspective*scale;p.sy=h/2+y*perspective*scale;
      p.radius=Math.max(1,[2.25,1.45,.98,.72,.59][p.level]*perspective*Math.min(scale,5));
    }
    const aura=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,extent*scale*1.1);
    aura.addColorStop(0,config.color+'35');aura.addColorStop(.56,config.color+'16');aura.addColorStop(1,config.color+'00');
    ctx.fillStyle=aura;ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    if(themed)paintDust(ctx,w,h,extent*scale,cy,sy,cx,sx);
    for(const p of cloudNodes){if(!p.parent)continue;ctx.beginPath();ctx.moveTo(p.parent.sx,p.parent.sy);ctx.lineTo(p.sx,p.sy);
      ctx.strokeStyle=config.colors?config.color:focus.term?'#85e2db':p.level<=2?'#a7a5ff':'#839bff';ctx.globalAlpha=.23+p.depth/extent*.07;ctx.lineWidth=.8;ctx.stroke();}
    hits=[...cloudNodes].sort((a,b)=>a.depth-b.depth);
    for(const p of hits){
      const r=p.radius;ctx.globalAlpha=Math.min(.95,.69+p.depth/extent*.24);
      if(p.level<=2||p.n===current){const spread=r*(p.level<2?6:3.4);ctx.drawImage(sprites[p.level],p.sx-spread,p.sy-spread,2*spread,2*spread);}
      ctx.fillStyle=glowColors[p.level];ctx.beginPath();ctx.arc(p.sx,p.sy,r,0,Math.PI*2);ctx.fill();
    }
    ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=1;labels=[];
    for(const p of [current,...cloudNodes.filter(p=>p.level<=1).map(p=>p.n)]){
      const pt=cloudNodes.find(q=>q.n===p);if(!pt)continue;
      ctx.font=(pt.level===0?'bold ':'')+(w<550?'12':'14')+'px system-ui';
      const title=pt.n.title,tw=ctx.measureText(title).width;
      const x=Math.max(tw/2+3,Math.min(w-tw/2-3,pt.sx)),y=pt.sy-pt.radius-7;
      if(labels.some(r=>Math.abs(r.x-x)<(r.tw+tw)/2+5&&Math.abs(r.y-y)<15))continue;
      labels.push({x,y,tw,pt});ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#101b31';ctx.strokeText(title,x,y);ctx.fillStyle='#eef7ff';ctx.fillText(title,x,y);
    }
  }
  function drawTree(focus){
    const compact=space.clientWidth<600,width=compact?470:820;
    svg.setAttribute('viewBox','0 0 '+width+' 560');
    svg.replaceChildren();const wrap=shape('g',{transform:'translate('+(width/2+pan[0])+' '+(280+pan[1])+') scale('+zoom+')'},svg);
    const kids=focus.children,points=[];
    const label=(n,x,y,color,limit)=>{
      const g=shape('g',{'class':'graph-node',role:'button',tabindex:'0','aria-label':n.title,transform:'translate('+x+' '+y+')'},wrap);
      shape('title',{},g).textContent=n.title;
      shape('circle',{r:n===current?8:5,fill:color},g);
      const t=shape('text',{x:11,y:5,'class':n===current?'root-text':''},g);
      t.textContent=n.title.length>limit?n.title.slice(0,limit)+'…':n.title;
      g.onclick=()=>{if(!moved)select(n);};
      g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(n);}};
    };
    function branch(x1,y1,x2,y2,color){const mid=(x1+x2)/2;shape('path',{d:'M '+x1+' '+y1+' C '+mid+' '+y1+' '+mid+' '+y2+' '+x2+' '+y2,fill:'none',stroke:color,'stroke-opacity':.53},wrap);}
    const rootX=compact?-192:-330,branchX=compact?8:-85;
    const leaves=n=>compact?1:Math.max(1,n.children.length);
    const total=kids.reduce((sum,n)=>sum+leaves(n),0);let row=0;
    kids.forEach((n,i)=>{const color=treeColors[i%treeColors.length],count=leaves(n);
      const pos=j=>-216+432*(row+j+.5)/total;const y=pos((count-1)/2);
      branch(rootX,0,branchX,y,color);points.push([n,branchX,y,color,13]);
      if(!compact)n.children.forEach((c,j)=>{branch(branchX,y,152,pos(j),color);points.push([c,152,pos(j),color,15]);});
      row+=count;
    });
    for(const args of points)label(...args);label(focus,rootX,0,config.colors?config.color:'#edf5ff',12);
  }
  function draw(){
    for(const tab of $('.atlas-tabs').children){
      const url=new URL(location.href);url.searchParams.set('atlas',tab.dataset.atlas);url.hash='/tool/graph';tab.href=url.href;
    }
    const focus=current.children.length?current:current.parent;
    for(const b of $('.layout-picker').children)b.setAttribute('aria-pressed',String(b.textContent===mode));
    canvas.hidden=mode!=='星云';svg.style.display=mode==='星云'?'none':'block';
    $('.hud small').textContent=mode==='网络'?'拖拽节点 · 滚轮缩放 · 单击查看关联':mode==='星云'?'拖动旋转 · 滚轮缩放 · 点击节点查看详情':'拖动平移 · 滚轮缩放 · 点击节点查看详情';
    host.dataset.mode=mode;
    depthBar.hidden=mode!=='网络';
    for(const b of depthBar.querySelectorAll('[data-depth]'))b.setAttribute('aria-pressed',String(b.dataset.depth===networkLevel));
    svg.classList.toggle('network-map',mode==='网络');
    if(mode==='星云')paintCloud(focus);else if(mode==='网络')network.show(current,networkLevel,preserveCamera);else drawTree(focus);
    syncMotion();
  }
  function redraw(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);}
  function pick(e){
    const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const label=labels.find(r=>Math.abs(x-r.x)<=r.tw/2+2 && y>=r.y-14 && y<=r.y+2);
    if(label)return label.pt;
    let found=null,best=Infinity;for(const p of hits){const dist=Math.hypot(x-p.sx,y-p.sy);if(dist<Math.max(p.radius+4,8)&&dist<=best){best=dist;found=p;}}return found;
  }
  canvas.onclick=e=>{if(!moved){const p=pick(e);if(p)select(p.n);}};
  for(const surface of [canvas,svg]){
    surface.onwheel=e=>{e.preventDefault();if(mode==='网络'){const r=svg.getBoundingClientRect();network.zoomBy(e.deltaY<0?1.15:1/1.15,e.clientX-r.left,e.clientY-r.top);return;}changeZoom(e.deltaY<0?1.1:1/1.1);};
    surface.onpointerdown=e=>{if(mode==='网络'){network.down(e);return;}drag=[e.clientX,e.clientY];moved=false;if(surface===canvas)surface.setPointerCapture(e.pointerId);};
    surface.onpointermove=e=>{
      if(mode==='网络'){network.move(e);return;}
      if(!drag){if(surface===canvas){const p=pick(e);canvas.style.cursor=p?'pointer':'grab';canvas.title=p?.n.title||'';}return;}
      const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(!moved&&Math.hypot(dx,dy)<4)return;
      moved=true;if(surface!==canvas)surface.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
      if(surface===canvas){yaw+=dx*.01;pitch+=dy*.01;}else{const scale=svg.viewBox.baseVal.width/svg.getBoundingClientRect().width;pan[0]+=dx*scale;pan[1]+=dy*scale;}
      redraw();
    };
    surface.onpointerup=surface.onpointercancel=e=>{if(mode==='网络')network.up(e);drag=null;syncMotion();};surface.onlostpointercapture=()=>{if(drag){drag=null;syncMotion();}};
  }
  new ResizeObserver(redraw).observe(space);

  route();
}

const focusButton=document.querySelector('#focus');
focusButton.onclick=()=>{const on=document.body.classList.toggle('focus');focusButton.setAttribute('aria-pressed',String(on));focusButton.textContent=on?'退出专注':'⛶ 专注模式';};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('focus'))focusButton.click();});
mountAtlas(document.querySelector('#workspace'));
