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
    turns:[ease(1.96,2.22,progress),ease(2.30,2.56,progress)],
  };
}

const stripCount = 20;

function foldAngle(turn, distance) {
  const grip = Math.sin(Math.PI*turn);
  const bending = 2.15*(distance-.48)+.22*Math.sin(2*Math.PI*distance);
  return Math.PI*clamp(turn+grip*bending/Math.PI);
}

export function paperCurve(turn) {
  const segments = [];
  let x = 0, depth = 0;
  const flex = Math.sin(Math.PI*turn);
  const sag = u => .028*flex*Math.sin(Math.PI*u)*u;
  const shade = angle => .06*flex+.22*flex*Math.max(0,Math.sin(angle-.22));
  for (let index=0; index<stripCount; index++) {
    const start = index/stripCount, end = (index+1)/stripCount;
    const angle = foldAngle(turn,(start+end)/2);
    segments.push({
      x, depth, y:sag(start), angle,
      skew:Math.atan((sag(end)-sag(start))*stripCount),
      shadowFrom:shade(foldAngle(turn,start)),
      shadowTo:shade(foldAngle(turn,end)),
    });
    x += Math.cos(angle)/stripCount;
    depth += Math.sin(angle)/stripCount;
  }
  return segments;
}

function makePaperCurl(leaf) {
  const front = leaf.querySelector('.wedding-book-paper');
  const back = leaf.querySelector('.wedding-book-back');
  if (!back) return () => {};
  const curl = document.createElement('div');
  curl.className='paper-curl';
  const strips = Array.from({length:stripCount},()=>{
    const strip = document.createElement('div');
    strip.className='paper-strip';
    const faces = [front,back].map((face,index)=>{
      const slice = document.createElement('div');
      slice.className=index===0 ? 'paper-strip-face' : 'paper-strip-face is-back';
      slice.append(face.cloneNode(true));
      strip.append(slice);
      return slice;
    });
    curl.append(strip);
    return {strip,faces};
  });
  leaf.append(curl);
  let pageWidth = 0;
  return (turn,width) => {
    const active = turn>0 && turn<1;
    leaf.classList.toggle('is-curling',active);
    if (!active) return;

    if (pageWidth!==width) {
      pageWidth=width;
      const sliceWidth = width/stripCount;
      curl.style.setProperty('--paper-width',width+'px');
      strips.forEach(({strip,faces},index)=>{
        strip.style.width=(sliceWidth+(index===stripCount-1 ? 0 : .35))+'px';
        faces[0].style.setProperty('--paper-offset',-sliceWidth*index+'px');
        faces[1].style.setProperty('--paper-offset',-sliceWidth*(stripCount-1-index)+'px');
      });
    }
    paperCurve(turn).forEach(({x,depth,y,angle,skew,shadowFrom,shadowTo},index)=>{
      const {strip} = strips[index];
      strip.style.transform=`translate3d(${x*width}px,${y*width}px,${depth*width}px) rotateY(${-angle}rad) skewY(${skew}rad)`;
      strip.style.setProperty('--shade-left',shadowFrom);
      strip.style.setProperty('--shade-right',shadowTo);
    });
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
  const drawCurls = leaves.map(makePaperCurl);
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
    const turning = turns.some(turn=>turn>0 && turn<1);
    const pageWidth = turning ? book.getBoundingClientRect().width : 0;
    leaves.forEach((leaf,index)=>{
      const turn=turns[index]??0;
      leaf.style.setProperty('--page-turn',turn);
      leaf.style.zIndex=turn===1 ? 5+index : turn>0 ? 20 : 15-index;
      drawCurls[index](turn,pageWidth);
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
