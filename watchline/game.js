const $=id=>document.getElementById(id)
const paths={
 fighter:'M2 16L12 6L22 16L12 12Z',
 fast:'M3 19L12 3L21 19L12 13Z',
 base:'M3 19V10L12 4L21 10V19ZM7 19V12H17V19',
 gun:'M3 19L21 5M3 5L21 19M12 5V19',
 short:'M3 17L12 7L21 17',
 medium:'M3 20L12 10L21 20M3 13L12 3L21 13',
 long:'M4 22L12 14L20 22M4 16L12 8L20 16M4 10L12 2L20 10',
 energy:'M2 12H22M12 2V22M5 5L19 19M5 19L19 5',
 power:'M14 2L5 14H11L10 22L19 10H13Z',
 port:'M12 7V21M7 11H17M3 14Q3 19 12 21Q21 19 21 14M15 5A3 3 0 1 1 9 5A3 3 0 1 1 15 5',
 works:'M3 21V4H7L8 12L14 8V12L21 8V21ZM7 17H9M12 17H14M17 17H19',
 relay:'M6 22L12 7L18 22M8 17H16M7 3Q2 7 7 11M17 3Q22 7 17 11M10 7H14',

}
function icon(k){
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
}
let audio,audible=false,until=0,shopping=null
function tone(freq){
  if(!audible)return
  const osc=audio.createOscillator(),vol=audio.createGain()
  osc.frequency.value=freq;osc.connect(vol);vol.connect(audio.destination)
  vol.gain.setValueAtTime(.045,audio.currentTime);vol.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.28)
  osc.start();osc.stop(audio.currentTime+.3)
}
$('audio').onclick=()=>{
  audio??=new AudioContext()
  audio.resume();audible=!audible;tone(640)
  $('audio').textContent=audible?'Sound on':'Sound off'
}
$('audio').textContent='Sound off'
const money=n=>(n<0?'−':'')+'₡'+Math.abs(Math.floor(n)).toLocaleString('en-US')
const clock=n=>[Math.floor(n/3600),Math.floor(n/60)%60,Math.floor(n)%60].map(pad).join(':')
const pressed=on=>'aria-pressed="'+!!on+'"'
function record(text,warn=false){
  g.events.unshift(`<div class="${warn?'warn':''}"><time>${clock(g.time).slice(3)}</time>${text}</div>`)
  g.events.length=Math.min(40,g.events.length)
  $('log').innerHTML=g.events.join('')
  if(warn&&!text.includes('inbound'))message(text)
}

function message(text){
  $('toast').textContent=text
  $('toast').hidden=false
  until=performance.now()+3500
}
function update(id,html){
  const el=$(id)
  if(el.last===html)return
  el.last=html
  const focused=el.contains(document.activeElement)?document.activeElement.dataset.key:null
  // Keep the actual controls mounted as timers change between pointer down and up.
  const next=document.createElement('template')
  next.innerHTML=html
  const old=Array.from(el.children)
  const rows=Array.from(next.content.children)
  if(old.length===rows.length&&rows.every((r,i)=>r.tagName===old[i].tagName&&r.dataset.key===old[i].dataset.key)){
    rows.forEach((r,i)=>{
      const node=old[i]
      if(node.outerHTML===r.outerHTML)return
      if(r.tagName==='svg')return
      node.className=r.className
      if(r.tagName==='BUTTON'){
        node.disabled=r.disabled
        node.title=r.title
      }
      if(r.hasAttribute('aria-pressed'))node.setAttribute('aria-pressed',r.getAttribute('aria-pressed'))
      node.innerHTML=r.innerHTML
    })
  }else el.replaceChildren(next.content)
  if(focused)el.querySelector('[data-key="'+focused+'"]')?.focus({preventScroll:true})
}

function action(key,text){return `<button data-key="${key}">${text}</button>`}
function clear(){
  selected=building=shopping=null
  $('store').hidden=true
  $('buy').setAttribute('aria-expanded','false')
}
function openStore(type=null){
  clear()
  shopping=type
  $('store').hidden=false
  $('buy').setAttribute('aria-expanded','true')
  shop()
}
function shop(){
  if($('store').hidden)return
  $('storeTitle').textContent=shopping?catalog[shopping].name:'Purchase'
  if(shopping){
    const rows=g.assets.map((a,i)=>!a.wing?'':`<button data-key="host${i}" ${a.build||a.hp===0||a.wing.length>=slots?'disabled':''}>${icon('base')}<span>${a.name}<small>${a.hp===0?'Offline':a.build?'Building · '+Math.ceil(a.build)+'s':a.wing.length+' / '+slots+' slots'}</small></span><b>${a.wing.length===slots?'Full':money(catalog[shopping].cost)}</b></button>`).join('')
    update('shop','<h3>Choose airbase</h3>'+rows+action('buybase','＋ Build airbase · '+money(catalog.base.cost))+action('all','← All purchases'))
    return
  }
  const heads={fighter:'Squadrons',base:'Infrastructure',gun:'Air defense'}
  update('shop',Object.entries(catalog).map(([k,s])=>{
    const detail=s.desc||`Range ${s.radius} · ${s.beamTime?'No reload':s.delay+'s reload'}`
    return (heads[k]?'<h3>'+heads[k]+'</h3>':'')+`<button data-key="buy${k}">${icon(k)}<span>${s.name}<small>${detail}</small></span><b>${money(s.cost)}<small>${s.time}s</small></b></button>`
  }).join(''))
}
function wing(){
  update('wing',flights().map((f,i)=>{
    const status=grounded(f)?'Offline':f.target?f.target.name:f.state==='Returning'?'RTB':f.state==='Ready'?'Ready':(f.state==='Forming'?'New ':f.hp<f.cap?'Fix ':'Turn ')+Math.ceil(f.left)+'s'
    return `<button data-key="f${i}" title="${f.name} · ${catalog[f.type].name} · ${f.base.name} · ${f.state}" ${pressed(f===selected)} class="${grounded(f)?'Offline':f.state}">
      <span class="symbol">${Array.from({length:f.cap},(_,j)=>`<i class="${j>=f.hp?'lost':j>=f.load?'spent':''}">${icon(f.type)}</i>`).join('')}</span>
      <span>${i<9?'<kbd>'+(i+1)+'</kbd>':''}${f.name}<small>${status}</small></span></button>`
  }).join(''))
}
function order(){
  const a=selected
  $('orders').hidden=!a&&!building
  if($('orders').hidden)return
  let desc='',buttons=''
  if(building){
    desc=catalog[building].name+' · Select open land'
  }else if(a.base){
    desc=a.name+' · '+a.base.name+' · '+a.hp+'/'+a.cap+' aircraft · '+(grounded(a)?'Base offline':available(a)?'Select contact':a.state)
    if(active(a))buttons=action('recall','Recall')
  }else if(a.dest){
    const assigned=flights().filter(f=>f.target===a)
    const need=a.size-assigned.reduce((sum,f)=>sum+f.load,0)
    desc=a.kind+' ×'+a.size+' → '+a.dest.name+' · '+eta(a)+'s · '+(assigned.length?(need>0?need+' short':assigned.map(f=>f.name).join(' + ')):'Select squadron')
  }else{
    desc=a.name+(a.max?' · '+a.hp+'/'+a.max:'')
    if(a.hp<a.max&&!a.job&&!a.build&&(!a.core||a.hp))buttons=action('repair','Repair '+money(job(a,true).cost))
    if(a.build||a.job)desc+=' · '+(a.build?'Building':a.job.label)+' '+Math.ceil(a.build||a.job.left)+'s'
    else if(a.hp===0)desc+=' · Offline'
    else{
      if(a.wing){
        desc+=' · '+a.wing.length+'/'+slots+' slots'
        if(a.wing.length<slots)buttons+=action('addfighter','+ Fighter '+money(catalog.fighter.cost))+action('addfast','+ Interceptor '+money(catalog.fast.cost))
        else desc+=' · Full'
      }else{
        if(a.rate)desc+=' · +'+money(a.rate)+'/min'
        else{
          const state=a.beam?'Beam · '+a.beam.name:a.cool>0?'Reloading '+Math.ceil(a.cool)+'s':reloadTime(a)?reloadTime(a)+'s reload':'No reload'
          desc+=' · Range '+a.radius+' · '+state+' · '+a.cleared+' cleared'
        }
        if(a.level<3)buttons+=action('upgrade','Upgrade '+money(job(a).cost))
      }
      if(!a.core&&(!a.wing||!a.wing.length))buttons+=action('sell','Sell '+money(refund(a)))
    }
  }
  update('orders','<span>'+desc+'</span>'+buttons+action('cancel','×'))
}
function render(){
  $('cash').textContent=money(g.cash)
  $('rate').textContent='+'+money(income())+'/min'
  $('clock').textContent=clock(g.time)
  $('pace').textContent=g.speed+'×'
  if(performance.now()>until)$('toast').hidden=true
  wing();order();shop()
}
function select(a){
  clearStore()
  if(a?.wing&&selected?.dest){
    const ready=a.wing.find(f=>f.state==='Ready'&&available(f))
    if(ready)assign(ready,selected)
    else message('No ready squadrons at '+a.name)
    return
  }
  const f=a?.base?a:selected?.base?selected:null
  const t=a?.dest?a:selected?.dest?selected:null
  if(f&&t){
    if(available(f))assign(f,t)
    else message(f.name+' unavailable')
  }else selected=selected===a?null:a
}
function clearStore(){if(!$('store').hidden||building)clear()}
function enlist(base,type){
  if(addFlight(base,type)){clear();render();$('wing').scrollLeft=$('wing').scrollWidth;message(catalog[type].name+' ordered · '+base.name)}
  else message(g.cash<catalog[type].cost?'Insufficient credits':'No available slot')
}
const refund=a=>Math.floor(catalog[a.type].cost*.5)
function command(key){
  const a=selected
  if(key==='cancel')clear()
  else if(key==='all')openStore()
  else if(key.startsWith('buy')){
    const k=key.slice(3),spec=catalog[k]
    if(g.cash<spec.cost)message('Insufficient credits')
    else if(spec.cap)openStore(k)
    else{clear();building=k}
  }else if(key.startsWith('host'))enlist(g.assets[+key.slice(4)],shopping)
  else if(key.startsWith('add'))enlist(a,key.slice(3))
  else if(key.startsWith('f')){
    const f=flights()[+key.slice(1)]
    if(f)select(f)
  }
  else if(key==='recall'&&a?.base&&active(a)){
    recall(a);record(a.name+' recalled');clear()
  }else if((key==='upgrade'||key==='repair')&&g.assets.includes(a)&&!a.job&&!a.build){
    if(key==='repair'&&(!(a.hp<a.max)||(a.core&&!a.hp)))return
    if(key==='upgrade'&&(a.wing||a.level>=3||a.hp===0))return
    const task=job(a,key==='repair')
    if(g.cash<task.cost)message('Insufficient credits')
    else{g.cash-=task.cost;a.job=task;record(a.name+' · '+task.label)}
  }else if(key==='sell'&&g.assets.includes(a)&&!a.core&&!a.job&&!a.build&&a.hp!==0&&!a.wing?.length){
    if(g.tracks.some(t=>t.dest===a))message('Cannot sell a targeted site.')
    else{g.cash+=refund(a);g.assets.splice(g.assets.indexOf(a),1);record(a.name+' sold');clear()}
  }
  render()
}
document.addEventListener('click',e=>{
  const key=e.target.closest('[data-key]')?.dataset.key
  if(key)command(key)
})
$('buy').onclick=()=>{$('store').hidden?openStore():clear();render()}
$('close').onclick=()=>{clear();render()}
$('speed').onclick=()=>{g.speed=g.speed===1?2:g.speed===2?0.5:1;render()}
function nearest(p,cycle=false){
  const moving=flights().filter(f=>active(f)||f.state==='Returning')
  const all=selected?.base?g.tracks:[...g.tracks,...moving,...g.assets]
  const hits=all.filter(a=>pixels(p,a)<20).sort((a,b)=>pixels(p,a)-pixels(p,b))
  if(cycle&&hits[0]&&g.assets.includes(hits[0])){
    const stack=hits.filter(a=>g.assets.includes(a)&&pixels(a,hits[0])<6)
    if(stack.length>1)return stack[(stack.indexOf(selected)+1)%stack.length]
  }
  return hits[0]||
    tags.find(t=>all.includes(t.owner)&&Math.abs(t.x-X(p))<t.txt.length*3.6+5&&Math.abs(t.y-Y(p))<11)?.owner||null
}
function aim(p){cursor=p;hover=nearest(p)}
function clickMap(p){
  if(building){
    if(!valid(p))message('Choose a location on land')
    else if(g.cash<catalog[building].cost)message('Insufficient credits')
    else{deploy(building,p.x,p.y);clear()}
  }else if(shopping&&nearest(p)?.wing)enlist(nearest(p),shopping)
  else select(nearest(p,true))
  render()
}
canvas.onpointermove=e=>aim(screenPoint(e))
canvas.onpointerleave=()=>cursor=hover=null
canvas.onclick=e=>clickMap(screenPoint(e))
canvas.onkeydown=e=>{
  const p=cursor||point(500,375)
  if(e.key==='Enter'){e.preventDefault();clickMap(p)}
  if(e.key.startsWith('Arrow')){
    e.preventDefault()
    const d=e.shiftKey?4:18
    aim(point(Math.min((w-ox)/scale,Math.max(-ox/scale,p.x+d*((e.key==='ArrowRight')-(e.key==='ArrowLeft')))),Math.min((h-oy)/scale,Math.max(-oy/scale,p.y+d*((e.key==='ArrowDown')-(e.key==='ArrowUp'))))))
  }
}
document.onkeydown=e=>{
  if(document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
  if(e.key==='Escape')command('cancel')
  if(e.key==='?')$('help').click()
  if(e.key.toLowerCase()==='b')$('buy').click()
  if(e.key.toLowerCase()==='r')command('recall')
  if(/^[1-9]$/.test(e.key))command('f'+(Number(e.key)-1))
}

$('help').onclick=()=>{
  $('summary').textContent=g.score+' intercepted · '+money(g.repairs)+' spent restoring aircraft'
  $('brief').showModal()
}
$('back').onclick=$('resume').onclick=()=>$('brief').close()
$('restart').onclick=()=>{$('brief').close();$('confirm').returnValue='';$('confirm').showModal()}
$('confirm').onclose=()=>{if($('confirm').returnValue==='yes')reset()}
$('over').oncancel=e=>e.preventDefault()
$('retry').onclick=()=>{$('over').close();reset()}
function reset(){clear();start();until=0;render()}
function end(){
  let best=Math.floor(g.time)
  try{
    best=Math.max(best,Number(localStorage.getItem('watchline-shift'))||0)
    localStorage.setItem('watchline-shift',best)
  }catch{}
  $('report').textContent=clock(g.time)+' on duty • '+g.score+' bogies intercepted • Best '+clock(best)
  $('over').showModal()
}
reset()
let last=performance.now(),lastUI=0
function frame(now){
  const dt=Math.min(.15,(now-last)/1000)*g.speed
  last=now
  if(!g.lost&&!document.querySelector('dialog[open]')){
    tick(Math.max(0,dt))
    if(g.lost)end()
  }
  if(now-lastUI>150){render();lastUI=now}
  draw(now)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
