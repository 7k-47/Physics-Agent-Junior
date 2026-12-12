customElements.define('physics-module-nav',class extends HTMLElement {
  connectedCallback(){
    if(this.shadowRoot)return;
    const root=this.attachShadow({mode:'open'});
    root.innerHTML=`<style>

:host{display:block;position:sticky;top:0;z-index:110;width:100%;height:var(--module-nav-height);background:white;color:#202c40;font:14px/1.3 "PingFang SC","Microsoft YaHei",system-ui,sans-serif;color-scheme:light}
*{box-sizing:border-box}button,input{font:inherit}button{cursor:pointer}a{color:inherit;text-decoration:none}
header{display:flex;align-items:center;height:100%;gap:24px;padding:0 24px;border-bottom:1px solid #dce4f0;background:white}
.brand{display:flex;align-items:center;gap:10px;width:190px;flex:none}
.brand i{font:27px/34px serif;background:#2b579b;color:white;width:34px;text-align:center;border-radius:50%}
.brand b{font-size:15px;font-weight:600}.brand small{font-size:10px;letter-spacing:.04em}
small{display:block;color:#687d9b}
nav{flex:1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;min-width:0}
nav a{height:62px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border:1px solid #dce5f3;border-radius:8px;border-bottom:3px solid #dce5f3;white-space:nowrap}
nav b{font-size:14px;font-weight:600}nav small{font-size:9px;letter-spacing:.06em}
svg{width:18px;height:18px;stroke:#899bb6;fill:none;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
a[aria-current=page]{background:#f0f6ff;border-bottom-color:#1d6fd8;color:#1d6fd8}a[aria-current=page] svg{stroke:#1d6fd8}
a:hover{background:#f2f7fb}a:focus-visible,button:focus-visible{outline:2px solid #246b9e;outline-offset:2px}
.actions{display:flex;align-items:center;gap:12px;flex:none}
.actions button{height:32px;border:1px solid #dce5f3;background:white;color:#28374d;border-radius:8px;font-size:12px;white-space:nowrap}
.search{width:32px}.settings{padding:0 12px;border-radius:999px!important}.actions .profile{width:30px;height:30px;background:#2b579b;color:white;border-radius:50%;border:0}
dialog{width:min(500px,90vw);border:1px solid #cfdbec;border-radius:14px;padding:24px;background:white;color:#263b55}
dialog::backdrop{background:#152b4855}dialog input{width:100%;padding:10px;border:1px solid #cad7e9;border-radius:7px}
dialog a{display:block;padding:10px}dialog h2{font-size:18px;margin:0 0 18px}
.close{float:right;border:0;background:transparent;font-size:22px}dialog p{line-height:1.7}
@media(max-width:1000px){header{display:grid;grid-template-columns:1fr auto;grid-template-rows:44px 74px;gap:0 10px;padding:0 14px}nav{grid-column:1/-1;grid-row:2;width:100%;overflow-x:auto;grid-template-columns:repeat(5,minmax(105px,1fr));padding-bottom:3px}.brand{width:auto}slot[name=actions]{grid-column:2;grid-row:1}.brand b{font-size:13px}.brand i{font-size:21px;line-height:28px;width:28px}.brand small{font-size:8px}.actions{gap:6px}.actions .settings{padding:0 8px}}
@media(max-width:420px){.brand small{display:none}.brand{gap:5px}.brand b{font-size:12px}.actions .settings{font-size:11px;padding:0 5px}.actions{gap:4px}.search{width:26px}.actions .profile{width:26px;height:26px}}
</style><header ><a class="brand" href="index.html#home"><i>⚛</i><span><b>初中物理智慧教学</b><small>Physics-Agent-Junior</small></span></a><nav aria-label="工作台模块"><a href="platform.html"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 4h2a2 2 0 0 1 4 0h2v3H8zm0 1H6a1 1 0 0 0-1 1v14h14V6a1 1 0 0 0-1-1h-2M9 12h6m-6 4h5"/></svg><b>教案生成</b><small>LESSON DESIGN</small></a><a href="theory-module.html?view=nebula#/tool/graph"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="6" rx="1.4"/><rect x="2" y="16" width="6" height="6" rx="1.4"/><rect x="16" y="16" width="6" height="6" rx="1.4"/><path d="M12 8v4M5 16v-4h14v4"/></svg><b>理论与建模</b><small>THEORY</small></a><a href="experiment-module.html"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 3h6m-5 0v6L4 19a1.5 1.5 0 0 0 1.3 2h13.4A1.5 1.5 0 0 0 20 19L14 9V3M7 15h10"/></svg><b>实验与数据</b><small>EXPERIMENT</small></a><a href="history-module.html"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg><b>科学史话</b><small>HISTORY</small></a><a href="learning-module.html"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4a3 3 0 0 1 5 1 3 3 0 0 1 5-1 4 4 0 0 1 3 6 5 5 0 0 1-1 8 4 4 0 0 1-7 1 4 4 0 0 1-7-1 5 5 0 0 1-1-8 4 4 0 0 1 3-6zm5 1v14M7 8l2 2m8-2-2 2"/></svg><b>智能问学</b><small>LEARNING</small></a></nav><slot name="actions"><div class="actions"><button class="search" aria-label="搜索教学工具">⌕</button><button class="settings">⚙ 生成设置</button><button class="profile" aria-label="个人菜单">W</button></div></slot></header><dialog><button class="close" aria-label="关闭">×</button><h2></h2><div class="dialog-content"></div></dialog>`;
    const active=root.querySelectorAll('nav a')[Number(this.dataset.center)];
    active.setAttribute('aria-current','page');
    const nav = active.parentElement;
    const keepActiveVisible = () => {
      const tab = active.getBoundingClientRect();
      const bounds = nav.getBoundingClientRect();
      if (tab.right > bounds.right) nav.scrollLeft += tab.right - bounds.right;
      else if (tab.left < bounds.left) nav.scrollLeft -= bounds.left - tab.left;
    };
    new ResizeObserver(keepActiveVisible).observe(nav);
    const dialog=root.querySelector('dialog'),content=root.querySelector('.dialog-content');
    const open=(title)=>{root.querySelector('h2').textContent=title;content.replaceChildren();dialog.showModal();};
    root.querySelector('.close').onclick=()=>dialog.close();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
    root.querySelector('.settings').onclick=()=>{
      open('生成设置');
      const text=document.createElement('p');
      text.textContent='当前使用内置教学素材，在本机生成十环节教案。参考资料与成绩表仅在本地解析。';
      content.append(text);
    };
    root.querySelector('.profile').onclick=()=>{
      open('个人菜单');
      for(const [label,url] of [['返回粒子封面','index.html#home'],['进入教案工作台','platform.html']]){
        const a=document.createElement('a');a.textContent=label;a.href=url;content.append(a);
      }
    };
    root.querySelector('.search').onclick=()=>{
      open('搜索教学工具');
      const input=document.createElement('input');input.type='search';input.placeholder='搜索模块名称';input.setAttribute('aria-label','搜索模块名称');
      const results=document.createElement('div');content.append(input,results);
      const update=()=>{
        results.replaceChildren();
        for(const tab of root.querySelectorAll('nav a')){
          if(!tab.textContent.toLowerCase().includes(input.value.trim().toLowerCase()))continue;
          const a=document.createElement('a');a.href=tab.href;a.textContent=tab.querySelector('b').textContent;results.append(a);
        }
      };
      input.oninput=update;update();input.focus();
    };
  }
});
