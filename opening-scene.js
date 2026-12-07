import { zenitParts } from './zenit-model.js?v=cabinet';
import { cameraPart, shapeRotation } from './opening-motion.js?v=cabinet';
import { bedroomMeshes, bedroomFrame, bedroomLightProjection, bedroomWindowPosition } from './bedroom.js?v=materials';

const vertexRoom = `
attribute vec3 a_position, a_normal;
attribute vec2 a_uv;
uniform mat4 u_project, u_lightProject;
varying vec4 v_light;
varying vec3 v_world, v_normal;
varying vec2 v_uv;
void main() {
  v_world=a_position;
  v_normal=a_normal;
  v_uv=a_uv;
  v_light=u_lightProject*vec4(a_position,1.);
  gl_Position=u_project*vec4(a_position,1.);
}`;

const fragmentRoom = `
precision highp float;
uniform vec3 u_color, u_eye;
uniform float u_kind, u_progress;
uniform sampler2D u_rug, u_art, u_textiles, u_materials, u_shadows, u_reflection;
varying vec4 v_light;
varying vec3 v_world, v_normal;
varying vec2 v_uv;
float hash(vec2 p) {
  return fract(sin(dot(p,vec2(127.1,311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float textile(vec2 p) {
  return .5+.25*sin(p.x)+.25*sin(p.y);
}
float flowers(vec2 p) {
  vec2 c=fract(p)-.5;
  float a=atan(c.y,c.x);
  float r=length(c);
  return 1.-smoothstep(.030,.085,abs(r-(.19+.085*cos(6.*a))));
}
vec3 fabric(float panel, vec2 uv) {
  vec2 at=mix(vec2(.006,.016),vec2(.994,.984),clamp(uv,0.,1.));
  return texture2D(u_textiles,vec2((panel+at.x)*.25,at.y)).rgb;
}
float footprint(vec2 p,vec2 b) {
  vec2 q=abs(p)-b;
  return length(max(q,0.))+min(max(q.x,q.y),0.);
}
vec2 mirrorRepeat(vec2 p) {
  return 1.-abs(mod(p,2.)-1.);
}
vec3 material(vec2 tile,vec2 uv) {
  return texture2D(u_materials,(tile+mix(vec2(.008),vec2(.992),mirrorRepeat(uv)))*.5).rgb;
}
float occluded(vec2 at,float depth) {
  vec2 storedDepth=texture2D(u_shadows,at).rg;
  float stored=dot(storedDepth,vec2(1.,1./255.));
  return smoothstep(-.00065,.00065,depth-stored);
}
float windowLight(float incidence) {
  vec3 p=v_light.xyz/max(.001,v_light.w)*.5+.5;
  if(v_light.w<=0. || p.x<.005 || p.x>.995 || p.y<.005 || p.y>.995 || p.z<0. || p.z>1.) return 1.;
  float pixel=mix(.0013,.0075,smoothstep(.90,.997,p.z));
  float depth=p.z-mix(.0026,.00095,incidence);
  float shade=occluded(p.xy,depth)*2.;
  shade+=occluded(p.xy+vec2(.72,-.42)*pixel,depth);
  shade+=occluded(p.xy+vec2(-.35,-.77)*pixel,depth);
  shade+=occluded(p.xy+vec2(.52,.61)*pixel,depth);
  shade+=occluded(p.xy+vec2(-.71,.27)*pixel,depth);
  shade+=occluded(p.xy+vec2(-1.05,-.37)*pixel,depth);
  shade+=occluded(p.xy+vec2(.24,-1.09)*pixel,depth);
  shade+=occluded(p.xy+vec2(.92,.88)*pixel,depth);
  shade+=occluded(p.xy+vec2(-.43,1.13)*pixel,depth);
  return 1.-shade*.10;
}
vec3 srgbToLinear(vec3 c) {
  return pow(max(c,vec3(0.)),vec3(2.18));
}
vec3 film(vec3 c) {
  return pow(c/(1.+.18*c),vec3(1./2.18));
}
void main() {
  vec3 n=normalize(v_normal);
  vec3 v=normalize(u_eye-v_world);
  if(dot(n,v)<0.) n=-n;
  vec3 windowPosition=vec3(2.43,2.18,2.39);
  vec3 key=normalize(windowPosition-v_world);
  float bright=max(0.,dot(n,key));
  float bounce=max(0.,dot(n,normalize(vec3(-.22,-.70,.55))));
  float sky=.38+.17*max(0.,n.y)+.08*bounce;
  float groundFade=smoothstep(0.,.69,v_world.y);
  float perimeter=smoothstep(.04,.64,min(2.72-abs(v_world.x),v_world.z+.065));
  vec3 light=sky*vec3(.88,.82,.76)*mix(.78,1.,max(groundFade,perimeter));
  float falloff=1./(1.+.057*pow(length(v_world-windowPosition),1.8));
  float visibility=mix(windowLight(bright),1.,smoothstep(2.12,2.87,v_world.y)*.72);
  float daylight=(.17+1.13*bright)*falloff*mix(.38,1.,visibility);
  light+=daylight*vec3(1.13,1.08,.99);
  light+=.13*bounce*vec3(1.0,.69,.49);
  vec3 c=u_color;
  float roughness=.72;
  vec2 p=vec2(v_world.z+v_world.x*.43,v_world.y+v_world.x*.01);
  if(u_kind==1.) {
    vec2 wallUV=abs(n.y)>.75?v_world.xz:vec2(abs(n.x)>.75?v_world.z:v_world.x,v_world.y);
    vec3 wallpaper=material(vec2(1.,1.),wallUV*.80+vec2(.21,.04));
    c=mix(c,wallpaper,abs(n.y)>.75?.20:.71);
    c*=.985+.029*noise(wallUV*107.);
  } else if(u_kind==2.) {
    bool horizontal=abs(n.y)>.66;
    vec2 wood=horizontal?v_world.xz:vec2(abs(n.x)>.7?v_world.z:v_world.x,v_world.y);
    if(v_world.y<.010) {
      vec2 plank=vec2(wood.x*7.4,wood.y*1.35+floor(wood.x*7.4)*.53);
      float joint=min(fract(plank.x),fract(plank.y));
      vec3 veneer=material(vec2(0.,1.),wood*vec2(3.33,.62)+hash(floor(plank))*.51);
      c=mix(c,veneer*vec3(1.18,1.14,1.13),.58);
      c*=.69+.31*smoothstep(0.,.037,joint);
      roughness=.46;
    } else {
      vec2 furniture=horizontal?wood.yx:wood;
      vec3 veneer=material(vec2(0.,1.),furniture*vec2(3.2,1.03)+vec2(.22,.71));
      c=mix(c,veneer*vec3(.76,.83,.92),.57);
      roughness=.32+.20*veneer.g;
    }
  } else if(u_kind==3.) {
    c=texture2D(u_rug,v_uv).rgb;
    c*=.98+.047*noise(v_world.xz*375.);
  } else if(u_kind==4. || u_kind==14.) {
    vec2 tile=u_kind==4.?vec2(0.,0.):vec2(1.,0.);
    vec3 finish=material(tile,p*(u_kind==4.?4.4:6.6));
    c=mix(c,finish*vec3(.64,.67,.71),.47);
    roughness=u_kind==4.?.33+.16*finish.r:.49+.13*finish.r;
  } else if(u_kind==5.) {
    vec2 q=vec2(v_world.x+v_world.z*.61,v_world.y+v_world.z);
    c*=.956+.062*textile(q*840.)+.079*noise(q*21.);
    roughness=.81;
  } else if(u_kind==6.) {
    bool window=v_world.x>2.25;
    vec2 lace=window?vec2(v_world.z*6.7,v_world.y*6.2):vec2(v_uv.x*26.,v_uv.y*5.2);
    float motif=flowers(lace)+.50*flowers(lace+vec2(.5));
    float thread=textile(lace*138.);
    float vent=step(.52,fract(v_world.z*8.6))*.10*step(v_world.y,.58)*step(.20,v_world.y);
    if(window) {
      vec3 sheer=mix(vec3(.65,.61,.51),vec3(1.,.974,.901),smoothstep(.45,.78,v_world.y));
      c=mix(sheer,c,.24+.30*motif);
      c=mix(c,fabric(1.,v_uv),.70);
      c*=1.-vent+.035*thread-.063*motif;
      light=mix(light,vec3(1.36,1.28,1.13),.82*smoothstep(.43,1.6,v_world.y));
    } else {
      c=mix(c,fabric(3.,vec2(fract(v_uv.x*3.),v_uv.y)),.78);
      c*=.90+.11*motif+.08*thread;
    }
  } else if(u_kind==7.) {
    vec2 floral=vec2(v_world.z*7.2,v_world.y*5.);
    float motif=flowers(floral)+.45*flowers(floral+vec2(.5));
    c=mix(c,vec3(.79,.59,.41),clamp(motif*.37,0.,.7));
    c=mix(c,fabric(0.,vec2(fract(v_uv.x*2.),v_uv.y)),.71);
    c*=.96+.07*textile(p*645.);
  } else if(u_kind==8.) {
    light=vec3(1.70,1.60,1.40);
  } else if(u_kind==9.) {
    c=texture2D(u_art,v_uv).rgb;
  } else if(u_kind==13.) {
    c=mix(c,fabric(2.,v_uv),.79);
  }
  if(v_world.y<.024) {
    float underBed=1.-smoothstep(-.2,.58,footprint(v_world.xz-vec2(-.72,1.97),vec2(1.15,1.35)));
    float underTable=1.-smoothstep(-.03,.31,footprint(v_world.xz-vec2(1.04,.78),vec2(.27,.30)));
    float underTv=1.-smoothstep(-.03,.48,footprint(v_world.xz-vec2(2.13,3.98),vec2(.33,.29)));
    light*=1.-.48*underBed-.32*underTable-.17*underTv;
  }
  if(u_kind==2. && abs(v_world.y-.77)<.018) {
    vec2 nearCamera=(v_world.xz-vec2(1.04,.79))*vec2(5.5,7.0);
    light*=1.-.56*exp(-dot(nearCamera,nearCamera))* (1.-smoothstep(.50,.69,u_progress));
  }
  vec3 reflectDir=reflect(-v,n);
  vec2 envUV=clamp(vec2(.52,.56)+vec2(reflectDir.x*.43,reflectDir.y*.37),.008,.992);
  vec3 env=srgbToLinear(texture2D(u_reflection,envUV).rgb);
  float edge=pow(1.-clamp(dot(v,n),0.,1.),4.);
  float broadSpec=pow(max(dot(n,normalize(key+v)),0.),mix(91.,15.,roughness));
  float windowSpec=smoothstep(.04,.85,dot(reflectDir,key));
  float polish=(1.-roughness)*(.038+.055*edge);
  vec3 color=srgbToLinear(c)*light;
  color+=(env*.20+vec3(.79,.70,.58)*windowSpec*visibility*.21)*broadSpec*polish;
  if(u_kind==4.) color+=vec3(.38,.33,.29)*broadSpec*falloff*.045;
  if(u_kind==2.) color+=vec3(.49,.36,.27)*broadSpec*falloff*.028;
  if(u_kind==11.) color+=vec3(.85,.64,.36)*broadSpec*.29+env*(.10+.21*edge);
  if(u_kind==12.) {
    float glint=pow(max(0.,dot(reflectDir,key)),11.);
    color=mix(color*.64,env*.43,.47)+vec3(.92,.89,.86)*(.50*glint+.14*edge);
  }
  if(u_kind==10.) {
    vec2 reflection=vec2(dot(reflectDir,vec3(.72,0.,.68)),reflectDir.y);
    vec2 pane=abs(reflection-vec2(.39,.10));
    float window=(1.-smoothstep(.15,.22,pane.x))*(1.-smoothstep(.22,.32,pane.y));
    float mullions=.77+.23*smoothstep(.015,.035,abs(pane.x-.082));
    color=srgbToLinear(c)*.61+env*(.032+.17*edge)+vec3(.29,.31,.26)*window*mullions*.30;
  }
  gl_FragColor=vec4(clamp(film(color),0.,1.),1.);
}`;

const vertexShadow = `
attribute vec3 a_position;
uniform mat4 u_project;
void main() { gl_Position=u_project*vec4(a_position,1.); }
`;

const fragmentShadow = `
precision highp float;
void main() {
  float d=min(gl_FragCoord.z,.99999);
  vec2 encoded=fract(vec2(1.,255.)*d);
  encoded.x-=encoded.y/255.;
  gl_FragColor=vec4(encoded,0.,1.);
}
`;

const vertexCamera = `
attribute vec3 a_position, a_normal;
attribute vec2 a_uv;
uniform mat4 u_project, u_model;
uniform float u_opening;
varying vec3 v_world, v_local, v_normal;
varying vec2 v_uv;
void main() {
  vec3 p = a_position;
  if (u_opening > .001) {
    float r = length(p.xy);
    p.xy *= mix(u_opening, .58, clamp((r-.18)/.40,0.,1.)) / max(r,.01);
  }
  vec4 world = u_model * vec4(p,1.);
  v_world = world.xyz;
  v_local = p;
  v_normal = mat3(u_model) * a_normal;
  v_uv = a_uv;
  gl_Position = u_project * world;
}`;

const fragmentCamera = `
precision highp float;
uniform vec3 u_color, u_window, u_roomUp;
uniform float u_roughness, u_grain, u_glass, u_label, u_glint, u_skin, u_alloy, u_iris;
uniform sampler2D u_labelMap, u_environment;
varying vec3 v_world, v_local, v_normal;
varying vec2 v_uv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x), mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
vec3 roomReflection(vec3 direction) {
  vec2 uv=vec2(.52,.54)+vec2(-direction.x*.48,direction.y*.35);
  return texture2D(u_environment,clamp(uv,.02,.98)).rgb;
}
void main() {
  vec4 ink = vec4(0.);
  if (u_label > .5) {
    ink = texture2D(u_labelMap, v_uv);
    if (ink.a < .46) discard;
  }
  vec3 n = normalize(v_normal);
  vec3 v = normalize(-v_world);
  vec3 key = normalize(u_window-v_world);
  vec3 rim = normalize(vec3(.84,.50,-.50));
  vec3 fill = normalize(vec3(-.11,-.46,.88));
  vec3 ambient = roomReflection(reflect(-v,n));
  float edge = pow(1.-max(dot(n,v),0.),4.);
  float p = pow(max(dot(n,normalize(key+v)),0.), mix(182.,10.,u_roughness));
  float p2 = pow(max(dot(n,normalize(rim+v)),0.), mix(110.,12.,u_roughness));
  vec2 details = v_local.xy + v_local.z*vec2(.57,.31);
  float patina = noise(details * vec2(183.,23.));
  float stipple = texture2D(u_labelMap,v_uv).r;
  float finish = mix(.97+.065*noise(details*228.),.85+noise(details*154.)*.25,u_grain);
  vec3 pigment = u_label > .5 ? ink.rgb : u_color;
  if (u_skin > .5) pigment *= .53 + stipple * 1.51;
  vec3 warm = vec3(1.,.92,.80);
  vec3 cool = vec3(.71,.79,.88);
  vec3 color = pigment * finish * (
    .62 + .87 * max(dot(n,key),0.) * warm
        + .39 * max(dot(n,rim),0.) * cool
        + .26 * max(dot(n,fill),0.)
  );
  color += (.075 + .63*u_alloy) * ((.42*p*warm + .21*p2*cool)*(1.-.73*u_grain)
    + ambient*(.13+.24*edge)) * (1.-.89*u_label);
  color += vec3(.032,.027,.021) * edge * (1.-.68*u_label);
  color += max(0.,patina-.68)*(.14*u_alloy+.03)*(1.-u_skin)*(1.-u_label);
  if (u_skin > .5) color += p * vec3(.11,.106,.095) * (.2+stipple*.8);
  if (u_glass > .5) {
    vec2 g = v_local.xy;
    float radius = length(g);
    vec3 reflection = reflect(-v,n);
    vec2 through = g - (n.xy-v.xy)*.14;
    float r=length(through);
    float sector=mod(atan(through.y,through.x)+u_glint,.89760)-.44880;
    float aperture=smoothstep(.27-.21*u_iris,.29-.21*u_iris,r*cos(sector));
    float element=.5 + .5*cos(r*27. + .48);
    float rimCoat=smoothstep(.34,.58,radius);
    float fresnel=.08+.72*pow(1.-max(dot(n,v),0.),3.);
    vec3 horizontal=normalize(cross(u_roomUp,key));
    vec3 vertical=normalize(cross(key,horizontal));
    float facing=max(0.,dot(reflection,key));
    vec2 pane=vec2(dot(reflection,horizontal),dot(reflection,vertical))
      /max(.47,facing)+g*vec2(.18,.24);
    vec2 rectangle=abs(pane-vec2(.09,-.06));
    float window=(1.-smoothstep(.22,.315,rectangle.x))
      *(1.-smoothstep(.35,.45,rectangle.y))*smoothstep(.25,.63,facing);
    window*=.74+.26*smoothstep(.012,.035,abs(pane.x-.04));
    float ghost=exp(-26.*length(g+vec2(.23,-.04) + reflection.xy*.07));
    float glimmer=exp(-95.*dot(g-vec2(.231,-.181),g-vec2(.231,-.181)));
    color=mix(vec3(.015,.018,.018),vec3(.069,.064,.046),aperture*.75+element*.23);
    color+=ambient*(.23+.6*fresnel)*vec3(.91,1.,.94);
    color+=window*vec3(.82,.82,.72)*(.32+.40*rimCoat);
    color+=vec3(.14,.065,.168)*ghost+vec3(.10,.133,.076)*glimmer;
    color+=rimCoat*vec3(.077,.097,.079)*(.45+element*.55)+.11*p*cool;
    color*=.60+.40*mix(1.,aperture,u_iris);
  }
  gl_FragColor = vec4(clamp(color,0.,1.),1.);
}`;

function shader(gl,type,source) {
  const item=gl.createShader(type);
  gl.shaderSource(item,source);
  gl.compileShader(item);
  if (!gl.getShaderParameter(item,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(item));
  return item;
}
function program(gl,vertex,fragment,attributes,uniforms) {
  const item=gl.createProgram();
  gl.attachShader(item,shader(gl,gl.VERTEX_SHADER,vertex));
  gl.attachShader(item,shader(gl,gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(item);
  if (!gl.getProgramParameter(item,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(item));
  return {
    item,
    a: Object.fromEntries(attributes.map(name=>[name,gl.getAttribLocation(item,'a_'+name)])),
    u: Object.fromEntries(uniforms.map(name=>[name,gl.getUniformLocation(item,'u_'+name)])),
  };
}
function buffer(gl,values) {
  const id=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,id);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
  return id;
}
function texture(gl,image) {
  const id=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,id);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return id;
}
function bindTexture(gl,unitIndex,id) {
  gl.activeTexture(gl.TEXTURE0+unitIndex);
  gl.bindTexture(gl.TEXTURE_2D,id);
}
function loadImage(url) {
  const image=new Image();
  image.src=url;
  return image.decode().then(()=>image);
}

function bindMesh(gl, model, mesh) {
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh);
  for(const [key,components,offset] of [['position',3,0],['normal',3,12],['uv',2,24]]) {
    gl.enableVertexAttribArray(model.a[key]);
    gl.vertexAttribPointer(model.a[key],components,gl.FLOAT,false,32,offset);
  }
}

// Static furniture casts depth-tested shadows. The scene does not rebake them during scrolling.
function makeShadowMap(gl,furniture,projection) {
  const size=768;
  const depth=gl.createRenderbuffer();
  const framebuffer=gl.createFramebuffer();
  const color=gl.createTexture();
  bindTexture(gl,6,color);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size);
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) {
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.deleteFramebuffer(framebuffer);
    gl.deleteRenderbuffer(depth);
    gl.bindTexture(gl.TEXTURE_2D,color);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,0,0,255]));
    return color;
  }
  const shader=program(gl,vertexShadow,fragmentShadow,['position'],['project']);
  gl.enable(gl.DEPTH_TEST);
  gl.viewport(0,0,size,size);
  gl.clearColor(1.,0.,0.,1.);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(shader.item);
  gl.uniformMatrix4fv(shader.u.project,false,projection);
  gl.enableVertexAttribArray(shader.a.position);
  for(const piece of furniture) {
    // The fabric panels transmit filtered daylight from the window.
    if(piece.kind>=6 && piece.kind<=8) continue;
    gl.bindBuffer(gl.ARRAY_BUFFER,piece.mesh);
    gl.vertexAttribPointer(shader.a.position,3,gl.FLOAT,false,32,0);
    gl.drawArrays(gl.TRIANGLES,0,piece.count);
  }
  gl.disableVertexAttribArray(shader.a.position);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.bindRenderbuffer(gl.RENDERBUFFER,null);
  gl.deleteFramebuffer(framebuffer);
  gl.deleteRenderbuffer(depth);
  gl.deleteProgram(shader.item);
  return color;
}

export async function makeOpeningScene(canvas) {
  const gl=canvas.getContext('webgl',{antialias:true,alpha:false,depth:true,powerPreference:'high-performance'});
  if (!gl) return null;
  const [environment,rugImage,landscapeImage,textilesImage,materialsImage,leatherImage]=await Promise.all([
    loadImage('objects/bedroom-preview.webp'),
    loadImage('objects/bedroom-rug.webp'),
    loadImage('objects/bedroom-landscape.webp'),
    loadImage('objects/bedroom-textiles.webp'),
    loadImage('objects/bedroom-materials.webp'),
    loadImage('objects/zenit-leather.webp'),
  ]);
  const room=program(gl,vertexRoom,fragmentRoom,['position','normal','uv'],['project','lightProject','color','eye','kind','progress','rug','art','textiles','materials','shadows','reflection']);
  const camera=program(gl,vertexCamera,fragmentCamera,['position','normal','uv'],
    ['project','model','opening','color','roughness','grain','glass','label','labelMap','glint','skin','alloy','iris','environment','window','roomUp']);
  const photo=texture(gl,environment);
  const rug=texture(gl,rugImage);
  const art=texture(gl,landscapeImage);
  const textiles=texture(gl,textilesImage);
  const materials=texture(gl,materialsImage);
  const leather=texture(gl,leatherImage);
  const furniture=bedroomMeshes().map(({vertices,color,kind})=>({
    color,kind,count:vertices.length/8,mesh:buffer(gl,vertices),
  }));
  const lightProjection=bedroomLightProjection();
  const shadows=makeShadowMap(gl,furniture,lightProjection);
  const parts=zenitParts().map(part=>({
    ...part,
    count:part.mesh.length/8,
    mesh:buffer(gl,part.mesh),
    label:part.texture ? texture(gl,part.texture) : null,
    base:shapeRotation(part.rotation || [0,0,0]),
  }));
  let width=0,height=0;

  function size(w,h) {
    width=w; height=h;
    const pixelRatio=Math.min(window.devicePixelRatio || 1,1.65,Math.sqrt(2000000/(w*h)));
    canvas.width=Math.max(1,Math.round(w*pixelRatio));
    canvas.height=Math.max(1,Math.round(h*pixelRatio));
    gl.viewport(0,0,canvas.width,canvas.height);
  }
  canvas.dataset.renderer='webgl';

  return function draw(input) {
    const {w,h,progress}=input;
    if (w<1 || h<1 || gl.isContextLost()) return;
    if (w!==width || h!==height) size(w,h);
    const frame=bedroomFrame(input);
    if (frame.reveal>.998) return frame;

    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(.20,.145,.107,1.);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(room.item);
    gl.uniformMatrix4fv(room.u.project,false,frame.roomProject);
    gl.uniformMatrix4fv(room.u.lightProject,false,lightProjection);
    gl.uniform3fv(room.u.eye,frame.eye);
    gl.uniform1f(room.u.progress,progress);
    bindTexture(gl,0,rug);
    bindTexture(gl,1,art);
    bindTexture(gl,3,textiles);
    bindTexture(gl,4,materials);
    bindTexture(gl,5,photo);
    bindTexture(gl,6,shadows);
    gl.uniform1i(room.u.rug,0);
    gl.uniform1i(room.u.art,1);
    gl.uniform1i(room.u.textiles,3);
    gl.uniform1i(room.u.materials,4);
    gl.uniform1i(room.u.reflection,5);
    gl.uniform1i(room.u.shadows,6);
    for(const piece of furniture) {
      gl.uniform3fv(room.u.color,piece.color);
      gl.uniform1f(room.u.kind,piece.kind);
      bindMesh(gl,room,piece.mesh);
      gl.drawArrays(gl.TRIANGLES,0,piece.count);
    }
    Object.values(room.a).forEach(location=>gl.disableVertexAttribArray(location));

    gl.useProgram(camera.item);
    gl.uniformMatrix4fv(camera.u.project,false,frame.project);
    const view=frame.view;
    const lightPosition=bedroomWindowPosition.map((_,i)=>
      view[i]*bedroomWindowPosition[0]+view[i+4]*bedroomWindowPosition[1]+view[i+8]*bedroomWindowPosition[2]+view[i+12]);
    gl.uniform3fv(camera.u.window,lightPosition);
    gl.uniform3fv(camera.u.roomUp,[view[4],view[5],view[6]]);
    gl.uniform1i(camera.u.labelMap,2);
    gl.uniform1i(camera.u.environment,0);
    bindTexture(gl,0,photo);
    bindTexture(gl,2,leather);
    gl.uniform1f(camera.u.glint,frame.glint);
    gl.uniform1f(camera.u.iris,frame.close);
    for(const part of parts) {
      const {model,opening}=cameraPart(part,frame);
      gl.uniformMatrix4fv(camera.u.model,false,model);
      gl.uniform1f(camera.u.opening,opening);
      gl.uniform3fv(camera.u.color,part.color);
      gl.uniform1f(camera.u.roughness,part.roughness??.43);
      gl.uniform1f(camera.u.grain,part.grain??0.);
      gl.uniform1f(camera.u.glass,part.glass?1:0);
      gl.uniform1f(camera.u.label,part.label?1:0);
      gl.uniform1f(camera.u.skin,part.skin?1:0);
      gl.uniform1f(camera.u.alloy,part.alloy??.27);
      if(part.skin || part.label) bindTexture(gl,2,part.label??leather);
      bindMesh(gl,camera,part.mesh);
      gl.drawArrays(gl.TRIANGLES,0,part.count);
    }
    Object.values(camera.a).forEach(location=>gl.disableVertexAttribArray(location));
    return frame;
  };
}
