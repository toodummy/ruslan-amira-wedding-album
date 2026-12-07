const TAU = Math.PI * 2;
export const zenitEyepiece = [.012,.709,-.574];
export const zenitEyepieceDiameter = .435;

function point(data, p, n, uv) {
  data.push(...p, ...n, ...uv);
}

function triangle(data, a, b, c, normal, uv) {
  point(data, a, normal, uv(a));
  point(data, b, normal, uv(b));
  point(data, c, normal, uv(c));
}

function surface(data, a, b, c, d, normal, uv) {
  triangle(data, a, b, c, normal, uv);
  triangle(data, a, c, d, normal, uv);
}

function roundedOutline(width, height, radius) {
  const shape = [];
  for (let quarter = 0; quarter < 4; quarter++) {
    const start = quarter * Math.PI / 2;
    const x = (quarter === 0 || quarter === 3 ? 1 : -1) * (width / 2 - radius);
    const y = (quarter < 2 ? 1 : -1) * (height / 2 - radius);
    for (let step = 0; step <= 7; step++) {
      const angle = start + step * Math.PI / 14;
      shape.push([x + radius * Math.cos(angle), y + radius * Math.sin(angle)]);
    }
  }
  return shape;
}

function prism(shape, depth, bevel = .04) {
  const vertices = [];
  const low = -depth / 2;
  const high = depth / 2;
  const lip=Math.min(bevel,depth*.43);
  const curve=[0,1,2,3,4].map(i=>i*Math.PI/8);
  const rings=[
    ...curve.map(theta=>[low+lip*(1-Math.cos(theta)),.965+.035*Math.sin(theta),Math.sin(theta),-Math.cos(theta)]),
    ...curve.slice().reverse().map(theta=>[high-lip*(1-Math.cos(theta)),.965+.035*Math.sin(theta),Math.sin(theta),Math.cos(theta)]),
  ];
  const bounds = shape.reduce((box, [x, y]) => [
    Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y),
  ], [Infinity, Infinity, -Infinity, -Infinity]);
  const uv = ([x, y]) => [(x - bounds[0]) / (bounds[2] - bounds[0]), (y - bounds[1]) / (bounds[3] - bounds[1])];
  for (let i = 0; i < shape.length; i++) {
    const [x, y] = shape[i];
    const [xx, yy] = shape[(i + 1) % shape.length];
    const l = Math.hypot(xx - x, yy - y);
    const nx = (yy - y) / l;
    const ny = (x - xx) / l;
    for (let row = 1; row < rings.length; row++) {
      const [a,u,radialA,zA]=rings[row-1];
      const [b,v,radialB,zB]=rings[row];
      const na=[nx*radialA,ny*radialA,zA],nb=[nx*radialB,ny*radialB,zB];
      const corners=[
        [[x*u,y*u,a],na],[[xx*u,yy*u,a],na],[[xx*v,yy*v,b],nb],[[x*v,y*v,b],nb],
      ];
      for(const index of [0,1,2,0,2,3]) {
        const [p,n]=corners[index];
        point(vertices,p,n,uv(p));
      }
    }
    triangle(vertices, [0,0,high], [x*.965,y*.965,high], [xx*.965,yy*.965,high], [0,0,1], uv);
    triangle(vertices, [0,0,low], [xx*.965,yy*.965,low], [x*.965,y*.965,low], [0,0,-1], uv);
  }
  return vertices;
}

function plate(width, height) {
  const vertices = [];
  surface(vertices, [-width/2,-height/2,0], [width/2,-height/2,0], [width/2,height/2,0], [-width/2,height/2,0],
    [0,0,1], ([x,y]) => [x/width+.5,y/height+.5]);
  return vertices;
}

function lathe(profile, sides = 80, teeth = 0) {
  const vertices = [];
  const at = (index, row) => {
    const angle = index * TAU / sides;
    const [radius, z] = profile[row];
    const ridge = teeth && (row === 2 || row === 3) && index % 4 < 2 ? .011 : 0;
    return [(radius + ridge) * Math.cos(angle), (radius + ridge) * Math.sin(angle), z];
  };
  for (let row = 1; row < profile.length; row++) {
    const [r0, z0] = profile[row - 1];
    const [r1, z1] = profile[row];
    const length = Math.hypot(z1-z0, r1-r0);
    if (length < 1e-8) continue;
    for (let i = 0; i < sides; i++) {
      const a = i * TAU / sides;
      const b = (i + 1) * TAU / sides;
      const n = angle => [(z1-z0)*Math.cos(angle)/length, (z1-z0)*Math.sin(angle)/length, (r0-r1)/length];
      const values = [
        [at(i,row - 1),n(a),[i/sides,0]], [at(i+1,row - 1),n(b),[(i+1)/sides,0]],
        [at(i+1,row),n(b),[(i+1)/sides,1]], [at(i,row),n(a),[i/sides,1]],
      ];
      if (teeth && row === 3) {
        const [p,q,r] = values.map(value => value[0]);
        const u = q.map((value, j) => value-p[j]);
        const v = r.map((value,j) => value-p[j]);
        const ridge = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
        const norm = Math.hypot(...ridge) || 1;
        values.forEach(value => { value[1] = ridge.map(channel => channel/norm); });
      }
      [0,1,2,0,2,3].forEach(index => point(vertices, ...values[index]));
    }
  }
  return vertices;
}

function collar(radius, back, front) {
  return lathe([[radius,back],[radius,front]], 128);
}

function dial(radius, depth, teeth = false) {
  return lathe([[0,0],[radius-.015,0],[radius,.018],[radius,depth-.018],[radius-.017,depth],[0,depth]], teeth ? 144 : 64, teeth);
}

function ring(radius, opening, depth, teeth = false) {
  return lathe([[opening,0],[radius-.024,0],[radius,.026],[radius,depth-.021],[radius-.018,depth],
    [opening+.015,depth],[opening,depth-.017],[opening,0]], teeth ? 224 : 96, teeth);
}

const strokes = {
  Z: [[0,1,1,1],[1,1,0,0],[0,0,1,0]],
  E: [[0,1,0,0],[0,1,1,1],[0,.5,.82,.5],[0,0,1,0]],
  N: [[0,0,0,1],[0,1,1,0],[1,0,1,1]],
  I: [[.5,0,.5,1]],
  T: [[0,1,1,1],[.5,1,.5,0]],
  L: [[0,1,0,0],[0,0,1,0]],
  З: [[0,.84,.15,1],[.15,1,.75,1],[.75,1,.98,.79],[.98,.79,.74,.55],
       [.74,.55,.32,.52],[.74,.55,.99,.29],[.99,.29,.75,.02],[.75,.02,.15,.02],[.15,.02,0,.15]],
  Е: [[0,1,0,0],[0,1,.99,1],[0,.51,.84,.51],[0,0,.99,0]],
  Н: [[0,1,0,0],[0,.52,1,.52],[1,0,1,1]],
  И: [[0,1,0,0],[0,0,1,1],[1,1,1,0]],
  Т: [[0,1,1,1],[.5,1,.5,0]],
};

function engravedWord(word, width, height, thickness) {
  const mesh = [];
  const advance=width/word.length;
  [...word].forEach((letter,index)=>{
    const x0=-width/2+index*advance;
    for(const [a,b,c,d] of strokes[letter]) {
      const x=x0+a*advance*.72,y=(b-.5)*height;
      const xx=x0+c*advance*.72,yy=(d-.5)*height;
      const length=Math.hypot(xx-x,yy-y);
      const ox=-(yy-y)*thickness/length,oy=(xx-x)*thickness/length;
      surface(mesh,[x+ox,y+oy,0],[x-ox,y-oy,0],[xx-ox,yy-oy,0],[xx+ox,yy+oy,0],[0,0,1],()=>[0,0]);
    }
  });
  return mesh;
}

function marking(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  return canvas;
}

const metal = [.166,.169,.168];
const black = [.094,.097,.097];
const ringBlack = [.075,.080,.079];
const silver = [.69,.704,.695];
const satin = [.544,.567,.563];
const leather = [.115,.108,.096];
const front = [.10,-.137];

export function zenitParts() {
  const parts = [];
  const add = (mesh, color, position, options = {}) => parts.push({mesh,color,position,...options});
  const body = prism(roundedOutline(3.64,1.98,.145),.815,.083);
  const shoulder = prism(roundedOutline(3.677,.624,.120),.875,.069);
  const base = prism(roundedOutline(3.665,.137,.062),.872,.036);
  const cover = prism([[-.807,-.365],[.83,-.365],[.74,.005],[.369,.466],[-.317,.466],[-.707,.005]],.846,.085);

  const lensName = marking(1024, (ctx, size) => {
    const center = size / 2;
    ctx.translate(center, center);
    ctx.fillStyle = '#e9e3ce';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 45px sans-serif';
    function arcType(text, angle, step) {
      [...text].forEach((letter, index) => {
        ctx.save();
        ctx.rotate(angle + (index - (text.length - 1) / 2) * step);
        ctx.fillText(letter, 0, -423);
        ctx.restore();
      });
    }
    arcType('HELIOS-44M',-.83,.088);
    arcType('2/58',1.31,.079);
    ctx.font = '35px monospace';
    arcType('MADE IN USSR',3.08,.063);
    ctx.strokeStyle = '#ccc6a9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0,0,469,.34,1.03);
    ctx.stroke();
  });
  function scaleMark(values, numbers, divisions = 2) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    const advance = canvas.width / values.length;
    ctx.textAlign = 'center';
    ctx.font = '600 49px monospace';
    values.forEach((value,i) => {
      const x=(i+.5)*advance;
      ctx.fillStyle=numbers[i%numbers.length];
      ctx.fillText(value,x,59);
      ctx.fillRect(x-1,69,3,19);
      for(let step=1;step<divisions;step++) ctx.fillRect(x+step*advance/divisions-1,77,2,10);
    });
    return canvas;
  }
  const distanceScale = scaleMark(['∞','20','10','5','3','2','1.5','1','0.7','0.5'],['#ded7bf','#a2b08c']);
  const apertureScale = scaleMark(['16','11','8','5.6','4','2.8','2'],['#d9d2be'],1);
  const speedScale = marking(256,(ctx,size) => {
    ctx.translate(size/2,size/2);
    ctx.textAlign='center';
    ctx.font='700 28px monospace';
    ['B','30','60','125','250','500'].forEach((value,i) => {
      ctx.save();
      ctx.rotate(i*TAU/6);
      ctx.fillStyle=i===1?'#d36e43':'#e1d4b9';
      ctx.fillText(value,0,-83);
      ctx.restore();
    });
  });

  add(body,black,[0,-.024,0],{roughness:.44});
  add(prism(roundedOutline(3.669,.040,.017),.864,.015),ringBlack,[0,.375,0],{roughness:.48});
  add(base,satin,[0,-.977,0],{roughness:.30,alloy:.81});
  add(prism(roundedOutline(3.52,.027,.011),.815,.009),metal,[0,-1.016,0],{roughness:.45,alloy:.64});
  for(const x of [-1.36,1.36]) {
    add(prism(roundedOutline(.42,.051,.021),.50,.016),ringBlack,[x,-1.052,0],{roughness:.62});
  }
  // Satin-finished aluminum shoulders surround the raised meter and prism assembly.
  add(shoulder,satin,[0,.708,0],{roughness:.34,alloy:.80,brushed:true});
  add(cover,satin,[.054,1.005,-.012],{roughness:.31,alloy:.83,brushed:true});
  add(prism(roundedOutline(1.63,.376,.036),.118,.024),ringBlack,[.061,.824,.420],{roughness:.47});
  add(prism(roundedOutline(1.52,.272,.018),.029,.007),[.173,.127,.084],[.061,.824,.487],{roughness:.51});
  const grille=[];
  const ribs=[];
  for(let col=0;col<26;col++) {
    const x=-.739+col*.057;
    surface(grille,[x,-.133,0],[x+.011,-.133,0],[x+.011,.133,0],[x,.133,0],[0,0,1],()=>[0,0]);
  }
  for(let row=0;row<5;row++) {
    const y=-.115+row*.0575;
    surface(ribs,[-.744,y,0],[.744,y,0],[.744,y+.007,0],[-.744,y+.007,0],[0,0,1],()=>[0,0]);
  }
  add(grille,[.277,.194,.131],[.061,.824,.507],{roughness:.58});
  add(ribs,[.283,.219,.158],[.061,.824,.509],{roughness:.52});
  add(engravedWord('ЗЕНИТ',1.075,.157,.0095),[.104,.099,.083],[-1.243,.749,.439],{roughness:.66});
  add(engravedWord('ET',.451,.162,.011),[.123,.117,.101],[1.362,.754,.439],{roughness:.65});

  // Leatherette panels, lens throat, and the front self-timer lever.
  add(prism(roundedOutline(1.25,1.29,.083),.036),leather,[-1.106,-.281,.421],{grain:.89,skin:true});
  add(prism(roundedOutline(1.05,1.29,.085),.036),leather,[1.231,-.281,.421],{grain:.86,skin:true});
  add(prism(roundedOutline(3.50,1.331,.090),.044),leather,[0,-.286,-.420],{grain:.87,skin:true});
  add(prism(roundedOutline(1.30,1.36,.175),.105,.035),ringBlack,[.10,-.161,.414],{roughness:.40});
  add(ring(.134,.075,.041),silver,[-.64,.624,.440],{roughness:.25,alloy:.90});
  add(dial(.062,.031),metal,[-.64,.624,.477],{roughness:.48});
  add(ring(.110,.077,.038),silver,[-1.08,.124,.442],{roughness:.30,alloy:.78});
  add(dial(.072,.037),satin,[-1.08,.124,.470],{roughness:.37,alloy:.53});
  add(prism(roundedOutline(.105,.457,.044),.071,.021),metal,[-1.025,-.229,.463],{rotation:[0,0,-.1],roughness:.43});
  add(dial(.092,.040),ringBlack,[-1.024,-.448,.476],{roughness:.52,grain:.35});

  // Rear prism cover and round, recessed viewfinder from the back reference.
  const [eyex,eyey,eyez]=zenitEyepiece;
  const backPrism=prism([[-.363,-.426],[.363,-.426],[.363,.263],[.305,.626],[-.306,.626],[-.363,.263]],.104,.021);
  add(backPrism,ringBlack,[eyex,.857,-.433],{roughness:.48});
  const opticalAxis=[0,Math.PI,0];
  const rear=(mesh,color,z,options={})=>add(mesh,color,[eyex,eyey,z],{rotation:opticalAxis,...options});
  rear(ring(.318,zenitEyepieceDiameter/2,.077),ringBlack,eyez+.077,{roughness:.49});
  rear(ring(.296,.266,.013),metal,eyez+.011,{roughness:.28,alloy:.52});
  rear(ring(.259,.222,.011),ringBlack,eyez+.006,{roughness:.53});
  for(let i=0;i<4;i++) rear(ring(.240-i*.004,.233-i*.004,.009),black,eyez+.01+i*.008,{roughness:.52});
  rear(lathe([[.218,-.030],[.183,-.024],[.140,-.015],[.090,-.006],[.045,-.002],[0,0]],96),
    [.210,.172,.103],eyez+.064,{roughness:.18,finder:true});
  add(prism(roundedOutline(.608,.338,.049),.097,.025),ringBlack,[.954,.879,-.471],{roughness:.51,grain:.27});

  [-1,1].forEach(side => {
    add(prism(roundedOutline(.76,1.26,.06),.06),leather,[side*1.79,-.12,0],{rotation:[0,side*Math.PI/2,0],grain:.8,skin:true});
    add(ring(.14,.062,.07),metal,[side*1.85,.61,-.02],{rotation:[0,side*Math.PI/2,0],roughness:.25});
  });
  function screw(x,y,z,angle) {
    add(dial(.057,.033),silver,[x,y,z],{roughness:.27,alloy:.90});
    add(plate(.077,.012),ringBlack,[x,y,z+.0335],{rotation:[0,0,angle],roughness:.57});
  }
  screw(1.56,.507,.441,.94);
  add(dial(.17,.13,true),black,[1.29,.95,.02],{rotation:[-Math.PI/2,0,0],part:'shutter',roughness:.3});
  add(dial(.301,.104,true),metal,[1.29,1.055,.02],{rotation:[-Math.PI/2,0,0],part:'shutter',roughness:.26,alloy:.54});
  add(plate(.51,.51),silver,[1.29,1.152,.02],{rotation:[-Math.PI/2,0,0],part:'shutter',texture:speedScale});
  add(ring(.155,.07,.054),silver,[1.29,1.154,.02],{rotation:[-Math.PI/2,0,0],part:'shutter',roughness:.2,alloy:.95});
  add(dial(.098,.041),silver,[1.29,1.183,.02],{rotation:[-Math.PI/2,0,0],part:'shutter',roughness:.22,alloy:.95});
  add(prism(roundedOutline(.47,.073,.026),.062,.024),ringBlack,[1.49,1.133,.084],{rotation:[-Math.PI/2,0,0],part:'shutter',roughness:.28});
  add(dial(.286,.104,true),black,[-1.27,1.014,-.035],{rotation:[-Math.PI/2,0,0],part:'rewind',roughness:.28});
  add(dial(.248,.043),satin,[-1.27,1.065,-.035],{rotation:[-Math.PI/2,0,0],part:'rewind',roughness:.25,alloy:.64});
  add(prism(roundedOutline(.335,.083,.022),.035,.012),silver,[-1.25,1.113,-.035],{rotation:[-Math.PI/2,0,0],part:'rewind',roughness:.25,alloy:.80});
  add(dial(.076,.174),silver,[-.765,1.007,.055],{rotation:[-Math.PI/2,0,0],roughness:.22});
  add(dial(.094,.023),silver,[-.765,1.171,.055],{rotation:[-Math.PI/2,0,0],roughness:.24,alloy:.91});
  add(dial(.242,.134,true),ringBlack,[-.363,1.022,-.064],{rotation:[-Math.PI/2,0,0],roughness:.42});
  add(dial(.215,.022),satin,[-.363,1.15,-.064],{rotation:[-Math.PI/2,0,0],roughness:.32,alloy:.75});
  add(prism(roundedOutline(.52,.34,.041),.063,.019),ringBlack,[.07,1.56,-.075],{rotation:[-Math.PI/2,0,0],roughness:.38});
  for(const x of [-.133,.273]) {
    add(prism(roundedOutline(.074,.35,.022),.042,.015),silver,[x,1.602,-.075],{rotation:[-Math.PI/2,0,0],roughness:.33,alloy:.82});
  }
  add(dial(.036,.014),[.49,.36,.19],[.07,1.592,-.08],{rotation:[-Math.PI/2,0,0],roughness:.28,alloy:.86});
  add(prism(roundedOutline(.081,1.20,.033),.061,.016),satin,[-1.705,-.230,-.425],{roughness:.43,alloy:.60});

  const lens = (mesh, color, z, options = {}) => add(mesh,color,[...front,z],options);
  lens(ring(.90,.73,.081),metal,.40,{roughness:.27,alloy:.77});
  lens(ring(.848,.70,.221),ringBlack,.477,{roughness:.31});
  lens(ring(.895,.715,.15,true),black,.61,{part:'aperture',roughness:.42});
  lens(collar(.897,.635,.714),silver,0,{part:'aperture',texture:apertureScale});
  lens(ring(.919,.728,.025),metal,.756,{part:'aperture',roughness:.36,alloy:.62});
  lens(ring(.926,.735,.104),ringBlack,.77,{part:'focus',roughness:.41});
  lens(collar(.928,.792,.868),silver,0,{part:'focus',texture:distanceScale});
  lens(ring(.942,.735,.223,true),ringBlack,.874,{part:'focus',roughness:.43,grain:.33});
  lens(ring(.952,.73,.029),silver,1.095,{part:'focus',roughness:.31,alloy:.86});
  lens(ring(.935,.685,.22),black,1.124,{part:'focus',roughness:.36});
  lens(ring(.928,.609,.078),ringBlack,1.336,{part:'focus',roughness:.42});
  lens(plate(1.81,1.81),silver,1.425,{part:'focus',texture:lensName});
  lens(ring(.621,.584,.066),ringBlack,1.326,{part:'focus',roughness:.34,alloy:.57});
  for(let index=0;index<7;index++) {
    lens(ring(.591,.581,.009),metal,1.315+index*.012,{part:'focus',roughness:.33,alloy:.54});
  }
  lens(lathe(Array.from({length:21},(_,i)=>{
    const radius=.582*(1-i/20);
    return [radius,-.073*Math.pow(radius/.582,2.03)];
  }),160),
    [.21,.17,.125],1.300,{part:'focus',glass:true,roughness:.087});
  for (let i=0;i<7;i++) {
    const points = [[.18,-.045,0],[.51,-.238,0],[.58,.015,0],[.50,.292,0],[.23,.158,0],[.18,.070,0]];
    const mesh = [];
    for(let j=1;j<points.length-1;j++) triangle(mesh,points[0],points[j],points[j+1],[0,0,1],() => [0,0]);
    lens(mesh,[.085,.087,.082],1.189,{part:'iris',blade:i,roughness:.28});
  }
  return parts;
}
