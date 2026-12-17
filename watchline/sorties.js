const slots=3
const catalog={
  fighter:{name:'Fighter squadron',cost:480,time:15,cap:3,speed:26,icon:'fighter',desc:'3 aircraft · standard'},
  fast:{name:'Interceptor squadron',cost:410,time:12,cap:2,speed:39,icon:'fast',desc:'2 aircraft · fast'},
  base:{name:'Airbase',cost:780,time:25,icon:'base',desc:'3 mixed squadron slots'},
  relay:{name:'Revenue relay',cost:420,time:20,icon:'relay',desc:'+₡360 / min'},
  gun:{name:'AA autocannon',cost:260,time:9,icon:'gun',radius:73,delay:4},
  short:{name:'Short-range SAM',cost:400,time:12,icon:'short',radius:112,delay:9},
  medium:{name:'Medium-range SAM',cost:620,time:17,icon:'medium',radius:166,delay:15},
  long:{name:'Long-range SAM',cost:920,time:23,icon:'long',radius:245,delay:22},
  energy:{name:'Directed energy',cost:1160,time:28,icon:'energy',radius:126,delay:0,beamTime:4}
}
const reloadTime=a=>Math.max(0,catalog[a.type].delay-a.level+1)
const names = ['Viper','Falcon','Ghost','Lynx','Hawk','Raven','Talon','Wolf','Arrow','Ibis','Owl','Swift']
const bases = ['Northstar','Haven','Atlas','Cobalt','Summit','Oasis','Kodiak','Orion']
const pad = n => String(n).padStart(2,'0')
const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
const eta = t => Math.max(0,Math.ceil(dist(t,t.dest)/t.speed))
const flights = () => g.roster
const sites = () => g.assets.filter(a=>a.max)
const income = () => sites().reduce((n,a)=>n+(a.hp&&!a.build&&a.rate?a.rate:0),0)
const active = f => f.state==='Engaging'||f.state==='Outbound'
const grounded = f => f.base.hp===0&&!active(f)&&f.state!=='Returning'
const available = f => !grounded(f)&&(f.state==='Ready'||active(f)||f.state==='Returning')&&f.load>0&&f.hp>0
const point = (x,y)=>({x,y})
let g, selected, building, hover, cursor
function start(){
  g={time:0,cash:1650,score:0,speed:1,next:14,repairs:0,serial:0,base:0,call:0,relay:0,tracks:[],roster:[],assets:[],events:[],effects:[],lost:false}
  selected=building=hover=cursor=null
  for(const [name,x,y,rate,icon] of [['Crown Grid',588,258,540,'power'],['Breakwater Port',400,511,600,'port'],['Meridian Works',728,472,420,'works']]){
    g.assets.push({name,x,y,rate,icon,hp:100,max:100,level:1,core:true})
  }
  const north=deploy('base',475,336,true)
  const south=deploy('base',606,568,true)
  addFlight(north,'fighter',true)
  addFlight(north,'fast',true)
  addFlight(south,'fighter',true)
  deploy('short',356,475,true)
  record('Northern Reach online')
  spawn(...edgePoint(0,.35),0,'Aircraft',3)
  spawn(...edgePoint(1,.25),2,'Missile',2)
  spawn(...edgePoint(0,.74),1,'Aircraft',2)
}
function deploy(type,x,y,initial=false){
  const spec=catalog[type]
  const a={type,x,y,icon:spec.icon,name:spec.name,level:1,build:initial?0:spec.time}
  if(spec.cap||(!initial&&g.cash<spec.cost))return
  if(!initial)a.hp=a.max=type==='base'?120:80
  if(type==='relay') Object.assign(a,{name:'Relay '+pad(++g.relay),max:80,hp:80,rate:360})
  else if(spec.radius) Object.assign(a,{cool:0,cleared:0,radius:spec.radius})
  else {
    a.name=bases[g.base]||'Field '+pad(g.base+1)
    g.base++
    a.wing=[]
  }
  g.assets.push(a)
  if(!initial){g.cash-=spec.cost;record(a.name+' under construction')}
  return a
}
function addFlight(base,type,initial=false){
  const spec=catalog[type]
  if(!base?.wing||!g.assets.includes(base)||base.build||base.hp===0||base.wing.length>=slots||!spec?.cap||(!initial&&g.cash<spec.cost))return false
  const n=g.call++,cap=spec.cap
  const f={name:names[n]||'Wing '+pad(n+1),base,type,x:base.x,y:base.y,
    state:initial?'Ready':'Forming',left:initial?0:spec.time,load:cap,cap,hp:cap,speed:spec.speed}
  base.wing.push(f)
  g.roster.push(f)
  if(!initial){g.cash-=spec.cost;record(f.name+' joining '+base.name)}
  return true
}
function spawn(x,y,index,kind,size){
  const live=sites().filter(s=>s.hp&&!s.build)
  const built=live.filter(s=>!s.core)
  const pool=built.length&&Math.random()<.35?built:live.filter(s=>s.core)
  const dest=live[index]||pool[Math.floor(Math.random()*pool.length)]
  const t={x,y,origin:point(x,y),dest,kind,size,total:size,name:'V-'+pad(++g.serial),speed:(kind==='Missile'?8:5.8)*(1+Math.min(.6,g.time/850))}
  g.tracks.push(t)
  record(t.name+' inbound • '+dest.name,true)
  tone(410)
}
function incoming(){
  const [x,y]=edgePoint(Math.floor(Math.random()*4),Math.random())
  const size=2+Math.floor(Math.random()*Math.min(5,1.7+g.time/95))
  spawn(x,y,-1,Math.random()<.44?'Missile':'Aircraft',size)
  g.next=g.time+Math.max(4,14*Math.exp(-g.time/330))*(.78+.45*Math.random())
}
function assign(f,t){
  if(!available(f)||!g.tracks.includes(t))return
  f.target=t; f.state='Outbound'
  record(f.name+' → '+t.name)
  tone(720)
  selected=null
}
function recall(f){
  f.target=null;f.state='Returning'
}
function move(a,b,dt,stop=0){
  const d=dist(a,b),step=Math.min(Math.max(0,d-stop),a.speed*dt)
  if(d){a.x+=(b.x-a.x)*step/d;a.y+=(b.y-a.y)*step/d}
  return d-step<=stop+.001
}
function removeTrack(t){
  for(const a of g.assets)if(a.beam===t){a.beam=null;a.progress=0}
  g.tracks.splice(g.tracks.indexOf(t),1)
  if(selected===t)selected=null
  if(hover===t)hover=null
  for(const f of flights())if(f.target===t)recall(f)
}
function clearOne(a,t){
  if(!a.radius)g.effects.push({x:t.x,y:t.y,life:1})
  g.score++; t.size--
  if(!t.size){
    record(t.name+' cleared by '+a.name)
    removeTrack(t)
    tone(900)
  }
}
function service(f){
  const damage=f.cap-f.hp
  const bill=damage*85+(f.hp===0?90:0)
  f.state='Servicing'
  f.target=null
  f.x=f.base.x;f.y=f.base.y
  f.left=(f.type==='fast'?8:11)+damage*5+(f.hp===0?9:0)
  if(bill){
    g.cash-=bill
    g.repairs+=bill
    record(f.name+(f.hp?' repairs':' lost · replacements')+' −'+money(bill),true)
  }
}
// Each exchange resolves one game turn. A loss leaves the hostile intact.
function exchange(f){
  const t=f.target
  const risk=.14+.035*Math.min(5,t.size-1)
  if(Math.random()<risk){
    f.hp--
    f.load=Math.min(f.load,f.hp)
    g.effects.push({x:f.x,y:f.y,life:1,hit:true})
    if(!f.hp){service(f);return}
    record(f.name+' damaged · '+f.hp+' remaining',true)
  }else{
    f.load--
    clearOne(f,t)
    if(!f.load)recall(f)
  }
  f.left=2.5
}
function sortie(f,dt){
  if(grounded(f))return
  if(f.state==='Servicing'||f.state==='Forming'){
    f.left-=dt
    if(f.left<=0){f.state='Ready';f.load=f.hp=f.cap;record(f.name+' ready')}
  }else if(f.state==='Returning'){
    if(move(f,f.base,dt))service(f)
  }else if(active(f)){
    const near=move(f,f.target,dt,29)
    if(f.state==='Outbound'&&near){f.state='Engaging';f.left=1.8}
    if(f.state==='Engaging'&&(f.left-=dt)<=0)exchange(f)
  }
}
function job(a,repair=false){
  const cost=repair?Math.ceil((a.max-a.hp)*2):a.rate?310:340
  const time=repair?9:12
  return {cost,time,left:time,repair,label:repair?'Repair':'Upgrade'}
}
function finish(a){
  if(a.job?.repair) a.hp=a.max
  else {
    if(a.job)a.level++
    if(a.job&&a.rate){a.hp+=30;a.max+=30;a.rate+=240}
    if(a.job&&a.radius)a.radius+=23
  }
  a.job=null
  record(a.name+' operational')
}
function tick(dt){
  if(g.lost)return
  g.time+=dt
  g.cash+=income()*dt/60
  if(g.time>=g.next)incoming()
  for(const a of g.assets){
    if(a.build>0){
      a.build=Math.max(0,a.build-dt)
      if(!a.build)finish(a)
      continue
    }
    if(a.job&&(a.job.left-=dt)<=0)finish(a)
    if(a.hp===0&&!a.wing)continue
    if(a.radius)a.cool=a.cool<=dt+1e-9?0:a.cool-dt
    if(a.radius&&!a.cool){
      const spec=catalog[a.type]
      const t=a.beam&&dist(a,a.beam)<=a.radius?a.beam:
        g.tracks.filter(t=>dist(a,t)<=a.radius).sort((a,b)=>eta(a)-eta(b))[0]
      if(spec.beamTime){
        if(t!==a.beam){a.beam=t;a.progress=0}
        if(!t)continue
        a.progress+=dt/spec.beamTime
        if(a.progress<1)continue
        a.progress-=1
      }
      if(t){
        clearOne(a,t)
        a.cool=a.cycle=reloadTime(a)
        a.cleared++
        a.lastTarget=t.name
        g.effects.push({from:point(a.x,a.y),x:t.x,y:t.y,life:1.8,type:a.type})
        if(t.size)record(a.name+' hit '+t.name+' · −1')
        tone(580)
      }
    }
    if(a.wing)for(const f of a.wing)sortie(f,dt)
  }
  for(const t of [...g.tracks]){
    if(!move(t,t.dest,dt))continue
    const a=t.dest
    a.hp=Math.max(0,a.hp-t.size*(t.kind==='Missile'?22:16))
    record(a.name+(a.hp?' hit':' offline'),true)
    tone(165)
    g.effects.push({x:a.x,y:a.y,life:1,hit:true})
    removeTrack(t)
    if(!a.hp){
      a.job=null
      if(a.radius){a.beam=null;a.progress=0;a.cool=0}
      const live=sites().filter(s=>s.hp&&!s.build)
      if(!live.some(s=>s.core)){g.lost=true;return}
      for(const other of g.tracks)if(other.dest===a)other.dest=live.slice().sort((p,q)=>dist(p,other)-dist(q,other))[0]
    }
  }
  g.effects=g.effects.filter(e=>(e.life-=dt)>0)
}
