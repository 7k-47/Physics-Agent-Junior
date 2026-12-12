// Render the later cover stages locally when a WebGL scene is unavailable.
(() => {
  const root = document.documentElement;
  function install() {
    if (!root.classList.contains('no-webgl')) return;
    document.querySelector('#quality-toggle').disabled = true;
    observer.disconnect();
    const fallback = document.querySelector('.particle-fallback');
    const tree = fallback.querySelector('img');
    // The fallback is a full-resolution frame from the same particle scene.
    const reveal = () => root.classList.add('fallback-ready');
    const deadline = setTimeout(reveal, 2500);
    tree.decode().catch(() => {
      tree.src = 'assets/ginkgo-tree.png';
      return tree.decode().catch(() => tree.remove());
    }).finally(() => { clearTimeout(deadline); reveal(); });
    function sprite(kind) {
      const canvas = document.createElement('canvas');
      canvas.className = 'poster-shape';
      canvas.width = canvas.height = 576;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.translate(288, 288);
        for (let i = 0; i < 9000; i++) {
          const across = Math.random(), r = Math.sqrt(Math.random());
          let x, y;
          if (kind === 'leaf') {
            const a = (across-.5)*2.85;
            const span = r*(1-.2*Math.exp(-Math.abs(a)*8)+.018*Math.cos(a*24));
            x = 225*span*Math.sin(a);
            y = 78-235*span*Math.cos(a);
            if (i%16===0) { x = -20*r*r + across*3; y = 78+94*r; }
          } else {
            const side = i%10, a = side*Math.PI/5-Math.PI/2, b = a+Math.PI/5;
            const ra = side%2 ? 100 : 242, rb = side%2 ? 242 : 100;
            x = r*((1-across)*ra*Math.cos(a)+across*rb*Math.cos(b));
            y = r*((1-across)*ra*Math.sin(a)+across*rb*Math.sin(b));
          }
          ctx.fillStyle = i%3 ? '#d79535' : '#ffe396';
          ctx.fillRect(x,y,1.7,1.7);
        }
      }
      fallback.append(canvas);
      return canvas;
    }
    const leaf = sprite('leaf'), star = sprite('star');
    const story = document.querySelector('.particle-story');
    const frame = document.querySelector('.particle-sticky');
    const finale = document.querySelector('.lab-finale');
    const treeExit = Number(story.dataset.treeExit);
    const clip = n => Math.max(0,Math.min(1,n));
    function update() {
      const p = clip(-story.getBoundingClientRect().top/(story.offsetHeight-frame.clientHeight));
      const toStar = clip((p-.64)/.225);
      const fade = clip(p/treeExit);
      tree.style.opacity = 1-fade*fade*(3-2*fade);
      tree.hidden = p >= treeExit;
      // Exchange the silhouettes at their smallest size; never composite one over the other.
      const distance = Math.abs(2*toStar-1);
      const scale = .018+.982*distance*distance*(3-2*distance);
      leaf.hidden = p < treeExit || toStar >= .5;
      star.hidden = toStar < .5;
      leaf.style.opacity = clip((p-treeExit)/(.27-treeExit));
      leaf.style.transform = 'translate(-50%, -50%) scale('+scale+')';
      star.style.opacity = 1;
      const rise = clip((p-.76)/.17);
      const lift = rise*rise*(3-2*rise);
      star.style.transform = 'translate(-50%, -50%) translateY('+(-lift*14)+'%) scale('+(scale*(1-lift*.22))+')';
      document.querySelector('.story-copy').style.opacity = 1-clip(p/.12);
      const reveal = clip((p-.80)/.13);
      finale.style.setProperty('--reveal',reveal);
      finale.classList.toggle('is-visible',reveal>0);
      frame.classList.toggle('in-finale',reveal>0);
      finale.inert = reveal<.75;
    }
    window.addEventListener('scroll',update,{passive:true});
    window.addEventListener('resize',update);
    new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['class']});
    update();
  }
  const observer = new MutationObserver(install);
  observer.observe(root,{attributes:true,attributeFilter:['class']});
  install();
})();
