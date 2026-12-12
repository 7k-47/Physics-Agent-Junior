// The cover also opens as a local HTML file, where browsers may disable module scripts.
(async () => {
  const root = document.documentElement;
  // Sampling can start immediately. Measure the stage only after its CSS and
  // deferred scripts are ready (readyState can already be interactive before that).
  const navigation = performance.getEntriesByType('navigation')[0];
  const parsed = document.readyState === 'complete' || navigation?.domContentLoadedEventStart
    ? Promise.resolve()
    : new Promise(resolve => {
        document.addEventListener('DOMContentLoaded', resolve, {once:true});
        if (!navigation) window.addEventListener('load', resolve, {once:true});
      });
  const standalone = location.protocol === 'file:';
  // Start sampling in parallel with the renderer download. Only one renderer
  // owns this visit, even when a slow worker finishes after the timeout.
  function prepareCover() {
    const compact = innerWidth < 720 || navigator.hardwareConcurrency <= 4;
    const budgets = compact ? [12000, 28000] : [20000, 46000, 76000];
    let worker;
    // Download the small density map while the worker loads its modules.
    // Keep the original buffer for browsers that disallow module workers.
    async function sampleTree(count) {
      const source = fetch('assets/ginkgo-density.pgm').then(response => {
        if (!response.ok) throw new Error('无法加载银杏点阵');
        return response.arrayBuffer();
      });
      try {
        worker = new Worker('assets/particle-worker.js?v=89e5eb80f7', {type:'module'});
        return await new Promise((resolve, reject) => {
          worker.onmessage = ({data}) => data.error ? reject(new Error(data.error)) : resolve(data);
          worker.onerror = event => { event.preventDefault(); reject(new Error(event.message)); };
          source.then(density => worker.postMessage({count, density})).catch(reject);
        });
      } catch {
        worker?.terminate();
        const [density, {buildShapes}] = await Promise.all([source, import('./particle-shapes.js?v=01a1117129')]);
        if (!root.classList.contains('no-webgl')) return buildShapes(count, density);
      }
    }
    const shapes = sampleTree(budgets.at(-1));
    const fallback = () => {
      worker?.terminate();
      if (!root.classList.contains('cover-ready')) root.classList.add('no-webgl');
    };
    let timeout;
    const renderer = parsed.then(() => {
      if (root.classList.contains('no-webgl')) return;
      timeout = setTimeout(fallback, 7000);
      return import('./particles.js?v=dee58397c7');
    });
    Promise.all([renderer, shapes])
      .then(([renderer, model]) => {
        if (!root.classList.contains('no-webgl')) return renderer.init(model, budgets);
      })
      .catch(fallback)
      .finally(() => clearTimeout(timeout));
  }
  if (standalone) root.classList.add('no-webgl');
  else prepareCover();
  await parsed;
  if (!standalone) import('./topic-orbit.js');
  const sky = document.querySelector('#opening-sky');
  const canvas = sky.querySelector('canvas');
  const seed = document.querySelector('#opening-seed');
  const skip = document.querySelector('#opening-skip');
  const story = document.querySelector('.particle-story');
  const sticky = story.querySelector('.particle-sticky');
  const pause = document.querySelector('#motion-toggle');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (location.hash && location.hash !== '#home') return;
  if (navigation?.type === 'back_forward') return;

  const seedTime = 1050, burstTime = 1800, holdTime = 2000, scrollTime = 8500;
  const stopEvents = new AbortController();
  const options = {signal: stopEvents.signal};
  const passive = {...options, passive: true};
  const ctx = canvas.getContext('2d', {alpha: true});
  let request = 0, previous = null, age = 0, phase = 'seed', paused = false;
  let width, height, ratio, endY;
  const clamp = t => Math.min(1, Math.max(0, t));
  const ease = t => t*t*(3-2*t);
  const compact = innerWidth < 720;
  const grains = [];
  // Sample once. Each grain keeps its direction, depth, spin and brightness through the burst.
  for (let i = 0; i < (compact ? 720 : 1500); i++) {
    const angle = Math.random()*Math.PI*2;
    const depth = Math.random();
    grains.push({
      dx: Math.cos(angle), dy: Math.sin(angle),
      range: .06 + Math.sqrt(Math.random())*1.15,
      delay: Math.random()*.13, curl: (Math.random()-.5)*.23,
      size: .65 + depth*depth*2.4, tone: i%3
    });
  }
  const colors = ['#ffe4a1', '#f4bd5a', '#d58a33'];
  const sparks = colors.map(color => {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 24;
    const brush = sprite.getContext('2d');
    if (brush) {
      const halo = brush.createRadialGradient(12,12,0,12,12,12);
      halo.addColorStop(0,'#fff5cd');
      halo.addColorStop(.22,color);
      halo.addColorStop(.4,color+'bc');
      halo.addColorStop(.65,color+'35');
      halo.addColorStop(1,color+'00');
      brush.fillStyle = halo;
      brush.fillRect(0,0,24,24);
    }
    return sprite;
  });
  function resize() {
    width = sticky.clientWidth;
    height = sticky.clientHeight;
    ratio = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1800000/(width*height)));
    canvas.width = Math.round(width*ratio);
    canvas.height = Math.round(height*ratio);
    ctx?.setTransform(ratio,0,0,ratio,0,0);
    endY = story.offsetTop + story.offsetHeight - sticky.clientHeight;
  }
  function drawBurst(t) {
    if (!ctx) return;
    ctx.clearRect(0,0,width,height);
    const x0 = width*.5, y0 = height*.5;
    const radius = Math.hypot(x0,y0);
    const flare = Math.max(0, 1-t*4);
    if (flare > 0) {
      const r = (20 + 120*(1-flare))*Math.min(width,height)/700;
      const light = ctx.createRadialGradient(x0,y0,0,x0,y0,r);
      light.addColorStop(0,'rgba(255,240,184,'+flare+')');
      light.addColorStop(.18,'rgba(255,196,87,'+(.67*flare)+')');
      light.addColorStop(1,'rgba(245,143,39,0)');
      ctx.fillStyle = light;
      ctx.fillRect(x0-r,y0-r,2*r,2*r);
    }
    for (let tone = 0; tone < colors.length; tone++) {
      ctx.fillStyle = colors[tone];
      ctx.strokeStyle = colors[tone];
      ctx.beginPath();
      for (let i=tone; i<grains.length; i+=3) {
        const g = grains[i], travel = t-g.delay;
        if (travel <= 0) continue;
        const distance = radius*g.range*(1-Math.exp(-4*travel));
        const bend = g.curl*travel;
        const x = x0+distance*(g.dx-g.dy*bend);
        const y = y0+distance*(g.dy+g.dx*bend)+height*.045*travel*travel;
        if (x < -8 || x > width+8 || y < -8 || y > height+8) continue;
        const diameter = 2.8*g.size;
        ctx.drawImage(sparks[tone],x-diameter/2,y-diameter/2,diameter,diameter);
        if (i%9 < 3 && travel < .55) {
          const trail = radius*g.range*.044*Math.exp(-9*travel);
          ctx.moveTo(x,y);
          ctx.lineTo(x-trail*g.dx,y-trail*g.dy);
        }
      }
      ctx.lineWidth = .7;
      ctx.stroke();
    }
  }
  function enter(next) { phase = next; age = 0; }
  function end() {
    stopEvents.abort();
    cancelAnimationFrame(request);
    root.classList.remove('playing-opening');
    sky.hidden = skip.hidden = true;
    canvas.width = canvas.height = 1;
    if (root.classList.contains('no-webgl')) pause.disabled = true;
  }
  function frame(now) {
    if (previous !== null) age += Math.min(now-previous,100);
    previous = now;
    if (phase === 'seed') {
      if (age >= seedTime && root.matches('.cover-ready, .fallback-ready')) enter('burst');
    } else if (phase === 'burst') {
      const t = clamp(age/burstTime);
      seed.style.opacity = Math.max(0,1-t*16);
      drawBurst(t);
      // Reveal the prepared scene through the sparks, then fade the sparks out.
      sky.style.setProperty('--curtain', 1-ease(clamp((t-.28)/.60)));
      canvas.style.opacity = 1-ease(clamp((t-.48)/.52));
      if (t >= 1) { sky.hidden = true; enter('tree'); }
    } else if (phase === 'tree') {
      if (age >= holdTime) enter('scroll');
    } else if (phase === 'scroll') {
      const t = clamp(age/scrollTime);
      const position = reduce.matches ? 1 : ease(t);
      window.scrollTo({top:endY*position, behavior:'instant'});
      if (t >= 1 || reduce.matches) enter('finale');
    } else if (age >= 600) {
      end();
      location.assign(skip.href);
      return;
    }
    request = requestAnimationFrame(frame);
  }
  function resume() {
    cancelAnimationFrame(request);
    previous = null;
    if (!paused && !document.hidden) request = requestAnimationFrame(frame);
  }
  function cancelOnNavigation(event) {
    if (event.target.closest('a, button') && !event.target.closest('#motion-toggle, #quality-toggle')) end();
  }
  root.classList.add('playing-opening');
  skip.hidden = false;
  sky.hidden = reduce.matches;
  if (reduce.matches) {
    enter('tree');
  }
  resize();
  window.scrollTo({top:0, behavior:'instant'});
  window.addEventListener('resize',resize,passive);
  window.addEventListener('wheel',end,passive);
  window.addEventListener('touchmove',end,passive);
  window.addEventListener('keydown',event => {
    if (['PageDown','PageUp','ArrowDown','ArrowUp','Home','End','Escape','Tab',' '].includes(event.key)
        && !(event.key === ' ' && event.target === pause)) end();
  },options);
  window.addEventListener('click',cancelOnNavigation,options);
  window.addEventListener('hashchange',end,options);
  window.addEventListener('pagehide',end,options);
  document.addEventListener('visibilitychange',resume,options);
  reduce.addEventListener('change',end,options);
  pause.addEventListener('click',() => {
    paused = !paused;
    seed.style.animationPlayState = paused ? 'paused' : 'running';
    if (!root.classList.contains('cover-ready')) {
      pause.setAttribute('aria-pressed',String(paused));
      pause.textContent = paused ? '继续动效' : '暂停动效';
    }
    resume();
  },options);
  resume();
})();
