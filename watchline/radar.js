const canvas=document.getElementById('map'),ctx=canvas.getContext('2d')
const green='#72ffac', red='#ff7268', cyan='#83daff', amber='#ffca72'
const tau=Math.PI*2
let scale,ox,oy,w,h,background,dpr
const X=a=>ox+a.x*scale,Y=a=>oy+a.y*scale
const pixels=(a,b)=>dist(a,b)*scale
function screenPoint(event){
  const box=canvas.getBoundingClientRect()
  return point((event.clientX-box.left-ox)/scale,(event.clientY-box.top-oy)/scale)
}
function valid(p){
  return X(p)>=0&&X(p)<=w&&Y(p)>=0&&Y(p)<=h&&height(p.x,p.y)>0
}
function measure(){
  w=canvas.clientWidth;h=canvas.clientHeight
  scale=Math.min(w/1190,h/885)
  ox=(w-1000*scale)/2;oy=(h-750*scale)/2
}
// Use the visible canvas boundary, keeping new contacts clear of the HUD.
function edgePoint(side,u){
  if(!w)measure()
  const inset=16
  const gap=Math.min(290,w*.32)
  const tray=document.getElementById('wing').getBoundingClientRect()
  if((side===2&&w<760)||(side===3&&tray.left<148))side-=2
  let x,y
  if(side<2){
    x=side?w-inset:inset
    y=84+u*(h-180)
  }else if(side===2){
    x=gap+(w-2*gap)*u;y=inset
  }else{
    const margin=85+(tray.left-125)*(u*2%1)
    x=u<.5?margin:w-margin;y=h-inset
  }
  return [(x-ox)/scale,(y-oy)/scale]
}
// Seeded value noise keeps the terrain identical at every display size.
const noiseTable=new Float32Array(65536)
let seed=762
for(let i=0;i<noiseTable.length;i++){
  seed=Math.imul(seed,1664525)+1013904223|0
  noiseTable[i]=seed/2147483648
}
function noise(x,y,k){
  x=x/k+1000;y=y/k+1000
  const i=x|0,j=y|0,b=(i+257*j)&65535
  x-=i;y-=j;x*=x*(3-2*x);y*=y*(3-2*y)
  return (noiseTable[b]*(1-x)+noiseTable[b+1&65535]*x)*(1-y)+(noiseTable[b+257&65535]*(1-x)+noiseTable[b+258&65535]*x)*y
}
function height(x,y){
  const coast=335+71*Math.sin(y*.009-1.5)-.22*(y-320)
  const elevation=Math.max(Math.min(x-coast,175)+50*Math.sin(x*.018+y*.01),
    47-Math.hypot((x-220)*.73,y-385),32-Math.hypot(x-130,(y-460)*.61),
    64-Math.hypot(x-140,(y-45)*.66),68-Math.hypot((x-805)*.68,y-715))
  return elevation+noise(x,y,96)*86+noise(x,y,37)*39+noise(x,y,16)*18+noise(x,y,7)*9+noise(x,y,3)*4+noise(x,y,1.5)*2
}
function terrain(){
  const c=document.createElement('canvas')
  c.width=Math.round(w*1.5);c.height=Math.round(h*1.5)
  const b=c.getContext('2d'),im=b.createImageData(c.width,c.height)
  const prev=new Float32Array(c.width)
  for(let y=0,i=0;y<c.height;y++){
    let left=-1000
    for(let x=0;x<c.width;x++,i+=4){
      const z=height((x/1.5-ox)/scale,(y/1.5-oy)/scale)
      const edge=Math.min(left,prev[x])<=0&&z>0||Math.max(left,prev[x])>0&&z<=0
      const contour=Math.floor(z/32)!==Math.floor(left/32)||Math.floor(z/32)!==Math.floor(prev[x]/32)
      const a=edge?134:z>0?16+Math.max(0,16-z*.42)+(contour?14:0)+Math.random()*6:z>-70&&contour?26:5
      im.data[i]=a*.24;im.data[i+1]=a;im.data[i+2]=a*.61;im.data[i+3]=255
      prev[x]=left=z
    }
  }
  b.putImageData(im,0,0)
  return c
}
function line(x,y,u,v,color,dash=[]){
  ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();ctx.setLineDash([])
}
function ring(x,y,r,color,fill){
  ctx.beginPath();ctx.arc(x,y,r,0,tau)
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  ctx.strokeStyle=color;ctx.stroke()
}
function label(txt,x,y,color,size=11,align='center',box=true){
  ctx.font='bold '+size+'px Consolas,monospace';ctx.textAlign=align;ctx.textBaseline='middle'
  const l=ctx.measureText(txt).width
  x=Math.max(l/2+4,Math.min(w-l/2-4,x))
  if(box){ctx.fillStyle='#010906eb';ctx.fillRect(x-(align==='center'?l/2:0)-3,y-size/2-2,l+6,size+4)}
  ctx.fillStyle=color;ctx.fillText(txt,x,y)
}
function grid(){
  const cell=50*scale
  for(let x=w/2%cell;x<w;x+=cell)line(x,0,x,h,'#5fea9220')
  for(let y=h/2%cell;y<h;y+=cell)line(0,y,w,y,'#5fea9220')
}
function sweep(time){
  const a=time*.00055-1.05,r=Math.hypot(w,h)/2+1
  ctx.save();ctx.translate(w/2,h/2);ctx.rotate(a)
  const grad=ctx.createConicGradient(-1.15,0,0)
  grad.addColorStop(0,'#00ff6400');grad.addColorStop(.15,'#2bff772b');grad.addColorStop(1.15/tau,'#36ff8052');grad.addColorStop(.184,'#12ff6800')
  ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,-1.15,0);ctx.fill()
  ctx.shadowBlur=8;ctx.shadowColor=green;line(0,0,r,0,'#79ff9dd6')
  ctx.restore()
}
function defenseFlash(e){
  const x=X(e),y=Y(e),sx=X(e.from),sy=Y(e.from)
  const p=1-e.life/1.8
  const color=e.type==='energy'?'#87edff':'#ffdb77'
  ctx.save()
  ctx.globalAlpha=Math.min(1,e.life*1.4)
  ctx.shadowBlur=9;ctx.shadowColor=color
  ctx.lineWidth=2
  line(sx,sy,x,y,color,e.type==='gun'?[5,5]:[])
  const t=Math.min(1,p*4)
  ctx.fillStyle='#fff'
  ctx.fillRect(sx+(x-sx)*t-2,sy+(y-sy)*t-2,5,5)
  const r=13+10*(1-t)
  for(const i of [-1,1])for(const j of [-1,1]){
    line(x+i*r,y+j*r,x+i*(r-7),y+j*r,color)
    line(x+i*r,y+j*r,x+i*r,y+j*(r-7),color)
  }
  if(t===1){
    ctx.globalAlpha*=1-p
    for(let i=0;i<8;i++){
      const dx=Math.cos(i*tau/8),dy=Math.sin(i*tau/8)
      const d=(p-.25)*55
      line(x+d*dx,y+d*dy,x+(d+8)*dx,y+(d+8)*dy,color)
    }
  }
  ctx.restore()
}
function highlight(a){
  if(a!==hover&&a!==selected)return
  brackets(a,'white')
}
function brackets(a,color){
  const x=X(a),y=Y(a)
  for(const u of [-1,1])for(const v of [-1,1]){
    line(x+u*18,y+v*18,x+u*11,y+v*18,color)
    line(x+u*18,y+v*18,x+u*18,y+v*11,color)
  }
}
function drawAsset(a){
  const x=X(a),y=Y(a),c=a.build||a.job?amber:a.hp===0?'#828885':a.wing?cyan:green
  ctx.save()
  ctx.translate(x,y)
  ctx.shadowColor=c;ctx.shadowBlur=6
  ctx.strokeStyle=c
  ctx.translate(-12,-12)
  const path=new Path2D(paths[a.icon])
  ctx.lineWidth=2
  ctx.stroke(path)
  ctx.restore()
  if(a.build||a.job){
    const fraction=1-(a.build?a.build/catalog[a.type].time:a.job.left/a.job.time)
    ctx.lineWidth=2
    line(x-11,y+13,x+11,y+13,'#513e22')
    line(x-11,y+13,x-11+22*fraction,y+13,amber)
    ctx.lineWidth=1
  }
  if(a.max&&a.hp>0&&a.hp<a.max){
    line(x-12,y-16,x+12,y-16,'#34423f');line(x-12,y-16,x-12+24*a.hp/a.max,y-16,amber)
  }
  if(a.cool>0){
    const progress=1-a.cool/a.cycle
    ctx.lineWidth=3
    line(x-11,y+16,x+11,y+16,'#513e22')
    line(x-11,y+16,x-11+22*progress,y+16,amber)
    ctx.lineWidth=1
  }
  highlight(a)
}
function drawTrack(t){
  const x=X(t),y=Y(t),a=Math.atan2(t.dest.y-t.y,t.dest.x-t.x)
  ctx.save();ctx.translate(x,y);ctx.rotate(a)
  ctx.shadowColor=red;ctx.shadowBlur=7
  ctx.lineWidth=2;ctx.strokeStyle=red
  for(let i=0;i<t.size;i++){
    const dx=-Math.ceil(i/2)*9,dy=(i%2?1:-1)*Math.ceil(i/2)*9
    ctx.beginPath();ctx.moveTo(dx-4,dy-4);ctx.lineTo(dx+4,dy);ctx.lineTo(dx-4,dy+4)
    if(t.kind==='Missile')ctx.closePath()
    ctx.stroke()
  }
  ctx.restore()
  tag(t.name+' ×'+t.size+'  '+eta(t)+'s',x,y-24,eta(t)<15?amber:red,scale<.6?10:12,t)
  highlight(t)
}
// Move callsigns out of the way when squadrons overlap a site or one another.
let tags=[]
function tag(txt,x,y,c,size,owner){
  tags.push({txt,x,y,c,size,owner})
}
function placeTags(){
  const busy=[...g.assets,...g.tracks,...flights().filter(f=>active(f)||f.state==='Returning')].map(a=>({x:X(a),y:Y(a),r:12}))
  for(const t of tags){
    const r=t.txt.length*t.size*.31+3
    const x=Math.min(w-r-2,Math.max(r+2,t.x))
    let y=Math.max(12,t.y)
    for(const dy of [0,17,-17,34,-34,48,-48]){
      const test=t.y+dy
      if(test<10||test>h-10||busy.some(b=>Math.abs(x-b.x)<r+b.r&&Math.abs(test-b.y)<17))continue
      y=test;break
    }
    busy.push({x,y,r})
    t.x=x;t.y=y;label(t.txt,x,y,t.c,t.size)
  }
}
function draw(time){
  tags=[]
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(!width||!height)return
  if(!background||w!==width||h!==height||dpr!==devicePixelRatio){
    measure()
    dpr=devicePixelRatio
    canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)
    background=terrain()
  }
  ctx.drawImage(background,0,0,w,h)
  grid();sweep(time)
  // Only the current placement, hovered defense or selection shows coverage.
  const preview=building?cursor:hover?.radius?hover:selected
  const radius=building?catalog[building].radius:preview?.radius
  if(preview&&radius){
    const color=building&&!valid(preview)?red:green
    ring(X(preview),Y(preview),radius*scale,color+'bb',color+'10')
  }
  for(const a of g.assets)if(a.beam){
    ctx.save()
    ctx.shadowColor=cyan;ctx.shadowBlur=8
    ctx.lineWidth=1+2*a.progress
    line(X(a),Y(a),X(a.beam),Y(a.beam),cyan)
    ctx.restore()
  }
  for(const t of g.tracks){
    line(X(t.origin),Y(t.origin),X(t),Y(t),'#ff776642')
    line(X(t),Y(t),X(t.dest),Y(t.dest),selected===t||hover===t?red:'#ff7167b0',[6,6])
  }
  for(const f of flights()){
    if(f.target)line(X(f),Y(f),X(f.target),Y(f.target),cyan,[3,4])
    if(f.state==='Returning')line(X(f),Y(f),X(f.base),Y(f.base),'#87ceff70',[3,4])
  }
  for(const a of g.assets)drawAsset(a)
  for(const t of g.tracks)drawTrack(t)
  for(const f of flights()){
    if(!active(f)&&f.state!=='Returning')continue
    const to=f.target||f.base
    ctx.save();ctx.translate(X(f),Y(f));ctx.rotate(Math.atan2(to.y-f.y,to.x-f.x)+Math.PI/2)
    const color=f.hp<f.cap?amber:cyan
    ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=5
    for(let i=0;i<f.hp;i++){
      ctx.save()
      ctx.translate(f.hp===3?[0,-10,10][i]:f.hp===2?(i?6:-6):0,f.hp===3&&i?10:0)
      ctx.scale(.61,.61);ctx.translate(-12,-12)
      ctx.fill(new Path2D(paths[f.type]))
      ctx.restore()
    }
    ctx.restore()
    highlight(f)
  }
  placeTags()
  if(selected?.dest)brackets(selected.dest,red)
  if(selected?.base&&!active(selected)&&selected.state!=='Returning')brackets(selected.base,cyan)
  for(const e of g.effects){
    if(e.from){defenseFlash(e);continue}
    ctx.globalAlpha=e.life;ring(X(e),Y(e),35*(1-e.life),e.hit?red:green);ctx.globalAlpha=1
  }
  if(cursor&&selected?.base&&available(selected)&&!building){
    line(X(selected),Y(selected),X(cursor),Y(cursor),'#83daff88',[4,5])
  }
  if(cursor&&building){
    const c=valid(cursor)?green:red
    ctx.save()
    ctx.translate(X(cursor),Y(cursor))
    ctx.strokeStyle=c;ctx.lineWidth=2
    ctx.translate(-12,-12)
    ctx.stroke(new Path2D(paths[building]))
    ctx.restore()
  }
}
