/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  Percentage preloader · inline (markup + CSS + script live in the HTML)
 *
 *  Why inline: it must paint first and count with REAL progress even on slow
 *  networks, before the site's JS bundles arrive. It is step 0 of the hero intro:
 *  when its panel wipe starts it adds `html.is-ready`, the cue the hero's master
 *  timeline (src/effects/liveBuild/heroIntro.ts) waits for. Nothing else in the hero
 *  animates, and the hero stays hidden behind its `build-pending` gate until then.
 *
 *  Shown once per session (sessionStorage "lj-visited"); later loads skip it.
 *  Reduced motion: no counting, a plain fade as soon as assets are ready.
 *  Failsafes: max 4s of loading; if the script dies, CSS fades the loader out at 5s;
 *  <noscript> hides it. Removed from the DOM after the exit.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/** Tweak here. */
export const LOADER = {
  minMs: 1200,
  maxMs: 4000,
  holdMs: 200,
  exitMs: 700,
  failsafeMs: 5000,
};

export const LOADER_CSS = `
.lj-loader{position:fixed;inset:0;z-index:150;display:flex;align-items:center;justify-content:center;
  background:#f4f2ee;color:#0e1116;clip-path:inset(0 0 0 0);
  --cell:32px;--line:rgb(14 17 22/.065);--gx:calc(max(0px,(100vw - 120rem)/2) + clamp(1rem,4vw,4rem));
  font-family:var(--font-space-grotesk),ui-sans-serif,system-ui,sans-serif}
[data-theme=dark] .lj-loader{background:#07090c;color:#f4f2ee;--line:rgb(244 242 238/.055)}
@media (min-width:768px){.lj-loader{--cell:48px}}
html.no-preloader .lj-loader{display:none}
.lj-loader-grid{position:absolute;inset:0;pointer-events:none;
  background-image:linear-gradient(to right,var(--line) 1px,transparent 1px),linear-gradient(to bottom,var(--line) 1px,transparent 1px);
  background-size:var(--cell) var(--cell);background-position:var(--gx) 0;
  -webkit-mask-image:radial-gradient(ellipse 72% 68% at 50% 44%,#000 30%,transparent 82%),linear-gradient(to bottom,#000 58%,transparent 96%);
  -webkit-mask-composite:source-in;
  mask-image:radial-gradient(ellipse 72% 68% at 50% 44%,#000 30%,transparent 82%),linear-gradient(to bottom,#000 58%,transparent 96%);
  mask-composite:intersect}
.lj-loader-c{position:relative;display:flex;flex-direction:column;align-items:center}
.lj-loader-num{display:flex;align-items:baseline;gap:.08em;font-weight:600;line-height:1;letter-spacing:-.05em;
  font-size:clamp(4.5rem,14vw,9rem);font-variant-numeric:tabular-nums}
.lj-loader-num b{font-weight:600;min-width:2.9ch;text-align:right}
.lj-loader-num i{font-style:normal;font-size:.36em;color:#2f5bff;letter-spacing:0}
.lj-loader-bar{position:relative;width:min(280px,70vw);height:2px;margin-top:1.75rem;border-radius:2px;overflow:hidden;background:rgb(127 127 127/.22)}
.lj-loader-bar span{position:absolute;inset:0;background:#2f5bff;border-radius:2px;transform-origin:0 50%;transform:scaleX(0)}
.lj-loader-status,.lj-loader-meta{font-family:var(--font-jetbrains),ui-monospace,monospace;font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;opacity:.65}
.lj-loader-status{margin-top:1.1rem;min-height:1em}
.lj-loader-meta{position:absolute;left:clamp(1rem,4vw,4rem);right:clamp(1rem,4vw,4rem);display:flex;justify-content:space-between}
.lj-loader-meta.top{top:clamp(1.25rem,3vw,2rem)}
.lj-loader-meta.bottom{bottom:clamp(1.25rem,3vw,2rem)}
.lj-loader-mark{font-family:var(--font-space-grotesk),ui-sans-serif,sans-serif;font-weight:700;letter-spacing:-.02em;font-size:.95rem;opacity:1}
/* exit */
.lj-loader.is-exiting .lj-loader-num,.lj-loader.is-exiting .lj-loader-status,.lj-loader.is-exiting .lj-loader-meta{
  transition:transform .45s cubic-bezier(.22,1,.36,1),opacity .45s cubic-bezier(.22,1,.36,1);transform:translateY(-28px);opacity:0}
.lj-loader.is-exiting .lj-loader-status{transition-delay:60ms}
.lj-loader.is-exiting .lj-loader-meta{transition-delay:120ms}
.lj-loader.is-exiting .lj-loader-bar{transition:width .45s cubic-bezier(.22,1,.36,1),opacity .45s ease .1s;width:min(560px,92vw);opacity:0}
.lj-loader.is-wiping{transition:clip-path .7s cubic-bezier(.22,1,.36,1);clip-path:inset(0 0 100% 0)}
.lj-loader.is-fading{transition:opacity .35s ease;opacity:0}
/* if the script never runs to the end, never trap the visitor */
html:not(.is-ready) .lj-loader{animation:lj-loader-failsafe .5s ease ${LOADER.failsafeMs}ms forwards}
@keyframes lj-loader-failsafe{to{opacity:0;visibility:hidden;pointer-events:none}}
@media (prefers-reduced-motion:reduce){.lj-loader-bar span{transition:none}}
`;

/** Static markup (also what a no-JS / pre-script paint shows; <noscript> hides it). */
export function loaderHtml(meta: { initials: string; place: string; role: string }) {
  return `<div class="lj-loader" id="lj-loader">
  <div class="lj-loader-grid" aria-hidden="true"></div>
  <div class="lj-loader-meta top" aria-hidden="true"><span class="lj-loader-mark">${meta.initials}</span><span>${meta.role}</span></div>
  <div class="lj-loader-c" role="progressbar" aria-label="Loading portfolio" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
    <div class="lj-loader-num" aria-hidden="true"><b>0</b><i>%</i></div>
    <div class="lj-loader-bar" aria-hidden="true"><span></span></div>
    <p class="lj-loader-status" aria-live="polite">Loading assets…</p>
  </div>
  <div class="lj-loader-meta bottom" aria-hidden="true"><span>${meta.place}</span><span>Portfolio · 2026</span></div>
</div>`;
}

/** Runs inline right after the page content (so the hero photo already exists in the DOM). */
export const LOADER_SCRIPT = `(function(){
var d=document.documentElement,L=document.getElementById('lj-loader');
var MIN=${LOADER.minMs},MAX=${LOADER.maxMs},HOLD=${LOADER.holdMs},EXIT=${LOADER.exitMs};
function release(){d.style.overflow='';d.classList.add('no-preloader')}
if(!L)return;
if(d.classList.contains('no-preloader')){L.remove();return}
d.style.overflow='hidden';setTimeout(release,${LOADER.failsafeMs + 600});
var t0=performance.now(),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var num=L.querySelector('.lj-loader-num b'),bar=L.querySelector('.lj-loader-bar span'),st=L.querySelector('.lj-loader-status'),pb=L.querySelector('[role=progressbar]');
/* real progress: fonts, hero photo (decoded), other above-the-fold images, window load */
var jobs=[],done=0,total=0;
function add(p,w){total+=w;jobs.push(Promise.resolve(p).catch(function(){}).then(function(){done+=w}))}
if(document.fonts&&document.fonts.ready)add(document.fonts.ready,2);
var imgs=[].slice.call(document.querySelectorAll('#top img'));
imgs.forEach(function(im){add(im.decode?im.decode():new Promise(function(r){im.complete?r():(im.onload=im.onerror=r)}),im.classList.contains('poster-photo')?3:1)});
add(new Promise(function(r){document.readyState==='complete'?r():addEventListener('load',r)}),1);
/* the hero intro itself is ready to play (its JS has mounted and armed) */
if(d.classList.contains('build-pending'))add(new Promise(function(r){if(d.classList.contains('build-armed'))return r();var mo=new MutationObserver(function(){if(d.classList.contains('build-armed')){mo.disconnect();r()}});mo.observe(d,{attributes:true,attributeFilter:['class']})}),2);
var shown=0,status='',finished=false;
function label(p){return p<30?'Loading assets…':p<60?'Preparing canvas…':p<90?'Spawning agents…':'Ready.'}
function paint(p){var v=Math.round(p);num.textContent=v;bar.style.transform='scaleX('+(p/100).toFixed(3)+')';pb.setAttribute('aria-valuenow',v);var s=label(v);if(s!==status){status=s;st.textContent=s}}
function handoff(){
  /* step 0 → the hero's master timeline starts on is-ready */
  try{sessionStorage.setItem('lj-visited','1')}catch(e){}
  d.classList.add('is-ready');
  window.dispatchEvent(new Event('lj:ready'));
  /* JS never armed the intro (very slow/failed bundle): don't leave the hero hidden */
  setTimeout(function(){if(!d.classList.contains('build-armed'))d.classList.remove('build-pending')},800);
}
function remove(){release();L.remove()}
function exit(){
  if(reduce){handoff();L.classList.add('is-fading');setTimeout(remove,380);return}
  L.classList.add('is-exiting');
  setTimeout(function(){handoff();L.classList.add('is-wiping')},120);
  setTimeout(remove,120+EXIT+40);
}
if(reduce){num.textContent='';L.querySelector('.lj-loader-num').style.display='none';st.textContent='Loading…'}
var last=t0;
function frame(){
  var now=performance.now(),el=now-t0,dt=Math.min(250,now-last),real=total?done/total*100:100;
  last=now;
  if(el>=MAX)real=100;
  if(!reduce){
    /* time-based lerp toward the real value (frame-rate independent, so jank can't stall it),
       never faster than the minimum time allows, never backwards; hard stop at MAX */
    var cap=Math.min(100,el/MIN*100);
    var target=Math.min(real,cap);
    var next=shown+(target-shown)*(1-Math.exp(-dt/110));
    if(target-next<0.4)next=target;
    if(el>=MAX+300)next=100;
    if(next>shown)shown=next;
    paint(shown);
  }
  var ready=reduce?(real>=100||el>=MAX):(shown>=100);
  if(ready&&!finished){finished=true;if(!reduce)paint(100);setTimeout(exit,reduce?0:HOLD);return}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})();`;
