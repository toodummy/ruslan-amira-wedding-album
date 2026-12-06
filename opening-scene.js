import { zenitParts } from './zenit-model.js';
import { cameraPart, perspective, sceneFrame, shapeRotation } from './opening-motion.js';
import { makeSoftwareScene } from './opening-software.js';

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
uniform float u_roughness, u_grain, u_glass, u_label, u_glint, u_skin;
uniform sampler2D u_labelMap;
varying vec3 v_world, v_local, v_normal;
varying vec2 v_uv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x), mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main() {
  vec4 ink = vec4(0.);
  if (u_label > .5) {
    ink = texture2D(u_labelMap, v_uv);
    if (ink.a < .46) discard;
  }
  vec3 n = normalize(v_normal);
  vec3 v = normalize(-v_world);
  vec3 key = normalize(vec3(-.72,.88,1.34));
  vec3 rim = normalize(vec3(.84,.5,-.35));
  vec3 fill = normalize(vec3(-.11,-.46,.88));
  float p = pow(max(dot(n,normalize(key+v)),0.), mix(95.,11.,u_roughness));
  float p2 = pow(max(dot(n,normalize(rim+v)),0.), mix(74.,12.,u_roughness));
  float pebble = noise(v_local.xy*151. + v_local.z*2.7);
  float finish = mix(.87 + .22 * noise(v_local.xy*260.+v_local.z*3.), .74 + pebble*.52, u_grain);
  vec3 pigment = u_label > .5 ? ink.rgb : u_color;
  if (u_skin > .5) pigment *= .63 + texture2D(u_labelMap, v_uv).r * 1.21;
  vec3 warm = vec3(1.0,.83,.66);
  vec3 cool = vec3(.62,.72,.82);
  vec3 color = pigment * finish * (
    .50 + .62 * max(dot(n,key),0.) * warm
        + .42 * max(dot(n,rim),0.) * cool
        + .22 * max(dot(n,fill),0.)
  );
  color += (.40*p*warm + .36*p2*cool) * (1.-.83*u_grain) * (1.-.85*u_label);
  if (u_glass > .5) {
    vec2 g = v_local.xy;
    float radius = length(g);
    vec3 reflection = reflect(-v,n);
    float fresnel = pow(1.-max(dot(n,v),0.),3.);
    float sweep = sin(radius*49. + u_glint*1.7);
    float window = (1.-smoothstep(.16,.19,abs(g.x + .14 + reflection.x*.18)))
      * (1.-smoothstep(.22,.25,abs(g.y - .17 + reflection.y*.25)));
    window *= .66 + .34*smoothstep(.01,.035,abs(g.x+.13));
    float bounce = exp(-12.*length(g-vec2(.21,-.19)));
    float rimCoat = smoothstep(.23,.59,radius);
    color = mix(vec3(.041,.046,.039), vec3(.10,.095,.073), rimCoat);
    color += vec3(.31,.22,.11)*fresnel + window*vec3(.44,.36,.25);
    color += vec3(.23,.15,.07)*bounce + sweep*.017 + p*.10*cool;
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

export async function makeOpeningScene(canvas) {
  const gl=canvas.getContext('webgl',{antialias:true, alpha:false, depth:true, powerPreference:'high-performance'});
  const [roomImage,depthImage,leatherImage]=await Promise.all([
    loadImage('objects/living-room-scene.webp'),
    loadImage('objects/living-room-depth.webp'),
    loadImage('objects/zenit-leather.webp'),
  ]);
  if (!gl) return makeSoftwareScene(canvas,roomImage,depthImage,leatherImage);
  const room=program(gl,vertexRoom,fragmentRoom,['position'],['photo','depth','cover','pan','push','phone']);
  const camera=program(gl,vertexCamera,fragmentCamera,['position','normal','uv'],
    ['project','model','opening','color','roughness','grain','glass','label','labelMap','glint','skin']);
  const quad=buffer(gl,[-1,-1,1,-1,-1,1,1,1]);
  const photo=texture(gl,roomImage);
  const depth=texture(gl,depthImage);
  const leather=texture(gl,leatherImage);
  const parts=zenitParts().map(part=>({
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
    if (reveal>.998) return;

    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(camera.item);
    gl.uniformMatrix4fv(camera.u.project,false,perspective(aspect));
    gl.uniform1i(camera.u.labelMap,2);
    bindTexture(gl,2,leather);
    gl.uniform1f(camera.u.glint,frame.glint);
    for(const part of parts) {
      const {model, opening}=cameraPart(part,frame);
      gl.uniformMatrix4fv(camera.u.model,false,model);
      gl.uniform1f(camera.u.opening,opening);
      gl.uniform3fv(camera.u.color,part.color);
      gl.uniform1f(camera.u.roughness,part.roughness??.43);
      gl.uniform1f(camera.u.grain,part.grain??0.);
      gl.uniform1f(camera.u.glass,part.glass?1:0);
      gl.uniform1f(camera.u.label,part.label?1:0);
      gl.uniform1f(camera.u.skin,part.skin?1:0);
      if(part.skin || part.label) bindTexture(gl,2,part.label??leather);
      gl.bindBuffer(gl.ARRAY_BUFFER,part.mesh);
      for(const [name,count,offset] of [['position',3,0],['normal',3,12],['uv',2,24]]) {
        gl.enableVertexAttribArray(camera.a[name]);
        gl.vertexAttribPointer(camera.a[name],count,gl.FLOAT,false,32,offset);
      }
      gl.drawArrays(gl.TRIANGLES,0,part.count);
    }
    Object.values(camera.a).forEach(location=>gl.disableVertexAttribArray(location));
  };
}
