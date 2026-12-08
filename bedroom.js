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

export const bedroomCameraSeat = [1.57, .77, .78];
const entrance = {
  center: -1.76, width: 1.90, height: 2.56, thresholdZ: 7.17,
  leafWidth: .8685, leafBottom: .018, hingeInset: .083, hingeZOffset: .065,
};
export const bedroomWardrobe = {
  mirrorX: -2.871, near: 1.75, far: 5.065, bottom: .12, top: 2.37,
};
export const bedroomDresser = {
  center: 6.06, width: 1.695, mirrorWidth: 1.41, mirrorBottom: .86, mirrorTop: 1.92, mirrorX: -3.32,
};
export const bedroomWindows = {
  centers: [1.40, 4.12], width: 1.30, sill: .67, head: 2.49, glassX: 2.789,
};
// The packed CRT, stand and VHS mesh was baked in world coordinates.
const tvOriginalPosition = [1.98, 0, 4.95];
const tvPosition = [1.48, 0, 6.44];
const tvScale = 1.2;
const tvOffset = subtract(tvPosition, tvOriginalPosition);
export const bedroomTvTransform = unit();
bedroomTvTransform[0] = bedroomTvTransform[5] = bedroomTvTransform[10] = tvScale;
bedroomTvTransform.set(subtract(tvPosition, scaleVector(tvOriginalPosition,tvScale)), 12);

const backdrop = {
  plaster: ['#c5ad8e', 1], ceiling: ['#e2d8c3', 1], trim: ['#ded0b4', 0],
  floor: ['#d2985b', 19], cherry: ['#744731', 2], darkWood: ['#4d3024', 2],
  walnut: ['#664531', 2], gold: ['#c49a59', 11], brass: ['#997141', 11],
  rug: ['#ffffff', 3], fringe: ['#b7a280', 5], upholstery: ['#332a28', 4], buttons: ['#685148', 4],
  mattress: ['#b9a68d', 5], quilt: ['#b8a68a', 5], pillow: ['#cdb894', 5], piping: ['#bfab87', 5],
  sage: ['#a9a786', 13], lace: ['#f1e9d6', 6], sheer: ['#fff6e3', 15], drape: ['#a67b5d', 7], curtainHem: ['#ab805d', 5],
  daylight: ['#f8f0de', 8], radiator: ['#b4a78f', 0], painting: ['#ffffff', 9],
  crystal: ['#e5dac1', 12], bulbs: ['#ffe8bf', 8], wardrobeMirror: ['#adb8b9', 18], dresserMirror: ['#adb8b9', 22], doorGlass: ['#28231f', 20], bedsidePhoto: ['#d9c8ac', 21], whitePhotoFrame: ['#fafafa', 0], powerCord: ['#24201d',0], powerOutlet: ['#e5d7bf',0],
};

// Shared world coordinates keep the furniture and the article's camera in the same depth buffer.
export function bedroomMeshes() {
  const groups = Object.fromEntries(Object.entries(backdrop).map(([id, [hex, kind]]) => [
    id, { color: [1,3,5].map(start => parseInt(hex.slice(start,start+2),16)/255), kind, vertices: [] },
  ]));
  let motionPart=0;
  const triangle = (material, points, uv, normals) => {
    const base=groups[material];
    const key=material+'-motion-'+motionPart;
    const group=motionPart ? (groups[key]??={color:base.color,kind:base.kind,motionPart,vertices:[]}) : base;
    const face = normal(cross(subtract(points[1],points[0]), subtract(points[2],points[0])));
    points.forEach((p, i) => {
      const n=normals?.[i];
      group.vertices.push(...p,...(n && dot(n,n)>.01 ? n : face),...uv[i]);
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

  // Flat plaster surrounds the opening, with the adjoining landing behind the camera.
  const roomEnd=entrance.thresholdZ, hallEnd=8.94;
  const roomCenter=(roomEnd-.08)/2,roomDepth=roomEnd+.08;
  const hallCenter=(roomEnd+hallEnd)/2,hallDepth=hallEnd-roomEnd;
  const {center:openingX,width:openingWidth,height:openingHeight}=entrance;
  const doorLeft=openingX-openingWidth/2,doorRight=openingX+openingWidth/2;
  box('floor',[-.375,-.053,roomCenter],[6.15,.10,roomDepth]);
  box('floor',[-.375,-.053,hallCenter],[6.15,.10,hallDepth]);
  box('ceiling',[-.375,2.96,roomCenter],[6.19,.12,roomDepth]);
  box('ceiling',[-.375,2.96,hallCenter],[6.19,.12,hallDepth]);
  box('plaster',[-.375,1.45,-.065],[6.21,2.91,.13]);
  box('plaster',[-.375,1.45,hallEnd],[6.21,2.91,.13]);
  box('plaster',[-3.47,1.45,roomCenter],[.13,2.91,roomDepth]);
  for(const x of [-3.47,2.72]) box('plaster',[x,1.45,hallCenter],[.15,2.91,hallDepth]);
  const returnSpans=[[-3.48,doorLeft],[doorRight,2.73]];
  for(const [left,right] of returnSpans) {
    box('plaster',[(left+right)/2,1.455,roomEnd],[right-left,2.91,.19]);
  }
  box('plaster',[openingX,(2.91+openingHeight)/2,roomEnd],
    [openingWidth,2.91-openingHeight,.19]);

  // Closed glazed leaves share the same jamb. Only the left leaf is articulated.
  for(const side of [-1,1]) {
    const jamb=openingX+side*(openingWidth/2-.027);
    softBox('darkWood',[jamb,openingHeight/2,roomEnd],[.071,openingHeight,.210],.006);
    softBox('walnut',[jamb+side*.035,openingHeight/2,roomEnd-.116],[.078,openingHeight,.038],.006);
  }
  softBox('darkWood',[openingX,openingHeight-.025,roomEnd],[openingWidth,.075,.210],.008);
  softBox('walnut',[openingX,openingHeight+.004,roomEnd-.111],[openingWidth+.105,.072,.043],.007);
  box('walnut',[openingX,.009,roomEnd],[openingWidth,.024,.24]);
  const {leafWidth,leafBottom,hingeInset,hingeZOffset}=entrance;
  const leafHeight=2.455;
  const glassBottom=.97,glassTop=2.27;
  for(const side of [-1,1]) {
    const direction=-side;
    const hinge=openingX+side*(openingWidth/2-hingeInset);
    const yaw=0;
    const at=pose([hinge,leafBottom,roomEnd+hingeZOffset],yaw);
    motionPart=side<0?1:0;
    const wood=(material,s,y,t,w,h,d,rounding=.005)=>
      softBox(material,at([direction*s,y,t]),[w,h,d],rounding,yaw);
    for(const s of [.055,leafWidth-.057]) wood('darkWood',s,leafHeight/2,0,.111,leafHeight,.071);
    const inner=leafWidth-.213;
    wood('darkWood',leafWidth/2,glassBottom/2,0,inner,glassBottom,.065);
    wood('darkWood',leafWidth/2,(glassTop+leafHeight)/2,0,inner,leafHeight-glassTop,.067);
    for(const face of [-1,1]) {
      const t=face*.037;
      for(const s of [.113,leafWidth-.113]) {
        wood('walnut',s,(glassTop+glassBottom)/2,t,.027,glassTop-glassBottom+.018,.023);
      }
      for(const y of [glassBottom+.003,glassTop-.003]) wood('walnut',leafWidth/2,y,t,inner+.023,.034,.023);
      wood('walnut',leafWidth/2,.422,t,inner-.067,.637,.023,.012);
      wood('darkWood',leafWidth/2,.422,t+face*.012,inner-.132,.562,.027,.010);
      if(side<0) {
        const handleS=leafWidth-.069;
        wood('brass',handleS,.943,face*.048,.037,.145,.018,.005);
        motionPart=2;
        rod('brass',at([handleS,.983,face*.058]),at([handleS,.983,face*.109]),.012,10);
        rod('brass',at([handleS,.983,face*.109]),at([handleS-.096,.983,face*.109]),.010,12);
        motionPart=1;
      }
    }
    plane('doorGlass',1,1,(u,v)=>at([direction*mix(.109,leafWidth-.109,u),mix(glassBottom-.003,glassTop+.003,v),0]),side>0);
    for(const y of [.32,1.22,2.20]) rod('brass',at([0,y-.041,0]),at([0,y+.041,0]),.013,10);
  }
  motionPart=0;
  const {centers,width,sill,head,glassX}=bedroomWindows;
  const half=width/2;
  const wallSpan=(from,to)=>{
    box('plaster',[2.72,1.45,(from+to)/2],[.15,2.91,to-from]);
  };
  wallSpan(-.08,centers[0]-half);
  wallSpan(centers[0]+half,centers[1]-half);
  wallSpan(centers[1]+half,roomEnd);
  for (const z of centers) {
    box('plaster',[2.72,sill/2,z],[.15,sill,width]);
    box('plaster',[2.72,(head+2.91)/2,z],[.15,2.91-head,width]);
  }
  for(const [x,z,w,d] of [[-.375,.02,6.14,.11],...returnSpans.map(([left,right])=>[(left+right)/2,roomEnd-.08,right-left,.11]),[-3.37,roomCenter,.14,roomDepth],[2.62,roomCenter,.14,roomDepth]]) {
    box('trim',[x,2.81,z],[w,.21,d]);
    box('ceiling',[x,2.69,z],[w*1.015,.030,d*1.09]);
    box('trim',[x,2.884,z],[w*1.015,.032,d*1.09]);
    box('walnut',[x,.068,z],[w,.128,d*.88]);
    box('darkWood',[x,.032,z],[w*1.015,.039,d*.95]);
    box('walnut',[x,.132,z],[w*1.01,.023,d*.99]);
    box('trim',[x,2.716,z],[w*1.026,.041,d*1.12]);
  }
  for(let i=0;i<100;i++) {
    const x=-3.33+i*.06;
    const z=.062+i*.065;
    box('ceiling',[x,2.80,.091],[.018,.062,.034]);
    box('ceiling',[x,2.80,roomEnd-.15],[.018,.062,.034]);
  }
  for(let z=.062;z<roomEnd-.08;z+=.065) {
    for(const wall of [-3.305,2.555]) box('ceiling',[wall,2.80,z],[.035,.062,.018]);
  }
  const rugWidth=4.90*1.2,rugLength=5.32*1.2;
  const rugX=-.375,rugZ=3.30;
  plane('rug',40,45,(u,v)=>{
    const ripple=.004*Math.sin(u*49+v*27)*Math.pow(Math.abs(v-.5)*2.,6);
    return [rugX+(u-.5)*rugWidth,.015+ripple,rugZ+(.5-v)*rugLength];
  },false,true);
  for(const direction of [-1,1]) {
    const edge=rugZ+direction*rugLength/2;
    for(let i=0;i<240;i++) {
      const x=rugX+(i/239-.5)*(rugWidth-.024);
      const reach=.0624+.0216*Math.sin(i*2.32);
      rod('fringe',[x,.017,edge],[x+.012*Math.cos(i*3.6),.007,edge+direction*reach],.0026,3,.0017);
    }
  }

  // Matching two-pane windows, each with its own treatment and sill.
  const windowMid=(sill+head)/2;
  const windowHeight=head-sill;
  for (const z of centers) {
    box('daylight',[glassX,windowMid,z],[.019,windowHeight,width]);
    for (const side of [-1,1]) {
      softBox('trim',[2.627,windowMid,z+side*half],[.24,windowHeight,.076],.014);
    }
    for (const y of [sill,head]) box('trim',[2.614,y,z],[.15,.065,width+.07]);
    box('trim',[2.495,windowMid,z],[.088,windowHeight,.044]);
    box('trim',[2.542,sill-.012,z],[.256,.052,width+.15]);
    for (let i=0;i<10;i++) {
      rounded('radiator',[2.53,.33,z+(i-4.5)*.107],[.16,.42,.064],.38);
    }
    box('radiator',[2.50,.17,z],[.085,.047,1.06]);

    const lacePoint=(u,v)=>{
      const pleats=TAU*(7*u+.095*Math.sin(21*u))+.2*(1-v)*Math.sin(18*u);
      const fold=.023*Math.sin(pleats);
      const hem=sill+.022+.027*Math.pow(.5-.5*Math.cos(TAU*9*u),.9);
      return [2.538+fold,mix(hem,head,v),z+mix(-half,half,u)];
    };
    plane('sheer',68,28,lacePoint,false,true);
    for (let i=0;i<68;i++) rod('lace',lacePoint(i/68,0),lacePoint((i+1)/68,0),.0023,4);

    const cornerWindow = z === centers.at(-1);
    const rightEdge = cornerWindow ? roomEnd-.139 : z+half+.57;
    const extension = rightEdge-(z+half+.57);
    for (const side of [-1,1]) {
      const isRight = side > 0;
      const panelWidth = isRight ? rightEdge-(z+half-.12) : .49;
      const columns = isRight && cornerWindow ? Math.ceil(51*panelWidth/.69) : 51;
      const drape=(u,v)=>{
        const pleats=isRight ? 4.65*panelWidth/.69 : 4.65;
        const pleat=TAU*(pleats*u+.06*Math.sin(v*10));
        const fold=.038*Math.sin(pleat)+.009*Math.sin(2*pleat);
        const gather=.047*Math.sin(v*Math.PI);
        const width=isRight ? -.12+panelWidth*u : mix(-.14,.35,u);
        return [(side>0?2.566:2.474)+fold,mix(.036+.012*Math.sin(TAU*3*u),2.59,v),
          z+side*(half+width+gather*(1-u))];
      };
      plane('drape',columns,36,drape,side<0,true);
      for (let i=0;i<columns;i++) rod('curtainHem',drape(i/columns,0),drape((i+1)/columns,0),.0032,5);
      for (let i=0;i<36;i++) rod('curtainHem',drape(0,i/36),drape(0,(i+1)/36),.003,5);
    }

    const valanceScale = 1+extension/(width+.94);
    const valanceColumns = Math.ceil(88*valanceScale);
    const valance=(u,v)=>{
      const rise=.11*Math.pow(.5-.5*Math.cos(TAU*Math.round(5*valanceScale)*u),.75);
      return [2.430+.025*Math.sin(TAU*14*valanceScale*u),mix(2.375+rise,2.63,v),
        mix(z-half-.36,rightEdge+.01,u)];
    };
    plane('drape',valanceColumns,16,valance,false,true);
    for (let i=0;i<valanceColumns;i++) rod('curtainHem',valance(i/valanceColumns,0),valance((i+1)/valanceColumns,0),.0036,5);
    rod('brass',[2.44,2.627,z-half-.39],[2.44,2.627,rightEdge+.04],.021);
    for (const end of [z-half-.40,rightEdge+.05]) {
      rounded('gold',[2.44,2.627,end],[.072,.072,.072],.70);
    }
  }

  // Scale the complete bed footprint together so the upholstery and linens stay aligned.
  const bedCenterX=-.47,bedWidthScale=1.2,bedLengthScale=1.2;
  const bedGeometry=Object.values(groups).map(({vertices})=>({vertices,start:vertices.length}));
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

  for(const {vertices,start} of bedGeometry) {
    for(let i=start;i<vertices.length;i+=8) {
      vertices[i]=bedCenterX+(vertices[i]+.72)*bedWidthScale;
      vertices[i+2]=.337+(vertices[i+2]-.337)*bedLengthScale;
      const n=normal([vertices[i+3]/bedWidthScale,vertices[i+4],vertices[i+5]/bedLengthScale]);
      [vertices[i+3],vertices[i+4],vertices[i+5]]=n;
    }
  }

  const bedsideTable=([bx,by,bz],widthScale,hasCameraTray=false)=>{
    const caseBox=(material,x,y,z,w,h,d,bevel=0)=>{
      const center=[bx+x*widthScale,y,bz+z],size=[w*widthScale,h,d];
      if(bevel) softBox(material,center,size,bevel);
      else box(material,center,size);
    };
    if(hasCameraTray) {
      caseBox('darkWood',0,.205,0,.73,.37,.74,.017);
      caseBox('darkWood',0,.55,-.342,.73,.32,.053,.008);
      for(const side of [-1,1]) caseBox('darkWood',side*.337,.55,.013,.056,.32,.69,.008);
      caseBox('darkWood',0,.655,0,.73,.067,.74,.008);
      caseBox('darkWood',0,.39,.025,.646,.028,.66,.005);
    } else {
      caseBox('darkWood',0,.368,0,.73,.70,.74,.022);
    }
    caseBox('walnut',0,by-.035,0,.79,.07,.80,.018);
    caseBox('gold',0,.679,.374,.67,.023,.018);
    for(const y of [.51,.245]) {
      if(hasCameraTray && y===.51) {
        motionPart=3;
        caseBox('walnut',0,.451,.19,.61,.024,.337,.005);
        caseBox('darkWood',0,.495,.032,.607,.073,.018,.004);
        for(const side of [-1,1]) caseBox('walnut',side*.294,.499,.188,.021,.078,.332,.004);
      }
      caseBox('walnut',0,y,.379,.654,.210,.050,.012);
      caseBox('darkWood',0,y,.409,.609,.164,.018,.006);
      for(const side of [-1,1]) {
        rounded('brass',[bx+side*.117*widthScale,y,bz+.432],[.047,.053,.023],.45);
        rod('brass',[bx+side*.111*widthScale,y,bz+.441],[bx+side*.086*widthScale,y-.019,bz+.461],.009,10);
      }
      rod('brass',[bx-.086*widthScale,y-.019,bz+.461],[bx+.086*widthScale,y-.019,bz+.461],.008,12);
      motionPart=0;
    }
    plane('lace',42,36,(u,v)=>{
      const coverage=Math.sqrt(.90);
      const edge=.002*Math.cos(u*TAU*13)*Math.pow(Math.abs(v-.5)*2,10);
      return [bx+(u-.5)*.79*coverage*widthScale,by+.004+.0008*Math.sin(u*76+v*63),
        bz+(.5-v)*.80*coverage+edge];
    },false,true);
  };
  bedsideTable(bedroomCameraSeat,1,true);
  bedsideTable([-2.51,bedroomCameraSeat[1],bedroomCameraSeat[2]],1);

  // The framed print measures 20 by 30 centimetres.
  const [photoX,photoY,photoZ]=bedroomCameraSeat;
  const frameYaw=-.22, photoW=.20, photoH=.30;
  const frameAt=pose([photoX+.139,photoY+.181,photoZ-.083],frameYaw);
  softBox('whitePhotoFrame',frameAt([0,0,0]),[photoW+.040,photoH+.040,.028],.007,frameYaw);
  plane('bedsidePhoto',1,1,(u,v)=>frameAt([(u-.5)*photoW,(v-.5)*photoH,.016]));
  softBox('whitePhotoFrame',frameAt([0,-.167,-.014]),[photoW+.056,.022,.103],.006,frameYaw);

  // Closed wardrobe with three sliding leaves, each framed around a full-height mirror.
  const {mirrorX,near,far,bottom,top}=bedroomWardrobe;
  const wardrobeCenter=(near+far)/2, wardrobeWidth=far-near;
  softBox('darkWood',[mirrorX-.278,1.226,wardrobeCenter],[.482,2.43,wardrobeWidth],.014);
  softBox('walnut',[mirrorX-.256,2.45,wardrobeCenter],[.545,.074,wardrobeWidth+.048],.012);
  box('darkWood',[mirrorX-.254,.073,wardrobeCenter],[.536,.115,wardrobeWidth+.023]);
  for(const y of [.111,2.377]) {
    box('darkWood',[mirrorX-.016,y,wardrobeCenter],[.048,.027,wardrobeWidth-.035]);
    for(const shift of [-.009,.009]) {
      box('brass',[mirrorX+shift,y+.014,wardrobeCenter],[.006,.003,wardrobeWidth-.064]);
    }
  }
  const doorWidth=(wardrobeWidth-.075)/3;
  for(let panel=0;panel<3;panel++) {
    const center=near+.0375+doorWidth*(panel+.5);
    const innerWidth=doorWidth-.079;
    const doorHeight=top-bottom;
    box('walnut',[mirrorX-.052,(bottom+top)/2,center],[.040,doorHeight,doorWidth-.009]);
    plane('wardrobeMirror',1,1,(u,v)=>[
      mirrorX,mix(bottom+.047,top-.045,v),mix(center-innerWidth/2,center+innerWidth/2,u),
    ],true);
    for(const side of [-1,1]) {
      box('darkWood',[mirrorX+.002,(bottom+top)/2,center+side*(doorWidth/2-.017)],
        [.021,doorHeight,.034]);
    }
    for(const y of [bottom+.021,top-.021]) {
      box('darkWood',[mirrorX+.002,y,center],[.021,.042,doorWidth-.010]);
    }
    const grip=center+doorWidth*.43;
    softBox('brass',[mirrorX+.014,1.105,grip],[.025,.182,.010],.004);
  }

  // Matching chest of drawers beside the wardrobe, with a framed, planar mirror.
  const {center,width:dresserWidth,mirrorWidth,mirrorBottom,mirrorTop,mirrorX:dresserGlassX}=bedroomDresser;
  const mirrorCenter=(mirrorBottom+mirrorTop)/2;
  const mirrorHeight=mirrorTop-mirrorBottom;
  softBox('darkWood',[mirrorX-.235,.438,center],[.485,.744,dresserWidth],.018);
  softBox('walnut',[mirrorX-.223,.825,center],[.528,.065,dresserWidth+.068],.014);
  box('darkWood',[mirrorX-.235,.073,center],[.504,.104,dresserWidth+.018]);
  for (const y of [.24,.455,.672]) {
    softBox('walnut',[mirrorX+.015,y,center],[.049,.183,dresserWidth-.106],.009);
    box('darkWood',[mirrorX+.044,y,center],[.014,.133,dresserWidth-.173]);
    for (const z of [center-dresserWidth*.23,center+dresserWidth*.23]) {
      for (const side of [-1,1]) {
        rounded('brass',[mirrorX+.054,y,z+side*.055],[.021,.042,.028],.55);
        rod('brass',[mirrorX+.065,y,z+side*.053],[mirrorX+.081,y-.019,z+side*.038],.0075,8);
      }
      rod('brass',[mirrorX+.081,y-.019,z-.038],[mirrorX+.081,y-.019,z+.038],.0075,10);
    }
  }
  // The dresser mirror sits directly above the back edge of the top.
  softBox('darkWood',[dresserGlassX-.042,mirrorCenter,center],[.046,mirrorHeight,mirrorWidth],.016);
  for (const y of [mirrorBottom+.021,mirrorTop-.021]) {
    softBox('walnut',[dresserGlassX-.006,y,center],[.049,.044,mirrorWidth],.008);
  }
  for (const z of [center-mirrorWidth/2+.021,center+mirrorWidth/2-.021]) {
    softBox('walnut',[dresserGlassX-.006,mirrorCenter,z],[.049,mirrorHeight,.044],.008);
  }
  plane('dresserMirror',1,1,(u,v)=>[
    dresserGlassX,mix(mirrorBottom+.041,mirrorTop-.041,v),center+mix(-mirrorWidth/2+.042,mirrorWidth/2-.042,u),
  ],true);

  // The CRT and VHS power leads run to a twin wall outlet to the right of the doors.
  const [originalTvX,,originalTvZ]=tvOriginalPosition;
  const tvAt=pose(tvPosition,Math.atan2(-.47-originalTvX,.95-originalTvZ));
  const outletX=2.08,outletY=.26,outletZ=roomEnd-.102;
  softBox('powerOutlet',[outletX,outletY,outletZ],[.199,.109,.024],.008);
  function powerLead(points) {
    for(let i=0;i<points.length-1;i++) {
      const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];
      const at=t=>b.map((v,j)=>.5*(2*v+(-a[j]+c[j])*t+
        (2*a[j]-5*v+4*c[j]-d[j])*t*t+(-a[j]+3*v-3*c[j]+d[j])*t*t*t));
      for(let j=0;j<7;j++) rod('powerCord',at(j/7),at((j+1)/7),.0064,6);
    }
  }
  for(const [index,port] of [[0,[-.10,.88,-.25]],[1,[.075,.272,-.155]]]) {
    const x=outletX+(index-.5)*.086;
    softBox('powerCord',[x,outletY,outletZ-.024],[.054,.049,.043],.007);
    const start=tvAt(scaleVector(port,tvScale));
    powerLead([start,[start[0]+.10,.11+index*.014,start[2]+.045],
      [2.10-index*.046,.034,tvPosition[2]+.34],[x,.039,outletZ-.088],
      [x,outletY-.082,outletZ-.055],[x,outletY-.022,outletZ-.036]]);
  }

  // Gilt landscape centered over the headboard.
  box('walnut',[bedCenterX,2.077,.054],[1.34,.94,.11]);
  softBox('brass',[bedCenterX,2.077,.120],[1.29,.88,.058],.018);
  softBox('gold',[bedCenterX,2.077,.154],[1.18,.78,.054],.014);
  softBox('darkWood',[bedCenterX,2.077,.177],[1.121,.732,.036],.006);
  plane('painting',1,1,(u,v)=>[bedCenterX+mix(-.545,.545,u),mix(1.725,2.429,v),.228]);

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

export const bedroomWindowPosition = [2.43,2.18,bedroomWindows.centers[0]];
function projection(aspect, focal, near) {
  const f=focal,far=28;
  return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0]);
}

export const photoReveal = progress => smooth(.862,.997,progress);

const identityDoor=unit();
const doorPivot=[entrance.center-entrance.width/2+entrance.hingeInset,entrance.leafBottom,
  entrance.thresholdZ+entrance.hingeZOffset];
const handlePivot=[doorPivot[0]+entrance.leafWidth-.069,doorPivot[1]+.983,doorPivot[2]];

function pivotRotation(rotation,pivot) {
  const matrix=shapeRotation(rotation);
  for(let i=0;i<3;i++) {
    matrix[12+i]=pivot[i]-(matrix[i]*pivot[0]+matrix[4+i]*pivot[1]+matrix[8+i]*pivot[2]);
  }
  return matrix;
}

const trayOpens=.674,trayOpen=.746;
const trayTravel=progress=>.30*smooth(trayOpens,trayOpen,progress);

export function roomTransforms(progress) {
  const leaf=pivotRotation([0,-1.44*smooth(.052,.178,progress),0],doorPivot);
  const press=smooth(.008,.057,progress)*(1-smooth(.12,.185,progress));
  const handle=pivotRotation([0,0,.48*press],handlePivot);
  const tray=unit();
  tray[14]=trayTravel(progress);
  return [identityDoor,leaf,multiply(leaf,handle),tray];
}

const entryEye=[entrance.center,1.37,8.62];
const entryAim=[entrance.center,1.31,entrance.thresholdZ];
const walkthrough=[
  [0,entryEye,entryAim],
  [.161,entryEye,entryAim],
  [.284,[-2.17,1.53,6.88],[-2.05,1.34,4.30]],
  [.391,[-2.24,1.65,5.60],[-.31,1.19,2.20]],
  [.506,[.20,1.50,4.93],add([1.98,.91,4.95],scaleVector(tvOffset,.76))],
  [.533,[.57,1.49,4.81],add([1.96,.97,4.96],scaleVector(tvOffset,.76))],
  [.620,[1.52,1.27,1.99],[1.69,.89,.76]],
  [.671,[1.62,1.23,1.86],[1.71,.89,.76]],
  [.746,[1.65,1.48,2.18],[1.60,.72,1.13]],
];

function walkthroughPose(progress) {
  for(let i=1;i<walkthrough.length;i++) {
    const [end,eye,aim]=walkthrough[i];
    if(progress>end) continue;
    const [start,fromEye,fromAim]=walkthrough[i-1];
    const t=smooth(start,end,progress);
    return [fromEye.map((v,j)=>mix(v,eye[j],t)),fromAim.map((v,j)=>mix(v,aim[j],t))];
  }
  return walkthrough.at(-1).slice(1);
}

export function bedroomFrame({w,h,progress:p,pointerX:x,pointerY:y,time,motion}) {
  const aspect=w/h, phone=1-smooth(.62,1.1,aspect);
  const portraitFocus=smooth(.55,.62,p)*(1-smooth(.669,.731,p));
  const closeup=smooth(.76,.87,p);
  const lift=smooth(.754,.826,p),turn=smooth(.777,.88,p),close=smooth(.81,.94,p);
  const flip=smooth(.780,.845,p);
  const lock=smooth(.798,.850,p),push=smooth(.850,.997,p);
  const [seatX,seatY,seatZ]=bedroomCameraSeat;
  const emerge=smooth(.754,.798,p),settle=smooth(.799,.833,p);
  const baseScale=.0595;
  const scale=baseScale*1.2;
  const restingHeight=.531+(scale-baseScale)*1.04;
  const modelPosition=[
    seatX-.03*lift,
    mix(restingHeight,seatY+.205,emerge),
    mix(seatZ+.205+trayTravel(p),seatZ+.15,settle),
  ];
  const mount=unit();
  mount.set(modelPosition,12);
  const size=unit();
  size[0]=size[5]=size[10]=scale;
  const angle=shapeRotation([
    (.05+.13*turn)*(1-flip),
    mix(.18-.39*turn,Math.PI,flip),
    -.017*lift*(1-flip),
  ]);
  const eyepiece=modelPosition.map((value,i)=>value+scale*(
    angle[i]*zenitEyepiece[0]+angle[i+4]*zenitEyepiece[1]+angle[i+8]*zenitEyepiece[2]
  ));
  const steer=(1-lock)*smooth(.24,.40,p)*(1-.73*portraitFocus);
  const [pathEye,pathAim]=walkthroughPose(p);
  const zenitFocus=smooth(.728,.802,p);
  const approach=[
    pathEye[0]+x*.11*steer,
    mix(pathEye[1],1.12,closeup)+y*.13*steer,
    pathEye[2]-.46*closeup,
  ];
  const aim=[
    mix(pathAim[0],modelPosition[0]-.055*closeup,zenitFocus)+x*.13*steer,
    mix(pathAim[1],modelPosition[1]-.04*closeup,zenitFocus)+y*.18*steer,
    mix(pathAim[2],modelPosition[2]-.07*lift,zenitFocus),
  ];
  const roomFov=mix(mix(1.11,1.66,phone),.85,portraitFocus);
  const focal=1/Math.tan(mix(roomFov,.77,closeup)/2);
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
    root, view, project, roomProject:multiply(project,view), eye,objectTransforms:roomTransforms(p),
    finderRadius, finderScale:finderRadius/coverRadius,zenitVisible:p>trayOpens,
    p, orbit:turn, approach:closeup, turn,
    close, focusSpin:2.15*turn+(motion?Math.sin(time*.9)*.035*lift:0), glint:p*4.1,
  };
}
