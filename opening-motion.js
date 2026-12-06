export const unit = () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
export function multiply(a,b) {
  const out = new Float32Array(16);
  for (let column=0;column<4;column++) {
    for(let row=0;row<4;row++) {
      out[column*4+row] = a[row]*b[column*4] + a[row+4]*b[column*4+1] + a[row+8]*b[column*4+2] + a[row+12]*b[column*4+3];
    }
  }
  return out;
}
function translate(x,y,z) {
  const out = unit();
  out[12]=x; out[13]=y; out[14]=z;
  return out;
}
function rotationX(angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]);
}
function rotationY(angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]);
}
function rotationZ(angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]);
}
export function perspective(aspect) {
  const focal = 1/Math.tan(.34);
  const near=.1, far=150;
  return new Float32Array([focal/aspect,0,0,0, 0,focal,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0]);
}
function ease(start,end,value) {
  const t = Math.max(0,Math.min(1,(value-start)/(end-start)));
  return t*t*(3-2*t);
}

export function sceneFrame({w,h,progress:p,pointerX:x,pointerY:y,time,motion}, phone, imageAspect) {
    const aspect=w/h, rootFov=Math.tan(.34);
    const orbit=ease(0,.55,p);
    const reset=ease(.43,.87,p);
    const approach=ease(.48,.89,p);
    const reveal=ease(.77,.98,p);
    const orbitPan=.078*orbit-.055*reset;
    const stableTime=motion ? time : 0;

    const desiredWidth=phone ? Math.min(w*.75,410) : Math.min(Math.max(w*.41,290),660);
    const baseDistance=1.72*h/(desiredWidth*rootFov)+.55;
    const distance=baseDistance/(1+.18*orbit+.58*approach);
    const slide=1-ease(.03,.72,p);
    const tx=(phone ? .11 : .48)*slide * distance*rootFov*aspect;
    const ty=(phone ? -.36 : -.07)*slide * distance*rootFov;
    const yaw=-.32+.98*orbit-.66*reset+x*.15+Math.sin(stableTime*.8)*.047;
    const pitch=.18+.48*orbit-.65*reset-y*.12+Math.sin(stableTime*.58)*.026;
    const roll=.10-.30*orbit+.20*reset+x*.035;
    const root= [
      rotationZ(roll),rotationY(yaw),rotationX(pitch),translate(.07,.24,-.86),
    ].reduce(multiply,translate(tx,ty,-distance));
    const turn=ease(.12,.72,p);
    const close=ease(.67,.84,p);

    return {
      aspect, phone, orbit, reveal, orbitPan,
      coverX:Math.min(1,aspect/imageAspect), coverY:Math.min(1,imageAspect/aspect),
      roomX:orbitPan+x*.032, roomY:-.031*orbit+.018*reset+y*.019,
      push:.14*orbit+.37*approach, glint:p*4.3+stableTime*.35,
      root, turn, close, p, stableTime, approach,
    };
}
export function cameraPart(part, frame) {
    const {root, turn, close, p, stableTime, orbit, approach}=frame;
      let [px,py,pz]=part.position;
      let spin=0;
      let opening=0;
      if(part.part==='focus' || part.part==='iris') {
        spin=-2.85*turn-Math.sin(stableTime*.9)*.055;
        pz+=.24*turn;
      }
      if(part.part==='iris') {
        spin+=part.blade*Math.PI*2/7+close*.51;
        opening=.425-.345*close;
      }
      if(part.part==='aperture') {
        spin=2.2*ease(.08,.74,p)+stableTime*.07;
        pz+=.037*turn;
      }
      if(part.part==='shutter' || part.part==='rewind') {
        const xCenter=part.part==='shutter' ? 1.29 : -1.27;
        spin=(part.part==='shutter' ? -1 : 1)*(2.2*orbit+.73*approach+Math.sin(stableTime)*.06);
        const xDelta=px-xCenter;
        if(Math.abs(xDelta)<.2 && Math.abs(px-xCenter)>.01) {
          px=xCenter+xDelta*Math.cos(spin);
          pz+=xDelta*Math.sin(spin);
        }
      }
      const model=[translate(px,py,pz),part.base,rotationZ(spin)].reduce(multiply,root);

    return {model, opening};
}
export function shapeRotation(angles) {
  return angles.reduce((matrix,value,index)=>multiply(matrix,[rotationX,rotationY,rotationZ][index](value)),unit());
}
