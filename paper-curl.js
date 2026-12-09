const columns = 72;
const components = 6;
const vertices = new Float32Array((columns+1)*2*components);
const indices = new Uint16Array(columns*6);
for (let column=0; column<columns; column++) {
  const corner=column*2;
  indices.set([corner,corner+1,corner+2,corner+2,corner+1,corner+3],column*6);
}

function foldAngle(turn, distance) {
  const bending = 2.15*(distance-.48)+.22*Math.sin(2*Math.PI*distance);
  const angle = Math.PI*turn+Math.sin(Math.PI*turn)*bending;
  return Math.max(0,Math.min(Math.PI,angle));
}

export function paperMesh(turn, pageWidth, pageHeight) {
  const flex = Math.sin(Math.PI*turn);
  const segmentWidth = pageWidth/columns;
  let x=0, depth=0;
  for (let column=0; column<=columns; column++) {
    const u=column/columns;
    const y=pageWidth*.028*flex*Math.sin(Math.PI*u)*u;
    const shadow=flex*(.06+.22*Math.max(0,Math.sin(foldAngle(turn,u)-.22)));
    const offset=column*2*components;
    vertices.set([x,y,depth,u,0,shadow, x,y+pageHeight,depth,u,1,shadow],offset);
    const angle=foldAngle(turn,(column+.5)/columns);
    x+=Math.cos(angle)*segmentWidth;
    depth+=Math.sin(angle)*segmentWidth;
  }
  return vertices;
}

const vertexSource = `
attribute vec3 a_position;
attribute vec2 a_uv;
attribute float a_shadow;
uniform vec2 u_stage, u_origin;
uniform float u_perspective;
varying vec2 v_uv;
varying float v_shadow;
void main() {
  vec2 centered = a_position.xy + u_origin;
  float depth = a_position.z / u_perspective;
  gl_Position = vec4(centered * vec2(2.0, -2.0) / u_stage, -depth, 1.0-depth);
  v_uv = a_uv;
  v_shadow = a_shadow;
}`;

const fragmentSource = `
precision mediump float;
uniform sampler2D u_photo;
uniform vec4 u_photoRect;
uniform vec2 u_pageSize;
varying vec2 v_uv;
varying float v_shadow;
void main() {
  float u = v_uv.x;
  vec3 paper = mix(vec3(.651,.541,.384),vec3(.859,.780,.624),min(1.0,u/.07));
  paper = mix(paper,vec3(.949,.898,.780),smoothstep(.07,.26,u));
  paper = mix(paper,vec3(.925,.871,.741),smoothstep(.26,1.0,u));
  vec2 imageUV = v_uv;
  vec2 fromPhoto = max(u_photoRect.xy-imageUV,imageUV-u_photoRect.xy-u_photoRect.zw);
  vec2 outside = max(fromPhoto,0.0)*u_pageSize;
  float shadow = gl_FrontFacing ? (1.0-smoothstep(0.0,5.0,length(outside))) * .19 : 0.0;
  vec2 imagePoint = (imageUV-u_photoRect.xy) / u_photoRect.zw;
  vec3 copy = texture2D(u_photo,imagePoint).rgb;
  float hasPhoto = gl_FrontFacing ? step(max(fromPhoto.x,fromPhoto.y),0.0) : 0.0;
  vec3 color = mix(paper*(1.0-shadow),copy,hasPhoto);
  vec2 printSize = u_photoRect.zw*u_pageSize;
  vec2 printCorner = min(imagePoint,1.0-imagePoint)*printSize;
  float cornerLength = clamp(printSize.x*.11,7.0,30.0);
  float inset = (printCorner.x+printCorner.y)/cornerLength;
  float corner = hasPhoto*(1.0-smoothstep(.95,1.03,inset));
  vec3 backing = mix(vec3(.82,.66,.42),vec3(.36,.23,.13),smoothstep(.15,.80,inset));
  color = mix(color,backing,corner);
  vec2 edge = min(v_uv,1.0-v_uv)*u_pageSize;
  float rim = (1.0-smoothstep(0.0,1.4,min(edge.x,edge.y)))*.34;
  color = mix(color,vec3(.45,.32,.20),rim+v_shadow*.63);
  gl_FragColor = vec4(color,1.0);
}`;

function makeProgram(gl) {
  const program=gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER,vertexSource],[gl.FRAGMENT_SHADER,fragmentSource]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program,gl.LINK_STATUS) ? program : null;
}

function photoRect(photo,pageWidth,pageHeight) {
  const padding=pageWidth*.10+1;
  const scale=Math.min((pageWidth*.76-2)/photo.naturalWidth,(pageHeight-padding*2)/photo.naturalHeight);
  const width=photo.naturalWidth*scale/pageWidth;
  const height=photo.naturalHeight*scale/pageHeight;
  return [(1-width)/2,(1-height)/2,width,height];
}

export function createPaperRenderer(canvas) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true});
  if (!gl) return null;
  const program=makeProgram(gl);
  if (!program) return null;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);

  const vertexBuffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
  for (const [name,size,offset] of [['position',3,0],['uv',2,3],['shadow',1,5]]) {
    const attribute=gl.getAttribLocation(program,'a_'+name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute,size,gl.FLOAT,false,components*4,offset*4);
  }
  const indexBuffer=gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  const uniforms=Object.fromEntries(['stage','origin','perspective','photo','photoRect','pageSize']
    .map(name=>[name,gl.getUniformLocation(program,'u_'+name)]));
  const textures=new WeakMap();

  return (turn,photo,page,stage,perspective)=>{
    if (!photo?.naturalWidth || !page.width || !stage.width || !stage.height || gl.isContextLost()) return false;
    let texture=textures.get(photo);
    if (!texture) {
      texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      textures.set(photo,texture);
    }
    const ratio=Math.min(window.devicePixelRatio || 1,2,Math.sqrt(3000000/(stage.width*stage.height)));
    const width=Math.max(1,Math.round(stage.width*ratio)), height=Math.max(1,Math.round(stage.height*ratio));
    if (canvas.width!==width || canvas.height!==height) {
      canvas.width=width;
      canvas.height=height;
      gl.viewport(0,0,width,height);
    }
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.uniform1i(uniforms.photo,0);
    gl.uniform2f(uniforms.stage,stage.width,stage.height);
    gl.uniform2f(uniforms.origin,page.left-stage.left-stage.width/2,page.top-stage.top-stage.height/2);
    gl.uniform1f(uniforms.perspective,perspective || 1300);
    gl.uniform2f(uniforms.pageSize,page.width,page.height);
    gl.uniform4fv(uniforms.photoRect,photoRect(photo,page.width,page.height));
    gl.bufferSubData(gl.ARRAY_BUFFER,0,paperMesh(turn,page.width,page.height));
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    return true;
  };
}
