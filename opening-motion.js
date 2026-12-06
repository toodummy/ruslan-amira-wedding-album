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

function projectPoint(matrix, [x,y,z], width, height) {
  const depth=-(matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14]);
  const scale=height/(2*Math.tan(.34)*depth);
  return [
    width/2+scale*(matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12]),
    height/2-scale*(matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13]),
  ];
}

export function cameraPhotograph(frame, width, height) {
  // These landmarks register the reference photograph to the shelf and the hot shoe.
  const photoFoot=[542,944], photoShoe=[690,5];
  const foot=projectPoint(frame.root,[-.07,-1.080,1.41],width,height);
  const shoe=projectPoint(frame.root,[.07,1.61,-.075],width,height);
  const dx=shoe[0]-foot[0], dy=foot[1]-shoe[1];
  const photoDx=photoShoe[0]-photoFoot[0], photoDy=photoFoot[1]-photoShoe[1];
  return {
    foot,
    scale:Math.hypot(dx,dy)/Math.hypot(photoDx,photoDy),
    angle:Math.atan2(dx,dy)-Math.atan2(photoDx,photoDy),
    origin:[photoFoot[0]/1230*100,photoFoot[1]/949*100],
    opacity:1-ease(.22,.325,frame.p),
    textureMix:1-ease(.325,.44,frame.p),
  };
}

export function sceneFrame({w,h,progress:p,pointerX:x,pointerY:y,time,motion}, phone, imageAspect) {
    const aspect=w/h, rootFov=Math.tan(.34);
    const rise=ease(.025,.31,p);
    const orbit=ease(.14,.58,p);
    const reset=ease(.49,.87,p);
    const approach=ease(.53,.89,p);
    const reveal=ease(.77,.98,p);
    const orbitPan=.078*orbit-.055*reset;
    const stableTime=motion ? time : 0;

    const desiredWidth=phone ? Math.min(w*.73,400) : Math.min(Math.max(w*.39,285),635);
    const baseDistance=1.72*h/(desiredWidth*rootFov)+.55;
    const distance=baseDistance/(1+.18*orbit+.58*approach);
    const slide=1-ease(.09,.75,p);
    const restX=(phone ? .06 : .43)*baseDistance*rootFov*aspect;
    const restY=(phone ? -.23 : -.10)*baseDistance*rootFov;
    const restYaw=-.47;
    const restPitch=.22;
    const tx=restX*slide;
    const ty=restY*(1-rise)+.30*rise*(1-reset);
    const yaw=restYaw+1.18*orbit-.71*reset+rise*(x*.12+Math.sin(stableTime*.8)*.033);
    const pitch=restPitch+.40*orbit-.65*reset+rise*(-y*.10+Math.sin(stableTime*.58)*.02);
    const roll=.075*rise-.25*orbit+.175*reset+x*.027*rise;
    const root= [
      rotationZ(roll),rotationY(yaw),rotationX(pitch),translate(.07*rise,.11*rise,-.75*rise),
    ].reduce(multiply,translate(tx,ty,-distance));
    const shelfDrop=ease(.04,.55,p);
    const shelfRoot=[
      rotationY(restYaw+.11*shelfDrop),rotationX(restPitch),
    ].reduce(multiply,translate(restX-.45*shelfDrop,restY-1.72*baseDistance*rootFov*shelfDrop,-baseDistance));
    const turn=ease(.18,.74,p);
    const focusSpin=2.65*turn+Math.sin(stableTime*.9)*.030*rise;
    const close=ease(.67,.84,p);

    return {
      aspect, phone, orbit, reveal, orbitPan,
      coverX:Math.min(1,aspect/imageAspect), coverY:Math.min(1,imageAspect/aspect),
      roomX:orbitPan+x*.032, roomY:-.031*orbit+.018*reset+y*.019,
      push:.14*orbit+.37*approach, glint:p*4.3,
      root, shelfRoot, shelfDrop, seatShadow:1-ease(.035,.29,p), rise,
      geometryOpacity:ease(.29,.325,p),
      turn, focusSpin, close, p, approach,
    };
}
export function cameraPart(part, frame) {
    const {root, shelfRoot, turn, focusSpin, close, p, orbit, approach}=frame;
      if (part.shelf) return {model:multiply(shelfRoot,part.base),opening:0};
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
