import { multiply, shapeRotation, unit } from './opening-motion.js?v=cabinet';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const subtract = (a, b) => a.map((v, i) => v - b[i]);
const cross = ([a,b,c], [x,y,z]) => [b*z-c*y, c*x-a*z, a*y-b*x];
const normal = v => {
  const length = Math.hypot(...v) || 1;
  return v.map(x => x / length);
};
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const add = (a, b) => a.map((x, i) => x + b[i]);
const scaleVector = (a, s) => a.map(x => x * s);

export const bedroomCameraSeat = [1.04, .77, .78];
const backdrop = {
  plaster: ['#c5ad8e', 1], ceiling: ['#e2d8c3', 1], trim: ['#ded0b4', 0],
  floor: ['#936345', 2], cherry: ['#744731', 2], darkWood: ['#4d3024', 2],
  walnut: ['#664531', 2], gold: ['#c49a59', 11], brass: ['#997141', 11],
  rug: ['#ffffff', 3], upholstery: ['#332a28', 4], buttons: ['#685148', 4],
  mattress: ['#b9a68d', 5], quilt: ['#b8a68a', 5], pillow: ['#cdb894', 5], piping: ['#bfab87', 5],
  sage: ['#a9a786', 13], lace: ['#f1e9d6', 6], drape: ['#a67b5d', 7],
  daylight: ['#f8f0de', 8], radiator: ['#b4a78f', 0], painting: ['#ffffff', 9],
  tvShell: ['#292729', 14], tvTrim: ['#494144', 14], tvGlass: ['#303133', 10],
  vents: ['#191819', 0], crystal: ['#e5dac1', 12], bulbs: ['#ffe8bf', 8],
};

// Shared world coordinates keep the furniture and the article's camera in the same depth buffer.
export function bedroomMeshes() {
  const groups = Object.fromEntries(Object.entries(backdrop).map(([id, [hex, kind]]) => [
    id, { color: [1,3,5].map(start => parseInt(hex.slice(start,start+2),16)/255), kind, vertices: [] },
  ]));
  const triangle = (material, points, uv, normals) => {
    const face = normal(cross(subtract(points[1],points[0]), subtract(points[2],points[0])));
    points.forEach((p, i) => groups[material].vertices.push(...p,...(normals ? normals[i] : face),...uv[i]));
  };
  const plane = (material, cols, rows, at, reverse = false, smoothSurface = false) => {
    const grid = Array.from({length:rows+1}, (_, j) => Array.from({length:cols+1}, (_, i) => at(i/cols,j/rows)));
    const point = (u,v) => grid[v][u];
    const vertexNormals = smoothSurface && grid.map((row,j) => row.map((_,i) => {
      const u=subtract(point(Math.min(cols,i+1),j),point(Math.max(0,i-1),j));
      const v=subtract(point(i,Math.min(rows,j+1)),point(i,Math.max(0,j-1)));
      return normal(reverse ? cross(v,u) : cross(u,v));
    }));
    for (let j=0; j<rows; j++) for (let i=0; i<cols; i++) {
      const quad = [point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)];
      const uv = [[i/cols,j/rows],[(i+1)/cols,j/rows],[(i+1)/cols,(j+1)/rows],[i/cols,(j+1)/rows]];
      const normals=vertexNormals && [vertexNormals[j][i],vertexNormals[j][i+1],vertexNormals[j+1][i+1],vertexNormals[j+1][i]];
      for (const order of reverse ? [[0,2,1],[0,3,2]] : [[0,1,2],[0,2,3]]) {
        triangle(material,order.map(k=>quad[k]),order.map(k=>uv[k]),normals&&order.map(k=>normals[k]));
      }
    }
  };
  const pose = ([x,y,z], yaw) => p => [
    x + p[0]*Math.cos(yaw) + p[2]*Math.sin(yaw), y+p[1], z-p[0]*Math.sin(yaw)+p[2]*Math.cos(yaw)
  ];
  const box = (material, center, [w,h,d], yaw = 0) => {
    const at=pose(center,yaw);
    const a=w/2,b=h/2,c=d/2;
    plane(material,1,1,(u,v)=>at([mix(-a,a,u),mix(-b,b,v),c]));
    plane(material,1,1,(u,v)=>at([mix(a,-a,u),mix(-b,b,v),-c]));
    plane(material,1,1,(u,v)=>at([a,mix(-b,b,v),mix(c,-c,u)]));
    plane(material,1,1,(u,v)=>at([-a,mix(-b,b,v),mix(-c,c,u)]));
    plane(material,1,1,(u,v)=>at([mix(-a,a,u),b,mix(c,-c,v)]));
    plane(material,1,1,(u,v)=>at([mix(-a,a,u),-b,mix(-c,c,v)]));
  };
  const softBox = (material, center, dims, radius, yaw = 0) => {
    const at=pose(center,yaw);
    const half=dims.map(value=>value*.5);
    const inner=half.map(value=>value-radius);
    const line=(t,axis)=> {
      const magnitude=Math.abs(2*t-1);
      const distance=magnitude<.5 ? magnitude*2*inner[axis] : inner[axis]+(magnitude-.5)*2*radius;
      return Math.sign(t-.5)*distance;
    };
    for (const [axis,u,v] of [[0,1,2],[1,2,0],[2,0,1]]) for (const side of [-1,1]) {
      plane(material,8,8,(s,t)=>{
        const p=[0,0,0];
        p[axis]=side*half[axis]; p[u]=line(s,u); p[v]=line(t,v);
        const core=p.map((coord,i)=>Math.max(-inner[i],Math.min(inner[i],coord)));
        return at(add(core,scaleVector(normal(subtract(p,core)),radius)));
      },side<0,true);
    }
  };
  const rounded = (material, center, [w,h,d], power, yaw = 0, detail=1) => {
    const at=pose(center,yaw);
    const bend=x=>Math.sign(x)*Math.pow(Math.abs(x),power);
    plane(material,16*detail,10*detail,(u,v)=>{
      const a=u*TAU, b=(v-.5)*Math.PI;
      return at([w*.5*bend(Math.cos(a))*bend(Math.cos(b)),h*.5*bend(Math.sin(b)),d*.5*bend(Math.sin(a))*bend(Math.cos(b))]);
    },true,true);
  };
  const rod = (material, a, b, radius, sides = 8, endRadius=radius) => {
    const axis=normal(subtract(b,a));
    const tangent=normal(cross(axis,Math.abs(axis[1])>.9?[0,0,1]:[0,1,0]));
    const bitangent=cross(axis,tangent);
    plane(material,sides,1,(u,v)=>{
      const angle=u*TAU;
      const radial=add(scaleVector(tangent,Math.cos(angle)),scaleVector(bitangent,Math.sin(angle)));
      return add(a.map((value,i)=>mix(value,b[i],v)),scaleVector(radial,mix(radius,endRadius,v)));
    },false,material!=='crystal');
  };

  // Plaster shell, parquet, painted moldings and doorway.
  box('floor',[0,-.053,3],[5.40,.1,6.12]);
  box('ceiling',[0,2.96,2.95],[5.44,.12,6.2]);
  box('plaster',[0,1.45,-.065],[5.46,2.91,.13]);
  box('plaster',[-2.72,1.45,3],[.13,2.91,6.13]);
  box('plaster',[2.72,1.45,3],[.13,2.91,6.13]);
  for(const [x,z,w,d] of [[0,.02,5.39,.11],[-2.62,3,.14,6],[2.62,3,.14,6]]) {
    box('trim',[x,2.81,z],[w,.21,d]);
    box('ceiling',[x,2.69,z],[w*1.015,.030,d*1.09]);
    box('trim',[x,2.884,z],[w*1.015,.032,d*1.09]);
    box('walnut',[x,.080,z],[w,.16,d*.88]);
  }
  for(let i=0;i<104;i++) box('ceiling',[-2.6+i*.05,2.80,.086],[.016,.10,.035]);
  for(const x of [-1.075,1.10]) {
    softBox('cherry',[x,1.46,5.93],[.26,2.92,.25],.027);
    box('walnut',[x+(x<0?.12:-.12),1.46,5.84],[.061,2.92,.10]);
    box('darkWood',[x+(x<0?.1:-.1),1.46,5.986],[.035,2.92,.05]);
  }
  box('cherry',[.025,2.79,5.93],[2.45,.26,.25]);
  box('walnut',[.025,2.64,5.83],[2.22,.07,.10]);
  softBox('cherry',[1.81,1.36,6.12],[.60,2.71,.075],.020,-.42);
  for(const y of [.43,1.30,2.17]) box('darkWood',[1.8,y,6.07],[.37,.60,.025],-.42);
  box('gold',[1.56,1.05,6.03],[.10,.045,.08],-.42);
  plane('rug',1,1,(u,v)=>[mix(-2.45,2.45,u),.012,mix(5.85,.53,v)]);

  // Lace-covered window with a separate valance, patterned side drapes and radiator.
  box('daylight',[2.64,1.55,2.44],[.025,1.99,3.10]);
  for(const y of [.60,1.53,2.54]) box('trim',[2.61,y,2.44],[.10,.063,3.14]);
  for(const z of [.91,1.93,2.94,4.00]) box('trim',[2.61,1.56,z],[.10,1.99,.055]);
  box('trim',[2.54,.59,2.44],[.27,.058,3.25]);
  for(let i=0;i<24;i++) rounded('radiator',[2.53,.335,1.09+i*.116],[.16,.42,.065],.38);
  box('radiator',[2.50,.17,2.42],[.085,.047,2.83]);
  plane('lace',90,13,(u,v)=>{
    const fold=.045*Math.sin(TAU*21*u)+.014*Math.sin(TAU*42*u);
    return [2.48+fold, mix(.16+.062*Math.pow(Math.abs(Math.cos(TAU*8*u)),5),2.57,v),mix(.86,4.04,u)];
  });
  for(const [near,far] of [[.43,1.19],[3.83,4.30]]) {
    plane('drape',50,17,(u,v)=>{
      const fold=.105*Math.sin(TAU*5*u)+.033*Math.sin(TAU*10*u);
      return [2.38+fold*(.75+.25*v),mix(.075,2.69,v),mix(near,far,u)+.035*Math.sin(v*2.5+u*3)];
    });
  }
  plane('drape',88,9,(u,v)=>[2.29+.043*Math.cos(TAU*14*u),mix(2.29-.15*Math.pow(Math.abs(Math.sin(TAU*u*5)),1.3),2.72,v),mix(.46,4.31,u)]);
  rod('brass',[2.33,2.704,.37],[2.33,2.704,4.39],.027);
  for(const z of [.34,4.42]) rounded('gold',[2.33,2.704,z],[.083,.082,.083],.7);

  // Bed frame, individually tufted headboard, pillows and draped fabrics.
  softBox('darkWood',[-.72,.208,1.97],[2.56,.38,2.97],.042);
  box('walnut',[-.72,.113,1.97],[2.60,.052,3.01]);
  softBox('walnut',[-.72,.83,.432],[2.65,1.32,.19],.024);
  box('gold',[-.72,.88,.534],[2.53,1.11,.049]);
  box('darkWood',[-.72,.88,.565],[2.48,1.06,.058]);
  const tuftButtons=Array.from({length:21},(_,i)=> {
    const row=Math.floor(i/7);
    return [-1.69+i%7*.317+(row===1?.130:0), .558+row*.319];
  });
  plane('upholstery',94,48,(u,v)=>{
    const x=mix(-1.912,.472,u),y=mix(.39,1.39,v);
    let pinch=0;
    for (const [bx,by] of tuftButtons) {
      const dx=(x-bx),dy=(y-by);
      const d2=(dx*dx+dy*dy);
      const diagonal=(Math.abs(dx)+Math.abs(dy)-Math.abs(Math.abs(dx)-Math.abs(dy)))*.5;
      pinch=Math.max(pinch,.087*Math.exp(-d2*110)+.024*Math.exp(-d2*28-diagonal*83));
    }
    const border=smooth(0,.04,Math.min(x+1.912,.472-x,y-.39,1.39-y));
    return [x,y,.606+border*.094-pinch];
  },false,true);
  for(const [x,y] of tuftButtons) rounded('buttons',[x,y,.619],[.048,.048,.027],.70);
  box('gold',[-.72,.91,.675],[.25,.25,.042]);
  box('darkWood',[-.72,.91,.701],[.19,.19,.027]);
  box('gold',[-.72,.91,.721],[.09,.09,.020]);
  rounded('mattress',[-.72,.46,1.99],[2.61,.33,2.98],.26);
  for(const [x,angle] of [[-1.34,.13],[-.10,-.15]]) {
    const pillow=pose([x,.735,.95],angle);
    const shape=(a,b)=> {
      const ease=t=>Math.sign(t)*Math.pow(Math.abs(t),.63);
      const flare=.95+.08*Math.pow(Math.abs(Math.sin(a*2)),3);
      return pillow([.55*ease(Math.cos(a))*ease(Math.cos(b))*flare,
        .135*Math.sin(b)*(1+.15*Math.cos(a*3))+.022*Math.sin(a*2)*Math.cos(b),
        .297*ease(Math.sin(a))*ease(Math.cos(b))*flare]);
    };
    plane('pillow',48,26,(u,v)=>shape(u*TAU,(v-.5)*Math.PI),true,true);
    for(let i=0;i<48;i++) rod('piping',shape(i*TAU/48,0),shape((i+1)*TAU/48,0),.0045,5);
  }
  const ripple=(u,v)=> {
    const drape=.018*Math.sin(23*u+15*v+3*Math.sin(v*5))+.007*Math.sin(42*u-v*9);
    return drape*(.48+.52*Math.sin(Math.PI*v))+.018*Math.exp(-Math.pow((u-.65+.09*Math.sin(v*4))*13,2))*Math.sin(v*8.5);
  };
  plane('quilt',54,43,(u,v)=>[mix(-2.032,.592,u),.646+.27*ripple(u,v),mix(3.45,1.04,v)],false,true);
  plane('sage',54,31,(u,v)=>[mix(-2.01,.58,u),.687+.67*ripple(u,v),mix(2.97,1.12,v)+.047*Math.sin(u*13)],false,true);
  const scallop=(u,count)=>.065*Math.pow(.5-.5*Math.cos(u*TAU*count),.64)+.011*Math.sin(u*TAU*2.3);
  plane('lace',128,14,(u,v)=>{
    const pleat=.019*Math.sin(u*TAU*16+Math.sin(u*TAU*2))*(1-v);
    return [mix(-2.046,.609,u),mix(.274+scallop(u,14),.650,v),3.464+pleat+.027*Math.sin(v*Math.PI)];
  },false,true);
  for(const x of [-2.034,.595]) {
    plane('lace',110,13,(u,v)=>{
      const pleat=.022*Math.sin(u*TAU*18+1.1*Math.sin(u*11))*(1-v);
      return [x+pleat,mix(.306+scallop(u,12),.650,v),mix(1.12,3.468,u)];
    },x<0,true);
  }

  // Matching bedside table. The Zenit mesh is drawn above this surface.
  const [bx,by,bz]=bedroomCameraSeat;
  softBox('darkWood',[bx,.368,bz],[.73,.70,.74],.022);
  softBox('walnut',[bx,by-.035,bz],[.79,.07,.80],.018);
  box('gold',[bx,.679,bz+.374],[.67,.023,.018]);
  for(const y of [.51,.245]) {
    softBox('walnut',[bx,y,bz+.379],[.654,.210,.050],.012);
    softBox('darkWood',[bx,y,bz+.409],[.609,.164,.018],.006);
    rod('brass',[bx-.091,y,bz+.435],[bx+.091,y,bz+.435],.014);
  }
  box('lace',[bx-.08,by+.004,bz-.105],[.54,.008,.50]);
  box('walnut',[-2.31,.28,.70],[.36,.55,.49]);
  box('walnut',[-2.31,.572,.70],[.43,.062,.56]);

  // Gilt landscape above the headboard.
  box('walnut',[-.72,2.077,.054],[1.34,.94,.11]);
  box('brass',[-.72,2.077,.121],[1.28,.89,.055]);
  box('gold',[-.72,2.077,.157],[1.16,.77,.039]);
  plane('painting',1,1,(u,v)=>[mix(-1.265,-.175,u),mix(1.725,2.429,v),.203]);

  // CRT with a full-depth shell, convex glass, controls and ventilation.
  const tv=pose([2.13,.0,3.98],-.74);
  const tvBox=(material,x,y,z,w,h,d)=>box(material,tv([x,y,z]),[w,h,d],-.74);
  tvBox('darkWood',0,.604,0,.96,.083,.73);
  tvBox('lace',0,.650,0,.97,.022,.76);
  for(const x of [-.37,.37]) for(const z of [-.27,.27]) {
    rod('darkWood',tv([x*.83,.08,z*.83]),tv([x,.58,z]),.033,8,.049);
  }
  softBox('tvShell',tv([0,.956,-.035]),[.81,.58,.69],.076,-.74);
  tvBox('tvShell',0,.720,.115,.74,.092,.43);
  softBox('tvTrim',tv([0,.967,.319]),[.76,.503,.092],.035,-.74);
  tvBox('tvShell',-.047,.967,.359,.627,.450,.026);
  const screen=pose(tv([-.046,.967,.373]),-.74);
  plane('tvGlass',30,22,(u,v)=>{
    const x=2*u-1,y=2*v-1;
    return screen([x*.290*(1-.05*Math.pow(y,10)),y*.202*(1-.072*Math.pow(x,10)),.016+.072*(1-x*x)*(1-y*y)]);
  },false,true);
  for(let i=0;i<9;i++) tvBox('vents',.307,.882+i*.022,.366,.062,.01,.014);
  for(const y of [.816,.853]) rounded('gold',tv([.307,y,.374]),[.022,.022,.017],.75,-.74);
  for(let i=0;i<9;i++) tvBox('vents',.399,.94+i*.027,-.015,.009,.010,.287);

  // Brass chandelier and cut-glass pendants.
  const chandelier=[-.27,2.51,2.47];
  const [cx,cy,cz]=chandelier;
  rod('brass',[cx,2.90,cz],[cx,2.58,cz],.025,12);
  rounded('gold',[cx,2.854,cz],[.34,.09,.34],.65);
  rounded('brass',chandelier,[.32,.23,.32],.62);
  const pendant=(position,height) => {
    const [x,y,z]=position;
    const waist=[x,y-height*.35,z];
    rod('crystal',[x,y-height,z],waist,.002,8,.035);
    rod('crystal',waist,[x,y-.025,z],.035,8,.009);
    rod('brass',[x,y-.035,z],[x,y+.006,z],.003,6);
  };
  for(let i=0;i<7;i++) {
    const angle=i*TAU/7;
    const arm=(r,y)=>[cx+Math.cos(angle)*r,cy+y,cz+Math.sin(angle)*r];
    rod('brass',arm(.10,-.02),arm(.25,-.092),.018);
    rod('brass',arm(.25,-.092),arm(.39,-.082),.017);
    rod('brass',arm(.39,-.082),arm(.51,.040),.017);
    rounded('gold',arm(.51,.028),[.19,.062,.19],.75);
    rounded('bulbs',arm(.51,.102),[.073,.13,.073],.66);
    pendant(arm(.47,-.04),.18);
    pendant(arm(.34,-.085),.16);
    pendant(arm(.24,-.07),.23);
  }
  for(let i=0;i<10;i++) {
    const a=i*TAU/10;
    pendant([cx+.13*Math.cos(a),cy-.060,cz+.13*Math.sin(a)],.23+.06*(i%2));
  }
  return Object.values(groups).filter(mesh=>mesh.vertices.length);
}

function lookAt(eye, target) {
  const f=normal(subtract(eye,target));
  const r=normal(cross([0,1,0],f));
  const up=cross(f,r);
  return new Float32Array([
    r[0],up[0],f[0],0, r[1],up[1],f[1],0, r[2],up[2],f[2],0,
    -dot(r,eye),-dot(up,eye),-dot(f,eye),1,
  ]);
}

export const bedroomWindowPosition = [2.43,2.18,2.39];
export function bedroomLightProjection() {
  const eye=bedroomWindowPosition;
  return multiply(projection(1,2.00),lookAt(eye,[-.59,.84,2.52]));
}

function projection(aspect, angle) {
  const f=1/Math.tan(angle/2), near=.055,far=28;
  return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0]);
}

export function bedroomFrame({w,h,progress:p,pointerX:x,pointerY:y,time,motion}) {
  const aspect=w/h, phone=1-smooth(.62,1.1,aspect);
  const enter=smooth(0,.43,p), focus=smooth(.20,.65,p), closeup=smooth(.54,.84,p);
  const lift=smooth(.50,.73,p), turn=smooth(.60,.83,p), close=smooth(.72,.90,p);
  const eye=[
    mix(mix(.16,.39,phone),1.09,focus)+x*mix(.24,.11,closeup),
    mix(mix(1.54,1.45,phone),1.12,closeup)+y*.13,
    mix(6.91,2.29,enter)-.77*closeup,
  ];
  const modelPosition=[bedroomCameraSeat[0]-.03*lift,bedroomCameraSeat[1]+.14+.135*lift,bedroomCameraSeat[2]+.15*lift];
  const target=[
    mix(mix(.00,.68,phone),modelPosition[0]-.055*closeup,focus)+x*.13,
    mix(mix(1.37,1.15,phone),modelPosition[1]-.04*closeup,focus)+y*.18,
    mix(2.20,.84,focus),
  ];
  const view=lookAt(eye,target);
  const project=projection(aspect,mix(mix(1.00,1.52,phone),.77,closeup));
  const mount=unit();
  mount.set(modelPosition,12);
  const size=unit();
  size[0]=size[5]=size[10]=.119;
  const yaw=-.18+.50*turn;
  const angle=shapeRotation([.05+.18*turn,-yaw,-.017*lift]);
  const root=[mount,angle,size].reduce(multiply,view);

  return {
    root, view, project, roomProject:multiply(project,view), eye,
    reveal:smooth(.80,.99,p), p, orbit:turn, approach:closeup, turn,
    close, focusSpin:2.15*turn+(motion?Math.sin(time*.9)*.035*lift:0), glint:p*4.1,
  };
}
