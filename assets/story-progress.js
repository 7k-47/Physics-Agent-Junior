// One scroll sample per frame for the model, captions and orbit.
const story = document.querySelector('.particle-story');
const frame = story.querySelector('.particle-sticky');
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const listeners = new Set();
let top, distance, request = 0, last = 0, current;

function measure() {
  top = story.getBoundingClientRect().top + scrollY;
  distance = Math.max(1, story.offsetHeight - frame.clientHeight);
  queue();
}
function target() {
  return Math.max(0, Math.min(1, (scrollY - top) / distance));
}
function sample(now) {
  request = 0;
  const end = target();
  const dt = Math.min(64, last ? now - last : 16);
  current += (end - current) * (1 - Math.exp(-dt / 75));
  if (reducedMotion.matches || Math.abs(end - current) < .0002) current = end;
  for (const listener of listeners) listener(current);
  last = now;
  if (current !== end) queue();
  else last = 0;
}
function queue() {
  if (!request) request = requestAnimationFrame(sample);
}
measure();
current = target();
window.addEventListener('scroll', queue, {passive:true});
new ResizeObserver(measure).observe(story);
window.addEventListener('resize', measure);
reducedMotion.addEventListener('change', queue);
export function onStoryProgress(listener) {
  listeners.add(listener);
  listener(current);
}
