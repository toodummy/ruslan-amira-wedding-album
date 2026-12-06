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

// The free end of the cabinet's book shelf in the room image and depth map.
const cabinet = { x:455/1673, y:1-548/940, depth:.40, cameraWidth:92/1673 };

export function sceneFrame({w,h,progress:p,pointerX:x,pointerY:y,time,motion}, imageAspect) {
  const aspect=w/h, fov=Math.tan(.34);
  const portrait=1-ease(.64,.97,aspect);
  const lift=ease(.015,.26,p);
  const pull=ease(.04,.56,p);
  const orbit=ease(.24,.64,p);
  const reset=ease(.55,.88,p);
  const approach=ease(.57,.90,p);
  const reveal=ease(.77,.98,p);
  const stableTime=motion ? time : 0;

  const coverX=Math.min(1,aspect/imageAspect), coverY=Math.min(1,imageAspect/aspect);
  const roomCenterX=.487-.216*portrait+.16*portrait*pull;
  const roomCenterY=.49;
  const roomX=.062*orbit-.030*reset+x*(.010+.016*lift);
  const roomY=-.027*orbit+.017*reset+y*(.007+.012*lift);
  const push=.08*lift+.14*orbit+.37*approach;
  const zoom=1.075+push*.20;
  const cabinetScale=zoom/(1+cabinet.depth*push*.11);
  const parallax=.18+.92*cabinet.depth;
  const shelfX=.5+(cabinet.x-roomCenterX-roomX*parallax)*cabinetScale/coverX;
  const shelfY=.5+(cabinet.y-roomCenterY-roomY*parallax)*cabinetScale/coverY;
  const restWidth=w*cabinet.cameraWidth*1.075/coverX;

  const closeWidth=portrait>.5 ? Math.min(w*.73,400) : Math.min(w*.39,635);
  const restDistance=1.72*h/(restWidth*fov)+.55;
  const closeDistance=1.72*h/(closeWidth*fov)+.55;
  const distance=restDistance*Math.pow(closeDistance/restDistance,pull)/(1+.16*orbit+.70*approach);
  const drift=ease(.035,.49,p);
  const aimX=shelfX+(.5-shelfX)*drift;
  const aimY=shelfY+(.5-shelfY)*drift+.044*lift*(1-reset);
  const yaw=-.15+.93*orbit-.78*reset+lift*x*.10;
  const pitch=.13+.41*orbit-.54*reset+lift*(-y*.08+Math.sin(stableTime*.58)*.017);
  const roll=.25-.41*orbit+.16*reset+x*.021*lift;
  const orientation=[rotationZ(roll),rotationY(yaw),rotationX(pitch)].reduce(multiply);
  const supportX=orientation[4]*-1.078+orientation[8]*.38;
  const supportY=orientation[5]*-1.078+orientation[9]*.38;
  const supportZ=orientation[6]*-1.078+orientation[10]*.38;
  const grounded=1-lift;
  const anchorDepth=distance-supportZ*grounded;
  const tx=(aimX-.5)*2*fov*aspect*anchorDepth-supportX*grounded;
  const ty=(aimY-.5)*2*fov*anchorDepth-supportY*grounded;
  const root=multiply(translate(tx,ty,-distance),orientation);
  const shadowWidth=cabinet.cameraWidth*cabinetScale/coverX;
  const shadow=[shelfX,shelfY,shadowWidth*.53,shadowWidth*aspect*.13];
  const seatShadow=1-ease(.015,.16,p);
  const turn=ease(.26,.76,p);
  const focusSpin=2.65*turn+Math.sin(stableTime*.9)*.030*lift;
  const close=ease(.67,.84,p);

  return {
    aspect, portrait, orbit, reveal, coverX, coverY,
    roomCenterX, roomCenterY, zoom, roomX, roomY, push, shadow, seatShadow,
    glint:p*4.3, root, turn, focusSpin, close, p, approach,
  };
}
export function cameraPart(part, frame) {
    const {root, turn, focusSpin, close, p, orbit, approach}=frame;
      let [px,py,pz]=part.position;
      let spin=0;
      let opening=0;
      if(part.part==='focus' || part.part==='iris') {
        spin=-focusSpin;
        pz+=.18*turn;
      }
      if(part.part==='iris') {
        spin+=part.blade*Math.PI*2/7+close*.51;
        opening=.425-.345*close;
      }
      if(part.part==='aperture') {
        spin=2.2*ease(.13,.74,p);
        pz+=.037*turn;
      }
      if(part.part==='shutter' || part.part==='rewind') {
        const xCenter=part.part==='shutter' ? 1.29 : -1.27;
        const zCenter=part.part==='shutter' ? .02 : -.035;
        spin=(part.part==='shutter' ? -1 : 1)*(2.2*orbit+.73*approach);
        const dx=px-xCenter, dz=pz-zCenter;
        px=xCenter+dx*Math.cos(spin)-dz*Math.sin(spin);
        pz=zCenter+dx*Math.sin(spin)+dz*Math.cos(spin);
      }
      const model=[translate(px,py,pz),part.base,rotationZ(spin)].reduce(multiply,root);

    return {model, opening};
}
export function shapeRotation(angles) {
  return angles.reduce((matrix,value,index)=>multiply(matrix,[rotationX,rotationY,rotationZ][index](value)),unit());
}
