import {leafCue} from './leaf-cue.js';
export const ginkgoFrame = {pixelScale: .0126, centerX: .49, rootInset: 5, rootY: -2.07};

// The PGM stores the approved ginkgo silhouette and its local luminance.
// Sampling by luminance preserves fine twigs even at the lower draw budgets.
export async function loadGinkgo() {
  const response = await fetch(new URL('./ginkgo-density.pgm', import.meta.url));
  if (!response.ok) throw new Error('无法加载银杏点阵');
  const bytes = new Uint8Array(await response.arrayBuffer());
  const header = /^P5\n(\d+) (\d+)\n255\n/.exec(new TextDecoder().decode(bytes.subarray(0, 40)));
  if (!header) throw new Error('银杏点阵格式错误');
  const width = Number(header[1]), height = Number(header[2]);
  const pixels = bytes.subarray(header[0].length);
  if (pixels.length !== width * height) throw new Error('银杏点阵尺寸错误');
  const cumulative = new Uint32Array(pixels.length);
  let total = 0;
  for (let i = 0; i < pixels.length; i++) {
    total += pixels[i];
    cumulative[i] = total;
  }
  function sample(points, tones, i, rank, jitterX, jitterY, depth) {
    let lo = 0, hi = pixels.length - 1;
    const target = rank * total;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cumulative[mid] <= target) lo = mid + 1;
      else hi = mid;
    }
    const x = (lo % width + jitterX - width*ginkgoFrame.centerX) * ginkgoFrame.pixelScale;
    const y = (height - ginkgoFrame.rootInset - Math.floor(lo / width) - jitterY) * ginkgoFrame.pixelScale + ginkgoFrame.rootY;
    // Gently fold the canopy in depth while keeping the approved front view.
    const relief = Math.sin(x*3.2+y*2.3)*.23 + Math.sin(x*2.4-y*4.)*.13;
    const crown = Math.max(0, Math.min(1, y+1.2));
    points[i*3] = x;
    points[i*3+1] = y;
    points[i*3+2] = crown*relief + (depth-.5)*(.08+.14*crown);
    tones[i] = pixels[lo] / 255;
  }
  return {sample, pixels, width, height};
}

// Associate each departing fan with a real patch of foliage in the source field.
// Both the textured branches and their point cloud use this map as the leaves shed.
export function mapLeafDepartures({pixels, width, height}) {
  const departures = new Uint8Array(pixels.length*2);
  const leaves = [];
  const owners = new Uint8Array(pixels.length);
  // Thin isolated branches have few neighbours; dense leaf clusters have many.
  const stride=width+1;
  const occupancy=new Uint32Array(stride*(height+1));
  for (let row=0;row<height;row++) {
    let sum=0;
    for (let col=0;col<width;col++) {
      if (pixels[row*width+col]>28) sum++;
      occupancy[(row+1)*stride+col+1]=occupancy[row*stride+col+1]+sum;
    }
  }
  let state = 5819;
  function random() {
    state = (Math.imul(state,1664525)+1013904223) >>> 0;
    return state / 4294967296;
  }
  const {pixelScale,centerX,rootInset,rootY} = ginkgoFrame;
  for (let attempt = 0; leaves.length < 48 && attempt < 60000; attempt++) {
    const index = Math.floor(random()*pixels.length);
    if (pixels[index] < 90) continue;
    const col = index%width, row = Math.floor(index/width);
    const x = (col-width*centerX)*pixelScale;
    const y = (height-rootInset-row)*pixelScale+rootY;
    if (y < -.55 || (Math.abs(x)<.38 && y<.9)) continue;
    if (!leaves.length && (x<.65 || x>1.75 || y<.35)) continue;
    if (leaves.some(leaf=>Math.hypot(leaf.x-x,leaf.y-y)<.22)) continue;
    const i = leaves.length;
    const hero = i===0;
    const launch = hero ? leafCue.release : (i%6===1 ? -.082+random()*.05 : .006+random()*.137);
    const duration = hero ? leafCue.contact-leafCue.release : .072+random()*.041;
    const side = x >= 0 ? 1 : -1;
    const landX = hero ? leafCue.landX : side*(.09+.82*random());
    const landY = hero ? leafCue.landY : -2.12+(random()-.50)*.73;
    const radius = hero ? .65 : .045+.133*random();
    const echo = hero ? .096 : .047+.031*random();
    leaves.push({x,y,landX,landY,launch,duration,echo,radius,phase:random()*6.28});
    const reach = 17+Math.floor(random()*10);
    for (let py=Math.max(0,row-reach); py<=Math.min(height-1,row+reach); py++) {
      for (let px=Math.max(0,col-reach); px<=Math.min(width-1,col+reach); px++) {
        const at=py*width+px;
        if (!pixels[at]) continue;
        const distance = Math.hypot(px-col,py-row)/reach;
        const left=Math.max(0,px-9), right=Math.min(width,px+10);
        const top=Math.max(0,py-9), bottom=Math.min(height,py+10);
        const mass=occupancy[bottom*stride+right]-occupancy[bottom*stride+left]
                  -occupancy[top*stride+right]+occupancy[top*stride+left];
        const density=Math.min(1,Math.max(0,(mass/((right-left)*(bottom-top))-.09)/.37));
        const weight = Math.round((70+170*density)*Math.min(1,Math.max(0,(1-distance)*3.5)));
        if (weight <= departures[2*at+1]) continue;
        owners[at]=i;
        departures[2*at] = Math.round((launch+.10)*1000);
        departures[2*at+1] = weight;
      }
    }
  }
  return {leaves, departures, owners};
}
