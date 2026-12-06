import { shelfParts, zenitParts } from './zenit-model.js?v=shelf';
import { cameraPart, cameraPhotograph, perspective, sceneFrame, shapeRotation } from './opening-motion.js?v=photo-opening';
import { makeSoftwareScene } from './opening-software.js?v=photo-opening';

const vertexRoom = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * .5 + .5;
  gl_Position = vec4(a_position, 0., 1.);
}`;

const fragmentRoom = `
precision mediump float;
uniform sampler2D u_photo, u_depth;
uniform vec2 u_cover, u_pan;
uniform float u_push, u_phone;
varying vec2 v_uv;
void main() {
  vec2 center = vec2(.51 + .052 * u_phone, .49);
  vec2 p = (v_uv - .5) * u_cover / (1.13 + u_push * .20) + center;
  // Window, upholstery, cabinets and rug have distinct, calibrated depths.
  float depth = texture2D(u_depth, p).r;
  vec2 offset = u_pan * (.18 + .92 * depth) + (p - center) * depth * u_push * .11;
  vec2 warped = p + offset;
  float adjusted = texture2D(u_depth, warped).r;
  warped = p + mix(offset, u_pan * (.18 + .92 * adjusted) + (p - center) * adjusted * u_push * .11, .38);
  vec3 tone = texture2D(u_photo, warped).rgb;
  float luma = dot(tone, vec3(.299, .587, .114));
  tone = mix(vec3(luma), tone, .83) * vec3(1., .94, .85);
  float left = smoothstep(.01,.78,v_uv.x);
  float top = smoothstep(.18,.75,v_uv.y);
  float bottom = smoothstep(.0,.32,v_uv.y);
  float falloff = 1. - .31 * smoothstep(.27,.75,length(v_uv-vec2(.55,.53)));
  float light = mix(.35 + .52 * left, .74 - .35 * top, u_phone) * (.60 + .40 * bottom);
  gl_FragColor = vec4(tone * light * falloff + vec3(.038,.022,.013), 1.);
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
uniform vec3 u_color;
uniform float u_roughness, u_grain, u_glass, u_label, u_glint, u_skin, u_alloy, u_wood, u_contact, u_iris, u_spin;
uniform float u_geometryOpacity;
uniform float u_photoMix;
uniform vec2 u_photoAnchor, u_photoSize, u_photoRotation;
uniform sampler2D u_labelMap, u_environment, u_optics;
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
  vec4 cameraPhoto=vec4(0.);
  if (u_photoMix > 0. && u_wood < .5) {
    vec2 offset=(gl_FragCoord.xy-u_photoAnchor)*vec2(1.,-1.);
    vec2 local=mat2(u_photoRotation.x,-u_photoRotation.y,u_photoRotation.y,u_photoRotation.x)*offset;
    vec2 uv=(local/u_photoSize)*vec2(1.,-1.)+vec2(542./1230.,1.-944./949.);
    if (all(greaterThanEqual(uv,vec2(0.))) && all(lessThanEqual(uv,vec2(1.)))) cameraPhoto=texture2D(u_optics,uv);
  }
  float coverage=max(u_geometryOpacity,cameraPhoto.a*u_photoMix);
  if (coverage < 1. &&
      fract(52.9829189 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))) > coverage) discard;
  vec4 ink = vec4(0.);
  if (u_label > .5) {
    ink = texture2D(u_labelMap, v_uv);
    if (ink.a < .46) discard;
  }
  vec3 n = normalize(v_normal);
  vec3 v = normalize(-v_world);
  vec3 key = normalize(vec3(-.47,.88,.73));
  vec3 rim = normalize(vec3(.84,.50,-.50));
  vec3 fill = normalize(vec3(-.11,-.46,.88));
  vec3 ambient = roomReflection(reflect(-v,n));
  float edge = pow(1.-max(dot(n,v),0.),4.);
  float p = pow(max(dot(n,normalize(key+v)),0.), mix(182.,10.,u_roughness));
  float p2 = pow(max(dot(n,normalize(rim+v)),0.), mix(110.,12.,u_roughness));
  vec2 details = v_local.xy + v_local.z*vec2(.57,.31);
  float patina = noise(details * vec2(183.,23.));
  float stipple = texture2D(u_labelMap,v_uv).r;
  float finish = mix(.94+.12*noise(details*228.),.72+noise(details*154.)*.55,u_grain);
  vec3 pigment = u_label > .5 ? ink.rgb : u_color;
  if (u_skin > .5) pigment *= .53 + stipple * 1.51;
  vec3 warm = vec3(1.,.92,.80);
  vec3 cool = vec3(.71,.79,.88);
  vec3 color = pigment * finish * (
    .60 + .69 * max(dot(n,key),0.) * warm
        + .39 * max(dot(n,rim),0.) * cool
        + .26 * max(dot(n,fill),0.)
  );
  color += (.10 + .65*u_alloy) * ((.38*p*warm + .32*p2*cool)*(1.-.80*u_grain)
    + ambient*(.20+.21*edge)) * (1.-.89*u_label);
  color += vec3(.032,.027,.021) * edge * (1.-.68*u_label);
  color += max(0.,patina-.68)*(.14*u_alloy+.03)*(1.-u_skin)*(1.-u_label);
  if (u_skin > .5) color += p * vec3(.11,.106,.095) * (.2+stipple*.8);
  if (u_wood > .5) {
    vec2 gap=max(abs(v_local.xz-vec2(.04,.10))-vec2(1.57,.41),0.);
    float contact=exp(-dot(gap*vec2(2.5,4.8),gap*vec2(2.5,4.8)));
    vec2 lens=(v_local.xz-vec2(-.06,.87))*vec2(1.26,1.85);
    float lensShadow=exp(-dot(lens,lens));
    float facing=max(n.y,0.);
    float occlusion=1.-u_contact*facing*max(.65*contact,.45*lensShadow);
    color=texture2D(u_labelMap,v_uv).rgb*u_color
      * (.56+.72*max(dot(n,key),0.))*occlusion;
    color+= (.13*p*warm + .06*ambient*edge) * (1.-.80*u_contact*facing*contact);
  }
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
    vec2 pane=vec2(reflection.x*.79+g.x*.18,reflection.y*.84+g.y*.20);
    vec2 rectangle=abs(pane-vec2(-.19,.25));
    float window=(1.-smoothstep(.20,.226,rectangle.x))
      *(1.-smoothstep(.27,.303,rectangle.y));
    window *= .62+.38*smoothstep(.016,.038,rectangle.x);
    float ghost=exp(-26.*length(g+vec2(.23,-.04) + reflection.xy*.07));
    float glimmer=exp(-95.*dot(g-vec2(.231,-.181),g-vec2(.231,-.181)));
    color=mix(vec3(.015,.018,.018),vec3(.069,.064,.046),aperture*.75+element*.23);
    color+=ambient*(.23+.6*fresnel)*vec3(.91,1.,.94);
    color+=window*vec3(.65,.55,.40)*(.42+.36*rimCoat);
    color+=vec3(.14,.065,.168)*ghost+vec3(.10,.133,.076)*glimmer;
    color+=rimCoat*vec3(.077,.097,.079)*(.45+element*.55)+.11*p*cool;
    float cs=cos(u_spin), sn=sin(u_spin);
    vec2 steady=mat2(cs,-sn,sn,cs)*g;
    vec2 glassUV=vec2(.447,.344)+steady*vec2(.183,.226)+reflection.xy*.007;
    vec3 photographed=texture2D(u_optics,glassUV).rgb;
    color=mix(color,photographed*.82+ambient*.11,.79);
    color*=.60+.40*mix(1.,aperture,u_iris);
  }
  color=mix(color,cameraPhoto.rgb*.96,cameraPhoto.a*u_photoMix);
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

export async function makeOpeningScene(canvas) {
  const gl=canvas.getContext('webgl',{antialias:true, alpha:false, depth:true, powerPreference:'high-performance'});
  const [roomImage,depthImage,leatherImage,woodImage,opticsImage]=await Promise.all([
    loadImage('objects/living-room-scene.webp'),
    loadImage('objects/living-room-depth.webp'),
    loadImage('objects/zenit-leather.webp'),
    loadImage('objects/walnut-veneer.webp'),
    loadImage('objects/zenit-cutout.webp'),
  ]);
  if (!gl) return makeSoftwareScene(canvas,roomImage,depthImage,leatherImage,woodImage,opticsImage);
  const room=program(gl,vertexRoom,fragmentRoom,['position'],['photo','depth','cover','pan','push','phone']);
  const camera=program(gl,vertexCamera,fragmentCamera,['position','normal','uv'],
    ['project','model','opening','color','roughness','grain','glass','label','labelMap','glint','skin','alloy','wood','contact','iris','environment','spin','optics','geometryOpacity','photoMix','photoAnchor','photoSize','photoRotation']);
  const quad=buffer(gl,[-1,-1,1,-1,-1,1,1,1]);
  const photo=texture(gl,roomImage);
  const depth=texture(gl,depthImage);
  const leather=texture(gl,leatherImage);
  const wood=texture(gl,woodImage);
  const optics=texture(gl,opticsImage);
  const parts=[...shelfParts(),...zenitParts()].map(part=>({
    ...part,
    count:part.mesh.length/8,
    mesh:buffer(gl,part.mesh),
    label:part.texture ? texture(gl,part.texture) : null,
    base:shapeRotation(part.rotation || [0,0,0]),
  }));
  let width=0, height=0, pixelRatio=0;
  let phone=0;


  function size(w,h) {
    width=w; height=h;
    phone=w<=760 && h>w ? 1 : 0;
    pixelRatio=Math.min(window.devicePixelRatio || 1,1.65,Math.sqrt(2350000/(w*h)));
    canvas.width=Math.max(1,Math.round(w*pixelRatio));
    canvas.height=Math.max(1,Math.round(h*pixelRatio));
    gl.viewport(0,0,canvas.width,canvas.height);
  }

  canvas.dataset.renderer='webgl';
  return function draw({w,h,progress:p, pointerX:x, pointerY:y, time, motion}) {
    if (w<1 || h<1 || gl.isContextLost()) return;
    if (w!==width || h!==height) size(w,h);
    const aspect=w/h, imageAspect=roomImage.width/roomImage.height;
    const frame=sceneFrame({w,h,progress:p,pointerX:x,pointerY:y,time,motion},phone,imageAspect);
    const pose=cameraPhotograph(frame,w,h);
    const {reveal}=frame;

    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(room.item);
    gl.bindBuffer(gl.ARRAY_BUFFER,quad);
    gl.enableVertexAttribArray(room.a.position);
    gl.vertexAttribPointer(room.a.position,2,gl.FLOAT,false,0,0);
    bindTexture(gl,0,photo);
    bindTexture(gl,1,depth);
    gl.uniform1i(room.u.photo,0);
    gl.uniform1i(room.u.depth,1);
    gl.uniform2f(room.u.cover,frame.coverX,frame.coverY);
    gl.uniform2f(room.u.pan,frame.roomX,frame.roomY);
    gl.uniform1f(room.u.push,frame.push);
    gl.uniform1f(room.u.phone,phone);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.disableVertexAttribArray(room.a.position);
    if (reveal>.998) return frame;

    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(camera.item);
    gl.uniformMatrix4fv(camera.u.project,false,perspective(aspect));
    gl.uniform1i(camera.u.labelMap,2);
    gl.uniform1i(camera.u.environment,0);
    gl.uniform1i(camera.u.optics,3);
    bindTexture(gl,3,optics);
    bindTexture(gl,2,leather);
    gl.uniform1f(camera.u.glint,frame.glint);
    gl.uniform1f(camera.u.iris,frame.close);
    gl.uniform1f(camera.u.spin,frame.focusSpin);
    gl.uniform1f(camera.u.contact,frame.seatShadow);
    gl.uniform1f(camera.u.photoMix,pose.textureMix);
    gl.uniform2f(camera.u.photoAnchor,pose.foot[0]*canvas.width/w,canvas.height-pose.foot[1]*canvas.height/h);
    gl.uniform2f(camera.u.photoSize,1230*pose.scale*canvas.width/w,949*pose.scale*canvas.height/h);
    gl.uniform2f(camera.u.photoRotation,Math.cos(pose.angle),Math.sin(pose.angle));
    for(const part of parts) {
      if(part.shelf ? frame.shelfDrop>.995 : pose.opacity===1 && frame.geometryOpacity===0) continue;
      const {model, opening}=cameraPart(part,frame);
      gl.uniformMatrix4fv(camera.u.model,false,model);
      gl.uniform1f(camera.u.opening,opening);
      gl.uniform3fv(camera.u.color,part.color);
      gl.uniform1f(camera.u.roughness,part.roughness??.43);
      gl.uniform1f(camera.u.grain,part.grain??0.);
      gl.uniform1f(camera.u.glass,part.glass?1:0);
      gl.uniform1f(camera.u.label,part.label?1:0);
      gl.uniform1f(camera.u.skin,part.skin?1:0);
      gl.uniform1f(camera.u.wood,part.shelf?1:0);
      gl.uniform1f(camera.u.alloy,part.alloy??.27);
      gl.uniform1f(camera.u.geometryOpacity,part.shelf ? 1 : frame.geometryOpacity);
      bindTexture(gl,2,part.shelf ? wood : part.label??leather);
      gl.bindBuffer(gl.ARRAY_BUFFER,part.mesh);
      for(const [name,count,offset] of [['position',3,0],['normal',3,12],['uv',2,24]]) {
        gl.enableVertexAttribArray(camera.a[name]);
        gl.vertexAttribPointer(camera.a[name],count,gl.FLOAT,false,32,offset);
      }
      gl.drawArrays(gl.TRIANGLES,0,part.count);
    }
    Object.values(camera.a).forEach(location=>gl.disableVertexAttribArray(location));
    return frame;
  };
}
