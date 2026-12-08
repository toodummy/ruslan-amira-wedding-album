import { makeOpeningScene } from './opening-scene.js?v=leather-album';
import { photoReveal } from './bedroom.js?v=leather-album';
import { bookCoverStop, makeWeddingBook, storyEnd } from './wedding-book.js?v=leather-album';

const opening = document.querySelector('.opening');
const stage = opening.querySelector('.opening-stage');
const canvas = opening.querySelector('.opening-3d');
const controls = opening.querySelector('.opening-controls');
const loadBar = document.querySelector('#opening-load-progress');
const loadValue = opening.querySelector('.opening-load-value');
const book = makeWeddingBook(opening);
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const hasFinePointer = window.matchMedia('(pointer: fine)');

const root = document.documentElement;
let skipOpening = Boolean(location.hash && location.hash !== '#top');
let drawScene;
let assetsReady = false;
let storyComplete = false;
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
  const loading = root.classList.contains('opening-loading');
  const desired = motion.matches || loading ? 0 : traveled>=travel-1 ? storyEnd :
    Math.max(0,traveled/travel*storyEnd);
  const delta = Math.min(50,Math.max(0,time-previousFrameTime));
  previousFrameTime = time;
  const remaining = desired-lastProgress;
  const follow = !skipOpening && !motion.matches && !loading && lastProgress>=0 && Math.abs(remaining)>.0001;
  const step = remaining*(1-Math.exp(-delta/55));
  const increment = Math.sign(step)*Math.min(Math.abs(step),delta/2200);
  const position = follow ? lastProgress+increment : desired;
  const progress = Math.min(1,position);
  if (position === storyEnd) storyComplete = true;
  if (position < .01) storyComplete = false;
  const movingPointer = Math.abs(targetX-pointerX) + Math.abs(targetY-pointerY) > .002;
  const liveMotion = canvas.dataset.renderer==='webgl' && progress>.06 && progress<.89;
  const idle = Boolean(drawScene && visible && hasFinePointer.matches && !motion.matches
    && progress<.94 && !document.hidden && (movingPointer || liveMotion));
  const moved = lastProgress !== position;
  const reachedPortrait = lastProgress < 1 && position >= 1;
  if (moved) {
    lastProgress = position;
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
  if (moved || needsDraw) {
    positionOpeningLogo(progress);
    if (!motion.matches) book.draw(position);
    controls.inert = position>=1.15;
    opening.style.setProperty('--controls-alpha',1-easeBetween(1.02,1.15,position));
  }
  opening.style.setProperty('--footer-lift', `${Math.max(0, Math.min(75, 75-traveled))}px`);

  if (drawScene && visible && (position<=1 || reachedPortrait) && (needsDraw || moved || (idle && time-lastDraw>30))) {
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
      }
    } catch (error) {
      useOpeningFallback(error);
    }
    lastDraw=time;
  }

  needsDraw=false;
  if (loading && assetsReady) releaseOpening();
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
  setLoadProgress(100);
  window.dispatchEvent(new Event('album-opening-ready'));
  measureOpening();
}

function setLoadProgress(percent) {
  const value = Math.floor(percent);
  loadBar.value = value;
  loadValue.textContent = value+'%';
}

function useOpeningFallback(error) {
  drawScene=null;
  opening.classList.remove('has-3d');
  if (error) console.warn('Using the room background for the opening scene.',error);
}

async function startScene() {
  try {
    drawScene = await makeOpeningScene(canvas);
    if (!drawScene) useOpeningFallback();
    measureOpening();
  } catch (error) {
    useOpeningFallback(error);
  }
}

async function loadOpening() {
  let sceneFraction = 0;
  let loadedImages = 0;
  const images = [opening.querySelector('.opening-room'), opening.querySelector('.opening-logo'),
    opening.querySelector('.opening-screen img'), ...book.assets];
  const update = () => setLoadProgress(95*(.72*sceneFraction+.28*loadedImages/images.length));
  const scene = makeOpeningScene(canvas, fraction => {
    sceneFraction = fraction;
    update();
  }).then(renderer => { drawScene = renderer; }, useOpeningFallback).finally(() => {
    sceneFraction = 1;
    update();
  });
  const imageLoads = images.map(image => image.decode().finally(() => {
    loadedImages += 1;
    update();
  }));
  await Promise.allSettled([scene,...imageLoads]);
  book.preparePortrait();
  assetsReady = true;
  measureOpening();
}

function openingBottom() {
  return Math.floor(window.scrollY+opening.getBoundingClientRect().top+travel);
}

function holdOpening() {
  return !skipOpening && !motion.matches && !storyComplete && !root.classList.contains('opening-loading');
}

function onScroll() {
  if (holdOpening() && window.scrollY>openingBottom()) {
    window.scrollTo({top:openingBottom(),behavior:'instant'});
  }
  queueOpening();
}

window.addEventListener('wheel',event=>{
  if (!holdOpening() || event.ctrlKey || event.deltaY<=0 || !event.cancelable) return;
  const units=event.deltaMode===1 ? 16 : event.deltaMode===2 ? height : 1;
  if (window.scrollY+event.deltaY*units>openingBottom()) {
    event.preventDefault();
    window.scrollTo({top:openingBottom(),behavior:'instant'});
  }
},{passive:false});

document.addEventListener('click',event=>{
  const link=event.target.closest('a[href="#prints"],a[href="#top"]');
  if (!link || event.defaultPrevented) return;
  if (link.matches('.opening-link') && !motion.matches) {
    event.preventDefault();
    skipOpening=false;
    const top=window.scrollY+opening.getBoundingClientRect().top;
    window.scrollTo({top:top+travel*bookCoverStop/storyEnd,behavior:'instant'});
    return;
  }
  skipOpening=link.hash==='#prints';
});
window.addEventListener('hashchange',()=>{
  skipOpening=Boolean(location.hash && location.hash!=='#top');
  queueOpening();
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
loadOpening();
