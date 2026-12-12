import {ginkgoFrame, decodeGinkgo, mapLeafDepartures} from './ginkgo.js?v=4897afc67b';

function rand(n) { const x = Math.sin(n * 127.1 + 17.3) * 43758.5453; return x - Math.floor(x); }
function put(array, i, x, y, z) { const n=i*3; array[n]=x; array[n+1]=y; array[n+2]=z; }
export function buildShapes(maxCount, density) {
  const {sample, pixels, width, height} = decodeGinkgo(density);
  const {leaves, departures, owners} = mapLeafDepartures({pixels, width, height});
  const treeTone = new Float32Array(maxCount);
  const ginkgoPoints=new Float32Array(maxCount*3), leaf=new Float32Array(maxCount*3), star=new Float32Array(maxCount*3);
  const phase=new Float32Array(maxCount), size=new Float32Array(maxCount), tint=new Float32Array(maxCount);
  const corners = Array.from({length:10}, (_, n) => {
    const radius = n%2 ? .84 : 2.05;
    const theta = Math.PI/2+n*Math.PI/5;
    return [radius*Math.cos(theta),radius*Math.sin(theta)];
  });
  for(let i=0;i<maxCount;i++) {
    const a=rand(i+1), b=rand(i+maxCount), c=rand(i+maxCount*2), d=rand(i+maxCount*3);
    sample(ginkgoPoints, treeTone, i, (i+a)/maxCount, b, c, d);
    // Fan surface, forked radiating veins, scalloped lip and slender petiole.
    let r=Math.sqrt(b), angle=(a-.5)*2.86;
    if (c<.27) {
      const branches=r<.46 ? 10 : 20;
      angle=Math.round(angle*branches)/branches + (d-.5)*.009;
    }
    if (c>.82) r=1-.014*d;
    const edge=1-.23*Math.exp(-Math.abs(angle)*8)+.026*Math.cos(angle*25);
    const span=r*edge;
    let x=2.02*span*Math.sin(angle), y=2.03*span*Math.cos(angle)-.75;
    let z=.22*span*Math.cos(angle*7)+.27*span*span;
    if (c<.055) {
      x=-.29*b*b+(d-.5)*(.022+.032*(1-b)); y=-.75-.91*b; z=.17*b;
    }
    put(leaf,i,x*.987-y*.16,y*.987+x*.16,z);
    // Ten triangular facets share a raised centre and five sharp outer tips.
    const side=Math.floor(a*10), left=corners[side], right=corners[(side+1)%10];
    const extent=c>.85 ? 1-.01*d : Math.sqrt(b);
    const across=c<.18 ? d*.022 : d;
    put(star,i,extent*(left[0]+(right[0]-left[0])*across),
        extent*(left[1]+(right[1]-left[1])*across),
        .56*(1-extent)+.17*extent*(side%2 ? across : 1-across));
    phase[i]=a;size[i]=.45+rand(i+9)*1.05;tint[i]=rand(i+11);
  }

  // Match particles in similar angular sectors. Sampling rank is shuffled so
  // lowering the draw range still covers the entire model.
  const order = Uint32Array.from({length:maxCount}, (_, i) => i);
  for (let i = maxCount - 1; i > 0; i--) {
    const j = Math.floor(rand(i + 4801) * (i + 1));
    const swap = order[i]; order[i] = order[j]; order[j] = swap;
  }
  function align(shape, companion) {
    const keys = new Float64Array(maxCount);
    for (let i = 0; i < maxCount; i++) {
      const x = shape[3*i], y = shape[3*i+1], z = shape[3*i+2];
      const sector = Math.floor((Math.atan2(y, x) + Math.PI) * 24 / Math.PI);
      keys[i] = sector * 16 + Math.hypot(x, y) + z * .08;
    }
    const sorted = Uint32Array.from({length:maxCount}, (_, i) => i);
    sorted.sort((a, b) => keys[a] - keys[b]);
    const aligned = new Float32Array(shape.length);
    const sourceCompanion = companion?.slice();
    for (let i = 0; i < maxCount; i++) {
      const index = sorted[order[i]];
      const source = index * 3;
      if (companion) companion[i] = sourceCompanion[index];
      put(aligned, i, shape[source], shape[source+1], shape[source+2]);
    }
    return aligned;
  }
  const position = align(ginkgoPoints, treeTone);
  const grainMotion = new Float32Array(maxCount*4);
  const pigment = new Float32Array(maxCount*4);
  for (let i = 0; i < maxCount; i++) {
    const col = Math.floor(position[3*i]/ginkgoFrame.pixelScale+width*ginkgoFrame.centerX);
    const row = Math.floor(height-ginkgoFrame.rootInset-(position[3*i+1]-ginkgoFrame.rootY)/ginkgoFrame.pixelScale);
    const offset = (row*width+col)*2;
    const landing = leaves[owners[row*width+col]];
    grainMotion.set([phase[i],size[i],landing.landX,landing.landY],4*i);
    pigment.set([tint[i], treeTone[i], departures[offset]/1000-.10, departures[offset+1]/255],4*i);
  }
  const attributes = {position, leaf:align(leaf), star:align(star), grainMotion, pigment};
  return {attributes, ginkgo: {pixels, width, height, departures, leaves}};
}
