import { makeOpeningScene } from './opening-scene.js?v=tv-curtain-corner';
import { photoReveal } from './bedroom.js?v=tv-curtain-corner';

const opening = document.querySelector('.opening');
const stage = opening.querySelector('.opening-stage');
const canvas = opening.querySelector('.opening-3d');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const hasFinePointer = window.matchMedia('(pointer: fine)');

const root = document.documentElement;
let skipOpening = Boolean(location.hash && location.hash !== '#top');
let drawScene;
let frame = 0;
let width = 0;
let height = 0;
let travel = 1;
let lastProgress = -1;
let previousFrameTime = 0;
let lastDraw = 0;
let visible = true;
let needsDraw = true;
let pointerX = 0;
let pointerY = 0;
let targetX = 0;
let targetY = 0;

function easeBetween(start, end, value) {
  const ratio = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return ratio * ratio * (3 - 2 * ratio);
}

const openingLogo=opening.querySelector('.opening-logo');
const mastheadLogo=document.querySelector('.masthead-logo');
const flyingLogo=document.querySelector('.flying-logo');

function positionOpeningLogo(progress) {
  const phase=easeBetween(.008,.20,progress);
  const docked=motion.matches ? (window.scrollY>opening.offsetTop || skipOpening) : phase===1;
  const flying=!motion.matches && phase>0 && !docked;
  if(flying) {
    const from=openingLogo.getBoundingClientRect(),to=mastheadLogo.getBoundingClientRect();
    const x=from.left+(to.left-from.left)*phase;
    const y=from.top+(to.top-from.top)*phase;
    flyingLogo.style.width=(from.width+(to.width-from.width)*phase)+'px';
    flyingLogo.style.height='auto';
    flyingLogo.style.transform=`translate3d(${x}px,${y}px,0)`;
  }
  root.classList.toggle('logo-in-flight',flying);
  root.classList.toggle('logo-docked',docked);
}

function drawOpening(time) {
  frame = 0;
  const traveled = -opening.getBoundingClientRect().top;
  const desired = motion.matches ? 0 : Math.min(1,Math.max(0,traveled/travel));
  const delta = Math.min(50,Math.max(0,time-previousFrameTime));
  previousFrameTime = time;
  const follow = !motion.matches && visible && lastProgress>=0 &&
    Math.abs(desired-lastProgress)>.0001;
  const step = (desired-lastProgress)*(1-Math.exp(-delta/55));
  const progress = follow ? lastProgress+Math.min(step,delta/2400) : desired;
  const movingPointer = Math.abs(targetX-pointerX) + Math.abs(targetY-pointerY) > .002;
  const liveMotion = canvas.dataset.renderer==='webgl' && progress>.06 && progress<.89;
  const idle = Boolean(drawScene && visible && hasFinePointer.matches && !motion.matches
    && progress<.94 && !document.hidden && (movingPointer || liveMotion));
  const moved = lastProgress !== progress;
  if (moved) {
    lastProgress = progress;
    const reveal = photoReveal(progress);
    const variables = {
      '--title-alpha': 1 - easeBetween(.02, .25, progress),
      '--title-lift': `${-24 * easeBetween(0, .66, progress)}px`,
      '--screen-alpha': reveal,
      '--screen-scale': .84 + .16 * reveal,
      '--iris': `${13 + 106 * reveal}%`,
      '--finder-alpha': easeBetween(.862,.922,progress),
      '--progress': progress,
    };
    Object.entries(variables).forEach(([name, value]) => opening.style.setProperty(name, value));
  }
  positionOpeningLogo(progress);
  opening.style.setProperty('--footer-lift', `${Math.max(0, Math.min(75, 75-traveled))}px`);

  if (drawScene && visible && (needsDraw || moved || (idle && time-lastDraw>30))) {
    pointerX += (targetX-pointerX)*.12;
    pointerY += (targetY-pointerY)*.12;
    try {
      const scene = drawScene({
        w:width,h:height,progress:motion.matches?.391:progress,
        pointerX:motion.matches ? 0 : pointerX,
        pointerY:motion.matches ? 0 : pointerY,
        time:time/1000,motion:!motion.matches,
      });
      if (scene) {
        opening.style.setProperty('--finder-radius', scene.finderRadius+'px');
        opening.style.setProperty('--finder-photo-scale', scene.finderScale);
        opening.classList.add('has-3d');
        releaseOpening();
      }
    } catch (error) {
      useOpeningFallback(error);
    }
    needsDraw=false;
    lastDraw=time;
  }

  if (idle || follow) queueOpening();
}

function queueOpening() {
  if (!frame) frame=requestAnimationFrame(drawOpening);
}

function measureOpening() {
  width=stage.clientWidth;
  height=stage.clientHeight;
  travel=Math.max(1,opening.offsetHeight-stage.offsetHeight);
  needsDraw=true;
  queueOpening();
}

function setOpeningMotion() {
  opening.classList.toggle('is-animated',!motion.matches);
  measureOpening();
}

function releaseOpening() {
  if (root.classList.contains('opening-loading')) {
    window.dispatchEvent(new Event('album-opening-ready'));
    queueMicrotask(measureOpening);
  }
}

function useOpeningFallback(error) {
  drawScene=null;
  opening.classList.remove('has-3d');
  releaseOpening();
  if (error) console.warn('Using the room background for the opening scene.',error);
}

async function startScene() {
  const startedWhileLoading=root.classList.contains('opening-loading');
  try {
    const next=await makeOpeningScene(canvas);
    if (!next) return useOpeningFallback();
    if (startedWhileLoading && !root.classList.contains('opening-loading') && lastProgress>.015) return;
    drawScene=next;
    measureOpening();
  } catch (error) {
    useOpeningFallback(error);
  }
}

function onScroll() {
  if (!skipOpening && !motion.matches && !root.classList.contains('opening-loading') &&
      lastProgress>=0 && lastProgress<.997) {
    const bottom=window.scrollY+opening.getBoundingClientRect().top+travel;
    if (window.scrollY>bottom) window.scrollTo({top:bottom,behavior:'instant'});
  }
  queueOpening();
}

document.addEventListener('click',event=>{
  const link=event.target.closest('a[href="#prints"],a[href="#top"]');
  if (link) skipOpening=link.getAttribute('href')==='#prints';
});

stage.addEventListener('pointermove',event => {
  if(event.pointerType!=='mouse' || motion.matches) return;
  const bounds=stage.getBoundingClientRect();
  targetX=((event.clientX-bounds.left)/bounds.width-.5)*2;
  targetY=(.5-(event.clientY-bounds.top)/bounds.height)*2;
  queueOpening();
});
stage.addEventListener('pointerleave',()=>{
  targetX=targetY=0;
  queueOpening();
});
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  useOpeningFallback();
});
canvas.addEventListener('webglcontextrestored',startScene);
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(visible) {
    needsDraw=true;
    queueOpening();
  }
}).observe(stage);
window.addEventListener('scroll',onScroll,{passive:true});
window.addEventListener('resize',measureOpening,{passive:true});
motion.addEventListener('change',setOpeningMotion);
document.addEventListener('visibilitychange',queueOpening);
setOpeningMotion();
startScene();
