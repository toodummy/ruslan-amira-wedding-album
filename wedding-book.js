import { createPaperRenderer } from './paper-curl.js?v=city-spreads';

export const storyEnd = 3.33;
export const bookCoverStop = 1.49;

const clamp = value => Math.max(0, Math.min(1, value));
const ease = (start, end, value) => {
  const t = clamp((value-start)/(end-start));
  return t*t*(3-2*t);
};
const mix = (start, end, t) => start+(end-start)*t;

export function bookState(progress) {
  return {
    alpha:ease(1.015,1.30,progress),
    transfer:ease(1.055,1.43,progress),
    cover:ease(1.57,1.86,progress),
    turns:[1.96,2.30,2.64,2.98].map(start=>ease(start,start+.26,progress)),
  };
}

export function makeWeddingBook(opening) {
  const source = opening.querySelector('.opening-screen img');
  const scene = opening.querySelector('.wedding-book-scene');
  const book = scene.querySelector('.wedding-book');
  const cover = book.querySelector('.wedding-book-cover');
  const slot = book.querySelector('.wedding-book-slot');
  const portrait = slot.querySelector('.wedding-book-portrait');
  const flight = scene.querySelector('.wedding-book-flight');
  const leaves = [...book.querySelectorAll('.wedding-book-leaf')].reverse();
  const assets = [...book.querySelectorAll('img[src]')];
  const photographs = leaves.map(leaf=>{
    const front = leaf.querySelector('.wedding-book-paper img');
    const back = leaf.querySelector('.wedding-book-back img');
    return { front, back };
  });
  const paper = document.createElement('canvas');
  paper.className='paper-curl';
  paper.hidden=true;
  scene.append(paper);
  let paperRenderer;
  let portraitUrl;
  paper.addEventListener('webglcontextlost',()=>{
    paper.hidden=true;
    leaves.forEach(leaf=>leaf.classList.remove('uses-paper-mesh'));
  });

  function preparePortrait() {
    const url = source.currentSrc || source.src;
    if (url !== portraitUrl) {
      portraitUrl = url;
      flight.src = portrait.src = url;
    }
  }

  function draw(progress) {
    const {alpha,transfer,cover:openingAmount,turns} = bookState(progress);
    const flying = transfer>0 && transfer<1;
    const seated = transfer===1;
    scene.style.setProperty('--book-alpha',alpha);
    book.style.setProperty('--book-open',openingAmount);
    book.style.setProperty('--portrait-seated',Number(seated));
    opening.classList.toggle('portrait-transferring',flying || seated);
    cover.style.zIndex=openingAmount===1 ? 3 : 30;
    const turning = turns.findIndex(turn=>turn>0 && turn<1);
    const rightPage = turns.findIndex(turn=>turn<1);
    const firstRight = rightPage<0 ? leaves.length-1 : rightPage;
    if (turning>=0 && paperRenderer===undefined) paperRenderer=createPaperRenderer(paper);
    const drawn = turning>=0 && paperRenderer?.(turns[turning],photographs[turning],
      book.getBoundingClientRect(),scene.getBoundingClientRect(),parseFloat(getComputedStyle(scene).perspective));
    paper.hidden=!drawn;
    leaves.forEach((leaf,index)=>{
      const turn=turns[index]??0;
      // Only the exposed spread and the sheet bending above it can be visible.
      const exposed = index===firstRight || index===firstRight-1 || (turning>=0 && index===turning+1);
      leaf.hidden=openingAmount===0 || !exposed;
      leaf.style.setProperty('--page-turn',turn);
      leaf.style.zIndex=turn===1 ? 5+index : turn>0 ? 20 : 15-index;
      leaf.classList.toggle('uses-paper-mesh',Boolean(drawn) && index===turning);
    });

    flight.hidden=!flying;
    if (!flying) return;
    preparePortrait();
    const from = source.getBoundingClientRect();
    const to = slot.getBoundingClientRect();
    const bounds = scene.getBoundingClientRect();
    const width = mix(from.width,to.width,transfer);
    const height = mix(from.height,to.height,transfer);
    const x = mix(from.left,to.left,transfer)-bounds.left;
    const y = mix(from.top,to.top,transfer)-bounds.top;
    flight.style.width=width+'px';
    flight.style.height=height+'px';
    flight.style.transform=`translate3d(${x}px,${y}px,0) rotate(${Math.sin(Math.PI*transfer)*-3}deg)`;
  }
  return {assets,draw,preparePortrait};
}
