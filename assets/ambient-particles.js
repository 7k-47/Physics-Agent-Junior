// Decorative layers share the cover's clock, pixel ratio and quality controls.
import {createFallingGinkgo, dustResponse} from './ginkgo-fall.js';
import * as THREE from './vendor/three.module.min.js';

function samples(count, seed) {
  const data = new Float32Array(count * 3);
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed / 4294967296;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data, 3));
  return geometry;
}

const skyVertex = `
uniform float uTime, uDpr, uPair, uBlend, uScroll;
varying float glint, family, autumn, beacon;
varying vec2 axis;
void main() {
  float depth = position.z;
  float angle = 6.283185 * position.x;
  vec2 base = position.xy * 2. - 1.;
  vec2 p = base + (.005 + .025*depth)*vec2(sin(.17*uTime+angle), cos(.12*uTime+position.y*15.));
  autumn = 1.-smoothstep(.18,.94,uPair+uBlend);
  float golden = step(.24,fract(depth*12.7));
  vec2 drifting = vec2(p.x + .025*sin(angle+.23*uTime),
                        1.1-2.2*fract(position.y + uTime*(.003+.007*depth)+uScroll*.80));
  p = mix(p,drifting,autumn*golden);
  beacon = (1.-golden)*smoothstep(.57,.94,depth)*autumn;
  gl_Position = vec4(p, .98, 1.);
  axis = normalize(vec2(base.x,-base.y)+vec2(.001));
  family = fract(depth*12.7);
  float twinkle = .5+.5*sin(.75*uTime + position.x*80.);
  glint = (.35+.6*depth)*(.72+.28*twinkle);
  gl_PointSize = (1.35 + 4.8*depth*depth+beacon*16.)*uDpr;
}`;

const skyFragment = `
uniform float uScenery;
varying float glint, family, autumn, beacon;
varying vec2 axis;
void main() {
  vec2 xy = gl_PointCoord*2.-1.;
  vec2 uv = vec2(dot(xy,axis), dot(xy,vec2(-axis.y,axis.x)));
  float core = exp(-dot(uv*vec2(2.5,3.8),uv*vec2(2.5,3.8)));
  vec2 fringe = (uv-vec2(.30,0.))*vec2(2.,3.2);
  float tail = exp(-dot(fringe,fringe));
  vec3 color = mix(vec3(.95,.49,.06),vec3(1.,.83,.35),family)*core
             + vec3(.85,.30,.02)*tail*.62;
  vec3 dust = vec3(1.,.62,.13)*(1.35*core+.48*tail);
  float r2 = dot(xy,xy);
  vec3 warmHalo = vec3(.95,.54,.12)*(.38*exp(-5.*r2)+.95*exp(-62.*r2));
  warmHalo += vec3(1.,.9,.59)*exp(-220.*r2);
  color = mix(color, family >= .24 ? dust : mix(color,warmHalo,beacon),autumn);
  gl_FragColor = vec4(color,uScenery*glint*(1.-smoothstep(.58,1.,length(xy))));
}`;

// Evaluate the same surface for the glow ribbons and the dust along their crests.
const surface = `
float crestLight(float ring, float angle) {
  float pulse = .5+.5*cos(ring*1.35-uTime*.83);
  float glimmer = .5+.5*cos(angle*3.+ring*1.7-uTime*.42);
  return .55*pulse+.45*glimmer;
}
vec3 surfacePoint(float ring, float angle, float across) {
  float radius = .65 + ring*.78 + across;
  float wave = sin(3.*angle + ring*1.15 - uTime*.32)*.065
             + sin(6.*angle - ring*.6 + uTime*.22)*.028;
  radius += wave;
  return vec3(radius*cos(angle),-2.13 + radius*sin(angle)*.175 + wave*.38,-2.);
}`;

const dustVertex = `
uniform float uTime, uDpr;
varying vec3 hue;
varying float strength;
${surface}
${dustResponse}
void main() {
  float ring = floor(position.z*12.);
  float angle = position.x*6.283185 + uTime*(.007+.009*position.y);
  float scatter = (position.y-.5)*(.08+fract(position.z*12.)*.32);
  vec3 p = surfacePoint(ring,angle,scatter);
  float crest = crestLight(ring,angle);
  strength = (.22+.55*crest*crest)*(.5+.5*position.y);
  hue = mix(vec3(.70,.32,.036),vec3(1.,.69,.18),crest*position.y);
  float lit = contactLight(p.xy);
  hue = mix(hue,vec3(1.,.88,.43),lit);
  strength += lit*.90;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize = (1.2+position.y*1.45)*uDpr;
}`;

function glowRibbons() {
  const vertices = [];
  const indices = [];
  for (let ring = 0; ring < 12; ring++) {
    for (let step = 0; step <= 192; step++) {
      const index = vertices.length / 3;
      const angle = step * Math.PI / 96;
      vertices.push(ring, angle, -1, ring, angle, 1);
      if (step < 192) indices.push(index,index+1,index+2,index+2,index+1,index+3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  return geometry;
}

export function addAmbientParticles(scenery, uniforms, foliage) {
  const settings = {uniforms, transparent:true, depthTest:false, depthWrite:false, blending:THREE.AdditiveBlending};
  const leaves = createFallingGinkgo(settings,foliage);
  uniforms.uLeafHits = {value:leaves.hits};
  const stars = new THREE.Points(samples(1050, 41),new THREE.ShaderMaterial({
    ...settings, vertexShader:skyVertex, fragmentShader:skyFragment
  }));
  const dust = new THREE.Points(samples(8500, 73),new THREE.ShaderMaterial({
    ...settings,vertexShader:dustVertex,
    fragmentShader:`uniform float uScenery; varying vec3 hue; varying float strength;
      void main(){vec2 p=gl_PointCoord*2.-1.;gl_FragColor=vec4(hue,uScenery*strength*max(0.,1.-dot(p,p)));}`
  }));
  const ripples = new THREE.Mesh(glowRibbons(),new THREE.ShaderMaterial({
    ...settings,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:`uniform float uTime; varying float across, glow;
      ${surface}
      void main() {
        across=position.z;
        glow=crestLight(position.x,position.y);
        vec3 p=surfacePoint(position.x,position.y,across*(.07+.007*position.x));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float uScenery; varying float across,glow;
      void main(){
        float d=abs(across);
        float soft=1.-smoothstep(0.,1.,d);
        float edge=1.-smoothstep(.01,.22,d);
        vec3 tint=mix(vec3(.42,.18,.025),vec3(.82,.49,.11),glow);
        gl_FragColor=vec4(tint,uScenery*(.12*soft+.36*edge)*(.32+.68*glow));
      }`
  }));
  for (const layer of [stars,dust,ripples]) {
    layer.frustumCulled = false;
    layer.renderOrder = -2;
  }
  scenery.add(stars,dust,ripples,leaves.group);
  return {
    setDetail(low) {
      leaves.setDetail(low);
      stars.geometry.setDrawRange(0,low ? 540 : 1050);
      dust.geometry.setDrawRange(0,low ? 3500 : 8500);
    },
    setStage(position) {
      const visible = position < .94;
      if (visible) leaves.updateFloor(uniforms.uScroll.value);
      else if (leaves.group.visible) leaves.hits.forEach(hit => { hit.z = -1; });
      leaves.group.visible = visible;
    }
  };
}
