// 160 fractional bits; precise decimal conversion without binary64 rounding.
const Q = 1n << 160n, QN = Number(Q);
function fixed(s) {
  const m = String(s).trim().match(/^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/);
  if (!m) throw Error('Enter a valid decimal number.');
  const whole=m[2]||'0', frac=m[3]??m[4]??'', exp=Number(m[5]||0);
  if(Math.abs(exp)>200||whole.length+frac.length>250) throw Error('Coordinate is out of range.');
  const n=BigInt(whole+frac), power=exp-frac.length;
  const result=power>=0?n*10n**BigInt(power)*Q:n*Q/10n**BigInt(-power);
  return m[1]==='-'?-result:result;
}
function decimal(n, digits=38) {
  const neg=n<0n; if(neg)n=-n;
  let a=(n/Q).toString(), b=((n%Q)*10n**BigInt(digits)/Q).toString().padStart(digits,'0').replace(/0+$/,'');
  return (neg?'-':'')+a+(b?'.'+b:'');
}
const num=n=>Number(n)/QN;
const ratio=x=>BigInt(Math.round(x*1e9));
function offset(span, f) { return span*ratio(f)/1000000000n; }
const PALETTES={
 aurora:[[5,10,25],[19,32,80],[24,83,145],[41,180,181],[143,247,204],[255,225,157],[224,111,137],[56,23,84],[5,10,25]],
 inferno:[[8,3,18],[53,11,73],[144,36,64],[235,91,51],[255,191,91],[255,247,196],[109,21,55],[8,3,18]],
 ocean:[[2,10,25],[12,30,73],[15,94,162],[19,174,211],[138,246,239],[242,254,247],[24,78,146],[2,10,25]],
 ice:[[3,10,19],[26,47,82],[54,105,153],[114,176,219],[219,239,255],[91,142,192],[3,10,19]],
 mono:[[8,9,14],[44,49,62],[110,119,138],[220,229,236],[255,255,255],[83,93,109],[8,9,14]]
};
function pixelColor(n, max, x, y, palette) {
  if(n>=max)return [5,8,18];
  const mag=x*x+y*y; const smooth=n+1-Math.log2(Math.max(1e-15,Math.log2(Math.sqrt(mag))));
  const v=(Math.log2(Math.max(1,smooth+1))*0.39+smooth*0.011)%1;
  const p=PALETTES[palette]||PALETTES.aurora, h=Math.max(0,v)*(p.length-1), i=Math.min(p.length-2,Math.floor(h)), t=h-i;
  return [0,1,2].map(k=>Math.round(p[i][k]+(p[i+1][k]-p[i][k])*t));
}
function inside(x,y){
 const a=x-.25,q=a*a+y*y;
 return q*(q+a)<=.25*y*y||(x+1)*(x+1)+y*y<=.0625;
}
function iterate(x,y,cx,cy,max,julia){
 if(!julia&&inside(cx,cy))return [max,0,0];
 let i=0,xx=x*x,yy=y*y;
 for(;i<max&&xx+yy<=4;i++){y=2*x*y+cy;x=xx-yy+cx;xx=x*x;yy=y*y}
 return [i,x,y];
}
