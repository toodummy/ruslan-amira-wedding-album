import { shelfParts, zenitParts } from './zenit-model.js?v=shelf';
import { cameraPart, cameraPhotograph, sceneFrame, shapeRotation } from './opening-motion.js?v=photo-opening';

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
  return [.59+.69*key+.34*rim+.25*fill, Math.pow(reflection,13+54*(1-roughness))*.32];
}

function projectPart(part, model, opening, width, height) {
  const mesh=part.mesh, projected=part.projected;
  const length=mesh.length;
  const focal=height/(2*scaleZ);
  for(let i=0,j=0;i<length;i+=8,j+=10) {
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
    projected[j+9]=z*inv;
  }
}

function rasterize(part, pixels, zbuffer, width, height, frame, coverage) {
  const object=part.projected;
  const label=part.label;
  const map=label??part.skin??part.wood;
  const glass=part.optics;
  const cosSpin=Math.cos(frame.focusSpin), sinSpin=Math.sin(frame.focusSpin);
  const grain=part.grain??0;
  const [red,green,blue]=part.color.map(x=>255*x);
  for(let i=0;i<object.length;i+=30) {
    const j=i+10,k=i+20;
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
        const specular=(a*aS+b*bS+c*cS)*255*(.53+(part.alloy??.25)*.73)*(1-.82*grain);
        if(map) {
          const u=clamp((a*aU+b*bU+c*cU)/depth);
          const v=clamp((a*aV+b*bV+c*cV)/depth);
          const tx=Math.min(map.width-1,Math.floor(u*map.width));
          const ty=Math.min(map.height-1,Math.floor((1-v)*map.height));
          const at=(ty*map.width+tx)*4;
          if(label) {
            if(map.data[at+3]<120) continue;
            const ink=.52+diffuse*.42;
            pixels[pointer]=map.data[at]*ink;
            pixels[pointer+1]=map.data[at+1]*ink;
            pixels[pointer+2]=map.data[at+2]*ink;
          } else if(part.shelf) {
            const sx=(a*object[i+7]+b*object[j+7]+c*object[k+7])/depth;
            const sy=(a*object[i+8]+b*object[j+8]+c*object[k+8])/depth;
            const sz=(a*object[i+9]+b*object[j+9]+c*object[k+9])/depth;
            const gx=Math.max(0,Math.abs(sx-.04)-1.57)*2.5;
            const gz=Math.max(0,Math.abs(sz-.10)-.41)*4.8;
            const bodyShadow=.65*Math.exp(-(gx*gx+gz*gz));
            const lensShadow=.45*Math.exp(-(((sx+.06)*1.26)**2+((sz-.87)*1.85)**2));
            const shade=1-frame.seatShadow*Math.max(bodyShadow,lensShadow)*clamp((sy+1.215)/.135);
            const finish=diffuse*.91*shade/255;
            pixels[pointer]=map.data[at]*red*finish+specular*.15;
            pixels[pointer+1]=map.data[at+1]*green*finish+specular*.12;
            pixels[pointer+2]=map.data[at+2]*blue*finish+specular*.10;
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
          const aperture=radius*Math.cos((Math.atan2(gy,gx)+Math.PI*2+frame.glint)%.8976-.4488);
          const passed=clamp((aperture-.26+.20*frame.close)/.035);
          const coat=clamp((radius-.29)/.30);
          const steadyX=cosSpin*gx+sinSpin*gy, steadyY=cosSpin*gy-sinSpin*gx;
          const u=.447+steadyX*.183+.006*Math.sin(frame.glint);
          const v=.656-steadyY*.226+.005*Math.cos(frame.glint);
          const at=(Math.round(v*(glass.height-1))*glass.width+Math.round(u*(glass.width-1)))*4;
          const shade=.87*(1-.30*frame.close*(1-passed));
          const glow=5+coat*(7+4*Math.cos(radius*27))+specular*.12;
          pixels[pointer]=glass.data[at]*shade+glow;
          pixels[pointer+1]=glass.data[at+1]*shade+glow*.95;
          pixels[pointer+2]=glass.data[at+2]*shade+glow*.88+coat*5;
        } else {
          const texture=(((x*217+y*391)^(x*y*17))&63)/63-.5;
          const finish=diffuse*(.98+texture*(.15+grain*.39));
          const enamel=4*(part.alloy??.27);
          pixels[pointer]=red*finish+specular+enamel;
          pixels[pointer+1]=green*finish+specular*.92+enamel;
          pixels[pointer+2]=blue*finish+specular*.85+enamel;
        }
        zbuffer[pixel]=depth;
        if(coverage) coverage[pixel]=1;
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

function applyCameraPhotograph(pixels, background, coverage, optics, pose, opacity, width, height, displayW, displayH) {
  const c=Math.cos(pose.angle), s=Math.sin(pose.angle);
  const dxScale=displayW/width, dyScale=displayH/height;
  const [anchorX,anchorY]=pose.foot;
  for(let y=0,index=0;y<height;y++) {
    const dy=(y+.5)*dyScale-anchorY;
    for(let x=0;x<width;x++,index++) {
      if(!coverage[index]) continue;
      const dx=(x+.5)*dxScale-anchorX;
      const sx=542+(c*dx+s*dy)/pose.scale;
      const sy=944+(-s*dx+c*dy)/pose.scale;
      const within=sx>=0 && sx<optics.width && sy>=0 && sy<optics.height;
      const from=within?(Math.floor(sy)*optics.width+Math.floor(sx))*4:0;
      const surface=within?pose.textureMix*optics.data[from+3]/255:0;
      const solid=Math.max(opacity,surface);
      for(let offset=0;offset<3;offset++) {
        const i=index*4+offset;
        const shade=pixels[i]+(optics.data[from+offset]*.96-pixels[i])*surface;
        pixels[i]=background[i]+(shade-background[i])*solid;
      }
    }
  }
}

export function makeSoftwareScene(canvas,roomImage,depthImage,leatherImage,woodImage,opticsImage) {
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx) return null;
  const photo=imagePixels(roomImage), depth=imagePixels(depthImage), leather=imagePixels(leatherImage), wood=imagePixels(woodImage);
  const optics=imagePixels(opticsImage);
  const photoAspect=photo.width/photo.height;
  const parts=[...shelfParts(),...zenitParts()].map(part=>({
    ...part,
    base:shapeRotation(part.rotation||[0,0,0]),
    label:part.texture?imagePixels(part.texture):null,
    skin:part.skin?leather:null,
    wood:part.shelf?wood:null,
    optics:part.glass?optics:null,
    projected:new Float32Array(part.mesh.length/8*10),
  }));
  let width=0,height=0,displayW=0,displayH=0,phone=0;
  let image,zbuffer,lights,background,coverage;

  function resize(w,h) {
    displayW=w;
    displayH=h;
    phone=w<=760 && h>w ? 1 : 0;
    const resolution=Math.min(1.35,Math.sqrt(1040000/(w*h)));
    width=canvas.width=Math.max(1,Math.floor(w*resolution));
    height=canvas.height=Math.max(1,Math.floor(h*resolution));
    image=ctx.createImageData(width,height);
    background=new Uint8ClampedArray(image.data.length);
    coverage=new Uint8Array(width*height);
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
      const opacity=frame.geometryOpacity;
      const pose=cameraPhotograph(frame,state.w,state.h);
      const composite=pose.opacity<1 && pose.textureMix>0;
      let blendPending=composite;
      zbuffer.fill(0);
      if(composite) coverage.fill(0);
      for(const part of parts) {
        if(part.shelf ? frame.shelfDrop>.995 : !composite && opacity===0) continue;
        if(!part.shelf && blendPending) {
          background.set(image.data);
          blendPending=false;
        }
        const {model,opening}=cameraPart(part,frame);
        projectPart(part,model,opening,width,height);
        rasterize(part,image.data,zbuffer,width,height,frame,composite && !part.shelf ? coverage : null);
      }
      if(composite) {
        applyCameraPhotograph(image.data,background,coverage,optics,pose,opacity,width,height,state.w,state.h);
      }
    }
    ctx.putImageData(image,0,0);
    return frame;
  };
}
