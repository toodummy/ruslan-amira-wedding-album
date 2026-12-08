export const storyEnd = 2.65;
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
    turns:[ease(1.99,2.19,progress),ease(2.33,2.53,progress)],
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
  let portraitUrl;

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
    leaves.forEach((leaf,index)=>{
      const turn=turns[index]??0;
      leaf.style.setProperty('--page-turn',turn);
      leaf.style.zIndex=turn===1 ? 5+index : turn>0 ? 20 : 15-index;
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
