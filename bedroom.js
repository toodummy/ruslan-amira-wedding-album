import { zenitEyepiece, zenitEyepieceDiameter } from './zenit-model.js?v=zenit-et';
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
  rug: ['#ffffff', 3], fringe: ['#b7a280', 5], upholstery: ['#332a28', 4], buttons: ['#685148', 4],
  mattress: ['#b9a68d', 5], quilt: ['#b8a68a', 5], pillow: ['#cdb894', 5], piping: ['#bfab87', 5],
  sage: ['#a9a786', 13], lace: ['#f1e9d6', 6], sheer: ['#fff6e3', 15], drape: ['#a67b5d', 7], curtainHem: ['#ab805d', 5],
  daylight: ['#f8f0de', 8], radiator: ['#b4a78f', 0], painting: ['#ffffff', 9],
  tvShell: ['#292729', 14], tvTrim: ['#494144', 14], tvGlass: ['#555858', 10], tvFace: ['#535456', 14], screenGasket: ['#302c2b', 14],
  vents: ['#191819', 0], remotePower: ['#703a3b', 14], remoteKeys: ['#535353', 14], tvLetter: ['#dedad0', 0], vcrDisplay: ['#70ba94', 16], crystal: ['#e5dac1', 12], bulbs: ['#ffe8bf', 8],
};

// Shared world coordinates keep the furniture and the article's camera in the same depth buffer.
export function bedroomMeshes() {
  const groups = Object.fromEntries(Object.entries(backdrop).map(([id, [hex, kind]]) => [
    id, { color: [1,3,5].map(start => parseInt(hex.slice(start,start+2),16)/255), kind, vertices: [] },
  ]));
  const triangle = (material, points, uv, normals) => {
    const face = normal(cross(subtract(points[1],points[0]), subtract(points[2],points[0])));
    points.forEach((p, i) => {
      const n=normals?.[i];
      groups[material].vertices.push(...p,...(n && dot(n,n)>.01 ? n : face),...uv[i]);
    });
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
  // Separate plaster sections give the right wall a deep window reveal.
  for(const [y,z,h,d] of [[1.45,.37,2.91,.84],[1.45,5.08,2.91,2.13],[.299,2.42,.598,3.27],[2.721,2.42,.358,3.27]]) {
    box('plaster',[2.72,y,z],[.15,h,d]);
  }
  for(const [x,z,w,d] of [[0,.02,5.39,.11],[-2.62,3,.14,6],[2.62,3,.14,6]]) {
    box('trim',[x,2.81,z],[w,.21,d]);
    box('ceiling',[x,2.69,z],[w*1.015,.030,d*1.09]);
    box('trim',[x,2.884,z],[w*1.015,.032,d*1.09]);
    box('walnut',[x,.068,z],[w,.128,d*.88]);
    box('darkWood',[x,.032,z],[w*1.015,.039,d*.95]);
    box('walnut',[x,.132,z],[w*1.01,.023,d*.99]);
    box('trim',[x,2.716,z],[w*1.026,.041,d*1.12]);
  }
  for(let i=0;i<88;i++) {
    const x=-2.61+i*.06;
    const z=.062+i*.065;
    box('ceiling',[x,2.80,.091],[.018,.062,.034]);
    if(z<5.95) for(const wall of [-2.555,2.555]) box('ceiling',[wall,2.80,z],[.035,.062,.018]);
  }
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
  plane('rug',40,45,(u,v)=>{
    const ripple=.004*Math.sin(u*49+v*27)*Math.pow(Math.abs(v-.5)*2.,6);
    return [mix(-2.45,2.45,u),.015+ripple,mix(5.85,.53,v)];
  },false,true);
  for(const [edge,direction] of [[.53,-1],[5.85,1]]) {
    for(let i=0;i<240;i++) {
      const x=-2.44+i*.0204;
      const reach=.052+.018*Math.sin(i*2.32);
      rod('fringe',[x,.017,edge],[x+.010*Math.cos(i*3.6),.007,edge+direction*reach],.0026,3,.0017);
    }
  }

  // Lace-covered window with a separate valance, patterned side drapes and radiator.
  box('daylight',[2.789,1.57,2.43],[.019,2.01,3.25]);
  for(const z of [.812,4.055]) softBox('trim',[2.639,1.579,z],[.23,1.997,.085],.016);
  for(const z of [1.886,2.932]) box('trim',[2.675,1.57,z],[.07,1.99,.034]);
  for(const y of [.60,1.53,2.54]) box('trim',[2.61,y,2.44],[.10,.063,3.14]);
  for(const z of [.91,1.93,2.94,4.00]) box('trim',[2.61,1.56,z],[.10,1.99,.055]);
  box('trim',[2.54,.59,2.44],[.27,.058,3.25]);
  for(let i=0;i<24;i++) rounded('radiator',[2.53,.335,1.09+i*.116],[.16,.42,.065],.38);
  box('radiator',[2.50,.17,2.42],[.085,.047,2.83]);
  const lacePoint=(u,v)=>{
    const pleats=TAU*(14*u+.095*Math.sin(33*u))+.2*(1-v)*Math.sin(18*u);
    const fold=(.041+.013*Math.sin(v*Math.PI))*Math.sin(pleats)+.008*Math.sin(pleats*2);
    const hem=.14+.077*Math.pow(.5-.5*Math.cos(TAU*12*u),.9);
    return [2.467+fold,mix(hem,2.58,v),mix(.86,4.04,u)+.014*Math.sin(u*27)*(1-v)];
  };
  plane('sheer',160,32,lacePoint,false,true);
  for(let i=0;i<160;i++) rod('lace',lacePoint(i/160,0),lacePoint((i+1)/160,0),.0029,4);
  for(const [near,far] of [[.43,1.19],[3.83,4.30]]) {
    const side=near<2 ? 1 : -1;
    const drape=(u,v)=>{
      const pleat=TAU*(5.2*u+.067*Math.sin(u*25))+ .52*(1-v)*Math.sin(u*8);
      const fold=Math.sin(pleat)*(.080+.022*Math.sin(v*Math.PI))+.024*Math.sin(pleat*2-.63);
      const pull=.10*Math.sin(v*Math.PI)*Math.pow(side===1?u:1-u,2.);
      return [2.358+fold,mix(.060+.028*Math.sin(u*33),2.69,v),mix(near,far,u)-side*pull];
    };
    plane('drape',93,37,drape,false,true);
    for(let i=0;i<87;i++) rod('curtainHem',drape(i/87,0),drape((i+1)/87,0),.0037,5);
    for(const edge of [0,1]) for(let i=0;i<43;i++) {
      rod('curtainHem',drape(edge,i/43),drape(edge,(i+1)/43),.0037,5);
    }
  }
  const valance=(u,v)=>{
    const rise=.17*Math.pow(.5-.5*Math.cos(TAU*9*u),.8);
    return [2.25+.049*Math.sin(TAU*(14*u+.12*Math.cos(v*3)))+.048*Math.sin(v*Math.PI),
      mix(2.28+rise,2.71,v),mix(.48,4.33,u)];
  };
  plane('drape',171,20,valance,false,true);
  for(let i=0;i<144;i++) rod('curtainHem',valance(i/144,0),valance((i+1)/144,0),.0047,5);
  rod('brass',[2.33,2.704,.37],[2.33,2.704,4.39],.027);
  for(const z of [.34,4.42]) rounded('gold',[2.33,2.704,z],[.083,.082,.083],.7);

  // Bed frame, individually tufted headboard, pillows and draped fabrics.
  softBox('darkWood',[-.72,.208,1.97],[2.56,.38,2.97],.042);
  box('walnut',[-.72,.113,1.97],[2.60,.052,3.01]);
  softBox('walnut',[-.72,.83,.432],[2.65,1.32,.19],.024);
  softBox('gold',[-.72,.88,.534],[2.53,1.11,.049],.016);
  softBox('darkWood',[-.72,.88,.515],[2.58,1.165,.049],.016);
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
  const duvet=(u,v)=>{
    const ridge=(center,width)=>Math.exp(-Math.pow((u-center)/width,2.));
    const liftedEdge=.047*ridge(.84+.07*Math.sin(v*5.1),.083)*Math.sin(Math.PI*(.22+.72*v));
    const diagonal=.030*ridge(.24+.26*v-.045*Math.sin(v*8),.065)*Math.sin(Math.PI*v);
    return [mix(-2.01,.58,u)+.025*Math.sin(v*12)*Math.pow(u,4),
      .684+.79*ripple(u,v)+liftedEdge+diagonal,
      mix(2.97,1.09,v)+(.053*Math.sin(u*13)+.021*Math.sin(u*26))*(1-v)];
  };
  plane('sage',82,52,duvet,false,true);
  for(let i=0;i<72;i++) rod('sage',duvet(i/72,0),duvet((i+1)/72,0),.0036,5);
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
    for(const side of [-1,1]) {
      rounded('brass',[bx+side*.117,y,bz+.432],[.047,.053,.023],.45);
      rod('brass',[bx+side*.111,y,bz+.441],[bx+side*.086,y-.019,bz+.461],.009,10);
    }
    rod('brass',[bx-.086,y-.019,bz+.461],[bx+.086,y-.019,bz+.461],.008,12);
  }
  plane('lace',42,36,(u,v)=>{
    const edge=.008*Math.cos(u*TAU*13)*Math.pow(Math.abs(v-.5)*2,10);
    return [bx-.35+.54*u,by+.004+.0008*Math.sin(u*76+v*63),bz+.145-.5*v+edge];
  },false,true);
  box('walnut',[-2.31,.28,.70],[.36,.55,.49]);
  box('walnut',[-2.31,.572,.70],[.43,.062,.56]);

  // Gilt landscape above the headboard.
  box('walnut',[-.72,2.077,.054],[1.34,.94,.11]);
  softBox('brass',[-.72,2.077,.120],[1.29,.88,.058],.018);
  softBox('gold',[-.72,2.077,.154],[1.18,.78,.054],.014);
  softBox('darkWood',[-.72,2.077,.177],[1.121,.732,.036],.006);
  plane('painting',1,1,(u,v)=>[mix(-1.265,-.175,u),mix(1.725,2.429,v),.228]);

  // CRT with a full-depth shell, convex glass, controls and ventilation.
  const tv=pose([1.86,.0,3.60],-.74);
  const tvBox=(material,x,y,z,w,h,d)=>box(material,tv([x,y,z]),[w,h,d],-.74);
  tvBox('darkWood',0,.604,0,.96,.083,.73);
  softBox('walnut',tv([0,.626,0]),[.99,.053,.76],.014,-.74);
  plane('lace',26,28,(u,v)=>tv([mix(-.454,.454,u),.662+.0009*Math.sin(u*64+v*13),mix(.335,-.333,v)]),false,true);
  plane('lace',61,13,(u,v)=>tv([mix(-.454,.454,u),
    mix(.599+.013*Math.cos(u*TAU*12),.662,v),.343+.010*Math.sin(u*TAU*14)*(1-v)]),false,true);
  for(const x of [-.37,.37]) for(const z of [-.27,.27]) {
    rod('darkWood',tv([x*.83,.08,z*.83]),tv([x,.58,z]),.033,8,.049);
  }
  const deckLift=.134;
  const tube=([x,y,z])=>tv([x,y+deckLift,z]);
  const tubeBox=(material,x,y,z,w,h,d)=>box(material,tube([x,y,z]),[w,h,d],-.74);
  const centerY=.983;
  const contour=(u,[hw,hh,y,z,taper,power])=>{
    const a=u*TAU;
    const rounded=value=>Math.sign(value)*Math.pow(Math.abs(value),power);
    const side=rounded(Math.sin(a));
    return [rounded(Math.cos(a))*hw*(1+taper*side),y+hh*side,z];
  };
  const skin=(material,profiles,reverse=false)=>{
    for(let i=1;i<profiles.length;i++) {
      const from=profiles[i-1],to=profiles[i];
      plane(material,96,3,(u,v)=>tube(contour(u,from.map((value,j)=>mix(value,to[j],v)))),reverse,true);
    }
  };

  // The reference JVC has a bowed dark shell, tapered sides and a broad full-width face.
  const cabinetEdge=[.436,.292,centerY,.279,.067,.208];
  const cabinet=[
    [.279,.218,.958,-.396,.045,.36],
    [.309,.246,.961,-.359,.056,.31],
    [.364,.267,.964,-.228,.064,.26],
    [.422,.288,centerY,.114,.066,.224],
    cabinetEdge,
  ];
  skin('tvShell',cabinet);
  plane('tvShell',96,5,(u,v)=>{
    const [x,y,z]=contour(u,[.279,.218,.958,-.396,.045,.36]);
    return tube([x*v,mix(.958,y,v),z]);
  },true,true);

  // The top and side rails are one moulded surround, with the buttons at the foot.
  const frameOpening=[.324,.225,.998,.366,.014,.166];
  skin('tvFace',[
    cabinetEdge,
    [.436,.292,centerY,.312,.067,.208],
    [.421,.283,centerY,.352,.067,.216],
    [.402,.263,.984,.367,.061,.213],
    [.346,.239,.995,.376,.031,.185],
    frameOpening,
  ]);
  skin('screenGasket',[frameOpening,[.312,.216,.998,.354,.014,.166]]);
  plane('tvGlass',56,42,(u,v)=>{
    const a=2*u-1,b=2*v-1;
    const x=a*.316*(1.-.056*Math.pow(Math.abs(b),14))*(1.+.015*b);
    const y=b*.219*(1.-.061*Math.pow(Math.abs(a),14));
    const radius=1.96;
    const sag=Math.sqrt(radius*radius-x*x-y*y)-radius;
    return tube([x,.998+y,.388+sag]);
  },false,true);

  softBox('tvShell',tube([0,.682,.057]),[.715,.059,.524],.029,-.74);
  softBox('vents',tube([.013,.714,.360]),[.252,.035,.019],.008,-.74);
  for(const [x,w] of [[-.077,.034],[-.042,.020],[-.015,.020],[.010,.020],[.061,.032],[.106,.047]]) {
    softBox('tvShell',tube([x,.709,.372]),[w,.015,.007],.0028,-.74);
  }
  tubeBox('remotePower',.047,.724,.371,.006,.004,.004);
  // The ventilation slots follow the actual side wall rather than floating in front of it.
  const sideAt=(z,y)=>{
    const index=cabinet.findIndex(profile=>profile[3]>=z);
    const before=cabinet[index-1],after=cabinet[index];
    const fraction=(z-before[3])/(after[3]-before[3]);
    const [hw,hh,cy,,taper,power]=before.map((value,i)=>mix(value,after[i],fraction));
    const height=(y-cy)/hh;
    const sine=Math.sign(height)*Math.pow(Math.abs(height),1/power);
    const width=hw*(1.+height*taper)*Math.pow(Math.max(0,1-sine*sine),power*.5);
    return tube([width+.0017,y,z]);
  };
  for(let i=0;i<11;i++) {
    plane('vents',10,1,(u,v)=>sideAt(mix(-.246,-.094,u),.872+i*.020+.006*v));
  }

  // VHS deck underneath the CRT: loading door, fluorescent clock and physical buttons.
  softBox('tvShell',tv([0,.726,-.024]),[.780,.122,.705],.019,-.74);
  softBox('tvTrim',tv([0,.724,.337]),[.768,.112,.058],.011,-.74);
  tvBox('vents',-.132,.735,.367,.440,.051,.005);
  softBox('tvShell',tv([-.132,.736,.371]),[.414,.032,.010],.004,-.74);
  tvBox('vents',.214,.731,.367,.180,.038,.006);
  for(const x of [-.314,-.274,-.234,-.194,-.154,.319,.347]) {
    tvBox('tvShell',x,.682,.371,.025,.013,.011);
  }
  for(let i=0;i<9;i++) tvBox('vents',.075+i*.030,.788,-.267,.014,.005,.100);
  const line=(material,anchor,x1,y1,x2,y2,width)=>{
    const magnitude=Math.hypot(x2-x1,y2-y1);
    const dx=-(y2-y1)*width/(2*magnitude);
    const dy=(x2-x1)*width/(2*magnitude);
    plane(material,1,1,(u,v)=>anchor([mix(x1,x2,u)+dx*(2*v-1),mix(y1,y2,u)+dy*(2*v-1),0]));
  };
  const glyphs={
    J:[[0,.24,.18,0],[.18,0,.56,0],[.56,0,.72,.20],[.72,.20,.72,1]],
    V:[[0,1,.38,0],[.38,0,.76,1]],
    C:[[.72,.86,.53,1],[.53,1,.14,1],[.14,1,0,.77],[0,.77,0,.23],[0,.23,.14,0],[.14,0,.53,0],[.53,0,.72,.14]],
    H:[[0,0,0,1],[.70,0,.70,1],[0,.48,.70,.48]],
    S:[[.70,1,.07,1],[.07,1,0,.60],[0,.60,.66,.46],[.66,.46,.72,.13],[.72,.13,.58,0],[.58,0,0,0]],
  };
  const badge=(text,anchor,height)=>{
    [...text].forEach((letter,i)=>{
      for(const [x,y,xx,yy] of glyphs[letter]) {
        line('tvLetter',anchor,(i+x)*height,y*height,(i+xx)*height,yy*height,height*.11);
      }
    });
  };
  badge('JVC',pose(tube([-.025,.744,.381]),-.74),.0155);
  badge('JVC',pose(tv([-.355,.753,.373]),-.74),.0105);
  badge('VHS',pose(tv([-.038,.730,.378]),-.74),.008);
  const display=pose(tv([.160,.721,.372]),-.74);
  const bars=[[0,1,.55,1],[.55,1,.55,.54],[.55,.46,.55,0],[0,0,.55,0],[0,0,0,.46],[0,.54,0,1],[0,.5,.55,.5]];
  const numbers=[[1,2],[0,1,6,4,3],[0,1,2,3,4,5],[0,1,2,3,4,5]];
  numbers.forEach((segments,index)=>{
    const x=index*.019+(index>1?.009:0);
    for(const segment of segments) {
      const [a,b,c,d]=bars[segment];
      line('vcrDisplay',display,x+a*.019,b*.016,x+c*.019,d*.016,.0016);
    }
  });
  for(const y of [.005,.012]) line('vcrDisplay',display,.034,y,.0352,y,.0017);

  const remote=pose(tv([-.439,.674,.202]),-.55);
  softBox('tvShell',remote([0,0,0]),[.053,.020,.157],.009,-.55);
  softBox('remotePower',remote([-.013,.012,-.056]),[.012,.004,.011],.0018,-.55);
  for(let row=0;row<6;row++) for(let col=0;col<3;col++) {
    box('remoteKeys',remote([-.013+col*.013,.0115,-.034+row*.014]),[.009,.003,.009],-.55);
  }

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
    const scroll=t=>arm(.10+.414*t,-.024-.083*Math.sin(Math.PI*t)+.065*t*t*t);
    for(let segment=0;segment<24;segment++) {
      rod('brass',scroll(segment/24),scroll((segment+1)/24),.016,8,.016);
    }
    const drop=(t)=>[cx+(.40+.013*Math.sin(t*32))*Math.cos(angle+t*TAU/7),
      cy-.066-.076*Math.sin(Math.PI*t),cz+(.40+.013*Math.sin(t*32))*Math.sin(angle+t*TAU/7)];
    for(let bead=0;bead<=8;bead++) rounded('crystal',drop(bead/8),[.023,.028,.023],.78,0,.5);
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
function projection(aspect, focal, near) {
  const f=focal,far=28;
  return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0]);
}

export const photoReveal = progress => smooth(.802,.997,progress);

export function bedroomFrame({w,h,progress:p,pointerX:x,pointerY:y,time,motion}) {
  const aspect=w/h, phone=1-smooth(.62,1.1,aspect);
  const enter=smooth(0,.43,p), focus=smooth(.20,.65,p), closeup=smooth(.54,.84,p);
  const lift=smooth(.50,.73,p), turn=smooth(.60,.83,p), close=smooth(.72,.90,p);
  const flip=smooth(.548,.785,p);
  const lock=smooth(.651,.785,p), push=smooth(.785,.997,p);
  const modelPosition=[bedroomCameraSeat[0]-.03*lift,bedroomCameraSeat[1]+.14+.135*lift,bedroomCameraSeat[2]+.15*lift];
  const mount=unit();
  mount.set(modelPosition,12);
  const scale=.119, size=unit();
  size[0]=size[5]=size[10]=scale;
  const angle=shapeRotation([
    (.05+.13*turn)*(1-flip),
    mix(.18-.39*turn,Math.PI,flip),
    -.017*lift*(1-flip),
  ]);
  const eyepiece=modelPosition.map((value,i)=>value+scale*(
    angle[i]*zenitEyepiece[0]+angle[i+4]*zenitEyepiece[1]+angle[i+8]*zenitEyepiece[2]
  ));
  const steer=1-lock;
  const approach=[
    mix(mix(.16,.39,phone),1.09,focus)+x*mix(.24,.11,closeup)*steer,
    mix(mix(1.54,1.45,phone),1.12,closeup)+y*.13*steer,
    mix(6.91,2.29,enter)-.46*closeup,
  ];
  const aim=[
    mix(mix(.00,.68,phone),modelPosition[0]-.055*closeup,focus)+x*.13*steer,
    mix(mix(1.37,1.15,phone),modelPosition[1]-.04*closeup,focus)+y*.18*steer,
    mix(2.20,.84,focus),
  ];
  const focal=1/Math.tan(mix(mix(1.00,1.52,phone),.77,closeup)/2);
  const projectionScale=zenitEyepieceDiameter*focal*scale*h/4;
  const coverRadius=Math.hypot(w,h)/2+1;
  const startDistance=approach[2]-eyepiece[2];
  // Continue the same optical push until the round opening reaches the farthest corner.
  const distance=startDistance*Math.pow(projectionScale/(coverRadius*startDistance),push);
  const eye=[mix(approach[0],eyepiece[0],lock),mix(approach[1],eyepiece[1],lock),eyepiece[2]+distance];
  const target=aim.map((value,i)=>mix(value,eyepiece[i],lock));
  const view=lookAt(eye,target);
  const project=projection(aspect,focal,Math.min(.055,distance*.35));
  const root=[mount,angle,size].reduce(multiply,view);
  const finderRadius=push===1 ? coverRadius : projectionScale/distance;

  return {
    root, view, project, roomProject:multiply(project,view), eye,
    finderRadius, finderScale:finderRadius/coverRadius,
    p, orbit:turn, approach:closeup, turn,
    close, focusSpin:2.15*turn+(motion?Math.sin(time*.9)*.035*lift:0), glint:p*4.1,
  };
}
