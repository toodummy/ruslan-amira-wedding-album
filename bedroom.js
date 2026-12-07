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
  mattress: ['#b9a68d', 5], quilt: ['#b8a68a', 5], pillow: ['#d6b991', 5],
  sage: ['#a9a786', 13], lace: ['#f1e9d6', 6], drape: ['#a67b5d', 7],
  daylight: ['#f8f0de', 8], radiator: ['#b4a78f', 0], painting: ['#ffffff', 9],
  tvShell: ['#292729', 4], tvTrim: ['#494144', 4], tvGlass: ['#303133', 10],
  vents: ['#191819', 0], crystal: ['#e5dac1', 12], bulbs: ['#ffe8bf', 8],
};

// Shared world coordinates keep the furniture and the article's camera in the same depth buffer.
export function bedroomMeshes() {
  const groups = Object.fromEntries(Object.entries(backdrop).map(([id, [hex, kind]]) => [
    id, { color: [1,3,5].map(start => parseInt(hex.slice(start,start+2),16)/255), kind, vertices: [] },
  ]));
  const triangle = (material, points, uv, normals) => {
    const face = normal(cross(subtract(points[1],points[0]), subtract(points[2],points[0])));
    points.forEach((p, i) => groups[material].vertices.push(...p,...(normals?.[i] ?? face),...uv[i]));
  };
  const plane = (material, cols, rows, at, reverse = false) => {
    const grid = Array.from({length:rows+1}, (_, j) => Array.from({length:cols+1}, (_, i) => at(i/cols,j/rows)));
    const point = (u,v) => grid[v][u];
    for (let j=0; j<rows; j++) for (let i=0; i<cols; i++) {
      const quad = [point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)];
      const uv = [[i/cols,j/rows],[(i+1)/cols,j/rows],[(i+1)/cols,(j+1)/rows],[i/cols,(j+1)/rows]];
      for (const order of reverse ? [[0,2,1],[0,3,2]] : [[0,1,2],[0,2,3]]) {
        triangle(material,order.map(k=>quad[k]),order.map(k=>uv[k]));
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
  const rounded = (material, center, [w,h,d], power, yaw = 0) => {
    const at=pose(center,yaw);
    const bend=x=>Math.sign(x)*Math.pow(Math.abs(x),power);
    plane(material,16,10,(u,v)=>{
      const a=u*TAU, b=(v-.5)*Math.PI;
      return at([w*.5*bend(Math.cos(a))*bend(Math.cos(b)),h*.5*bend(Math.sin(b)),d*.5*bend(Math.sin(a))*bend(Math.cos(b))]);
    },true);
  };
  const rod = (material, a, b, radius, sides = 8, endRadius=radius) => {
    const axis=normal(subtract(b,a));
    const tangent=normal(cross(axis,Math.abs(axis[1])>.9?[0,0,1]:[0,1,0]));
    const bitangent=cross(axis,tangent);
    plane(material,sides,1,(u,v)=>{
      const angle=u*TAU;
      const radial=add(scaleVector(tangent,Math.cos(angle)),scaleVector(bitangent,Math.sin(angle)));
      return add(a.map((value,i)=>mix(value,b[i],v)),scaleVector(radial,mix(radius,endRadius,v)));
    });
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
    box('cherry',[x,1.46,5.93],[.26,2.92,.25]);
    box('walnut',[x+(x<0?.12:-.12),1.46,5.84],[.061,2.92,.10]);
    box('darkWood',[x+(x<0?.1:-.1),1.46,5.986],[.035,2.92,.05]);
  }
  box('cherry',[.025,2.79,5.93],[2.45,.26,.25]);
  box('walnut',[.025,2.64,5.83],[2.22,.07,.10]);
  box('cherry',[1.81,1.36,6.12],[.60,2.71,.075],-.42);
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
  box('darkWood',[-.72,.208,1.97],[2.56,.38,2.97]);
  box('walnut',[-.72,.113,1.97],[2.60,.052,3.01]);
  box('walnut',[-.72,.83,.43],[2.65,1.32,.19]);
  box('gold',[-.72,.88,.534],[2.53,1.11,.049]);
  box('darkWood',[-.72,.88,.565],[2.48,1.06,.058]);
  plane('upholstery',83,36,(u,v)=>{
    const tuft=Math.pow(Math.abs(Math.sin(u*TAU*4)*Math.sin(v*Math.PI*3)),.9);
    return [mix(-1.91,.47,u),mix(.39,1.38,v),.607+.055*tuft];
  });
  for(let row=0;row<3;row++) for(let col=0;col<8;col++) {
    rounded('buttons',[-1.78+col*.301,.55+row*.326,.669],[.047,.047,.045],.75);
  }
  box('gold',[-.72,.91,.675],[.25,.25,.042]);
  box('darkWood',[-.72,.91,.701],[.19,.19,.027]);
  box('gold',[-.72,.91,.721],[.09,.09,.020]);
  rounded('mattress',[-.72,.46,1.99],[2.61,.33,2.98],.26);
  for(const [x,angle] of [[-1.34,.13],[-.10,-.15]]) rounded('pillow',[x,.727,.94],[1.06,.27,.56],.50,angle);
  const ripple=(u,v)=>.008*Math.sin(u*24+v*14)+.003*Math.sin(u*51-v*18);
  plane('quilt',54,43,(u,v)=>[mix(-2.032,.592,u),.650+ripple(u,v),mix(3.45,1.04,v)]);
  plane('sage',54,31,(u,v)=>[mix(-2.01,.58,u),.676+ripple(u,v)*1.30,mix(2.97,1.12,v)+.044*Math.sin(u*13)]);
  plane('lace',91,11,(u,v)=>[mix(-2.037,.600,u),mix(.295+.069*Math.pow(Math.abs(Math.sin(u*TAU*16)),1.8),.648,v),3.466+.025*Math.sin(u*TAU*17)*(1.25-v)]);
  for(const x of [-2.034,.595]) {
    plane('lace',84,10,(u,v)=>[x+.025*Math.sin(u*TAU*18)*(1-v),mix(.325+.064*Math.pow(Math.abs(Math.sin(u*TAU*17)),2),.648,v),mix(1.12,3.465,u)],x<0);
  }

  // Matching bedside table. The Zenit mesh is drawn above this surface.
  const [bx,by,bz]=bedroomCameraSeat;
  box('darkWood',[bx,.368,bz],[.73,.70,.74]);
  box('walnut',[bx,by-.035,bz],[.79,.07,.80]);
  box('gold',[bx,.679,bz+.374],[.67,.023,.018]);
  for(const y of [.51,.245]) {
    box('walnut',[bx,y,bz+.379],[.654,.210,.050]);
    box('darkWood',[bx,y,bz+.409],[.609,.164,.018]);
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
  rounded('tvShell',tv([0,.958,-.03]),[.81,.58,.68],.28,-.74);
  tvBox('tvShell',0,.720,.115,.74,.092,.43);
  tvBox('tvTrim',0,.967,.319,.76,.503,.074);
  tvBox('tvShell',-.047,.967,.359,.627,.450,.026);
  const screen=pose(tv([-.046,.967,.373]),-.74);
  plane('tvGlass',30,22,(u,v)=>{
    const x=2*u-1,y=2*v-1;
    return screen([x*.290*(1-.05*Math.pow(y,10)),y*.202*(1-.072*Math.pow(x,10)),.016+.05*(1-x*x)*(1-y*y)]);
  });
  for(let i=0;i<9;i++) tvBox('vents',.307,.882+i*.022,.366,.062,.01,.014);
  for(const y of [.816,.853]) rounded('gold',tv([.307,y,.374]),[.022,.022,.017],.75,-.74);
  for(let i=0;i<9;i++) tvBox('vents',.399,.94+i*.027,-.015,.009,.010,.287);

  // Brass chandelier and cut-glass pendants.
  const chandelier=[-.27,2.51,2.47];
  const [cx,cy,cz]=chandelier;
  rod('brass',[cx,2.90,cz],[cx,2.58,cz],.025);
  rounded('gold',[cx,2.854,cz],[.34,.09,.34],.65);
  rounded('brass',chandelier,[.32,.23,.32],.62);
  const pendant=(position,height) => {
    const [x,y,z]=position;
    rod('crystal',[x,y-height,z],[x,y-height*.31,z],.005,6,.041);
    rod('crystal',[x,y-height*.31,z],[x,y,z],.041,6,.009);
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
