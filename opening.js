import { makeOpeningScene } from './opening-scene.js?v=round-lens';
import { photoReveal } from './bedroom.js?v=round-lens';

const opening = document.querySelector('.opening');
const stage = opening.querySelector('.opening-stage');
const canvas = opening.querySelector('.opening-3d');
const photo = opening.querySelector('.opening-screen img');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const hasFinePointer = window.matchMedia('(pointer: fine)');

let drawScene;
let frame = 0;
let width = 0;
let height = 0;
let photoWidth = 1;
let photoHeight = 1;
let travel = 1;
let lastProgress = -1;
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

function drawOpening(time) {
  frame = 0;
  const traveled = -opening.getBoundingClientRect().top;
  const progress = motion.matches ? 0 : Math.min(1, Math.max(0, traveled / travel));
  const movingPointer = Math.abs(targetX-pointerX) + Math.abs(targetY-pointerY) > .002;
  const liveMotion = canvas.dataset.renderer==='webgl' && progress>.06 && progress<.89;
  const idle = Boolean(drawScene && visible && hasFinePointer.matches && !motion.matches
    && progress<.94 && !document.hidden && (movingPointer || liveMotion));
  const moved = lastProgress !== progress;
  if (moved) {
    lastProgress = progress;
    const reveal = photoReveal(progress);
    const shutter = easeBetween(.927,.935,progress)*(1-easeBetween(.939,.956,progress));
    const variables = {
      '--title-alpha': 1 - easeBetween(.02, .25, progress),
      '--title-lift': `${-24 * easeBetween(0, .66, progress)}px`,
      '--screen-alpha': reveal,
      '--screen-scale': .84 + .16 * reveal,
      '--iris': `${13 + 106 * reveal}%`,
      '--finder-alpha': easeBetween(.872,.926,progress),
      '--finder-shutter': shutter * .94,
      '--progress': progress,
    };
    Object.entries(variables).forEach(([name, value]) => opening.style.setProperty(name, value));
  }
  opening.style.setProperty('--footer-lift', `${Math.max(0, Math.min(75, 75-traveled))}px`);

  if (drawScene && visible && (needsDraw || moved || (idle && time-lastDraw>30))) {
    pointerX += (targetX-pointerX)*.12;
    pointerY += (targetY-pointerY)*.12;
    const scene = drawScene({
      w:width,h:height,progress,
      pointerX:motion.matches ? 0 : pointerX,
      pointerY:motion.matches ? 0 : pointerY,
      time:time/1000,motion:!motion.matches,
    });
    if (scene) {
      const expand = easeBetween(.940,.995,progress);
      const coverRadius = Math.hypot(width,height)/2 + 1;
      const eyepieceRadius = Math.min(scene.finderRadius,coverRadius);
      const radius = eyepieceRadius+(coverRadius-eyepieceRadius)*expand;
      const fit = Math.min(1,1.92*eyepieceRadius/Math.hypot(photoWidth,photoHeight));
      opening.style.setProperty('--finder-radius', radius+'px');
      opening.style.setProperty('--finder-photo-scale', fit+(1-fit)*expand);
      opening.classList.add('has-3d');
    }
    needsDraw=false;
    lastDraw=time;
  }

  if (idle) queueOpening();
}

function queueOpening() {
  if (!frame) frame=requestAnimationFrame(drawOpening);
}

function measureOpening() {
  width=stage.clientWidth;
  height=stage.clientHeight;
  photoWidth=Math.max(1,photo.offsetWidth);
  photoHeight=Math.max(1,photo.offsetHeight);
  travel=Math.max(1,opening.offsetHeight-stage.offsetHeight);
  needsDraw=true;
  queueOpening();
}

function setOpeningMotion() {
  opening.classList.toggle('is-animated',!motion.matches);
  measureOpening();
}

async function startScene() {
  try {
    const next=await makeOpeningScene(canvas);
    if (!next) return;
    drawScene=next;
    measureOpening();
  } catch (error) {
    console.warn('Using the room background for the opening scene.',error);
  }
}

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
  drawScene=null;
  opening.classList.remove('has-3d');
});
canvas.addEventListener('webglcontextrestored',startScene);
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(visible) {
    needsDraw=true;
    queueOpening();
  }
}).observe(stage);
window.addEventListener('scroll',queueOpening,{passive:true});
window.addEventListener('resize',measureOpening,{passive:true});
photo.addEventListener('load',measureOpening);
motion.addEventListener('change',setOpeningMotion);
document.addEventListener('visibilitychange',queueOpening);
setOpeningMotion();
startScene();
