import {leafCue,worldHalfHeight} from './leaf-cue.js';
import * as THREE from './vendor/three.module.min.js';
import {ginkgoFrame} from './ginkgo.js?v=4897afc67b';
import {addAmbientParticles} from './ambient-particles.js?v=87f767b252';
import {onStoryProgress, reducedMotion} from './story-progress.js';

const canvas = document.querySelector('#particle-canvas');
const pause = document.querySelector('#motion-toggle');
const qualityButton = document.querySelector('#quality-toggle');
const warning = document.querySelector('#particle-warning');
const title = document.querySelector('#stage-title');
const description = document.querySelector('#stage-description');
const number = document.querySelector('#stage-number');
const copy = document.querySelector('.story-copy');
const finale = document.querySelector('.lab-finale');
const sticky = document.querySelector('.particle-sticky');
const stages = [
  ['好奇 · 从这里生长', '每一个发现，都始于对世界的一次追问。'],
  ['银杏叶 · 九个物理主题', '旋转主题环，选择想探索的问题。'],
  ['五角星 · 物理实验室', '选择模块，开始探索。']
];
const treeExit = Number(sticky.parentElement.dataset.treeExit);
let tier, budgets;
let progress = 0, stage = -1, visible = true, lost = false;
let paused = pause.getAttribute('aria-pressed') === 'true';
let renderer, geometry, request = 0, last = 0, elapsed = 0, samples = 0, frameTotal = 0;
const scene = new THREE.Scene();
let atmosphere, treeVeins, treePoints, skyMaterial;
const specimen = new THREE.Group();
scene.add(specimen);
// The opening scenery has a shorter lifetime than the main particle shape.
const scenery = new THREE.Group();
specimen.add(scenery);
const camera = new THREE.OrthographicCamera(-4,4,3,-3,.1,100);
camera.position.z = 12;
const pointer = new THREE.Vector2(20,20);
const uniforms = {
  uScenery:{value:1}, uTreeOpacity:{value:1}, uTree:{value:false}, uTwig:{value:new THREE.Vector2()}, uContactHeight:{value:0},
  uTime:{value:0}, uPair:{value:0}, uBlend:{value:0}, uIntro:{value:1},
  uScroll:{value:0}, uHalfWidth:{value:4}, uDpr:{value:1}, uGain:{value:1}, uPointer:{value:pointer.clone()}, uBurst:{value:0}
};

function storyShape(at) {
  if (at < .40) return THREE.MathUtils.clamp((at-.195)/.205,0,1);
  return 1+THREE.MathUtils.clamp((at-.64)/.225,0,1);
}
function setShape() {
  uniforms.uScroll.value = reducedMotion.matches ? 0 : progress;
  const traveling = storyShape(progress);
  const position = reducedMotion.matches ? Math.round(traveling) : traveling;
  uniforms.uPair.value = Math.min(1, Math.floor(position));
  uniforms.uBlend.value = position - uniforms.uPair.value;
  uniforms.uTreeOpacity.value = 1 - THREE.MathUtils.smoothstep(progress,0,treeExit);
  if (treeVeins) treeVeins.visible = treePoints.visible = progress < treeExit;
  uniforms.uScenery.value = 1 - THREE.MathUtils.smoothstep(progress,leafCue.contact,leafCue.open);
  if (skyMaterial) skyMaterial.opacity = .65*uniforms.uScenery.value;
  scenery.visible = uniforms.uScenery.value > 0;
  atmosphere?.setStage(position);
}
function frameSpecimen() {
  const reveal = THREE.MathUtils.smoothstep(progress,.76,.93);
  const portrait = camera.right / camera.top < .84;
  specimen.position.set(0,camera.top*(portrait ? .37 : .26)*reveal,0);
  specimen.scale.setScalar(1-(portrait ? .22 : .26)*reveal);
}
onStoryProgress(value => {
  if (document.documentElement.classList.contains('no-webgl')) return;
  progress = value;
  copy.style.opacity = 1 - THREE.MathUtils.smoothstep(value,.025,.117);
  const index = Math.round(storyShape(value));
  if (index !== stage) {
    stage = index;
    number.textContent = String(index+1).padStart(2,'0');
    [title.textContent,description.textContent] = stages[index];
  }
  const reveal = THREE.MathUtils.smoothstep(value,.80,.93);
  finale.style.setProperty('--reveal',reveal);
  finale.classList.toggle('is-visible',reveal > 0);
  finale.inert = reveal < .75;
  sticky.classList.toggle('in-finale',reveal > .03);
  setShape();
  frameSpecimen();
  if ((reducedMotion.matches || paused) && geometry && !lost && !document.hidden && visible)
    renderer.render(scene,camera);
});

const vertexShader = `
attribute vec3 leaf, star;
attribute vec4 grainMotion;
attribute vec4 pigment;
uniform float uTime, uPair, uBlend, uIntro, uDpr, uBurst, uGain, uScroll, uHalfWidth;
uniform vec2 uPointer, uTwig;
uniform float uContactHeight;
uniform bool uTree;
uniform float uTreeOpacity;
varying vec3 light;
varying float intensity;
void main() {
  float phase = grainMotion.x, size = grainMotion.y, tint = pigment.x;
  float shed = smoothstep(pigment.z,pigment.z+.024,uScroll)*step(tint+.0001,pigment.w);
  float fall=smoothstep(${leafCue.release},${leafCue.contact},uScroll);
  float lift=uPair>.5 ? 1. : smoothstep(${leafCue.contact},${leafCue.open},uScroll);
  float t = uPair < .5 ? 0. : uBlend;
  float starStage = step(.5,t);
  float morphScale = mix(.018,1.,smoothstep(0.,1.,abs(2.*t-1.)));
  float scale=mix(mix(.042,.32,fall),1.,lift);
  float sway=sin(3.14159*fall);
  vec2 hit=vec2(uHalfWidth*${leafCue.landX},${leafCue.landY}+uContactHeight*.32);
  vec2 center=mix(mix(uTwig,hit,fall)+sway*vec2(.36*sin(fall*8.),.12),vec2(0.),lift);
  float turn=(${leafCue.tilt}*fall+.65*sway*sin(fall*8.+.3*sin(uTime)))*(1.-lift);
  vec3 p=mix(leaf,star,starStage)*morphScale;
  p.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xy*scale+center;
  p.z*=scale;
  float yaw=.095*sin(.44*uTime)*lift;
  p.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p.xz;
  if (uTree) {
    p=position;
    p.x+=.035*sin(.75*uTime+p.y*1.9+p.z*.75)*smoothstep(-1.3,1.,p.y);
  }
  p*=mix(.74,1.,uIntro);
  vec2 delta=p.xy-uPointer;
  p.xy+=delta*exp(-dot(delta,delta)*2.)*(.15+uBurst)*(uTree ? 1. : lift);
  float depth = smoothstep(-1.4,1.3,p.z);
  float gold=pigment.y;
  vec3 amber=vec3(.84,.29,.018), honey=vec3(1.,.73,.20);
  vec3 bark=mix(amber,honey,gold);
  float vein=.5+.5*sin(leaf.x*6.-leaf.y*2.3+leaf.z*14.);
  vec3 blade=mix(amber,honey,.22+.48*vein+.30*tint);
  float sector=floor(mod(atan(star.y,star.x)-1.5707963,6.283185)/.62831853);
  float facet=.25+.5*mod(sector,2.)+.25*tint;
  vec3 metal=mix(vec3(.77,.25,.012),vec3(1.,.81,.34),facet);
  light=uTree ? bark : mix(blade,metal,starStage);
  float spark=smoothstep(.965,.999,tint)*(.5+.5*sin(uTime*1.5+phase*28.));
  float glint=.5+.5*cos(p.x*3.+p.y*2.-uTime*.85);
  intensity=(.49+.29*depth+.17*glint+.34*spark)*uGain;
  if (uTree) intensity *= (.62+.53*gold)*(1.-shed)*uTreeOpacity;
  else {
    float coverage=mix(.012,1.,scale*scale*morphScale*morphScale);
    intensity *= .77*smoothstep(${leafCue.release}-.015,${leafCue.release}+.008,uScroll+lift)
               *(1.-smoothstep(coverage,coverage+.015,phase));
  }
  gl_PointSize=max(1.2,(1.27+size*.65+depth*.34+spark*.95)*uDpr);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
}`;
const fragmentShader = `
varying vec3 light;
varying float intensity;
void main() {
  vec2 xy = gl_PointCoord*2.-1.;
  float r2 = dot(xy,xy);
  float halo = max(0.,1.-r2);
  float core = halo*halo*halo;
  gl_FragColor = vec4(light, min(1.,(.36*halo+.64*core)*intensity));
}`;
function rand(n) { const x = Math.sin(n * 127.1 + 17.3) * 43758.5453; return x - Math.floor(x); }
function put(array, i, x, y, z) { const n=i*3; array[n]=x; array[n+1]=y; array[n+2]=z; }
function makeAtmosphere(){
  // 独立星场和地面光环，随主体形态保持稳定。
  const stars=new Float32Array(1400*3), colors=new Float32Array(1400*3);
  for(let i=0;i<1400;i++){const x=(rand(i+211)-.5)*18,y=(rand(i+522)-.5)*10;put(stars,i,x,y,-2);const k=i*3;colors[k]=.82;colors[k+1]=.43+rand(i+19)*.36;colors[k+2]=.15;}
  const starGeo=new THREE.BufferGeometry();starGeo.setAttribute('position',new THREE.BufferAttribute(stars,3));starGeo.setAttribute('color',new THREE.BufferAttribute(colors,3));
  const starMaterial = new THREE.PointsMaterial({size:.018,vertexColors:true,transparent:true,opacity:.65,depthWrite:false,blending:THREE.AdditiveBlending});
  scenery.add(new THREE.Points(starGeo,starMaterial));
  const vertices = [], ringColors = [];
  for (let ring = 0; ring < 8; ring++) {
    const radius = .55 + ring * .53;
    for (let step = 0; step < 160; step++) {
      for (let end = step; end <= step + 1; end++) {
        const angle = end * Math.PI / 80;
        vertices.push(Math.cos(angle)*radius, -2.12+Math.sin(angle)*radius*.22, -1.5);
        ringColors.push(.62-ring*.035,.36-ring*.021,.055);
      }
    }
  }
  const rings = new THREE.BufferGeometry();
  rings.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  rings.setAttribute('color',new THREE.Float32BufferAttribute(ringColors,3));
  const ringMaterial = new THREE.ShaderMaterial({
    uniforms, vertexColors:true, transparent:true, depthWrite:false,
    blending:THREE.AdditiveBlending,
    vertexShader:`varying vec3 ringTint; varying vec2 floorXY;
      void main() { ringTint=color; floorXY=vec2(position.x,(position.y+2.12)/.22);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform float uTime,uScenery; varying vec3 ringTint; varying vec2 floorXY;
      void main() {
        float pulse=.5+.5*cos(4.3*length(floorXY)-uTime*1.7+.35*floorXY.x);
        vec3 tint=mix(ringTint,vec3(.83,.50,.09),pulse*pulse);
        gl_FragColor=vec4(tint,(.16+.28*pulse*pulse)*uScenery);
      }`
  });
  scenery.add(new THREE.LineSegments(rings,ringMaterial));
  return starMaterial;
}

// A luminous foundation from the same sampling field keeps slender branches
// continuous when the adaptive renderer reduces the number of visible grains.
function makeTreeVeins({pixels, width, height, departures}) {
  const rgba = new Uint8Array(pixels.length*4);
  for (let i = 0; i < pixels.length; i++) {
    rgba[4*i] = pixels[i];
    rgba[4*i+1] = departures[2*i];
    rgba[4*i+2] = departures[2*i+1];
    rgba[4*i+3] = 255;
  }
  const texture = new THREE.DataTexture(rgba,width,height);
  texture.flipY = true;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const {pixelScale: scale, centerX, rootInset, rootY} = ginkgoFrame;
  const mesh = new THREE.PlaneGeometry(width*scale,height*scale,96,80);
  mesh.translate(width*(.5-centerX)*scale,(height*.5-rootInset)*scale+rootY,0.);
  const material = new THREE.ShaderMaterial({
    uniforms:{...uniforms, uDensity:{value:texture}}, transparent:true,
    depthTest:false, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader: `varying vec2 field;
      uniform float uTime, uIntro, uBurst; uniform vec2 uPointer;
      void main() {
        field=uv;
        vec3 p=position;
        float relief=(sin(p.x*3.2+p.y*2.3)*.23+sin(p.x*2.4-p.y*4.)*.13)*clamp(p.y+1.2,0.,1.);
        p.x += .035*sin(.75*uTime+p.y*1.9+relief*.75)*smoothstep(-1.3,1.,p.y);
        p *= mix(.74,1.,uIntro);
        vec2 delta=p.xy-uPointer;
        p.xy+=delta*exp(-dot(delta,delta)*2.)*(.15+uBurst);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `varying vec2 field; uniform sampler2D uDensity;
      uniform float uTreeOpacity,uScroll;
      void main() {
        vec3 foliage=texture2D(uDensity,field).rgb;
        float launch=foliage.g*.255-.10;
        float lum=foliage.r*(1.-foliage.b*smoothstep(launch,launch+.024,uScroll));
        vec3 gold=mix(vec3(.56,.19,.015),vec3(1.,.78,.26),lum);
        gl_FragColor=vec4(gold,lum*.88*uTreeOpacity);
      }`
  });
  treeVeins = new THREE.Mesh(mesh,material);
  treeVeins.renderOrder = -1;
  treeVeins.visible = treePoints.visible;
  specimen.add(treeVeins);
}
// A single local halo behind the points. No full-screen bloom buffers.
function makeAura() {
  const material = new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, depthTest:false, blending:THREE.AdditiveBlending,
    vertexShader: `varying vec2 field;
      void main() { field=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 field; uniform float uScenery;
      void main() {
        vec2 d=(field-vec2(0.,.8))*vec2(.60,1.);
        vec3 glow=vec3(.30,.12,.012)*exp(-dot(d,d)*2.4);
        gl_FragColor=vec4(glow,.24*uScenery);
      }`
  });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(7.8,5.3),material);
  aura.position.z = -1.8;
  aura.renderOrder = -1;
  scenery.add(aura);
}
export async function init(shapes, drawBudgets) {
  budgets = drawBudgets;
  try {
    const options = {alpha:true, antialias:false, powerPreference:'high-performance'};
    const context = canvas.getContext('webgl2',options) || canvas.getContext('webgl',options);
    if (!context) return showFallback();
    renderer = new THREE.WebGLRenderer({canvas, context, ...options});
    const count = budgets.at(-1);
    tier = budgets.length - 1;
    const model = new THREE.BufferGeometry();
    for (const [name, array] of Object.entries(shapes.attributes)) {
      model.setAttribute(name,new THREE.BufferAttribute(array,array.length / count));
    }
    const material = new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending});
    const branch = shapes.ginkgo.leaves[0];
    uniforms.uTwig.value.set(branch.x,branch.y);
    const blade = shapes.attributes.leaf;
    let bottom = 0;
    for (let i=0;i<blade.length;i+=3) {
      bottom=Math.min(bottom,Math.sin(leafCue.tilt)*blade[i]+Math.cos(leafCue.tilt)*blade[i+1]);
    }
    uniforms.uContactHeight.value = -bottom;
    const treeMaterial = new THREE.ShaderMaterial({uniforms:{...uniforms,uTree:{value:true}},vertexShader,fragmentShader,
      transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending});
    treePoints=new THREE.Points(model,treeMaterial);
    treePoints.frustumCulled=false;
    treePoints.visible=progress<treeExit;
    specimen.add(treePoints);
    const points = new THREE.Points(model,material);
    points.frustumCulled = false;
    specimen.add(points);
    makeTreeVeins(shapes.ginkgo);
    makeAura();
    skyMaterial = makeAtmosphere();
    atmosphere = addAmbientParticles(scenery,uniforms,shapes.ginkgo.leaves);
    // Compile behind the opaque seed. Until the first draw, resize and scroll
    // handlers must not start rendering a partially initialized scene.
    await renderer.compileAsync(scene,camera);
    if (lost || document.documentElement.classList.contains('no-webgl')) {
      renderer.dispose();
      return;
    }
    geometry = model;
    setShape();
    setTier(tier);
    await new Promise(requestAnimationFrame);
    if (lost || document.documentElement.classList.contains('no-webgl')) {
      renderer.dispose();
      return;
    }
    paused = pause.getAttribute('aria-pressed') === 'true';
    document.documentElement.classList.add('cover-ready');
    sync();
  } catch {
    showFallback();
  }
}
function showFallback() {
  lost = true;
  document.documentElement.classList.remove('cover-ready');
  cancelAnimationFrame(request);
  document.documentElement.classList.add('no-webgl');
  warning.textContent = '当前使用静态示意，仍可浏览主题和打开实验。';
  warning.hidden = false;
  qualityButton.disabled = true;
  pause.disabled = !document.documentElement.classList.contains('playing-opening');
}
function sizeCanvas() {
  if (!geometry || lost) return;
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const aspect = width/Math.max(height,1);
  const view = worldHalfHeight(aspect);
  Object.assign(camera,{left:-view*aspect,right:view*aspect,top:view,bottom:-view});
  camera.updateProjectionMatrix();
  uniforms.uHalfWidth.value = camera.right;
  frameSpecimen();
  const dpr = Math.min(devicePixelRatio || 1, tier === 0 ? 1 : 1.5, Math.sqrt(2300000/(width*height)));
  renderer.setDrawingBufferSize(width,height,dpr);
  uniforms.uDpr.value = dpr;
  if (visible && !document.hidden) renderer.render(scene,camera);
}
function setTier(next) {
  tier = next;
  geometry.setDrawRange(0,budgets[tier]);
  atmosphere.setDetail(tier === 0);
  // Fewer overlapping points on the low tier need more light per grain.
  uniforms.uGain.value = Math.min(1.85,Math.sqrt(budgets.at(-1)/budgets[tier]));
  qualityButton.setAttribute('aria-pressed',String(!tier));
  qualityButton.textContent = tier ? '性能优先' : '恢复画质';
  sizeCanvas();
}
function animate(now) {
  request = 0;
  const dt = last ? Math.min(180,now-last) : 16;
  last = now;
  elapsed += dt/1000;
  uniforms.uTime.value = elapsed;
  uniforms.uIntro.value = THREE.MathUtils.smoothstep(elapsed,0,1.1);
  uniforms.uPointer.value.lerp(pointer,1-Math.exp(-dt/140));
  uniforms.uBurst.value *= Math.exp(-dt/310);
  renderer.render(scene,camera);
  frameTotal += dt;
  if (++samples >= 75) {
    if (tier && frameTotal/samples > 24) setTier(tier-1);
    frameTotal = samples = 0;
  }
  request = requestAnimationFrame(animate);
}
function sync() {
  cancelAnimationFrame(request);
  request = last = samples = frameTotal = 0;
  if (lost || !geometry || !visible || document.hidden || document.querySelector('dialog[open]')) return;
  if (reducedMotion.matches || paused) {
    uniforms.uIntro.value = 1;
    renderer.render(scene,camera);
  } else request = requestAnimationFrame(animate);
}
pause.addEventListener('click', () => {
  if (!document.documentElement.classList.contains('cover-ready')) return;
  paused = !paused;
  pause.textContent = paused ? '继续动效' : '暂停动效';
  pause.setAttribute('aria-pressed',String(paused));
  if (!paused) setShape();
  sync();
});
qualityButton.addEventListener('click', () => { if (geometry) setTier(tier ? 0 : budgets.length-1); });
function pointAt(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.set((((event.clientX-rect.left)/rect.width*2-1)*camera.right-specimen.position.x)/specimen.scale.x,
    ((1-(event.clientY-rect.top)/rect.height*2)*camera.top-specimen.position.y)/specimen.scale.y);
}
canvas.addEventListener('pointermove',pointAt,{passive:true});
canvas.addEventListener('pointerdown',event => { pointAt(event); uniforms.uBurst.value = 1; });
canvas.addEventListener('webglcontextlost',event => { event.preventDefault(); showFallback(); });
new ResizeObserver(sizeCanvas).observe(canvas);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
const dialogObserver = new MutationObserver(sync);
document.querySelectorAll('dialog').forEach(dialog => dialogObserver.observe(dialog,{attributes:true,attributeFilter:['open']}));
document.addEventListener('visibilitychange',sync);
reducedMotion.addEventListener('change', () => { setShape(); sync(); });
