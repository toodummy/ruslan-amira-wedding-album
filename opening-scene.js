import { zenitParts } from './zenit-model.js?v=zenit-et';
import { cameraPart, multiply, shapeRotation, unit } from './opening-motion.js?v=cabinet';
import { bedroomMeshes, bedroomFrame, bedroomWindowPosition, bedroomCameraSeat, bedroomWardrobe, bedroomDresser, bedroomWindows, bedroomTvTransform } from './bedroom.js?v=leather-album';

const vertexRoom = `
attribute vec3 a_position, a_normal;
attribute vec2 a_uv;
uniform mat4 u_project, u_object;
uniform float u_vertexScale;
varying vec3 v_world, v_normal;
varying vec2 v_uv;
void main() {
  v_world=(u_object*vec4(a_position*u_vertexScale,1.)).xyz;
  v_normal=mat3(u_object)*a_normal;
  v_uv=a_uv;
  gl_Position=u_project*vec4(v_world,1.);
}`;

const fragmentRoom = `
precision highp float;
uniform vec3 u_color, u_eye, u_windowLayout, u_windowFrame, u_mirrorOptions, u_cameraSeat;
uniform float u_kind, u_progress, u_mirrorReady;
uniform sampler2D u_rug, u_art, u_fabrics, u_materials, u_bakedLight, u_reflection, u_mirror;
varying vec3 v_world, v_normal;
varying vec2 v_uv;

vec3 linearColor(vec3 color) { return pow(max(color,vec3(0.)),vec3(2.2)); }
float luminance(vec3 color) { return dot(color,vec3(.2126,.7152,.0722)); }
vec2 mirrored(vec2 uv) { return 1.-abs(mod(uv,2.)-1.); }
vec2 quadrant(vec2 tile,vec2 uv) {
  return (tile+mix(vec2(.025),vec2(.975),mirrored(uv)))*.5;
}
vec3 material(vec2 tile,vec2 uv) {
  return texture2D(u_materials,quadrant(tile,uv)).rgb;
}
vec3 fabric(vec2 tile,vec2 uv) {
  return texture2D(u_fabrics,quadrant(tile,uv)).rgb;
}

vec2 probeUV(float slice,vec2 position) {
  // Eight columns of 54x32 light probes. The image is flipped on texture upload.
  vec2 offset=vec2(mod(slice,8.)*54.,floor(slice/8.)*32.);
  return vec2((offset.x+position.x+.5)/432.,1.-(offset.y+position.y+.5)/256.);
}
vec3 lightingAt(vec3 normal) {
  vec3 inside=clamp((v_world+normal*.054-vec3(-3.51,-.055,-.08))/vec3(6.33,3.055,9.10),0.,1.);
  vec3 lattice=inside*vec3(53.,31.,63.);
  return mix(texture2D(u_bakedLight,probeUV(floor(lattice.z),lattice.xy)).rgb,
    texture2D(u_bakedLight,probeUV(min(63.,floor(lattice.z)+1.),lattice.xy)).rgb,
    fract(lattice.z));
}

vec3 relief(vec3 normal,float height) {
#ifdef ROOM_DERIVATIVES
  vec3 x=dFdx(v_world),y=dFdy(v_world);
  vec3 crossX=cross(y,normal),crossY=cross(normal,x);
  float determinant=dot(x,crossX);
  if(abs(determinant)>1.e-7) {
    vec3 slope=sign(determinant)*(dFdx(height)*crossX+dFdy(height)*crossY);
    return normalize(normal-clamp(slope/abs(determinant),vec3(-.64),vec3(.64)));
  }
#endif
  return normal;
}

vec3 specular(vec3 base,float metal,float roughness,vec3 n,vec3 v,vec3 l) {
  vec3 h=normalize(v+l);
  float nl=max(0.,dot(n,l)),nv=max(.03,dot(n,v)),nh=max(0.,dot(n,h));
  float schlick=pow(1.-clamp(dot(v,h),0.,1.),5.);
  vec3 f0=mix(vec3(.04),base,metal);
  vec3 fresnel=f0+(1.-f0)*schlick;
  float a2=pow(max(.20,roughness),4.);
  float denominator=nh*nh*(a2-1.)+1.;
  float distribution=a2/(3.141593*denominator*denominator);
  float k=(roughness+1.)*(roughness+1.)*.125;
  float visibility=(nl/(nl*(1.-k)+k))*(nv/(nv*(1.-k)+k));
  return min(vec3(1.8),fresnel*distribution*visibility/(4.*nv*max(.10,nl)))*nl;
}

vec3 toneMap(vec3 c) {
  // Gentle shoulder with room for pale linen and the sunlit window.
  return pow(max(c/(1.+.27*c),vec3(0.)),vec3(1./2.2));
}

void main() {
  if(v_world.x<u_mirrorOptions.z) discard;
  if(u_kind==18. || u_kind==22.) {
    vec2 uv=gl_FragCoord.xy*u_mirrorOptions.xy;
    vec3 image=u_mirrorReady>.5 ? texture2D(u_mirror,uv).rgb : mix(u_color,texture2D(u_reflection,v_uv).rgb,.45);
    gl_FragColor=vec4(image*vec3(.86,.88,.89)+vec3(.033,.034,.037),1.);
    return;
  }
  vec3 surface=normalize(v_normal);
  vec3 view=normalize(u_eye-v_world);
  vec3 n=dot(surface,view)<0.?-surface:surface;
  if(u_kind==20.) {
    vec3 ray=reflect(-view,n);
    float grazing=pow(1.-clamp(dot(view,n),0.,1.),4.);
    vec2 uv=clamp(vec2(.52,.54)+ray.xy*vec2(.41,.37),.01,.99);
    vec3 glow=texture2D(u_reflection,uv).rgb;
    gl_FragColor=vec4(mix(u_color*.54,glow,.12+.23*grazing),.81+.13*grazing);
    return;
  }
  vec3 c=u_color;
  float roughness=.73, metal=0., height=0., opacity=1.;
  vec2 p=vec2(v_world.z+v_world.x*.53,v_world.y+v_world.x*.03);
  if(u_kind==1.) {
    bool ceiling=abs(n.y)>.81;
    vec2 wall=ceiling?v_world.xz:vec2(abs(n.x)>.71?v_world.z:v_world.x,v_world.y);
    vec3 paper=material(vec2(1.,1.),wall*.95+vec2(.23,.11));
    c=mix(c,paper,ceiling?.21:.76);
    height=luminance(paper)*(ceiling?.0016:.0054);
    roughness=.83;
  } else if(u_kind==2.) {
    bool levelSurface=abs(n.y)>.69;
    vec2 wood=levelSurface?v_world.zx:vec2(abs(n.x)>.68?v_world.z:v_world.x,v_world.y);
    vec3 grain=material(vec2(0.,1.),wood*vec2(2.9,1.0)+vec2(.29,.70));
    c=mix(c*.72,grain*vec3(.49,.54,.58),.56);
    height=.0014*luminance(grain);
    roughness=.34+.17*luminance(grain);
  } else if(u_kind==19.) {
    // Alternating five-cell runs on a diagonal grid make the boards interlock.
    vec2 grid=vec2(v_world.x+v_world.z,v_world.z-v_world.x)*(.70710678/.116);
    vec2 cell=floor(grid);
    float run=mod(cell.x-cell.y,10.);
    bool horizontal=run<5.;
    vec2 origin=horizontal?vec2(cell.x-run,cell.y):vec2(cell.x,cell.y-(9.-run));
    vec2 board=horizontal?grid-origin:(grid-origin).yx;
    float seam=min(min(board.x,5.-board.x),min(board.y,1.-board.y));
    float seed=fract(sin(dot(origin,vec2(127.1,311.7)))*43758.5453);
    vec2 grainUV=vec2(board.y*.38+seed*2.1,board.x*.21+seed*3.4);
    float grain=luminance(material(vec2(0.,1.),grainUV));
    vec3 oak=mix(vec3(.52,.30,.135),vec3(.96,.70,.41),.34+.41*seed+.22*grain);
    c=mix(c*.94,oak,.84)*mix(.53,1.,smoothstep(.001,.017,seam));
    height=.00085*grain+.0014*smoothstep(.002,.024,seam);
    roughness=.34+.12*seed;
  } else if(u_kind==3.) {
    c=texture2D(u_rug,v_uv).rgb;
    height=luminance(c)*.0032;
    roughness=.94;
  } else if(u_kind==4. || u_kind==14.) {
    vec3 finish=material(u_kind==4.?vec2(0.,0.):vec2(1.,0.),p*(u_kind==4.?4.15:6.03));
    c=mix(c,finish*(u_kind==4.?.74:.63),.64);
    height=luminance(finish)*(u_kind==4.?.0043:.0017);
    roughness=u_kind==4.?.36+.22*luminance(finish):.49+.14*luminance(finish);
  } else if(u_kind==5. || u_kind==13.) {
    vec2 cloth=vec2(v_world.x*.98+v_world.z*.2,v_world.z*.79+v_world.y);
    vec3 weave=fabric(vec2(0.,0.),cloth*1.34);
    if(u_kind==13.) c=mix(c,weave*vec3(.95,.99,.93),.88);
    else c*=.78+.45*luminance(weave);
    height=luminance(weave)*.0036;
    roughness=.90;
  } else if(u_kind==6.) {
    bool levelSurface=abs(surface.y)>.52;
    vec2 quilt=levelSurface?v_world.xz:vec2(v_world.x+v_world.z,v_world.y);
    vec3 strands=fabric(vec2(1.,0.),quilt*2.23);
    c=mix(c,strands,.87);
    height=.0050*luminance(strands);
    roughness=.86;
  } else if(u_kind==7.) {
    vec3 silk=fabric(vec2(0.,1.),vec2(v_world.z*.83,v_world.y*1.33));
    c=mix(c,silk,.86);
    height=.0019*luminance(silk);
    roughness=.51;
  } else if(u_kind==8.) {
    if(v_world.x>2.5) {
      float sky=clamp(.88+.13*v_uv.y+.07*v_uv.x,0.,1.);
      gl_FragColor=vec4(vec3(.98,.992,1.)*sky,1.);
    } else {
      gl_FragColor=vec4(vec3(1.,.945,.806),1.);
    }
    return;
  } else if(u_kind==9. || u_kind==21.) {
    c=texture2D(u_art,v_uv).rgb;
    roughness=.64;
  } else if(u_kind==11.) {
    roughness=.31;
    metal=.73;
  } else if(u_kind==17.) {
    roughness=.44;
  } else if(u_kind==16.) {
    gl_FragColor=vec4(u_color*.73,1.);
    return;
  } else if(u_kind==15.) {
    vec3 lace=fabric(vec2(1.,1.),vec2(v_world.z*.79,v_world.y*1.22));
    float thread=smoothstep(.62,.87,luminance(lace));
    opacity=mix(.34,.89,thread);
    c=mix(vec3(.84,.824,.79),vec3(1.,.974,.912),thread);
    roughness=.88;
    height=.002*luminance(lace);
  }

  n=relief(n,height);
  vec3 fields=lightingAt(surface);
  float ambient=pow(max(.05,fields.r),1.35);
  float lightZ=mix(u_windowLayout.x,u_windowLayout.y,smoothstep(u_windowLayout.x,u_windowLayout.y,v_world.z));
  vec3 upper=normalize(vec3(2.72,2.13,lightZ)-v_world);
  vec3 lower=normalize(vec3(2.72,1.15,lightZ)-v_world);
  vec3 corner=normalize(vec3(-1.9,1.8,2.7)-v_world);
  float area=1./(1.+.072*pow(length(vec3(2.61,1.67,lightZ)-v_world),1.67));
  float up=max(0.,dot(n,upper)), down=max(0.,dot(n,lower));
  float mainLight=(.13+.77*up)*fields.g+(.082+.53*down)*fields.b;
  vec3 illumination=vec3(.41,.386,.365)*(.42+.58*ambient);
  illumination+=vec3(.96,1.03,1.11)*mainLight*area;
  illumination+=vec3(.31,.214,.148)*max(0.,dot(n,corner))*(.31+.69*ambient);
  illumination+=vec3(.14,.086,.051)*(.32+.68*ambient)*(1.-max(0.,n.y));
  if(v_world.y>.763 && v_world.y<.79 && n.y>.68) {
    vec2 contact=(v_world.xz-(u_cameraSeat.xz+vec2(.139,-.083)))*vec2(14.,21.);
    illumination*=1.-.42*exp(-dot(contact,contact));
  }

  vec3 base=linearColor(c);
  vec3 reflected=reflect(-view,n);
  float fresnel=pow(1.-clamp(dot(view,n),0.,1.),4.);
  vec2 envUV=clamp(vec2(.52,.56)+vec2(reflected.x*.43,reflected.y*.37),.01,.99);
  vec3 env=linearColor(texture2D(u_reflection,envUV).rgb);
  vec3 color=base*illumination*(1.-metal*.62);
  color+=area*fields.g*vec3(1.,1.04,1.07)*specular(base,metal,roughness,n,view,upper)*.76;
  color+=area*fields.b*vec3(.85,.91,1.)*specular(base,metal,roughness,n,view,lower)*.38;
  color+=env*(.021+.078*fresnel)*(1.-roughness)*(.5+.5*ambient);
  if(u_kind==10.) {
    float travel=(u_windowFrame.z-v_world.x)/max(.001,reflected.x);
    vec3 hit=v_world+reflected*travel;
    float horizontal=min(abs(hit.z-u_windowLayout.x),abs(hit.z-u_windowLayout.y))/u_windowLayout.z;
    float vertical=abs((hit.y-u_windowFrame.x)/(u_windowFrame.y-u_windowFrame.x)-.5);
    float window=step(.02,reflected.x)*(1.-smoothstep(.43,.52,horizontal))*(1.-smoothstep(.43,.52,vertical));
    float mullions=mix(.42,1.,smoothstep(.012,.033,horizontal));
    float sky=.60+.40*smoothstep(-.4,.75,reflected.y);
    float edge=smoothstep(.34,.70,length((v_uv-.5)*vec2(1.,.82)));
    float overhead=smoothstep(.27,.99,v_uv.y)*smoothstep(-.52,.26,reflected.y);
    color=base*(.73+.38*sky)*(1.-.29*edge)
        +vec3(.009,.010,.011)*sky*(.62+1.64*fresnel)
        +vec3(.012,.015,.016)*overhead
        +vec3(.052,.056,.056)*window*mullions*(.40+.60*fresnel);
  }
  if(u_kind==12.) {
    float glint=pow(max(0.,dot(reflected,upper)),16.);
    color=env*.67+glint*vec3(.71,.80,.86)+fresnel*vec3(.13,.18,.21);
    color=mix(color,base*.49,.18);
  }
  if(u_kind==15.) {
    float backlit=smoothstep(.41,.88,v_world.y)*(1.-smoothstep(2.54,2.65,v_world.y));
    color=mix(color,base*vec3(1.035,1.04,1.01),backlit*.86);
  }
  gl_FragColor=vec4(clamp(toneMap(color),0.,1.),opacity);
}`;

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
uniform float u_roughness, u_grain, u_glass, u_label, u_glint, u_skin, u_alloy, u_iris, u_brushed, u_finder;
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
  float grainStroke=noise(details*vec2(116.,7.));
  finish*=mix(1.,.976+.066*grainStroke,u_brushed);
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
  if(u_finder>.5) {
    float radius=length(v_local.xy)/.22;
    float rim=smoothstep(.68,1.06,radius);
    vec3 reflected=reflect(-v,n);
    float sky=.59+.41*smoothstep(-.5,.41,reflected.y);
    float viewGlint=pow(max(0.,dot(reflected,key)),13.);
    color=mix(vec3(.207,.166,.105)*sky+ambient*.085+viewGlint*vec3(.22,.204,.162),
      vec3(.039,.035,.022),rim*.78);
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
function texture(gl,image,mipmaps=false) {
  const id=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,id);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  if(mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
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

async function loadStand() {
  const response=await fetch(new URL('./objects/jvc-bronze-stand.bin?v=room-finishes',import.meta.url));
  if (!response.ok || !response.body) throw new Error('Unable to load the JVC furniture mesh.');
  const decompressed=response.body.pipeThrough(new DecompressionStream('gzip'));
  const data=await new Response(decompressed).arrayBuffer();
  const headerLength=new DataView(data).getUint32(0,true);
  const payloadOffset=4+headerLength;
  const batches=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,headerLength)));
  return batches.map(([color,kind,vertexOffset,indexOffset,count])=>({
    color,kind,count,
    vertices:new Uint8Array(data,payloadOffset+vertexOffset,indexOffset-vertexOffset),
    indices:new Uint16Array(data,payloadOffset+indexOffset,count),
  }));
}

function staticBuffer(gl,target,data) {
  const id=gl.createBuffer();
  gl.bindBuffer(target,id);
  gl.bufferData(target,data,gl.STATIC_DRAW);
  return id;
}

function bindStandMesh(gl,room,piece) {
  gl.bindBuffer(gl.ARRAY_BUFFER,piece.mesh);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,piece.indexMesh);
  // Packed vertices are three signed positions, a normalized normal, then a UV pair.
  for(const [key,size,type,normalized,offset] of [
    ['position',3,gl.SHORT,false,0],
    ['normal',3,gl.BYTE,true,6],
    ['uv',2,gl.UNSIGNED_BYTE,true,9],
  ]) {
    gl.enableVertexAttribArray(room.a[key]);
    gl.vertexAttribPointer(room.a[key],size,type,normalized,12,offset);
  }
}

function makeMirrorTarget(gl,width,height) {
  const limit=Math.min(.5,720/Math.max(width,height));
  const w=Math.max(1,Math.round(width*limit)),h=Math.max(1,Math.round(height*limit));
  const color=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,color);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const depth=gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
  const framebuffer=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const dispose=()=>{
    gl.deleteFramebuffer(framebuffer);
    gl.deleteRenderbuffer(depth);
    gl.deleteTexture(color);
  };
  if(!complete) {
    dispose();
    return null;
  }
  return {color,framebuffer,w,h,dispose};
}

const dresser=bedroomDresser;
const mirrors=[
  {...bedroomWardrobe,kind:18},
  {kind:22,mirrorX:dresser.mirrorX,near:dresser.center-dresser.mirrorWidth/2,
    far:dresser.center+dresser.mirrorWidth/2,bottom:dresser.mirrorBottom,top:dresser.mirrorTop},
].map(spec=>{
  const transform=unit();
  transform[0]=-1;
  transform[12]=2*spec.mirrorX;
  return {...spec,transform};
});

function mirrorVisible(project,{mirrorX,near,far,bottom,top}) {
  const corners=[near,far].flatMap(z=>[bottom,top].map(y=>
    [0,1,2,3].map(i=>project[i]*mirrorX+project[4+i]*y+project[8+i]*z+project[12+i])));
  return [0,1,2].every(axis=>[-1,1].every(sign=>corners.some(c=>c[3]+sign*c[axis]>=0)));
}

export async function makeOpeningScene(canvas, onLoadProgress = () => {}) {
  const gl=canvas.getContext('webgl',{antialias:true,alpha:false,depth:true,powerPreference:'high-performance'});
  if (!gl) return null;
  const assets = [
    loadImage('objects/bedroom-et-preview.webp'),
    loadImage('objects/bedroom-rug-detail.webp'),
    loadImage('objects/bedroom-landscape.webp'),
    loadImage('objects/bedside-family-photo.webp?v=white-frame').catch(()=>null),
    loadImage('objects/bedroom-fabrics.webp'),
    loadImage('objects/bedroom-materials.webp'),
    loadImage('objects/zenit-leather.webp'),
    loadImage('objects/bedroom-window-light.webp?v=room-finishes'),
    loadStand(),
  ];
  let loaded = 0;
  const results = await Promise.allSettled(assets.map(asset => asset.finally(() => {
    loaded += 1;
    onLoadProgress(loaded/assets.length);
  })));
  const failure = results.find(result => result.status === 'rejected');
  if (failure) throw failure.reason;
  const [environment,rugImage,landscapeImage,bedsideImage,fabricsImage,materialsImage,leatherImage,lightImage,standBatches] =
    results.map(result => result.value);
  const derivatives=gl.getExtension('OES_standard_derivatives');
  const prefix=derivatives ? '#extension GL_OES_standard_derivatives : enable\n#define ROOM_DERIVATIVES\n' : '';
  const room=program(gl,vertexRoom,prefix+fragmentRoom,['position','normal','uv'],['project','object','vertexScale','color','eye','kind','progress','rug','art','fabrics','materials','bakedLight','reflection','windowLayout','windowFrame','mirrorOptions','mirrorReady','mirror','cameraSeat']);
  const camera=program(gl,vertexCamera,fragmentCamera,['position','normal','uv'],
    ['project','model','opening','color','roughness','grain','glass','label','labelMap','glint','skin','alloy','iris','environment','window','roomUp','brushed','finder']);
  const photo=texture(gl,environment);
  const rug=texture(gl,rugImage,true);
  const art=texture(gl,landscapeImage);
  const bedsidePhoto=bedsideImage ? texture(gl,bedsideImage) : null;
  const fabrics=texture(gl,fabricsImage,true);
  const materials=texture(gl,materialsImage);
  const leather=texture(gl,leatherImage);
  const furniture=bedroomMeshes().map(({vertices,color,kind,motionPart})=>({
    color,kind,motionPart,count:vertices.length/8,mesh:buffer(gl,vertices),
  }));
  for (const {vertices,indices,color,kind,count} of standBatches) {
    furniture.push({color,kind,count,
      mesh:staticBuffer(gl,gl.ARRAY_BUFFER,vertices),
      indexMesh:staticBuffer(gl,gl.ELEMENT_ARRAY_BUFFER,indices),
    });
  }
  const bakedLight=texture(gl,lightImage);
  const transparent=furniture.filter(piece=>piece.kind===15 || piece.kind===20);
  const parts=zenitParts().map(part=>({
    ...part,
    count:part.mesh.length/8,
    mesh:buffer(gl,part.mesh),
    label:part.texture ? texture(gl,part.texture) : null,
    base:shapeRotation(part.rotation || [0,0,0]),
  }));
  let width=0,height=0,mirrorTargets=[];

  function size(w,h) {
    width=w; height=h;
    const pixelRatio=Math.min(window.devicePixelRatio || 1,1.65,Math.sqrt(2000000/(w*h)));
    canvas.width=Math.max(1,Math.round(w*pixelRatio));
    canvas.height=Math.max(1,Math.round(h*pixelRatio));
    gl.activeTexture(gl.TEXTURE7);
    mirrorTargets.forEach(target=>target?.dispose());
    mirrorTargets=mirrors.map(()=>makeMirrorTarget(gl,canvas.width,canvas.height));
    gl.viewport(0,0,canvas.width,canvas.height);
  }
  canvas.dataset.renderer='webgl';

  return function draw(input) {
    const {w,h,progress}=input;
    if (w<1 || h<1 || gl.isContextLost()) return;
    if (w!==width || h!==height) size(w,h);
    const frame=bedroomFrame(input);
    if (frame.finderScale>=1) return frame;

    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(.20,.145,.107,1.);
    gl.useProgram(room.item);
    gl.uniform3fv(room.u.windowLayout,[...bedroomWindows.centers,bedroomWindows.width]);
    gl.uniform3fv(room.u.windowFrame,[bedroomWindows.sill,bedroomWindows.head,bedroomWindows.glassX]);
    gl.uniform1f(room.u.progress,progress);
    gl.uniform3fv(room.u.cameraSeat,bedroomCameraSeat);
    bindTexture(gl,0,rug);

    bindTexture(gl,3,fabrics);
    bindTexture(gl,4,materials);
    bindTexture(gl,5,photo);
    bindTexture(gl,6,bakedLight);
    gl.uniform1i(room.u.rug,0);
    gl.uniform1i(room.u.art,1);
    gl.uniform1i(room.u.fabrics,3);
    gl.uniform1i(room.u.materials,4);
    gl.uniform1i(room.u.reflection,5);
    gl.uniform1i(room.u.bakedLight,6);
    const reflections=new Map();
    function drawRoomPart(piece) {
      if(piece.kind===18 || piece.kind===22) {
        const reflection=reflections.get(piece.kind);
        bindTexture(gl,7,reflection??photo);
        gl.uniform1f(room.u.mirrorReady,reflection ? 1 : 0);
      }
      if(piece.kind===9) bindTexture(gl,1,art);
      if(piece.kind===21 && bedsidePhoto) bindTexture(gl,1,bedsidePhoto);
      const transform=piece.indexMesh ? bedroomTvTransform : frame.objectTransforms[piece.motionPart??0];
      gl.uniformMatrix4fv(room.u.object,false,transform);
      gl.uniform3fv(room.u.color,piece.color);
      gl.uniform1f(room.u.kind,piece.kind===21 && !bedsidePhoto ? 0 : piece.kind);
      gl.uniform1f(room.u.vertexScale,piece.indexMesh ? 1/4096 : 1);
      if (piece.indexMesh) {
        bindStandMesh(gl,room,piece);
        gl.drawElements(gl.TRIANGLES,piece.count,gl.UNSIGNED_SHORT,0);
      } else {
        bindMesh(gl,room,piece.mesh);
        gl.drawArrays(gl.TRIANGLES,0,piece.count);
      }
    }
    function drawRoom(reflected) {
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      for(const piece of furniture) {
        if(piece.kind!==15 && piece.kind!==20 && (!reflected || (piece.kind!==18 && piece.kind!==22))) drawRoomPart(piece);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      transparent.forEach(drawRoomPart);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    gl.uniform1i(room.u.mirror,7);
    mirrors.forEach((spec,i)=>{
      const target=mirrorTargets[i];
      if(!target || !mirrorVisible(frame.roomProject,spec)) return;
      bindTexture(gl,7,photo);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target.framebuffer);
      gl.viewport(0,0,target.w,target.h);
      gl.uniformMatrix4fv(room.u.project,false,multiply(frame.roomProject,spec.transform));
      gl.uniform3fv(room.u.eye,[2*spec.mirrorX-frame.eye[0],frame.eye[1],frame.eye[2]]);
      gl.uniform3f(room.u.mirrorOptions,0,0,spec.mirrorX+.002);
      drawRoom(true);
      reflections.set(spec.kind,target.color);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniformMatrix4fv(room.u.project,false,frame.roomProject);
    gl.uniform3fv(room.u.eye,frame.eye);
    gl.uniform3f(room.u.mirrorOptions,1/canvas.width,1/canvas.height,-10);
    drawRoom(false);
    Object.values(room.a).forEach(location=>gl.disableVertexAttribArray(location));

    if(!frame.zenitVisible) return frame;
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
      gl.uniform1f(camera.u.brushed,part.brushed?1:0);
      gl.uniform1f(camera.u.finder,part.finder?1:0);
      if(part.skin || part.label) bindTexture(gl,2,part.label??leather);
      bindMesh(gl,camera,part.mesh);
      gl.drawArrays(gl.TRIANGLES,0,part.count);
    }
    Object.values(camera.a).forEach(location=>gl.disableVertexAttribArray(location));
    return frame;
  };
}
