importScripts('math.js');
const sq=(a)=>(a*a)>>160n;
function bigIter(x,y,cx,cy,max){
 let i=0,xx=sq(x),yy=sq(y);
 for(;i<max&&xx+yy<=4n*Q;i++){y=((2n*x*y)>>160n)+cy;x=xx-yy+cx;xx=sq(x);yy=sq(y)}
 return [i,num(x),num(y)];
}
let cacheKey='',cache=null;
function reference(cx,cy,jr,ji,max,julia){
 const key=[cx,cy,jr,ji,max,julia].join(':'); if(key===cacheKey)return cache;
 const X=new Float64Array(max+1),Y=new Float64Array(max+1);
 let x=julia?cx:0n,y=julia?cy:0n,cr=julia?jr:cx,ci=julia?ji:cy, end=0;
 for(let i=0;i<=max;i++){
   X[i]=num(x);Y[i]=num(y);end=i;
   if(i===max||sq(x)+sq(y)>256n*Q)break;
   const ny=((2n*x*y)>>160n)+ci;x=sq(x)-sq(y)+cr;y=ny;
 }
 cacheKey=key;return cache={X,Y,end};
}
function deep(xOff,yOff,centerX,centerY,jr,ji,max,julia,ref){
 const u=num(xOff),v=num(yOff);
 let dx=julia?u:0,dy=julia?v:0, dcx=julia?0:u,dcy=julia?0:v;
 const {X,Y,end}=ref;
 for(let i=0;i<=max;i++){
   if(i>end)break;
   const x=X[i]+dx, y=Y[i]+dy, mag=x*x+y*y;
   // Cancellation/glitch detection; switch to exact fixed-point recurrence.
   if(i>0&&mag<1e-10*(X[i]*X[i]+Y[i]*Y[i])&&Math.abs(dx)+Math.abs(dy)>0)break;
   if(mag>4||i===max)return [i,x,y];
   if(i===end)break;
   const ndx=2*(X[i]*dx-Y[i]*dy)+dx*dx-dy*dy+dcx;
   dy=2*(X[i]*dy+Y[i]*dx)+2*dx*dy+dcy;dx=ndx;
   if(!Number.isFinite(dx+dy))break;
 }
 return julia?bigIter(centerX+xOff,centerY+yOff,jr,ji,max):bigIter(0n,0n,centerX+xOff,centerY+yOff,max);
}
self.onmessage=({data:m})=>{
 const {id,width,height,y0,y1,max,palette,julia,precise}=m;
 const cx=BigInt(m.cx),cy=BigInt(m.cy),span=BigInt(m.span),jr=BigInt(m.jr),ji=BigInt(m.ji);
 const ref=precise?reference(cx,cy,jr,ji,max,julia):null;
 const data=new Uint8ClampedArray(width*(y1-y0)*4);
 const x0=num(cx),ycenter=num(cy),s=num(span),cr=num(jr),ci=num(ji);
 const offsets=precise?Array.from({length:width},(_,x)=>span*BigInt(2*x+1-width)/BigInt(2*width)):null;
 let k=0;
 for(let py=y0;py<y1;py++){
  const v=-(py+.5-height/2)/width, yo=precise?span*BigInt(height-2*py-1)/BigInt(2*width):0n;
  for(let px=0;px<width;px++){
   let r;
   if(precise)r=deep(offsets[px],yo,cx,cy,jr,ji,max,julia,ref);
   else {const x=x0+((px+.5)/width-.5)*s,y=ycenter+v*s;r=julia?iterate(x,y,cr,ci,max,true):iterate(0,0,x,y,max,false)}
   const col=pixelColor(r[0],max,r[1],r[2],palette);data[k++]=col[0];data[k++]=col[1];data[k++]=col[2];data[k++]=255;
  }
 }
 self.postMessage({id,y0,y1,width,buffer:data.buffer},[data.buffer]);
};
