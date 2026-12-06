import * as THREE from './vendor/three.module.min.js';

const grainsPerLeaf = 480;
const floorTilt = .175;
const responseCount = 6;

// Shared by the impact discs, scattered grains and the existing floor dust.
export const groundWave = `
  float waveRadius(float age, float size) {
    return (.30+size*6.4)*(1.-exp(-2.6*age));
  }
  float waveLight(float distanceToHit, float age, float size) {
    float r=waveRadius(age,size);
    float width=.015+.024*age;
    vec3 d=(vec3(distanceToHit)-r*vec3(1.,.70,.42))/width;
    return dot(exp(-d*d),vec3(1.,.58,.29));
  }`;

const leafUniforms = `
  attribute vec4 path, timing;
  uniform float uScroll, uHalfWidth;
  vec2 landing() { return vec2(path.z*uHalfWidth,path.w); }
  float sinceImpact() { return (uScroll-timing.x-timing.y)/timing.z; }
`;

const leafVertex = `
  ${leafUniforms}
  ${groundWave}
  attribute vec3 grain;
  attribute float phase;
  uniform float uTime, uIntro, uDpr;
  varying vec3 color;
  varying float opacity;
  void main() {
    if (phase < 0.) { gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; opacity=0.; color=vec3(0.); return; }
    float flight=clamp((uScroll-timing.x)/timing.y,0.,1.);
    float age=sinceImpact();
    float radius=timing.w;
    vec2 source=path.xy*mix(.74,1.,uIntro);
    source.x+=.035*sin(.75*uTime+source.y*1.9)*smoothstep(-1.3,1.,source.y);
    vec2 hit=landing();
    float breeze=sin(3.14159*flight);
    float drift=phase+flight*8.+.4*sin(.6*uTime+phase);
    float turn=mix(.5*sin(phase),2.93,flight)+breeze*sin(drift)*1.05;
    vec2 fan=position.xy;
    fan.x*=1.-.72*breeze*abs(sin(drift));
    vec2 blade=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*fan;
    float scale=radius*mix(.28,1.,smoothstep(0.,.76,flight));
    vec2 center=mix(source,hit+vec2(0.,radius*.95),smoothstep(0.,1.,flight));
    center+=breeze*vec2(.40*sin(drift),.12*cos(drift*1.25));
    vec2 p=center+scale*blade;
    p.y=max(p.y,hit.y);
    // Grains free themselves from the fan rim first; the petiole follows last.
    float delay=.012+.22*clamp(1.-position.y,0.,1.)+.06*grain.z;
    float burst=clamp((age-delay)/(.76-delay),0.,1.);
    float reach=waveRadius(burst,radius)*(.34+.88*grain.y);
    float angle=6.283185*grain.x;
    vec2 debris=hit+vec2(cos(angle),.175*sin(angle))*reach;
    debris.y+=sin(3.14159*burst)*(.025+.12*grain.z);
    p=mix(p,debris,smoothstep(0.,.27,burst));
    float showing=smoothstep(timing.x-.009,timing.x+.016,uScroll);
    opacity=showing*(1.-smoothstep(.46,1.,age))*(.52+.32*grain.z);
    color=mix(vec3(1.,.37,.008),vec3(1.,.84,.23),position.z);
    color=mix(color,vec3(1.,.83,.36),smoothstep(.42,1.,burst)*grain.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,.10,1.);
    gl_PointSize=(1.18+radius*4.0+.38*grain.z)*uDpr;
  }`;

const haloVertex = `
  ${leafUniforms}
  varying vec2 local;
  varying float age, size;
  void main() {
    age=sinceImpact();
    size=timing.w;
    local=position.xy*(.38+size*6.8);
    vec2 p=landing()+local*vec2(1.,.175);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,-1.,1.);
  }`;

const haloFragment = `
  ${groundWave}
  varying vec2 local;
  varying float age,size;
  void main() {
    if (age<=0. || age>=1.) discard;
    float d=length(local);
    float r=waveRadius(age,size);
    float rings=waveLight(d,age,size);
    float glow=exp(-abs(d-r)/(.050+.13*age));
    float flash=exp(-d*d/(.006+.025*age))*exp(-age*8.);
    float energy=smoothstep(0.,.055,age)*(1.-smoothstep(.34,1.,age));
    vec3 color=mix(vec3(1.,.48,.06),vec3(1.,.81,.29),smoothstep(.26,.90,age)*smoothstep(.35,1.,d/max(r,.001)));
    gl_FragColor=vec4(color,energy*(.94*rings+.29*glow+.85*flash));
  }`;

export function createFallingGinkgo(settings, leaves) {
  const count=leaves.length*grainsPerLeaf;
  const positions=new Float32Array(count*3);
  const grains=new Float32Array(count*3);
  const phases=new Float32Array(count);
  const paths=new Float32Array(count*4), timings=new Float32Array(count*4);
  const sitePaths=new Float32Array(leaves.length*4), siteTimings=new Float32Array(leaves.length*4);
  let state=3519;
  function random() {
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  }
  leaves.forEach((leaf,index)=>{
    const path=[leaf.x,leaf.y,leaf.landX,leaf.landY];
    const timing=[leaf.launch,leaf.duration,leaf.echo,leaf.radius];
    sitePaths.set(path,index*4);
    siteTimings.set(timing,index*4);
    for (let i=0;i<grainsPerLeaf;i++) {
      // Interleave leaves so both quality modes retain every landing site.
      const point=i*leaves.length+index;
      const choice=random();
      let angle=(random()-.5)*2.55;
      if (choice<.27) angle=Math.round(angle*8)/8;
      const edge=1.-.19*Math.exp(-Math.abs(angle)*10)+.035*Math.cos(angle*15);
      const r=edge*(choice>.86 ? 1 : Math.sqrt(random()));
      let x=Math.sin(angle)*r, y=Math.cos(angle)*r;
      if (choice<.08) { y=-random()*.56; x=.28*y*y; }
      positions.set([x,y,choice],point*3);
      grains.set([random(),random(),random()],point*3);
      paths.set(path,point*4); timings.set(timing,point*4); phases[point]=index === 0 ? -1 : leaf.phase;
    }
  });
  const geometry=new THREE.BufferGeometry();
  for (const [name,data,size] of [['position',positions,3],['grain',grains,3],['phase',phases,1],['path',paths,4],['timing',timings,4]]) {
    geometry.setAttribute(name,new THREE.BufferAttribute(data,size));
  }
  const points=new THREE.Points(geometry,new THREE.ShaderMaterial({
    ...settings,vertexShader:leafVertex,fragmentShader:`varying vec3 color; varying float opacity;
      void main(){vec2 p=gl_PointCoord*2.-1.;gl_FragColor=vec4(color,opacity*max(0.,1.-dot(p,p)));}`
  }));
  const discs=new THREE.InstancedBufferGeometry();
  discs.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  discs.setIndex([0,1,2,0,2,3]);
  discs.setAttribute('path',new THREE.InstancedBufferAttribute(sitePaths,4));
  discs.setAttribute('timing',new THREE.InstancedBufferAttribute(siteTimings,4));
  discs.instanceCount=leaves.length;
  const halos=new THREE.Mesh(discs,new THREE.ShaderMaterial({...settings,vertexShader:haloVertex,fragmentShader:haloFragment}));
  const group=new THREE.Group();
  for (const layer of [points,halos]) {
    layer.frustumCulled=false;
    layer.renderOrder=-1;
    group.add(layer);
  }

  const hits=Array.from({length:responseCount},()=>new THREE.Vector4());
  const candidates=leaves.map(leaf=>({leaf,age:0,strength:0}));
  function updateFloor(scroll) {
    for (const event of candidates) {
      const {launch,duration,echo,radius}=event.leaf;
      event.age=(scroll-launch-duration)/echo;
      event.strength=event.age>0 && event.age<1 ? radius*Math.sin(Math.PI*event.age) : 0;
    }
    candidates.sort((a,b)=>b.strength-a.strength);
    for (let i=0;i<hits.length;i++) {
      const {leaf,age,strength}=candidates[i];
      hits[i].set(leaf.landX,leaf.landY,strength>0 ? age : -1,leaf.radius);
    }
  }
  return {group, hits, updateFloor, setDetail(low) {
    geometry.setDrawRange(0,leaves.length*(low ? 300 : grainsPerLeaf));
  }};
}

export const dustResponse = `
  uniform vec4 uLeafHits[${responseCount}];
  uniform float uHalfWidth;
  ${groundWave}
  float contactLight(vec2 p) {
    float light=0.;
    for(int i=0;i<${responseCount};i++) {
      vec4 hit=uLeafHits[i];
      if(hit.z>0.) {
        vec2 offset=p-vec2(hit.x*uHalfWidth,hit.y);
        float d=length(offset*vec2(1.,${1/floorTilt}));
        light+=waveLight(d,hit.z,hit.w)*sin(3.14159*hit.z);
      }
    }
    return min(light,1.);
  }`;
