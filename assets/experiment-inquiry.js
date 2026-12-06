// Keep the quantitative source and the controlled conditions with each series.
const observationModels = {
  m1: ['s', p => [Math.sqrt(2*p.s/APP.byId.m1.accel(p)), p.s]],
  m2: ['m', p => [p.m,9.8*p.m]], m4: ['N', p => [p.N,p.N*p.mu]],
  m5: ['L1', p => [p.L1,p.L2]], m6: ['h', p => [p.h,98*p.rho*p.h]],
  m7: ['V', p => [p.V,0.0098*p.rho*p.V]],
  t1: ['', (p,t) => {const x=t%APP.byId.t1.xMax(p);return [x,APP.byId.t1.tempAt(x,p)];}],
  t2: ['', (p,t) => {const x=t%12;return [x,APP.byId.t2.tempAt(x,p)];}],
  o1: ['ang',p=>[p.ang,p.ang]], o2: ['d',p=>[p.d,p.d]],
  o3: ['u',p=>[p.u,APP.byId.o3.info(p).v]],
  s1: ['freq',p=>[p.freq,1/p.freq],'频率 / Hz','周期 / s'],
  s2: ['amp',p=>[p.amp,3*p.amp]],
  e1: ['U',p=>[p.U,p.U/p.R]], e2: ['R',p=>[p.R,p.U/p.R]],
  e3: ['U',p=>[p.U,p.U*APP.byId.e3.calcI(p)]], e4: ['I',p=>[p.I,p.I*p.I*p.R*p.time]],
  g1: ['I',p=>[p.I,p.I*p.turns]],g2:['speed',p=>[p.speed,Math.abs(p.speed)]]
};
function sampleValue(value, noisy){
  return noisy ? value*(1+(Math.random()*2-1)*0.01) : value;
}
function recordSingleReading(){
  const e=APP.current,p=APP.params,[variable,measure,xUnit,yUnit]=observationModels[e.id];
  const [x,y]=measure(p,APP.t);
  if(!Number.isFinite(y)){toast("当前没有有限像距，请改变物距后再记录。");return;}
  if(e.id==="m5" && Math.abs(p.F1*p.L1-p.F2*p.L2)>=0.05){toast("调节两侧力臂，使杠杆平衡后再记录。");return;}
  const noisy=$("#sampleNoise").checked;
  const controls=e.params.filter(item=>item.key!==variable && !(e.id==="m5"&&item.key==="L2"));
  const summary=controls.map(item=>item.label+"="+paramText(item,p[item.key])).join("，");
  const condition=JSON.stringify([e.id,controls.map(item=>p[item.key]),noisy]);
  const index=APP.recorded.findIndex(r=>r.kind==="reading"&&r.condition===condition);
  const c=e.chart(p);
  const series=index<0?{kind:"reading",exp:e.id,expName:e.name,cat:e.cat,condition,
    xLabel:xUnit||c.xLabel,yLabel:yUnit||c.yLabel,points:[],
    summary:[summary,noisy?"模拟波动 ±1%":"理想模拟读数"].filter(Boolean).join(" · ")}:APP.recorded[index];
  if(series.points.length>=600){toast("本组已记录 600 次，可先导出并删除该记录。");return;}
  if(index>=0)APP.recorded.splice(index,1);
  const point={x:Number(x.toPrecision(6)),y:Number(sampleValue(y,noisy).toPrecision(6))};
  series.points.push(point);series.time=Date.now();APP.recorded.unshift(series);
  APP.recorded.length=Math.min(APP.recorded.length,40);
  saveRecorded();renderRecordList();
  $("#sampleStatus").textContent="第 "+series.points.length+" 次 · "+series.xLabel+" = "+point.x+"，"+series.yLabel+" = "+point.y;
}
function setting(key){
  try{return JSON.parse(localStorage.getItem("physics-ui:"+key));}catch{return null;}
}
function remember(key,value){try{localStorage.setItem("physics-ui:"+key,JSON.stringify(value));}catch{}}
function saveLabParams(e){remember("lab:"+e.id,APP.params);}
function forgetLabParams(e){remember("lab:"+e.id,null);}
function restoreLabParams(e){
  const saved=setting("lab:"+e.id)||{};
  for(const param of e.params){
    const v=saved[param.key];
    if(Number.isFinite(v)&&v>=param.min&&v<=param.max)APP.params[param.key]=v;
  }
}

// Paste starts at the selected cell. Validate the whole rectangle before editing.
function pasteMeasurements(event){
  if(!event.target.matches("input"))return;
  const raw=event.clipboardData?.getData("text/plain")?.replace(/(?:\r\n|[\r\n])$/, "");
  if(!raw||!/[\t\r\n,，;]/.test(raw))return;
  event.preventDefault();
  const tbody=event.currentTarget,inputs=event.target.closest("tr").querySelectorAll("input");
  const col=[...inputs].indexOf(event.target),row=event.target.closest("tr").sectionRowIndex;
  const rows=raw.split(/\r\n|\n|\r/).map(line=>line.split(/[\t,，;]/).map(x=>x.trim()));
  if(rows.length>1000||rows.some(r=>r.length!==rows[0].length||col+r.length>inputs.length||r.some(x=>!x||!Number.isFinite(Number(x))))){
    $("#dwErr").textContent="粘贴未完成。请复制 1–1000 行数值，去掉表头，并检查列数。";$("#dwErr").style.display="block";return;
  }
  while(tbody.rows.length<row+rows.length)tbody.insertAdjacentHTML("beforeend",dwRowHTML(tbody.rows.length,inputs.length));
  rows.forEach((values,i)=>{const target=tbody.rows[row+i].querySelectorAll("input");values.forEach((v,j)=>target[col+j].value=v);});
  dwBindRow();dwMeasurementsChanged();toast("已粘贴 "+rows.length+" 行数据");
}
function drawResiduals(){
  const fit=plotState.fit,pts=plotState.points;
  const show=!!fit && Number.isFinite(fit.k) && pts.length>1 && pts.some(p=>p.x!==pts[0].x);
  $("#residualBlock").hidden=!show;
  if(!show)return;
  const residuals=pts.map(p=>({x:p.x,v:p.y-fit.b-fit.k*p.x}));
  const max=Math.max(...residuals.map(p=>Math.abs(p.v)));
  const tolerance=1e-11*Math.max(1,...pts.map(p=>Math.abs(p.y)));
  const {ctx,w,h}=fitCanvas($("#residualPlot"));if(w<40||h<20)return;
  const lo=Math.min(...pts.map(p=>p.x)),hi=Math.max(...pts.map(p=>p.x)),zero=h/2;
  ctx.clearRect(0,0,w,h);line(ctx,28,zero,w-12,zero,"#94aaa0",1);txt(ctx,"0",12,zero,{size:11,color:"#64776e"});
  for(const p of residuals){
    const x=28+(w-44)*(p.x-lo)/(hi-lo),y=zero-(max<=tolerance?0:p.v/max)*(zero-8);
    const color=p.v<0?"#b3562f":"#167e75";
    line(ctx,x,zero,x,y,color,2);dot(ctx,x,y,2.5,color);
  }
  $("#residualInfo").textContent=max<=tolerance?"在当前数据精度下，所有点都落在拟合线上。":
    "横轴与主图一致。最大绝对残差 "+dwFmt(max,4)+"（"+plotState.yLabel+"）。观察残差是否连续偏向同一侧或呈弧形，再考虑更换模型。";
}
const interactiveTitles=new Map([
  ["探究电流与电压的关系","e1"],["欧姆定律 I=U/R","e1"],["伏安法测电阻","e1"],
  ["探究电流与电阻的关系","e2"],["浮力产生的原因","m7"],["电磁感应现象","g2"],["感应电流的方向","g2"],
  ["光的反射定律","o1"]
]);
function animationModel(a){return interactiveTitles.get(a.title)||(a.title.startsWith("凸透镜成像：")?"o3":null);}
let animationDevice=null;
function setupAnimation(a){
  const id=animationModel(a),box=$("#animParameters");
  box.replaceChildren();box.hidden=!id;animationDevice=null;
  $("#amGoLab").textContent=id?"进入装置："+APP.byId[id].name:"浏览实验目录";
  $("#amPause").hidden=!id;
  if(!id)return;
  const model=APP.byId[id],params=Object.fromEntries(model.params.map(p=>[p.key,p.val]));
  if(id==="o3")Object.assign(params,model.presets[a.title.includes("u<f")?2:a.title.includes("f<u")?1:0].vals);
  animationDevice={model,params};
  const formula=document.createElement("strong");formula.textContent=model.formula;box.append(formula);
  const readings=document.createElement("output");
  const render=()=>{readings.textContent=model.readouts(params).map(r=>r.label+" "+r.value+r.unit).join("　");};
  for(const p of model.params){
    const label=document.createElement("label"),info=document.createElement("span"),range=document.createElement("input");
    range.type="range";Object.assign(range,{min:p.min,max:p.max,step:p.step,value:params[p.key]});
    function update(){params[p.key]=Number(range.value);info.textContent=p.label+"　"+paramText(p,params[p.key]);render();}
    range.oninput=update;update();label.append(info,range);box.append(label);
  }
  box.append(readings);render();
}
function drawInteractiveAnimation(ctx,w,h){
  if(!animationDevice)return false;
  animationDevice.model.draw(ctx,w,h,animationDevice.params,ANIM_T);return true;
}

const plotProbes = {
  e1:{question:"电阻不变时，电压加倍，电流会怎样变化？",axis:"raw",method:"用 U 作横轴、I 作纵轴。比较拟合斜率与 I/U，再利用 R=1/k 读出电阻。",label:"电阻 R（Ω）",derive:k=>1/k},
  e2:{question:"电压不变，把电阻加倍会怎样影响电流？",axis:"reciprocal",method:"先看 I–R 散点，再用 1/R 作横轴。由 I=U·(1/R) 判断斜率的单位。",label:"电压 U（V）",derive:k=>k},
  m1:{question:"小车从静止出发，时间加倍，路程也加倍吗？",axis:"square",method:"比较 t 与 t² 两种横轴。由 s=at²/2，把直线斜率换算成加速度。",label:"加速度 a（m/s²）",derive:k=>2*k}
};
function syncProbe(){
  const guide=$("#inquiryGuide"),id=plotState.preset,probe=plotProbes[id];
  guide.hidden=!probe;
  $("#probeFeedback").textContent="";
  if(!probe){guide.dataset.model="";return;}
  if(guide.dataset.model!==id){
    guide.dataset.model=id;$("#probeGuess").value=setting("prediction:"+id)||"";$("#probeValue").value="";
  }
  $("#probeQuestion").textContent="① 猜想 · "+probe.question;
  $("#probeMethod").textContent="② 取证 · "+probe.method;
  $("#probeTarget").textContent="③ 读图 · "+probe.label;
}
function checkProbe(){
  const probe=plotProbes[plotState.preset],feedback=$("#probeFeedback");
  if(!probe)return;
  const k=plotState.fit?.k;
  if((plotState.preset==="spring" && plotState.origin)||$("#plotTransform").value!==probe.axis||!Number.isFinite(k)||k<=0){feedback.textContent="请先按提示选择横轴并拟合有效数据。";return;}
  const target=probe.derive(k),answer=$("#probeValue").valueAsNumber;
  feedback.textContent=!Number.isFinite(answer)?"先填写你从图像读出的值。":
    Math.abs(answer-target)<=0.05*Math.abs(target)?"你的结果与本次拟合相符（容差 5%）。可改变条件再验证。":"再核对斜率的单位和换算关系，使用当前图中的斜率。";
}
function restoreDWControls(ex){
  for(const id of ["dwDelta","dwK"]){
    const input=$("#"+id),key="data:"+ex.cat+":"+(ex.id||ex.no)+":"+id,saved=setting(key);
    if(Number.isFinite(saved))input.value=saved;
    input.addEventListener("change",()=>{
      const n=Number(input.value);
      if(input.value.trim() && Number.isFinite(n) && (id==="dwK"?n>0:n>=0))remember(key,n);
    });
  }
}
function installPanelKeys(){
  $("#drawer").inert=true;$("#guide").inert=true;$("#menuToggle").setAttribute("aria-expanded","false");
  $("#guideBtn").setAttribute("aria-controls","guide");$("#guideBtn").setAttribute("aria-expanded","false");
  for(const panel of [$("#drawer"),$("#guide")]){
    panel.addEventListener("keydown",e=>{
      if(e.key!=="Tab")return;
      const items=[...panel.querySelectorAll("button:not(:disabled),input:not(:disabled),[tabindex='0']")].filter(n=>n.getClientRects().length);
      if(!items.length)return;
      if(e.shiftKey && document.activeElement===items[0]){e.preventDefault();items.at(-1).focus();}
      if(!e.shiftKey && document.activeElement===items.at(-1)){e.preventDefault();items[0].focus();}
    });
  }
}

// Two controlled-variable measurements with the same acquisition/plot contract.
function addMeasurementDevice(spec){
  const [sweep,fixed]=spec.parameters;
  const device={
    id:spec.id,cat:"mech",grade:"八年级",chapter:spec.chapter,name:spec.title,formula:spec.formula,
    kw:spec.keywords,params:spec.parameters,presets:spec.presets,guide:spec.guide,
    readouts(p){return [
      {label:sweep.label,value:p[sweep.key],unit:sweep.unit},
      {label:spec.output,value:dwFmt(spec.measure(p),4),unit:spec.unit},
      {label:fixed.label,value:p[fixed.key],unit:fixed.unit}
    ];},
    chart(p){
      const points=[];
      for(let x=sweep.min;x<=sweep.max;x+=sweep.step)points.push({x,y:spec.measure({...p,[sweep.key]:x})});
      return {points,xLabel:spec.xLabel,yLabel:spec.yLabel,xMin:0,xMax:sweep.max*1.08,yMin:0,yMax:Math.max(...points.map(v=>v.y))*1.1};
    },
    draw:spec.draw
  };
  APP.experiments.push(device);
  observationModels[spec.id]=[sweep.key,p=>[p[sweep.key],spec.measure(p)]];
}
addMeasurementDevice({
  id:"spring",chapter:"弹力",title:"弹簧长度与拉力",keywords:"弹簧 原长 弹性限度 胡克定律 截距",
  formula:"L = L₀ + F/k，k = 1 N/cm",xLabel:"拉力 F / N",yLabel:"长度 L / cm",output:"弹簧全长",unit:"cm",
  parameters:[{key:"force",label:"拉力 F",unit:"N",min:0,max:5,step:0.5,val:2},{key:"length",label:"原长 L₀",unit:"cm",min:4,max:10,step:1,val:6}],
  measure:p=>p.length+p.force,presets:[{name:"卸载",vals:{force:0}},{name:"拉力 3 N",vals:{force:3}}],
  guide:{objective:"在模型的弹性范围内，研究拉力与弹簧全长的关系。",steps:["卸载并读出原长。","保持原长不变，逐次增大拉力并记录全长。","作 L–F 图，用自由拟合检验截距。"],conclusion:"与拉力成正比的是伸长量。全长对拉力图的截距是弹簧原长。",notes:"限于此处线性弹性模型；超过弹性限度时关系可能失效。"},
  draw(ctx,w,h,p){
    gridBG(ctx,w,h);const cx=w*.43,top=h*.17,dy=h*.036,length=(p.length+p.force)*dy;
    line(ctx,cx-48,top-3,cx+48,top-3,"#38594d",5);
    ctx.beginPath();ctx.moveTo(cx,top);for(let i=0;i<=24;i++)ctx.lineTo(cx+Math.sin(i*Math.PI/2)*18,top+length*i/24);
    ctx.strokeStyle="#15785d";ctx.lineWidth=3;ctx.stroke();
    if(p.force)arrow(ctx,cx,top+length,cx,top+length+24,"#b55e29",2,6);
    for(let n=0;n<=16;n+=2){const y=top+n*dy;line(ctx,cx+45,y,cx+54,y,"#738b81",1);txt(ctx,n+" cm",cx+60,y+3,{size:11});}
    txt(ctx,"F = "+p.force+" N",cx-70,top+length+24,{size:14});
  }
});
addMeasurementDevice({
  id:"density",chapter:"质量与密度",title:"用质量与体积图测密度",keywords:"量筒 天平 质量 体积 密度 斜率",
  formula:"m = ρV（已去皮）",xLabel:"体积 V / cm³",yLabel:"净质量 m / g",output:"净质量",unit:"g",
  parameters:[{key:"volume",label:"液体体积 V",unit:"cm³",min:10,max:100,step:5,val:50},{key:"density",label:"液体密度 ρ",unit:"g/cm³",min:0.8,max:1.3,step:0.05,val:1}],
  measure:p=>p.density*p.volume,presets:[{name:"水（近似）",vals:{density:1}},{name:"另一种液体",vals:{density:0.85}}],
  guide:{objective:"改变同种液体的体积，利用净质量对体积的斜率求密度。",steps:["固定液体的密度，读取初始体积和去皮后的质量。","改变体积，逐次记录至少三组数据。","以体积作横轴、质量作纵轴，计算直线斜率。"],conclusion:"同种均匀液体在相同温度下，质量与体积的比值等于密度。",notes:"模型中容器已去皮，体积以 cm³、质量以 g 读数。"},
  draw(ctx,w,h,p){
    gridBG(ctx,w,h);const x=w*.36,y=h*.71,span=h*.48,width=Math.min(w*.2,95),level=span*p.volume/100;
    ctx.fillStyle="#8acdc3";ctx.fillRect(x,y-level,width,level);ctx.strokeStyle="#38645d";ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(x,y-span-10);ctx.lineTo(x,y);ctx.lineTo(x+width,y);ctx.lineTo(x+width,y-span-10);ctx.stroke();
    for(let n=0;n<=100;n+=20){const tick=y-span*n/100;line(ctx,x+width-12,tick,x+width,tick,"#35554a",1);txt(ctx,String(n),x+width+8,tick+3,{size:11});}
    fillRR(ctx,x-28,y+5,width+56,32,6,"#e1eee8","#719e8c",1);txt(ctx,"净重 "+dwFmt(p.volume*p.density,4)+" g",x+width/2,y+26,{size:14,align:"center"});
  }
});
plotProbes.spring={question:"卸下砝码，图中纵截距会等于零吗？",axis:"raw",method:"取消强制过原点，观察自由拟合的纵截距。由 L=L₀+F/k 读出弹簧原长。",label:"原长 L₀（cm）",derive:()=>plotState.fit.b};
plotProbes.density={question:"同种液体的体积增加一倍，净质量怎样变化？",axis:"raw",method:"用净质量对体积作图，读出单位体积的质量。",label:"密度 ρ（g/cm³）",derive:k=>k};
function rememberPlotAxes(){
  if(plotState.preset)remember("plot:"+plotState.preset,{transform:$("#plotTransform").value,origin:plotState.origin});
}
function restorePlotAxes(id){
  const saved=setting("plot:"+id);
  const transform=saved?.transform||"raw";
  $("#plotTransform").value=["raw","sqrt","square","reciprocal"].includes(transform)?transform:"raw";
  plotState.origin=typeof saved?.origin==="boolean"?saved.origin:id!=="spring";
  $("#plotOrigin").checked=plotState.origin;
}
function recordWorksheet(r){
  if(r.kind!=="reading")return null;
  const no={e1:"E-01",m7:"M-09",o1:"O-01",m2:"M-04",m4:"M-06",o2:"O-02"}[r.exp];
  return no?DATA_EXPS.find(e=>e.no===no):null;
}
function analyzeReadingSeries(r){
  const ex=recordWorksheet(r);if(!ex)return;
  if(r.points.length<3){toast("至少记录三次读数后再分析。");return;}
  $("#modelRecords").close();switchView("data");DW_CAT=ex.cat;dwOpen(ex);dwRenderCats();
  $("#dwTbody").innerHTML=r.points.map((p,i)=>dwRowHTML(i,2,[p.x,p.y])).join("");
  dwBindRow();classroomReportContext=r.expName+" · "+r.summary;dwCompute();
}
function drawConceptPreview(ctx,w,h,a){
  // Core demonstrations show the same apparatus in the card and the player.
  const id=animationModel(a);
  if(!id){drawAnim(ctx,w,h,a,0);return;}
  const model=APP.byId[id],params=Object.fromEntries(model.params.map(p=>[p.key,p.val]));
  if(id==="o3")Object.assign(params,model.presets[a.title.includes("u<f")?2:a.title.includes("f<u")?1:0].vals);
  // Device labels and optics geometry use a classroom-sized coordinate system.
  ctx.save();ctx.scale(w/620,h/340);
  try{model.draw(ctx,620,340,params,ANIM_T);}finally{ctx.restore();}
}
