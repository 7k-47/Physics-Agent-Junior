import {leafCue,worldHalfHeight} from './leaf-cue.js';
import {onStoryProgress, reducedMotion} from './story-progress.js';

const topics = [
  {name:'声',symbol:'∿',domain:'声音的产生与传播',question:'同一把尺子，为什么会发出不同的音调？',insight:'缩短伸出桌沿的部分，再轻拨尺子。振动频率越高，听到的音调越高。'},
  {name:'光',symbol:'△',domain:'光的传播与成像',question:'站在镜前向后退一步，像在哪里？',insight:'平面镜中的像与物体关于镜面对称。人与镜面多隔开一步，像也在镜后退远一步。'},
  {name:'热',symbol:'♨',domain:'温度、物态与内能',question:'冰正在熔化时，吸热一定会升温吗？',insight:'在标准大气压下，纯冰与水共存时，继续吸收的热量可用于熔化，温度保持在约 0 ℃。'},
  {name:'力与运动',symbol:'↗',domain:'运动、力与机械能',question:'匀速行驶的车，相对谁是静止的？',insight:'车相对路旁的树在运动，相对坐在座位上的乘客是静止的。描述运动前，先选定参照物。'},
  {name:'压强与浮力',symbol:'≈',domain:'液体压强与浮力',question:'物体排开更多水，浮力如何变化？',insight:'在同一种液体中，排液体积增大，浮力也增大。打开实验，让液体密度保持不变，再逐步调整排液体积。',lab:'buoyancy',action:'打开浮力实验'},
  {name:'电学',symbol:'Ω',domain:'电流、电压与电阻',question:'保持电阻不变，把电压加倍会怎样？',insight:'对温度不变的欧姆导体，电流与两端电压成正比。打开实验，比较 3 V 和 6 V 时的电流。',lab:'ohm',action:'打开欧姆定律实验'},
  {name:'电与磁',symbol:'⊙',domain:'磁场与电磁感应',question:'把通电直导线里的电流反向，磁针会怎样？',insight:'电流周围的磁场方向随电流反向。在导线附近，观察小磁针偏转方向的变化。'},
  {name:'物质',symbol:'ρ',domain:'质量与密度',question:'把一块均匀的木块对半切，密度会改变吗？',insight:'质量和体积同时减半，它们的比值保持不变。在实验中同时修改两个量，可以检验这个推断。',lab:'density',action:'打开密度实验'},
  {name:'能源',symbol:'☼',domain:'能量转化与利用',question:'太阳能电池点亮灯时，能量经历了什么变化？',insight:'电池把接收到的部分光能转化为电能。灯再将电能转化为光能和内能。'}
];

const orbit = document.querySelector('.topic-orbit');
const track = document.querySelector('#topic-list');
const fold = document.querySelector('#orbit-fold');
const prev = document.querySelector('#orbit-prev');
const next = document.querySelector('#orbit-next');
const status = document.querySelector('#orbit-status');
const dialog = document.querySelector('#topic-dialog');
const labLink = document.querySelector('#topic-lab');
let activeCard = null;
let suppressClickUntil = 0;
let returnScroll = 0;
let visitingLab = false;
function restoreCard() {
  if (!activeCard) return;
  window.scrollTo({top:returnScroll,behavior:'instant'});
  activeCard.focus({preventScroll:true});
  activeCard = null;
}
let scrollPosition = 0, spread = 1, turn = 0, goal = 0, frame = 0, last = 0;
let width = innerWidth, height = innerHeight;
let folded = false;
const previousDepth = new Int8Array(topics.length).fill(-1);
const step = 2*Math.PI/topics.length;

const cards = topics.map((topic, index) => {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'orbit-card';
  card.setAttribute('aria-label','查看'+topic.name+'主题');
  card.setAttribute('aria-haspopup','dialog');
  card.innerHTML = '<i aria-hidden="true"></i><span><small></small><strong></strong></span>';
  card.querySelector('i').textContent = topic.symbol;
  card.querySelector('small').textContent = topic.lab ? '交互实验' : '主题探究';
  card.querySelector('strong').textContent = topic.name;
  card.addEventListener('click', () => { if (performance.now() >= suppressClickUntil) showTopic(index); });
  track.append(card);
  return card;
});
function showTopic(index) {
  const topic = topics[index];
  returnScroll = scrollY;
  activeCard = cards[index];
  document.querySelector('#topic-heading').textContent = topic.name;
  document.querySelector('#topic-domain').textContent = topic.domain;
  document.querySelector('#topic-question').textContent = topic.question;
  document.querySelector('#topic-insight').textContent = topic.insight;
  labLink.hidden = !topic.lab;
  document.querySelector('#topic-pending').hidden = !!topic.lab;
  if (topic.lab) {
    labLink.href = '#lab/'+topic.lab;
    labLink.textContent = topic.action;
  }
  dialog.showModal();
}
document.querySelector('#topic-dialog .close').onclick = () => dialog.close();
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
labLink.addEventListener('click', event => {
  if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  visitingLab = true;
  dialog.close();
  history.pushState({fromTopic:true},'',labLink.hash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
});
dialog.addEventListener('close', () => {
  if (!visitingLab && !dialog.open) restoreCard();
});
window.addEventListener('hashchange', () => {
  if (dialog.open) dialog.close();
  if (visitingLab && !location.hash.startsWith('#lab/')) {
    visitingLab = false;
    restoreCard();
  }
});

function ease(value) {
  const t = Math.max(0,Math.min(1,value));
  return t*t*(3-2*t);
}
// Draw the nine trails behind the buttons on scroll, in the same viewport as the leaf.
const burstCanvas = document.createElement('canvas');
burstCanvas.className='topic-burst';
burstCanvas.setAttribute('aria-hidden','true');
orbit.prepend(burstCanvas);
const ink=burstCanvas.getContext('2d');
function drawTrail(x,y,dx,dy,arc,t,seed) {
  if (!ink || t<=0 || t>=1) return;
  const fade=Math.sin(Math.PI*t);
  for (let i=0;i<32;i++) {
    const u=Math.max(0,t-i*.008);
    const spread=Math.sin(u*Math.PI);
    const px=x+dx*u+Math.sin(seed*41+i*2.5)*spread*6;
    const py=y+dy*u-arc*spread+Math.cos(seed*27+i*3.1)*spread*4;
    ink.fillStyle='rgba(255,207,109,'+(fade*(1-i/32))+')';
    ink.beginPath(); ink.arc(px,py,1.05+(1-i/32)*1.3,0,2*Math.PI); ink.fill();
  }
}
function layout() {
  if (orbit.hidden) return;
  const mobile = width < 700;
  const rx = Math.max(0,width/2-(mobile ? 66 : 106));
  const ry = Math.min(height*(mobile ? .27 : .31),width*(mobile ? .54 : .36));
  const impactX=width*(.5+leafCue.landX*.5);
  const impactY=height*(.5-leafCue.landY/(2*worldHalfHeight(width/height)));
  const clock=(scrollPosition-leafCue.contact)/(leafCue.open-leafCue.contact);
  const burst=clock>0 && clock<1 && !reducedMotion.matches && !folded;
  burstCanvas.hidden=!burst;
  if (burst && ink) {
    const dpr=Math.min(devicePixelRatio||1,1.5);
    if (burstCanvas.width!==Math.round(width*dpr) || burstCanvas.height!==Math.round(height*dpr)) {
      burstCanvas.width=Math.round(width*dpr); burstCanvas.height=Math.round(height*dpr);
    }
    ink.setTransform(dpr,0,0,dpr,0,0);
    ink.clearRect(0,0,width,height);
    for (let i=0;i<3;i++) {
      const age=Math.max(0,Math.min(1,clock*2.5-i*.11));
      if (age<=0 || age>=1) continue;
      const radius=(1-(1-age)**2)*Math.min(width*.36,250);
      ink.strokeStyle='rgba(255,211,125,'+((1-age)*.88)+')';
      ink.lineWidth=1.5; ink.beginPath(); ink.ellipse(impactX,impactY,radius,radius*.22,0,0,Math.PI*2); ink.stroke();
    }
  }
  const rotation = turn + (reducedMotion.matches ? 0 : (scrollPosition-.38)*6.8);
  for (let index = 0; index < cards.length; index++) {
    const card = cards[index];
    const angle = index*step + rotation;
    const depth = (1+Math.cos(angle))/2;
    const enter=reducedMotion.matches ? 1 : ease((clock-(index%3)*.035)/.91);
    const ring=folded ? 0 : spread;
    const dx=Math.sin(angle)*rx*ring+width*.5-impactX;
    const dy=Math.cos(angle)*ry*ring+height*.51-impactY;
    const arc=Math.min(84,height*.12);
    const x=impactX-width*.5+dx*enter;
    const y=impactY-height*.51+dy*enter-arc*Math.sin(Math.PI*enter);
    if (burst) drawTrail(impactX,impactY,dx,dy,arc,enter,index);
    const scale=(.64+.36*depth)*(.22+.78*enter)*(.78+.22*ring);
    const yaw = -Math.sin(angle)*29*ring;
    card.style.transform = `translate(-50%,-50%) translate3d(${x}px,${y}px,0) perspective(650px) rotateY(${yaw}deg) scale(${scale})`;
    card.style.opacity=String((.64+.36*depth)*ring*ease(enter/.25));
    const glow=Math.sin(Math.PI*enter);
    card.style.boxShadow=glow>.02 ? `0 0 ${8+22*glow}px rgba(255,191,65,${glow*.7}),inset 0 0 12px rgba(255,205,112,${glow*.25})` : '';
    const layer = Math.round(depth * 12);
    if (previousDepth[index] !== layer) {
      previousDepth[index] = layer;
      card.style.zIndex = layer;
    }
    const inactive = folded || ring*enter < .50;
    if (card.inert !== inactive) card.inert = inactive;
  }
}
function rotate(steps) {
  goal += steps*step;
  if (reducedMotion.matches) { turn = goal; layout(); announce(); return; }
  if (!frame) frame = requestAnimationFrame(move);
}
function announce() {
  const front = Math.round(-(turn + (reducedMotion.matches ? 0 : (scrollPosition-.38)*6.8))/step);
  status.textContent = topics[(front%topics.length+topics.length)%topics.length].name;
}
function move(now) {
  const dt = last ? Math.min(now-last,64) : 16;
  last = now;
  turn += (goal-turn)*(1-Math.exp(-dt/85));
  if (Math.abs(goal-turn)<.002 || orbit.hidden) {
    turn = goal; frame = last = 0; announce();
  } else frame = requestAnimationFrame(move);
  layout();
}
prev.onclick = () => rotate(1);
next.onclick = () => rotate(-1);
fold.onclick = () => {
  folded = !folded;
  orbit.classList.toggle('folded',folded);
  fold.setAttribute('aria-expanded',String(!folded));
  fold.textContent = folded ? '展开主题环' : '收起主题环';
  prev.disabled = next.disabled = folded;
  layout();
};
orbit.addEventListener('keydown', event => {
  if (folded || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  rotate(event.key === 'ArrowLeft' ? 1 : -1);
});
const sticky = document.querySelector('.particle-sticky');
let swipeStart = null;
sticky.addEventListener('touchstart', event => {
  if (orbit.hidden || folded || event.touches.length !== 1) { swipeStart = null; return; }
  swipeStart = {x:event.touches[0].clientX, y:event.touches[0].clientY};
},{passive:true});
sticky.addEventListener('touchcancel', () => { swipeStart = null; },{passive:true});
sticky.addEventListener('touchend', event => {
  if (!swipeStart) return;
  const dx = event.changedTouches[0].clientX - swipeStart.x;
  const dy = event.changedTouches[0].clientY - swipeStart.y;
  swipeStart = null;
  if (!orbit.hidden && !folded && Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.4) {
    suppressClickUntil = performance.now()+360;
    rotate(dx>0 ? 1 : -1);
  }
},{passive:true});
new ResizeObserver(([entry]) => {
  width = entry.contentRect.width; height = entry.contentRect.height;
  layout();
}).observe(sticky);
onStoryProgress(value => {
  scrollPosition = value;
  spread = ease((.76-value)/.12);
  orbit.hidden = value<=leafCue.contact || spread<.012;
  orbit.querySelector('.orbit-tools').style.visibility = value < leafCue.contact+.057 ? 'hidden' : '';
  sticky.classList.toggle('with-orbit',!orbit.hidden);
  if (!orbit.hidden) layout();
});
