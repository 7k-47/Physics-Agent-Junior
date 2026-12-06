// Allocate each depth to a concentric Fibonacci sphere. Give parents their
// nearest available directions while preserving the size of each curriculum branch.
export function sphereLayout(root, childrenOf = node => node.children){
  const core={n:root,x:0,y:0,z:0,level:0,parent:null,dir:[0,0,1]};
  const points=[core];
  let parents=[core],level=0;
  const radii=[0,23,39,51,60];
  while(parents.some(p=>childrenOf(p.n).length)){
    level++;
    const count=parents.reduce((sum,p)=>sum+childrenOf(p.n).length,0);
    const dirs=Array.from({length:count},(_,i)=>{
      const y=1-2*(i+.5)/count,rad=Math.sqrt(1-y*y),angle=i*Math.PI*(3-Math.sqrt(5))+level*.62;
      return [rad*Math.cos(angle),y,rad*Math.sin(angle)];
    });
    const slots=parents.map(()=>[]);
    const assigned=new Set();
    const pairs=[];
    parents.forEach((p,k)=>{if(!childrenOf(p.n).length)return;dirs.forEach(([x,y,z],i)=>pairs.push([x*p.dir[0]+y*p.dir[1]+z*p.dir[2],k,i]));});
    pairs.sort((a,b)=>b[0]-a[0]);
    for(const [,k,i] of pairs){if(slots[k].length<childrenOf(parents[k].n).length&&!assigned.has(i)){slots[k].push(i);assigned.add(i);}}
    const ring=[];
    parents.forEach((p,k)=>childrenOf(p.n).forEach((n,j)=>{
      const dir=dirs[slots[k][j]],r=radii[level];
      const q={n,parent:p,level,dir,x:dir[0]*r,y:dir[1]*r,z:dir[2]*r};ring.push(q);points.push(q);
    }));
    parents=ring;
  }
  return points;
}

// Decorative dust shares the camera of the knowledge graph but has no hit targets.
export function nebulaDust(){
  const points=[],goldenAngle=Math.PI*(3-Math.sqrt(5));
  for(const [layer,count] of [210,650].entries()){
    for(let i=0;i<count;i++){
      const y=1-2*(i+.5)/count,ring=Math.sqrt(1-y*y);
      const theta=i*goldenAngle+layer;
      const variation=Math.sin(i*57.17+2.4);
      const radius=layer?.99+.012*variation:.68+.12*variation;
      points.push({x:radius*ring*Math.cos(theta),y:radius*y,z:radius*ring*Math.sin(theta),
        size:.65+.35*variation,outer:layer===1});
    }
  }
  return points;
}
