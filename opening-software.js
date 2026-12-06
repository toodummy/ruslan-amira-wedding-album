import { zenitParts } from './zenit-model.js';
import { cameraPart, sceneFrame, shapeRotation } from './opening-motion.js';

const clamp = (x,min=0,max=1) => Math.min(max,Math.max(min,x));
const scaleZ = Math.tan(.34);

function imagePixels(image) {
  const temp=document.createElement('canvas');
  temp.width=image.width;
  temp.height=image.height;
  const ctx=temp.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  return ctx.getImageData(0,0,temp.width,temp.height);
}

function lightVertex(x,y,z,roughness) {
  const key=Math.max(0,-.409*x+.490*y+.770*z);
  const rim=Math.max(0,.808*x+.481*y-.337*z);
  const fill=Math.max(0,-.11*x-.46*y+.88*z);
  const reflection=Math.max(0,-.214*x+.257*y+.941*z);
  return [.48+.62*key+.30*rim+.25*fill, Math.pow(reflection,16+64*(1-roughness))*.30];
}

function projectPart(part, model, opening, width, height) {
  const mesh=part.mesh, projected=part.projected;
  const length=mesh.length;
  const focal=height/(2*scaleZ);
  for(let i=0,j=0;i<length;i+=8,j+=9) {
    let x=mesh[i],y=mesh[i+1];
    const z=mesh[i+2];
    if(opening>0) {
      const r=Math.hypot(x,y);
      const f=(opening+(.58-opening)*clamp((r-.18)/.40))/Math.max(r,.01);
      x*=f; y*=f;
    }
    const nx=mesh[i+3],ny=mesh[i+4],nz=mesh[i+5];
    const dx=model[0]*nx+model[4]*ny+model[8]*nz;
    const dy=model[1]*nx+model[5]*ny+model[9]*nz;
    const dz=model[2]*nx+model[6]*ny+model[10]*nz;
    const inv=-1/(model[2]*x+model[6]*y+model[10]*z+model[14]);
    projected[j]=width*.5+focal*inv*(model[0]*x+model[4]*y+model[8]*z+model[12]);
    projected[j+1]=height*.5-focal*inv*(model[1]*x+model[5]*y+model[9]*z+model[13]);
    projected[j+2]=inv;
    projected[j+3]=mesh[i+6]*inv;
    projected[j+4]=mesh[i+7]*inv;
    const [diffuse,specular]=lightVertex(dx,dy,dz,part.roughness??.43);
    projected[j+5]=diffuse;
    projected[j+6]=specular;
    projected[j+7]=x*inv;
    projected[j+8]=y*inv;
  }
}

function rasterize(part, pixels, zbuffer, width, height, glint) {
  const object=part.projected;
  const label=part.label;
  const skin=part.skin;
  const glass=part.glass;
  const grain=part.grain??0;
  const [red,green,blue]=part.color.map(x=>255*x);
  for(let i=0;i<object.length;i+=27) {
    const j=i+9,k=i+18;
    const x0=object[i],y0=object[i+1];
    const x1=object[j],y1=object[j+1];
    const x2=object[k],y2=object[k+1];
    const area=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0);
    if(Math.abs(area)<.025) continue;
    const loX=Math.max(0,Math.floor(Math.min(x0,x1,x2))),hiX=Math.min(width-1,Math.ceil(Math.max(x0,x1,x2)));
    const loY=Math.max(0,Math.floor(Math.min(y0,y1,y2))),hiY=Math.min(height-1,Math.ceil(Math.max(y0,y1,y2)));
    if(loX>hiX || loY>hiY) continue;
    const bStep=(y2-y0)/area,cStep=(y0-y1)/area;
    const aZ=object[i+2],bZ=object[j+2],cZ=object[k+2];
    const aU=object[i+3],bU=object[j+3],cU=object[k+3];
    const aV=object[i+4],bV=object[j+4],cV=object[k+4];
    const aL=object[i+5],bL=object[j+5],cL=object[k+5];
    const aS=object[i+6],bS=object[j+6],cS=object[k+6];
    for(let y=loY;y<=hiY;y++) {
      const dy=y+.5-y0,dx=loX+.5-x0;
      let b=(dx*(y2-y0)-dy*(x2-x0))/area;
      let c=((x1-x0)*dy-(y1-y0)*dx)/area;
      for(let x=loX,pixel=y*width+loX;x<=hiX;x++,pixel++,b+=bStep,c+=cStep) {
        const a=1-b-c;
        if(a<0 || b<0 || c<0) continue;
        const depth=a*aZ+b*bZ+c*cZ;
        if(depth<=zbuffer[pixel]) continue;
        const pointer=pixel*4;
        const diffuse=a*aL+b*bL+c*cL;
        const specular=(a*aS+b*bS+c*cS)*255*(1-.82*grain);
        if(label || skin) {
          const u=clamp((a*aU+b*bU+c*cU)/depth);
          const v=clamp((a*aV+b*bV+c*cV)/depth);
          const map=label??skin;
          const tx=Math.min(map.width-1,Math.floor(u*map.width));
          const ty=Math.min(map.height-1,Math.floor((1-v)*map.height));
          const at=(ty*map.width+tx)*4;
          if(label) {
            if(map.data[at+3]<120) continue;
            const ink=.52+diffuse*.42;
            pixels[pointer]=map.data[at]*ink;
            pixels[pointer+1]=map.data[at+1]*ink;
            pixels[pointer+2]=map.data[at+2]*ink;
          } else {
            const finish=diffuse*(.56+.007*map.data[at]);
            pixels[pointer]=red*finish+specular;
            pixels[pointer+1]=green*finish+specular*.88;
            pixels[pointer+2]=blue*finish+specular*.73;
          }
        } else if(glass) {
          const gx=(a*object[i+7]+b*object[j+7]+c*object[k+7])/depth;
          const gy=(a*object[i+8]+b*object[j+8]+c*object[k+8])/depth;
          const radius=Math.hypot(gx,gy);
          const sparkle=clamp((.36-Math.abs(gx+.15-Math.sin(glint)*.11))/.05)
            *clamp((.22-Math.abs(gy-.17))/.045);
          const panes=(Math.abs(gx+.12)>.023 && Math.abs(gy-.14)>.018) ? 1 : .53;
          const circles=Math.sin(radius*49+glint*1.5)*3;
          const value=11+radius*radius*80+sparkle*79*panes+circles+specular*.20;
          pixels[pointer]=value*1.09;
          pixels[pointer+1]=value*.91;
          pixels[pointer+2]=value*.68;
        } else {
          const texture=(((x*217+y*391)^(x*y*17))&63)/63-.5;
          const finish=diffuse*(.98+texture*(.10+grain*.39));
          pixels[pointer]=red*finish+specular;
          pixels[pointer+1]=green*finish+specular*.88;
          pixels[pointer+2]=blue*finish+specular*.73;
        }
        zbuffer[pixel]=depth;
      }
    }
  }
}

function renderRoom(frame, width, height, photo, depth, pixels, lights) {
  const centerX=.51+.052*frame.phone;
  const centerY=.51;
  const zoom=1.13+frame.push*.20;
  const driftX=frame.roomX, driftY=-frame.roomY;
  const depthPush=frame.push*.11;
  for(let y=0;y<height;y++) {
    const v=(y/height-.5)*frame.coverY/zoom+centerY;
    const depthY=Math.round(clamp(v)*(depth.height-1))*depth.width;
    for(let x=0,index=y*width;x<width;x++,index++) {
      const u=(x/width-.5)*frame.coverX/zoom+centerX;
      const atDepth=(depthY+Math.round(clamp(u)*(depth.width-1)))*4;
      const near=depth.data[atDepth]/255;
      const px=clamp(u+driftX*(.18+.92*near)+(u-centerX)*near*depthPush);
      const py=clamp(v+driftY*(.18+.92*near)+(v-centerY)*near*depthPush);
      const at=(Math.round(py*(photo.height-1))*photo.width+Math.round(px*(photo.width-1)))*4;
      const light=lights[index], p=index*4;
      const luma=.3*photo.data[at]+.59*photo.data[at+1]+.11*photo.data[at+2];
      pixels[p]=(.87*photo.data[at]+.13*luma)*light+10;
      pixels[p+1]=(.87*photo.data[at+1]+.13*luma)*light*.94+6;
      pixels[p+2]=(.87*photo.data[at+2]+.13*luma)*light*.85+3;
      pixels[p+3]=255;
    }
  }
}

export function makeSoftwareScene(canvas,roomImage,depthImage,leatherImage) {
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx) return null;
  const photo=imagePixels(roomImage), depth=imagePixels(depthImage), leather=imagePixels(leatherImage);
  const photoAspect=photo.width/photo.height;
  const parts=zenitParts().map(part=>({
    ...part,
    base:shapeRotation(part.rotation||[0,0,0]),
    label:part.texture?imagePixels(part.texture):null,
    skin:part.skin?leather:null,
    projected:new Float32Array(part.mesh.length/8*9),
  }));
  let width=0,height=0,displayW=0,displayH=0,phone=0;
  let image,zbuffer,lights;

  function resize(w,h) {
    displayW=w;
    displayH=h;
    phone=w<=760 && h>w ? 1 : 0;
    const resolution=Math.min(1,Math.sqrt(635000/(w*h)));
    width=canvas.width=Math.max(1,Math.floor(w*resolution));
    height=canvas.height=Math.max(1,Math.floor(h*resolution));
    image=ctx.createImageData(width,height);
    zbuffer=new Float32Array(width*height);
    lights=new Float32Array(width*height);
    for(let y=0,i=0;y<height;y++) {
      const v=1-y/height;
      for(let x=0;x<width;x++,i++) {
        const u=x/width;
        const left=clamp(u/.8);
        const top=clamp((v-.18)/.57);
        const bottom=clamp(v/.32);
        const vignette=1-.29*clamp((Math.hypot(u-.55,v-.53)-.27)/.46);
        lights[i]=(phone?.74-.35*top:.35+.52*left)*(.60+.40*bottom)*vignette;
      }
    }
  }

  canvas.dataset.renderer='software';
  return function draw(state) {
    if(state.w<1 || state.h<1) return;
    if(state.w!==displayW || state.h!==displayH) resize(state.w,state.h);
    const frame=sceneFrame(state,phone,photoAspect);
    renderRoom(frame,width,height,photo,depth,image.data,lights);
    if(frame.reveal<.998) {
      zbuffer.fill(0);
      for(const part of parts) {
        const {model,opening}=cameraPart(part,frame);
        projectPart(part,model,opening,width,height);
        rasterize(part,image.data,zbuffer,width,height,frame.glint);
      }
    }
    ctx.putImageData(image,0,0);
  };
}
