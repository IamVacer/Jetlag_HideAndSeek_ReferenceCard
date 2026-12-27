'use strict';
/* Geometry and clue maths. No page code here, so tests/run.js can check it in Node.
   Every clue becomes a "margin": metres inside (+) or outside (-) the part of the map that fits the answer.
   A margin never changes faster than you walk, which is what makes the shading and the station test safe. */
const Geo=(()=>{
  const KX=111164.2,KY=111195.1,LNG0=103.82,LAT0=1.35; // metres per degree here, on the same round Earth as the measuring tool in map apps
  const SAME=40; // metres
  const xy=([lng,lat])=>[(lng-LNG0)*KX,(lat-LAT0)*KY];
  const dist=(a,b)=>{const p=xy(a),q=xy(b);return Math.hypot(p[0]-q[0],p[1]-q[1])};
  const inRing=(x,y,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[d,e]=r[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
  const polys=g=>g.type==='Polygon'?[g.coordinates]:g.coordinates;

  /* nearest distance to a set of lines: segments in small groups, far groups are skipped */
  function segments(lines){
    const groups=[];
    for(const l of lines)for(let i=1;i<l.length;i+=20){
      const g=[];let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
      for(let j=i;j<Math.min(i+20,l.length);j++){const[a,b]=l[j-1],[c,d]=l[j];g.push([a,b,c,d]);x0=Math.min(x0,a,c);x1=Math.max(x1,a,c);y0=Math.min(y0,b,d);y1=Math.max(y1,b,d)}
      groups.push({g,x0,y0,x1,y1});
    }
    const gap=(x,y,o)=>Math.hypot(Math.max(o.x0-x,0,x-o.x1),Math.max(o.y0-y,0,y-o.y1));
    const one=(x,y,s)=>{const dx=s[2]-s[0],dy=s[3]-s[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((x-s[0])*dx+(y-s[1])*dy)/L)):0;return Math.hypot(x-s[0]-t*dx,y-s[1]-t*dy)};
    const low=new Float64Array(groups.length);
    return(x,y)=>{
      let best=Infinity,first=0;
      for(let i=0;i<groups.length;i++){low[i]=gap(x,y,groups[i]);if(low[i]<low[first])first=i}
      const scan=i=>{for(const s of groups[i].g){const d=one(x,y,s);if(d<best)best=d}};
      if(groups.length)scan(first);
      for(let i=0;i<groups.length;i++)if(i!==first&&low[i]<best)scan(i);
      return best;
    };
  }
  /* metres inside (+) or outside (-) a map area */
  const cache=new WeakMap();
  function area(feature){
    if(cache.has(feature))return cache.get(feature);
    const P=polys(feature.geometry).map(q=>q.map(r=>r.map(xy))),near=segments(P.flat());
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const[a,b]of P.flat(2)){x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b)}
    const f=(x,y)=>{const far=Math.max(x0-x,x-x1,y0-y,y-y1);if(far>300)return-far; // well outside: at least this far
      const inn=P.some(q=>inRing(x,y,q[0])&&!q.slice(1).some(h=>inRing(x,y,h)));return inn?near(x,y):-near(x,y)};
    cache.set(feature,f);return f;
  }
  const point=p=>{const[a,b]=xy(p);return(x,y)=>Math.hypot(x-a,y-b)};
  const nearest=(p,list)=>{let b=null,d=Infinity;for(const s of list){const e=dist(p,s.ll);if(e<d){d=e;b=s}}return b&&{it:b,d}};
  /* metres inside the zone where `me` is the nearest of `list`; places in the same building count as one */
  function closest(me,list){
    const[a,b]=xy(me.ll),o=[];
    for(const s of list){if(s===me)continue;const[c,d]=xy(s.ll),L=Math.hypot(c-a,d-b);if(L>SAME)o.push([(c-a)/L,(d-b)/L,(a+c)/2,(b+d)/2])}
    return(x,y)=>{let m=Infinity;for(const[u,v,h,k]of o){const e=(h-x)*u+(k-y)*v;if(e<m)m=e}return m};
  }
  const neg=f=>(x,y)=>-f(x,y);
  const both=fs=>(x,y)=>{let m=Infinity;for(const f of fs){const e=f(x,y);if(e<m)m=e}return m};
  /* is any point of the circle within `tol` metres of fitting? Never says no by mistake. */
  function touches(f,ll,R,tol){
    const[cx,cy]=xy(ll),q=[[cx,cy,R]];
    while(q.length){
      const[x,y,h]=q.pop(),D=h*Math.SQRT2,c=Math.hypot(x-cx,y-cy);if(c-D>R)continue;
      const m=f(x,y);if(m>=-tol&&c<=R)return true;if(m+D<-tol)continue;
      if(h<4)return true;
      const k=h/2;q.push([x-k,y-k,k],[x+k,y-k,k],[x-k,y+k,k],[x+k,y+k,k]);
    }
    return false;
  }
  return{xy,dist,polys,segments,area,point,nearest,closest,neg,both,touches};
})();
if(typeof module!=='undefined')module.exports=Geo;
