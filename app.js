'use strict';
const $=id=>document.getElementById(id), canvas=$('canvas'),stage=$('stage'),ctx=canvas.getContext('2d',{alpha:false});
const state={cx:fixed('-0.5'),cy:0n,exp:0,jr:fixed('-0.8'),ji:fixed('0.156'),julia:false,max:350,palette:'aurora',limit:19,picking:false};
const span=()=>fixed(String(3.4*Math.pow(10,-state.exp)));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const superscript=n=>String(n).split('').map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]||c).join('');
const fmt=n=>decimal(n,Math.min(39,Math.max(10,Math.ceil(state.exp)+7)));
const thumbs=[
 {name:'Seahorse valley',x:'-0.743643887037151',y:'0.13182590420533',exp:4.5,max:1000},
 {name:'Elephant valley',x:'0.282',y:'0.01',exp:1.25,max:600},
 {name:'Triple spiral',x:'-0.088',y:'0.654',exp:1.7,max:600},
 {name:'Julia dendrite',x:'0',y:'0',exp:0,julia:true,jr:'0',ji:'1',max:450},
];
let workers=[], renderId=0, timer=0, frame=null, oldView=null, completion=0;
function status(s,progress){$('renderState').textContent=s;$('progress').style.width=(progress*100)+'%';}
function precise(){return state.exp>=11.5}
function updateUI(){
 $('mandelbrot').classList.toggle('active',!state.julia);$('julia').classList.toggle('active',state.julia);
 $('mandelbrot').setAttribute('aria-pressed',String(!state.julia));$('julia').setAttribute('aria-pressed',String(state.julia));
 $('viewTitle').textContent=state.julia?'Julia set':'Mandelbrot set';
 $('formula').innerHTML=state.julia?'zₙ₊₁ = zₙ² + c <span>c fixed</span>':'zₙ₊₁ = zₙ² + c <span>z₀ = 0</span>';
 $('juliaControls').classList.toggle('hidden',!state.julia);$('pick').classList.toggle('hidden',state.julia);
 $('zoom').max=state.limit;$('zoom').value=state.exp;$('zoomValue').innerHTML='10<sup>'+state.exp.toFixed(2)+'</sup>';
 const mag=Math.pow(10,state.exp);$('zoomBadge').textContent=(mag<1000?mag.toPrecision(3):mag.toExponential(2))+'×';
 $('midLabel').textContent='10'+superscript(Math.floor(state.limit/2));$('capLabel').textContent='10'+superscript(state.limit);
 $('real').value=fmt(state.cx);$('imag').value=fmt(state.cy);
 $('rRead').textContent=fmt(state.cx);$('iRead').textContent=fmt(state.cy);
 $('rRead').title=decimal(state.cx,43);$('iRead').title=decimal(state.cy,43);
 $('iterations').value=state.max;$('iterValue').textContent=state.max;$('precision').value=state.limit;$('palette').value=state.palette;
 $('modePill').textContent=precise()?'160-bit + perturbation':'64-bit floating point';
 const w=stage.clientWidth||1, pixel=num(span())/w;
 $('pixelRead').textContent=pixel.toExponential(3);
 $('worldScale').textContent=(pixel*85).toPrecision(3)+' units';
 $('swatch').style.background='linear-gradient(90deg,'+PALETTES[state.palette].map(c=>'rgb('+c.join(',')+')').join(',')+')';
 for(const id of ['zoom','iterations']){const el=$(id);el.style.setProperty('--fill',((+el.value-+el.min)/(+el.max-+el.min)*100)+'%')}
}
function snapshot(){
 if(!canvas.width||!canvas.height||!oldView)return null;
 const c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;c.getContext('2d').drawImage(canvas,0,0);
 return {c,...oldView};
}
function paintPreview(){
 if(!frame||frame.julia!==state.julia||frame.palette!==state.palette)return;
 const w=canvas.width,h=canvas.height,newSpan=span(),f=num(frame.span)/num(newSpan);
 if(f<.05||f>30)return;
 const x=w/2+num(frame.cx-state.cx)/num(newSpan)*w-frame.c.width*f*w/frame.c.width/2;
 const y=h/2-num(frame.cy-state.cy)/num(newSpan)*w-frame.c.height*f*w/frame.c.width/2;
 ctx.fillStyle='#050812';ctx.fillRect(0,0,w,h);ctx.drawImage(frame.c,x,y,frame.c.width*f*w/frame.c.width,frame.c.height*f*w/frame.c.width);
}
function cancelRender(){renderId++;for(const w of workers)w.terminate();workers=[];clearTimeout(timer);timer=0}
function schedule(delay=85){
 if(!frame)frame=snapshot();
 cancelRender();updateUI();paintPreview();status('Rendering',0);
 timer=setTimeout(()=>{timer=0;frame=null;render()},delay)
}
function render(){
 for(const w of workers)w.terminate();workers=[];const id=++renderId,rect=stage.getBoundingClientRect(),ratio=rect.height/Math.max(1,rect.width);
 const mobileRender=matchMedia("(pointer: coarse)").matches;
 const count=Math.min(mobileRender?4:8,Math.max(2,(navigator.hardwareConcurrency||4)-1));
 const finalW=Math.max(160,Math.min(precise()?850:1440,Math.round(rect.width*Math.min(devicePixelRatio||1,mobileRender?1.2:1.5)),Math.floor(Math.sqrt((precise()?550000:1450000)/Math.max(ratio,.1)))));
 const previewW=Math.min(finalW,Math.max(120,Math.min(precise()?250:420,Math.round(rect.width*.5))));
 const params={id,max:state.max,palette:state.palette,julia:state.julia,precise:precise(),cx:state.cx.toString(),cy:state.cy.toString(),span:span().toString(),jr:state.jr.toString(),ji:state.ji.toString()};
 const currentView={cx:state.cx,cy:state.cy,span:span(),julia:state.julia,palette:state.palette};
 let phase=0;
 try{workers=Array.from({length:count},()=>new Worker('worker.js'));}catch(e){status('Worker unavailable',0);return}
 function pass(w,isFinal){
  if(id!==renderId)return;
  const h=Math.max(1,Math.round(w*ratio)),rowSize=precise()?4:12;
  const previous=document.createElement('canvas');previous.width=canvas.width;previous.height=canvas.height;previous.getContext('2d').drawImage(canvas,0,0);
  canvas.width=w;canvas.height=h;ctx.imageSmoothingEnabled=true;
  ctx.drawImage(previous,0,0,w,h);
  const jobs=[];for(let y=0;y<h;y+=rowSize)jobs.push([y,Math.min(h,y+rowSize)]);
  // Work outwards from the center to make the area of interest appear first.
  jobs.sort((a,b)=>Math.abs((a[0]+a[1])/2-h/2)-Math.abs((b[0]+b[1])/2-h/2));
  let next=0,done=0,phaseId=++phase;
  function send(worker){
   if(id!==renderId||phase!==phaseId)return;
   if(next>=jobs.length)return;
   const [y0,y1]=jobs[next++];
   worker.postMessage({...params,width:w,height:h,y0,y1});
  }
  for(const worker of workers){
   worker.onerror=()=>{if(id===renderId){cancelRender();status('Render error – try resetting',0)}};
   worker.onmessage=ev=>{
    const d=ev.data;if(id!==renderId||d.id!==id||phase!==phaseId)return;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(d.buffer),w,d.y1-d.y0),0,d.y0);
    done+=d.y1-d.y0;status(isFinal?'Refining':'Preview',isFinal?.27+.73*done/h:.27*done/h);
    if(done===h){
      oldView=currentView;
      if(!isFinal&&finalW>previewW){pass(finalW,true)}
      else {status('Render complete',1);completion=Date.now();setTimeout(()=>{if(id===renderId)$('progress').style.width='0%'},500);for(const a of workers)a.terminate();workers=[]}
    }else send(worker)
   };send(worker)
  }
 }
 pass(previewW,previewW===finalW)
}
function zoomAt(newExp,x=.5,y=.5){
 const old=span();state.exp=clamp(newExp,-.3,state.limit);const next=span(),aspect=stage.clientHeight/Math.max(1,stage.clientWidth);
 state.cx+=offset(old-next,x-.5);state.cy+=offset(old-next,(.5-y)*aspect);
 schedule(95)
}
function coords(clientX,clientY){
 const r=stage.getBoundingClientRect(),x=(clientX-r.left)/r.width,y=(clientY-r.top)/r.height;
 return {x,y,cx:state.cx+offset(span(),x-.5),cy:state.cy+offset(span(),(.5-y)*r.height/r.width)}
}
function reset(){
 state.cx=state.julia?0n:fixed('-0.5');state.cy=0n;state.exp=0;state.max=350;state.picking=false;pickMode(false);frame=null;oldView=null;schedule(0)
}
function setMode(julia){if(state.julia===julia)return;state.julia=julia;reset()}
function setError(msg){$('error').textContent=msg;$('error').classList.toggle('hidden',!msg)}
function applyCoords(){
 try{const x=fixed($('real').value),y=fixed($('imag').value);if(Math.abs(num(x))>1000||Math.abs(num(y))>1000)throw Error('Coordinates must be between -1000 and 1000.');state.cx=x;state.cy=y;setError('');schedule(0)}
 catch(e){setError(e.message)}
}
function applyJulia(){
 try{const x=fixed($('jr').value),y=fixed($('ji').value);if(Math.abs(num(x))>1000||Math.abs(num(y))>1000)throw Error('Parameter must be between -1000 and 1000.');state.jr=x;state.ji=y;setError('');schedule(0)}
 catch(e){setError(e.message)}
}
function pickMode(active){state.picking=active;stage.classList.toggle('picking',active);$('pickBanner').classList.toggle('hidden',!active)}
$('mandelbrot').onclick=()=>setMode(false);$('julia').onclick=()=>setMode(true);
$('go').onclick=applyCoords;$('applyJulia').onclick=applyJulia;
for(const id of ['real','imag'])$(id).addEventListener('keydown',e=>{if(e.key==='Enter')applyCoords()});
for(const id of ['jr','ji'])$(id).addEventListener('keydown',e=>{if(e.key==='Enter')applyJulia()});
$('pick').onclick=()=>pickMode(true);$('cancelPick').onclick=()=>pickMode(false);
$('zoom').oninput=e=>zoomAt(+e.target.value);$('zoomIn').onclick=$('canvasPlus').onclick=()=>zoomAt(state.exp+.30103);$('zoomOut').onclick=$('canvasMinus').onclick=()=>zoomAt(state.exp-.30103);$('reset').onclick=reset;
$('iterations').oninput=e=>{state.max=+e.target.value;schedule(130)};
$('palette').onchange=e=>{state.palette=e.target.value;schedule(0)};
$('precision').onchange=e=>{state.limit=+e.target.value;if(state.exp>state.limit)zoomAt(state.limit);else updateUI()};
$('grid').onclick=()=>{const active=$('grid').getAttribute('aria-pressed')==='true';$('grid').setAttribute('aria-pressed',String(!active));$('axes').classList.toggle('hidden',active)};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(stage.classList.contains('immersive'))stage.classList.remove('immersive');else if(stage.requestFullscreen)await stage.requestFullscreen();else stage.classList.add('immersive')}catch(e){stage.classList.toggle('immersive')}};
$('exitImmersive').onclick=()=>stage.classList.remove('immersive');
$('help').onclick=()=>$('helpDialog').showModal();$('doneHelp').onclick=$('closeHelp').onclick=()=>$('helpDialog').close();
$('export').onclick=()=>{canvas.toBlob(blob=>{if(!blob)return;let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(state.julia?'julia':'mandelbrot')+'-zoom-'+state.exp.toFixed(2)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)},'image/png')};
canvas.addEventListener('wheel',e=>{e.preventDefault();const {x,y}=coords(e.clientX,e.clientY);const amount=e.deltaMode===1?e.deltaY*16:e.deltaY;zoomAt(state.exp-clamp(amount,-200,200)*.0018,x,y)},{passive:false});
canvas.addEventListener('dblclick',e=>{if(state.picking)return;const p=coords(e.clientX,e.clientY);zoomAt(state.exp+.60206,p.x,p.y)});
const pointers=new Map();let lastPinch=null,down=null;
function pinch(){const a=[...pointers.values()];return a.length===2?{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)}:null}
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1)down={x:e.clientX,y:e.clientY,moved:false};if(pointers.size===2){lastPinch=pinch();if(down)down.moved=true}});
canvas.addEventListener('pointermove',e=>{
 let p=coords(e.clientX,e.clientY);$('cursorRead').textContent=fmt(p.cx)+', '+fmt(p.cy);$('cursorRead').title=$('cursorRead').textContent;
 if(!pointers.has(e.pointerId))return;
 const last=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pointers.size===2){
  const next=pinch();if(lastPinch&&lastPinch.d>0&&next.d>0){
   state.cx-=offset(span(),(next.x-lastPinch.x)/stage.clientWidth);state.cy+=offset(span(),(next.y-lastPinch.y)/stage.clientWidth);
   const cp=coords(next.x,next.y);zoomAt(state.exp+Math.log10(next.d/lastPinch.d),cp.x,cp.y)
  }lastPinch=next;return
 }
 if(pointers.size===1&&!state.picking){
  if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>3)down.moved=true;
  if(down?.moved){state.cx-=offset(span(),(e.clientX-last.x)/stage.clientWidth);state.cy+=offset(span(),(e.clientY-last.y)/stage.clientWidth);schedule(120)}
 }
});
function up(e){
 const click=e.type==='pointerup'&&pointers.size===1&&down&&!down.moved;pointers.delete(e.pointerId);lastPinch=null;
 if(click&&state.picking){const p=coords(e.clientX,e.clientY);state.jr=p.cx;state.ji=p.cy;$('jr').value=decimal(p.cx,38);$('ji').value=decimal(p.cy,38);setMode(true)}
 if(!pointers.size){down=null;if(timer&& !click){clearTimeout(timer);timer=setTimeout(()=>{timer=0;frame=null;render()},80)}}
}
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))up(e)});
for(const p of thumbs){
 const b=document.createElement('button');b.className='preset';const c=document.createElement('canvas');c.width=140;c.height=60;const t=document.createElement('span');t.textContent=p.name;b.append(c,t);$('presets').append(b);
 const g=c.getContext('2d'),d=g.createImageData(c.width,c.height),s=3.4*10**(-p.exp),cx=+p.x,cy=+p.y;
 for(let y=0,k=0;y<c.height;y++)for(let x=0;x<c.width;x++){
  const u=cx+(x/c.width-.5)*s,v=cy-(y-c.height/2)/c.width*s;
  const r=p.julia?iterate(u,v,+p.jr,+p.ji,150,true):iterate(0,0,u,v,150,false);
  const col=pixelColor(r[0],150,r[1],r[2],'aurora');d.data[k++]=col[0];d.data[k++]=col[1];d.data[k++]=col[2];d.data[k++]=255
 }g.putImageData(d,0,0);
 b.onclick=()=>{state.julia=!!p.julia;state.cx=fixed(p.x);state.cy=fixed(p.y);state.exp=p.exp;state.max=p.max;if(p.julia){state.jr=fixed(p.jr);state.ji=fixed(p.ji);$('jr').value=p.jr;$('ji').value=p.ji}pickMode(false);schedule(0)}
}
document.addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)||$('helpDialog').open)return;if(e.key==='Escape')pickMode(false);if(e.key==='+'||e.key==='=')zoomAt(state.exp+.30103);if(e.key==='-')zoomAt(state.exp-.30103);const moves={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]};if(moves[e.key]){e.preventDefault();state.cx+=offset(span(),moves[e.key][0]);state.cy+=offset(span(),moves[e.key][1]);schedule()}});
let resizeTimer;new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>schedule(0),130)}).observe(stage);
updateUI();schedule(0);
