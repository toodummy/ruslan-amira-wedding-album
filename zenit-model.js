const TAU = Math.PI * 2;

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
  const rings = [[low, .965], [low + bevel, 1], [high - bevel, 1], [high, .965]];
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
      const [a, u] = rings[row - 1];
      const [b, v] = rings[row];
      const length = row === 2 ? 1 : Math.SQRT2;
      const normal = [nx / length, ny / length, (row - 2) / length];
      surface(vertices, [x*u,y*u,a], [xx*u,yy*u,a], [xx*v,yy*v,b], [x*v,y*v,b], normal, uv);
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
    const ridge = teeth && radius > .05 && index % 4 < 2 ? .016 : 0;
    return [(radius + ridge) * Math.cos(angle), (radius + ridge) * Math.sin(angle), z];
  };
  for (let row = 1; row < profile.length; row++) {
    const [r0, z0] = profile[row - 1];
    const [r1, z1] = profile[row];
    const length = Math.hypot(z1-z0, r1-r0);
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

const metal = [.195,.192,.177];
const black = [.094,.097,.097];
const ringBlack = [.075,.080,.079];
const silver = [.61,.62,.59];
const leather = [.115,.108,.096];
const front = [-.07,-.24];

export function zenitParts() {
  const parts = [];
  const add = (mesh, color, position, options = {}) => parts.push({mesh,color,position,...options});
  const body = prism(roundedOutline(3.62,1.96,.14),.80,.095);
  const band = prism(roundedOutline(3.66,.15,.058),.83);
  const base = prism(roundedOutline(3.61,.11,.053),.84);
  const cover = prism([[-.78,-.31],[.78,-.31],[.66,.06],[.30,.53],[-.29,.53],[-.66,.06]],.74,.07);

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
  const distanceScale = marking(512,(ctx,size) => {
    ctx.fillStyle = '#efdeba';
    ctx.textAlign = 'center';
    ctx.font = '35px monospace';
    ctx.translate(size/2,size/2);
    ['∞','20','10','5','3','2','1.5','1','0.7','0.5'].forEach((value,i,list) => {
      ctx.save();
      ctx.rotate(i*TAU/list.length);
      ctx.fillStyle = i === 0 ? '#de8352' : '#d6d1b6';
      ctx.fillText(value,0,-228);
      ctx.restore();
    });
  });
  const prismMark = marking(256,(ctx,size) => {
    ctx.translate(size/2,size/2);
    ctx.fillStyle='#cecbbb';
    for (let i=0;i<5;i++) {
      const height=40-8*Math.abs(i-2);
      ctx.fillRect(-18+i*8,3-height,4,height);
    }
    ctx.strokeStyle='#cecbbb';ctx.lineWidth=2;
    ctx.beginPath();
    for(let i=0;i<5;i++) {
      const x=-14+i*7,y=13+(i%2)*6;
      ctx.moveTo(x+4,y);ctx.arc(x,y,4,0,TAU);
    }
    ctx.stroke();
  });

  add(body,black,[0,0,0],{roughness:.43});
  add(band,metal,[0,.894,0],{roughness:.28});
  add(base,metal,[0,-.90,0],{roughness:.35});
  add(cover,black,[.06,1.05,-.015],{roughness:.34});
  add(plate(1.36,.74),silver,[.06,1.17,.360],{texture:prismMark});
  add(engravedWord('ZENIT',1.28,.13,.011),[.78,.76,.67],[.13,.77,.492],{roughness:.7});
  add(engravedWord('TTL',.48,.112,.009),[.78,.76,.67],[-1.42,.755,.492],{roughness:.7});
  add(prism(roundedOutline(.67,1.26,.084),.055),leather,[-1.42,-.19,.39],{grain:.85,skin:true});
  add(prism(roundedOutline(.64,1.24,.083),.055),leather,[1.44,-.19,.39],{grain:.85,skin:true});
  add(prism(roundedOutline(2.94,1.48,.10),.07),leather,[0,-.10,-.39],{grain:.78,skin:true});
  add(prism(roundedOutline(.64,.42,.065),.12),black,[.06,.96,-.41],{roughness:.32});
  add(prism(roundedOutline(.37,.21,.03),.05),[.14,.20,.205],[.06,.96,-.485],{roughness:.16});
  [-1,1].forEach(side => {
    add(prism(roundedOutline(.76,1.26,.06),.06),leather,[side*1.79,-.12,0],{rotation:[0,side*Math.PI/2,0],grain:.8,skin:true});
    add(ring(.14,.062,.07),metal,[side*1.85,.61,-.02],{rotation:[0,side*Math.PI/2,0],roughness:.25});
  });
  [-1.57,-1.16].forEach(x => add(dial(.062,.063),silver,[x,.14,.42],{roughness:.26}));
  add(ring(.15,.077,.055),silver,[-.94,.62,.417],{roughness:.23});
  add(dial(.068,.045),ringBlack,[-.94,.62,.444],{roughness:.28});
  add(dial(.17,.13,true),black,[1.29,.95,.02],{rotation:[-Math.PI/2,0,0],part:'shutter',roughness:.3});
  add(dial(.28,.11,true),metal,[1.29,1.04,.02],{rotation:[-Math.PI/2,0,0],part:'shutter',roughness:.23});
  add(dial(.145,.065),silver,[1.29,1.145,.02],{rotation:[-Math.PI/2,0,0],part:'shutter',roughness:.2});
  add(prism(roundedOutline(.31,.075,.025),.067),silver,[1.36,1.207,.02],{rotation:[-Math.PI/2,0,0],part:'shutter',roughness:.2});
  add(dial(.28,.12,true),black,[-1.27,.95,-.035],{rotation:[-Math.PI/2,0,0],part:'rewind',roughness:.28});
  add(dial(.24,.062),metal,[-1.27,1.073,-.035],{rotation:[-Math.PI/2,0,0],part:'rewind',roughness:.20});
  add(prism(roundedOutline(.35,.07,.022),.045),silver,[-1.25,1.14,-.035],{rotation:[-Math.PI/2,0,0],part:'rewind',roughness:.23});
  add(dial(.095,.22),silver,[-.77,.94,.06],{rotation:[-Math.PI/2,0,0],roughness:.22});
  add(dial(.194,.11,true),black,[-.44,.95,-.11],{rotation:[-Math.PI/2,0,0],part:'rewind',roughness:.28});
  add(prism(roundedOutline(.50,.28,.036),.07),metal,[.07,1.56,-.075],{rotation:[-Math.PI/2,0,0],roughness:.31});

  const lens = (mesh, color, z, options = {}) => add(mesh,color,[...front,z],options);
  lens(ring(.90,.73,.081),silver,.40,{roughness:.25});
  lens(ring(.848,.70,.221),ringBlack,.477,{roughness:.31});
  lens(ring(.895,.715,.15,true),black,.61,{part:'aperture',roughness:.42});
  lens(ring(.919,.728,.025),metal,.756,{part:'aperture',roughness:.32});
  lens(ring(.942,.735,.32,true),ringBlack,.77,{part:'focus',roughness:.36});
  lens(plate(1.86,1.86),silver,.769,{part:'focus',texture:distanceScale});
  lens(ring(.952,.73,.045),silver,1.078,{part:'focus',roughness:.23});
  lens(ring(.935,.685,.24),black,1.122,{part:'focus',roughness:.31});
  lens(ring(.928,.609,.078),ringBlack,1.336,{part:'focus',roughness:.42});
  lens(plate(1.81,1.81),silver,1.425,{part:'focus',texture:lensName});
  lens(ring(.621,.585,.051),[.19,.19,.16],1.348,{part:'focus',roughness:.3});
  lens(lathe([[0,0],[.22,-.006],[.35,-.021],[.47,-.044],[.585,-.077]],96),
    [.21,.17,.125],1.319,{part:'focus',glass:true,roughness:.095});
  for (let i=0;i<7;i++) {
    const points = [[.18,-.045,0],[.51,-.238,0],[.58,.015,0],[.50,.292,0],[.23,.158,0],[.18,.070,0]];
    const mesh = [];
    for(let j=1;j<points.length-1;j++) triangle(mesh,points[0],points[j],points[j+1],[0,0,1],() => [0,0]);
    lens(mesh,[.085,.087,.082],1.355,{part:'iris',blade:i,roughness:.28});
  }
  return parts;
}
