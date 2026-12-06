// Keep the complete curriculum on the canvas. The depth selector controls which
// nodes are mounted, while zoom controls how many of their labels fit on screen.
const NS='http://www.w3.org/2000/svg';
export const branchColors=['#65baff','#88a6ff','#a497ff','#76abff','#a497ff','#829aff','#70b9ff'];
const levelNames={2:'章节与课时',3:'含知识点',4:'含课内实验',all:'含生活应用'};
function element(parent,tag,attrs={}){
  const el=document.createElementNS(NS,tag);
  for(const [name,value] of Object.entries(attrs))el.setAttribute(name,value);
  parent.append(el);return el;
}

function arrange(root,limit,aspect){
  const positions=new Map();
  const polar=(angle,r)=>({x:r*Math.cos(angle),y:r*Math.sin(angle)});
  positions.set(root,{x:0,y:0,depth:0,color:root.colors?.[2]||'#def1ff'});
  // Give every chapter its own wedge, with room for its actual lesson count.
  const wedgeWeight=chapter=>chapter.children.length+1.8;
  const weights=root.children.map(subject=>subject.children.reduce((sum,c)=>sum+wedgeWeight(c),1.2));
  const step=2*Math.PI/weights.reduce((a,b)=>a+b,0);
  let angle=-Math.PI*.85;
  root.children.forEach((subject,i)=>{
    const color=(root.colors||branchColors)[i%(root.colors||branchColors).length],span=weights[i]*step;
    positions.set(subject,{...polar(angle+span/2,67),depth:1,color});
    let start=angle+.6*step;
    subject.children.forEach((chapter,j)=>{
      const arc=wedgeWeight(chapter)*step,mid=start+arc/2;
      positions.set(chapter,{...polar(mid,145+12*(j%2)),depth:2,color});
      chapter.children.forEach((lesson,k)=>{
        const dir=start+arc*(k+1)/(chapter.children.length+1);
        const anchor=polar(dir,242+19*Math.cos(k*2.1+j));
        positions.set(lesson,{...anchor,depth:3,color});
        const children=lesson.children.filter(n=>n.networkLevel<=limit);
        children.forEach((child,l)=>{
          const fan=dir+2.65*((l+.5)/children.length-.5);
          const offset=polar(fan,36+10*(l%2));
          positions.set(child,{x:anchor.x+offset.x,y:anchor.y+offset.y,depth:4,color});
        });
      });
      start+=arc;
    });
    angle+=span;
  });
  // Separate neighbouring nodes while keeping each branch close to its seed
  // and each child tethered to the parent. Bins keep the all-node pass local.
  const ps=[...positions.values()];
  for(const [node,p] of positions){
    p.x*=aspect;p.seedX=p.x;p.seedY=p.y;p.parent=positions.get(node.parent);
    p.gap=[24,21,17,12,8][p.depth];p.dx=p.dy=0;
  }
  for(let tick=0;tick<64;tick++){
    const bins=new Map(),cell=42;
    for(const p of ps){
      p.dx=(p.seedX-p.x)*.022;p.dy=(p.seedY-p.y)*.022;
      const cx=Math.floor(p.x/cell),cy=Math.floor(p.y/cell);
      for(let i=cx-1;i<=cx+1;i++)for(let j=cy-1;j<=cy+1;j++){
        for(const q of bins.get(i+','+j)||[]){
          const dx=p.x-q.x || .025,dy=p.y-q.y || .015,dist=Math.hypot(dx,dy);
          const push=Math.max(0,p.gap+q.gap-dist)*.32/dist;
          p.dx+=dx*push;p.dy+=dy*push;q.dx-=dx*push;q.dy-=dy*push;
        }
      }
      const key=cx+','+cy;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(p);
    }
    for(const p of ps){
      if(!p.parent)continue;
      const dx=p.parent.x-p.x,dy=p.parent.y-p.y,dist=Math.hypot(dx,dy)||1;
      const pull=Math.max(0,dist-[0,85,140,132,51][p.depth])*.075/dist;
      p.dx+=dx*pull;p.dy+=dy*pull;p.parent.dx-=dx*pull;p.parent.dy-=dy*pull;
    }
    for(const p of ps)if(p.parent){p.x+=p.dx;p.y+=p.dy;}
  }
  return positions;
}

export function curriculumNetwork({svg,root,relations,onSelect,onRelation,countLabel}){
  let points,edges,world,current,level,signature='',origin=[0,0],scale=1,width=1,height=1;
  let gesture,suppressClick=false,labelFrame=0,selectedBefore=null;
  const offsets=new Map(),measure=document.createElement('canvas').getContext('2d');
  let nodeEls=new Map(),edgeEls=[],allLinks=false;

  function projectedEdges(){
    function visible(n){while(n&&!points.has(n))n=n.parent;return n;}
    const pairs=new Map();
    for(const r of relations){
      const a=visible(r.from),b=visible(r.to);
      if(!a||!b||a===b)continue;
      const key=[a.key,b.key].sort().join(':');
      if(!pairs.has(key))pairs.set(key,{a,b,items:[]});
      pairs.get(key).items.push(r);
    }
    return [...pairs.values()];
  }
  function labelNodes(){
    const unit=scale;
    const bounds=svg.getBoundingClientRect(),occupied=[];
    for(const control of svg.parentElement.querySelectorAll('.network-level,.layout-picker,.toggle-panel,.hud,.graph-tools')){
      const r=control.getBoundingClientRect();
      occupied.push({x:r.left-bounds.left,y:r.top-bounds.top,w:r.width,h:r.height});
    }
    const selectedEdges=edges.filter(e=>e.a===current||e.b===current);
    const near=new Set(selectedEdges.flatMap(e=>[e.a,e.b]));
    if(current?.parent)near.add(current.parent);
    current?.children.forEach(n=>near.add(n));
    // At course overview give chapter, lesson and concept names a share of the
    // available space. Deeper layers gain label space as the reader zooms in.
    // Index dots in screen coordinates so a caption cannot mask another node.
    const bins=new Map(),cell=32;
    const radiusScale=Math.sqrt(Math.max(.65,Math.min(1.6,unit)));
    for(const o of nodeEls.values()){
      o.screenX=width/2+origin[0]+o.p.x*unit;o.screenY=height/2+origin[1]+o.p.y*unit;
      o.screenRadius=o.radius*radiusScale;
      const key=Math.floor(o.screenX/cell)+','+Math.floor(o.screenY/cell);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(o);
    }
    function coversDot(o,left,top,w,h){
      const pad=12;
      for(let i=Math.floor((left-pad)/cell);i<=Math.floor((left+w+pad)/cell);i++){
        for(let j=Math.floor((top-pad)/cell);j<=Math.floor((top+h+pad)/cell);j++){
          for(const q of bins.get(i+','+j)||[]){
            if(q===o)continue;
            const r=q.screenRadius+1;
            if(q.screenX+r>left&&q.screenX-r<left+w&&q.screenY+r>top&&q.screenY-r<top+h)return true;
          }
        }
      }
      return false;
    }
    const ordered=[...nodeEls.values()].sort((a,b)=>{
      const score=o=>o.n===current?-20:near.has(o.n)&&current!==root?-10:o.p.depth+(o.index%5)*.1+(o.label.textContent.startsWith('跨学科实践')?1:0);
      return score(a)-score(b);
    });
    // Reserve breathing room between captions even when hundreds of nodes are mounted.
    const detailScale=unit/fit();
    const budget=Math.max(8,Math.round(width*height/6500*Math.min(2.8,detailScale)));
    let captions=0;
    for(const o of ordered){
      const x=o.screenX,y=o.screenY;
      const important=o.n===current;
      const size=o.size;
      const radius=o.screenRadius;
      o.dot.setAttribute('r',radius/unit);
      o.label.style.fontSize=(size/unit)+'px';
      const len=o.textWidth;
      let rect;
      if(captions<budget || important)for(const [left,top] of [[x+radius+3,y-size*.55],[x-len-radius-4,y-size*.55],[x-len/2,y-radius-size-4],[x-len/2,y+radius+3]]){
        if(left<2||left+len>width-2||top<2||top+size+2>height-2)continue;
        if(!important && coversDot(o,left,top,len,size+2))continue;
        if(occupied.some(r=>left<r.x+r.w+3 && left+len+3>r.x && top<r.y+r.h+2 && top+size+2>r.y))continue;
        rect={x:left,y:top,w:len,h:size+2};break;
      }
      o.label.style.display=rect?'':'none';
      if(rect){
        captions++;occupied.push(rect);
        o.label.setAttribute('x',(rect.x-x)/unit);
        o.label.setAttribute('y',(rect.y-y+size*.87)/unit);
      }
      o.el.classList.toggle('selected',important);
      o.el.classList.toggle('secondary',current!==root&&!near.has(o.n)&&!important);
    }
  }
  function transform(){
    world.setAttribute('transform','translate('+(width/2+origin[0])+' '+(height/2+origin[1])+') scale('+scale+')');
    cancelAnimationFrame(labelFrame);labelFrame=requestAnimationFrame(labelNodes);
  }
  function fit(){
    const ps=[...points.values()];
    const extentX=Math.max(1,...ps.map(p=>Math.abs(p.x))),extentY=Math.max(1,...ps.map(p=>Math.abs(p.y)));
    const availableWidth=width>=680?width*.68:width-48;
    const availableHeight=height-(width>=680?48:108);
    return Math.max(.1,Math.min(availableWidth/(2*extentX),availableHeight/(2*extentY)));
  }
  function reset(){scale=fit();origin=width>=680?[width*.115,0]:[0,18];transform();}
  function zoomBy(factor,x=width/2,y=height/2){
    const old=scale;scale=Math.max(fit()*.45,Math.min(14,scale*factor));
    const r=scale/old,dx=x-width/2,dy=y-height/2;
    origin=[dx-(dx-origin[0])*r,dy-(dy-origin[1])*r];transform();
  }
  function center(n){
    const p=points.get(n);if(!p)return;
    if(n===root){reset();return;}
    scale=Math.max(scale,fit()*(p.depth>=3?2.7:1.35));
    origin=[-p.x*scale,-p.y*scale];transform();
  }
  function setEdge(e){
    const a=points.get(e.a),b=points.get(e.b);
    for(const line of [e.el,e.hit].filter(Boolean)){
      line.setAttribute('x1',a.x);line.setAttribute('y1',a.y);
      line.setAttribute('x2',b.x);line.setAttribute('y2',b.y);
    }
  }
  function build(){
    svg.replaceChildren();world=element(svg,'g');
    const edgeLayer=element(world,'g'),nodeLayer=element(world,'g');
    points=arrange(root,level==='all'?5:Number(level),Math.min(1.06,Math.max(.88,width/height)));
    for(const [n,p] of points){const offset=offsets.get(n);if(offset){p.x+=offset.x;p.y+=offset.y;}}
    edges=projectedEdges();nodeEls=new Map();edgeEls=[];
    function drawEdge(a,b,items){
      const el=element(edgeLayer,'line',{class:items?'knowledge-link':'curriculum-link'});
      const e={a,b,el};
      if(!items)el.dataset.depth=points.get(b).depth;
      if(items){
        e.hit=element(edgeLayer,'line',{class:'relation-edge',stroke:'transparent','stroke-width':6,'vector-effect':'non-scaling-stroke',tabindex:'0',role:'button','aria-label':a.title+'与'+b.title+'的知识联系'});
        const open=()=>onRelation(a,b,items);
        e.hit.onclick=()=>{if(!suppressClick)open();};
        e.hit.onkeydown=ev=>{if([' ','Enter'].includes(ev.key)){ev.preventDefault();open();}};
      }
      setEdge(e);edgeEls.push(e);
    }
    for(const n of points.keys())if(n.parent)drawEdge(n.parent,n);
    for(const e of edges)drawEdge(e.a,e.b,e.items);
    for(const [n,p] of points){
      const el=element(nodeLayer,'g',{class:'graph-node network-node',tabindex:'0',role:'button','data-key':n.key,'aria-label':n.title,transform:'translate('+p.x+' '+p.y+')'});
      element(el,'title').textContent=n.title;
      const radius=[8.5,5.7,4.8,2.95,2][p.depth];
      const dot=element(el,'circle',{r:radius,fill:p.color});
      const weight=p.depth<=2?700:500,size=[15,12,11.5,9.5,10][p.depth];
      const label=element(el,'text');label.style.fontWeight=weight;
      const shortTitle=n.title.replace(/^第[一二三四五六七八九十]+章\s+/,'');
      label.textContent=shortTitle===n.parent?.title?n.title:shortTitle;
      if(label.textContent.length>18)label.textContent=label.textContent.slice(0,17)+'…';
      measure.font=weight+' '+size+'px system-ui';
      nodeEls.set(n,{n,p,el,dot,label,radius,size,textWidth:Math.ceil(measure.measureText(label.textContent).width),index:nodeEls.size});
      el.onclick=()=>{if(!suppressClick)onSelect(n,true);};
      el.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();onSelect(n,true);}};
    }
  }
  function updateEdges(){
    for(const e of edgeEls){
      const related=current!==root && (e.a===current||e.b===current);
      e.el.classList.toggle('incident',related);
      if(!e.hit)continue;
      const display=allLinks||related?'':'none';
      e.el.style.display=display;e.hit.style.display=display;
    }
  }
  function setAllLinks(on){allLinks=on;updateEdges();}
  function show(n,nextLevel,preserve=false){
    width=Math.max(1,svg.clientWidth);height=Math.max(1,svg.clientHeight);
    svg.setAttribute('viewBox','0 0 '+width+' '+height);
    const next=nextLevel+'-'+width+'-'+height;
    const rebuild=signature!==next||world?.parentNode!==svg;
    if(rebuild){level=nextLevel;signature=next;build();reset();}
    current=n;
    if(n!==root&&!preserve&&(selectedBefore!==n||rebuild))center(n);
    if(n===root&&selectedBefore!==root&&!preserve)reset();
    selectedBefore=n;
    updateEdges();
    countLabel.textContent=(root.atlasType&&level==='2'?'主题与任务':levelNames[level])+' · '+points.size+' 个节点';
    transform();
  }
  function down(e){
    if(e.button!==0)return;
    const key=e.target.closest('[data-key]')?.dataset.key;
    const n=key?[...points.keys()].find(node=>node.key===key):null;
    gesture={n,x:e.clientX,y:e.clientY,id:e.pointerId};suppressClick=false;
  }
  function move(e){
    if(!gesture||gesture.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(!suppressClick&&Math.hypot(dx,dy)<4)return;
    suppressClick=true;svg.setPointerCapture(e.pointerId);
    gesture.x=e.clientX;gesture.y=e.clientY;
    if(gesture.n){
      const n=gesture.n,p=points.get(n),offset=offsets.get(n)||{x:0,y:0};
      p.x+=dx/scale;p.y+=dy/scale;offset.x+=dx/scale;offset.y+=dy/scale;offsets.set(n,offset);
      nodeEls.get(n).el.setAttribute('transform','translate('+p.x+' '+p.y+')');
      for(const e of edgeEls)if(e.a===n||e.b===n)setEdge(e);
    }else{origin[0]+=dx;origin[1]+=dy;}
    transform();
  }
  function up(e){if(gesture?.id===e.pointerId)gesture=null;}
  function restore(){offsets.clear();signature='';show(current,level,true);reset();}
  return {show,down,move,up,zoomBy,restore,setAllLinks};
}
