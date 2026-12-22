'use strict'
const $=id=>document.getElementById(id)
const names=['C','D','E','F','G','A','B'],notes=[0,2,4,5,7,9,11],sol=['Do','Re','Mi','Fa','Sol','La','Si']
const tabs=[...document.querySelectorAll('nav button')],level=$('level'),play=$('play'),keys=$('keys'),msg=$('msg')

let ctx,bus,mode=0,target=[],input=[],busy=false,done=false,heard=false,shown=false,version=0
let timers=new Set(),anim,recStart=null,take=[],recTimer,preview=null,available=true
const day=(d=new Date())=>d.toLocaleDateString('sv-SE')
function read(k,fallback){try{return JSON.parse(localStorage.getItem(k))??fallback}catch{available=false;return fallback}}
function write(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{available=false;return false}}
let clips=read('gym-clips',[]),prefs=read('gym-settings',{}),count=0
const ids=['daily','timbre','speed','volume']
for(const id of ids){
 const el=$(id)
 el.value=prefs[id]??(id==='daily'?'5':el.value)
 el.oninput=()=>{
  prefs[id]=el.value;write('gym-settings',prefs)
  if(bus)bus.gain.value=Number($('volume').value)/100
  score();update()
 }
}
function score(add=0){
 const k='gym-'+day()
 count=read(k,0)+add
 if(add)write(k,count)
 $('score').textContent=count+' / '+$('daily').value
 $('ring').style.setProperty('--pct',Math.min(100,100*count/Number($('daily').value))+'%')
}
function stats(){return read('gym-detail-'+day(),{tries:[0,0],hits:[0,0],error:0})}
function logResult(ok,error){
 const s=stats();s.tries[mode]++;if(ok)s.hits[mode]++
 s.error+=error;write('gym-detail-'+day(),s)
 if(ok&&!shown){score(1);shown=true}
}
let noticeTimer,starting
function audioNotice(message){
 clearTimeout(noticeTimer)
 const box=$('audioNotice')
 box.hidden=false;box.textContent=message
 noticeTimer=setTimeout(()=>box.hidden=true,8500)
}
function unlock(){
 try{
  if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'
 }catch{}
 if(!ctx||ctx.state==='closed'){
  ctx=new (window.AudioContext||window.webkitAudioContext)()
  bus=null
  const active=ctx
  active.onstatechange=()=>{
   if(active===ctx&&active.state==='interrupted'&&!document.hidden){
    stop();audioNotice('声音被系统中断，请点「试音」恢复。')
   }
  }
 }
 if(ctx.state!=='running'){
  const active=ctx
  starting=active.resume().catch(()=>{})
  const prime=active.createBufferSource()
  prime.buffer=active.createBuffer(1,1,active.sampleRate)
  prime.connect(active.destination);prime.start()
 }else starting=Promise.resolve()
 if(!bus){
  bus=ctx.createGain();bus.gain.value=Number($('volume').value)/100
  bus.connect(ctx.destination);wireAudio();loadBank(voice())
 }
}
async function audioReady(){
 const active=ctx
 let timeout
 try{
  await Promise.race([starting,new Promise(resolve=>timeout=setTimeout(resolve,1800))])
  if(active!==ctx||active.state!=='running'){
   if(active===ctx)audioNotice('声音未启动，请点「试音」。若仍无声，请用 Safari 打开并检查静音模式。')
   throw Error('Audio unavailable')
  }
 }finally{clearTimeout(timeout)}
}
// iOS grants activation on touchend, after a key's pointerdown.
document.addEventListener('touchend',()=>{
 if(ctx&&ctx.state!=='running'&&ctx.state!=='closed')ctx.resume().catch(()=>{})
},{capture:true,passive:true})
$('checkAudio').onclick=async()=>{
 stop();finishRecording();endTake()
 const token=version,old=ctx
 ctx=null
 if(old&&old.state!=='closed')old.close().catch(()=>{})
 try{
  unlock()
  const active=ctx,initial=active.currentTime
  synth(0,initial+.04,.55,.36,false,'纯净正弦')
  synth(7,initial+.43,.65,.36,false,'纯净正弦')
  await audioReady()
  if(version!==token)return
  audioNotice('试音：两声提示音。若听不到，请检查媒体音量、静音开关和蓝牙输出。')
  later(()=>{if(active.currentTime===initial)audioNotice('播放被暂停，请用 Safari 打开后再点「试音」。')},.55)
 }catch{if(token===version)audioNotice('声音未启动，请用 Safari 打开，关闭静音后再点「试音」。')}
}
function synth(n,t,len,g,drum=false,id=voice()){
 const sound=drum?0:Math.max(0,['柔和电琴','清透木琴','纯净正弦'].indexOf(id))
 const harmonics=[[[1,1],[2,.17],[3,.05]],[[1,1],[3,.23],[4,.12]],[[1,1]]][sound]
 for(const [mult,vol] of harmonics){
  const o=ctx.createOscillator(),a=ctx.createGain()
  const hz=261.6256*2**(n/12)*mult
  o.frequency.setValueAtTime(drum?hz*1.9:hz,t)
  if(drum)o.frequency.exponentialRampToValueAtTime(hz*.65,t+.09)
  a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(vol*g,t+.006)
  a.gain.exponentialRampToValueAtTime(.0001,t+len*(sound===1?.65:1))
  o.connect(a).connect(bus);o.start(t);o.stop(t+len+.01)
 }
}
function later(f,sec){
 const id=setTimeout(()=>{timers.delete(id);f()},sec*1000);timers.add(id)
}
function stop(){
 cancelFollow();if(mode===4)clearEarLight()
 if(mode===2)for(const b of document.querySelectorAll('#keys .chordNote,#slots .filled'))b.classList.remove('chordNote','filled')
 version++;timers.forEach(clearTimeout);timers.clear();cancelAnimationFrame(anim)
 bus?.disconnect();bus=null;busy=false
 if(preview){preview.textContent='播放';preview=null}
 progress(0);update();if(mode===4)earUpdate()
}
function duration(){if(mode===4)return earDuration();return mode===2?60*jamPrefs().beats*jamList().length/jamPrefs().bpm:mode===1?target.reduce((a,b)=>a+b,0)+.33:1.06+target.length*.56*Number($('speed').value)}
function progress(p){Array.from($('wave').children).forEach((b,i)=>b.classList.toggle('on',i<p*48))}
function runWave(length){
 const start=ctx.currentTime
 function draw(){
  const pos=(ctx.currentTime-start)/length
  progress(mode===2?pos%1:Math.min(1,pos))
  if(busy)anim=requestAnimationFrame(draw)
 }
 draw()
}
function update(){
 const label=busy?'停止播放':mode===4?(heard?'重听整题':'播放题目'):mode===2?'播放伴奏':heard?'再听一次':'播放示范'
 play.setAttribute('aria-label',label);$('label').textContent=label
 play.innerHTML='<svg viewBox="0 0 24 24">'+(busy?'<rect x="5" y="5" width="14" height="14" rx="3"/>':'<path d="M6 3 21 12 6 21Z"/>')+'</svg>'
 $('duration').textContent=mode===2?level.value+' BPM':duration().toFixed(1)+' s'
 $('answer').disabled=busy;$('again').disabled=busy
 $('record').textContent=recStart===null?'● 录旋律':'■ 结束'
 $('replay').disabled=$('store').disabled=!take.length||recStart!==null
}
function slots(){
 $('slots').replaceChildren()
 if(mode===2)return jamSlots()
 const list=target
 list.forEach((v,i)=>{
  const el=document.createElement('span')
  el.className='slot'+(i<input.length?' filled':heard&&!busy&&i===input.length?' focus':'')
  el.textContent=i<input.length?(mode?'●':names[input[i]]):'·'
  $('slots').append(el)
 })
}
function reset(){
 if(mode===4){earUpdate();return}
 input=[];done=false;slots();$('feedback').replaceChildren()
 msg.textContent=mode===2?'播放后，紫色小点会标出和弦内音':heard?'轮到你了':mode?'点播放听鼓点，再模仿':'点播放听短句，也可以先试试琴键'
}
function fresh(){
 finishRecording();stop();heard=shown=false
 if(mode===4){newEar();return}
 const k=level.selectedIndex
 target=mode===0?Array.from({length:3+k},()=>Math.floor(Math.random()*[3,5,7][k])):Array.from({length:4+k},(_,i)=>i?[.3,.6,.9][Math.floor(Math.random()*(k===0?2:3))]:0)
 if(!mode&&new Set(target).size===1)target[1]=(target[0]+1)%3
 $('title').textContent=['听音复弹','节奏模仿','自由即兴'][mode]
 $('task').textContent=['记住这段旋律','敲出相同的节奏','用旋律回应和弦'][mode]
 $('hint').textContent=['先听参考音 C，只弹停顿后的 '+target.length+' 个音。','听完 '+target.length+' 声鼓点再敲，从第一下开始计时。','跟着伴奏弹奏，可单独录下 30 秒的琴键旋律。'][mode]
 $('tag').textContent=['01  /  MELODY','02  /  RHYTHM','03  /  JAM'][mode]
 if(mode===2)jamLabels()
 keys.replaceChildren()
 for(let i=0;i<(mode===1?1:mode===2?8:[3,5,7][k]);i++){
  const b=document.createElement('button')
  if(mode===1){b.className='pad';b.textContent='轻触打拍'}else b.innerHTML='<small>'+(i===7?'高 Do':sol[i])+'</small>'+(mode===2?jamNote(i):names[i])
  b.onpointerdown=e=>{if(e.button===0)tap(i,e.timeStamp)}
  b.onclick=e=>{if(!e.detail)tap(i,performance.now())}
  keys.append(b)
 }
 reset();update()
}
function flash(i){const b=keys.children[i];b.classList.add('lit');setTimeout(()=>b.classList.remove('lit'),155)}
function tap(i,time){
 if((busy||done)&&mode!==2)return
 unlock();tone(mode===1?-13:mode===2?jamKey(i):notes[i],ctx.currentTime,mode===1?.16:.65,.28,mode===1);flash(i)
 if(mode===2){
  if(recStart!==null){
   take.push([i,Math.round(performance.now()-recStart),jamKey(i)])
   msg.textContent='录制中 · 已弹 '+take.length+' 个音'
   if(take.length>=180)finishRecording()
  }
  return
 }
 if(!heard)return
 input.push(mode?time:i);slots()
 if(input.length!==target.length)return
 done=true
 let ok,feedback,avg=0
 if(mode){
  const errors=target.slice(1).map((gap,j)=>Math.round(input[j+1]-input[j]-gap*1000))
  avg=Math.round(errors.reduce((s,x)=>s+Math.abs(x),0)/errors.length)
  ok=avg<=100;feedback='平均间隔误差 '+avg+' 毫秒'
  errors.forEach((v,j)=>{
   const item=document.createElement('span')
   item.textContent=(j+2)+'拍 '+(Math.abs(v)<30?'稳':(v<0?'早':'晚')+Math.abs(v)+'ms')
   $('feedback').append(item)
   if(Math.abs(v)>100)$('slots').children[j+1].classList.add('wrong')
  })
 }else{
  const first=input.findIndex((v,j)=>v!==target[j]);ok=first<0
  feedback=ok?'每个音都对了！':('第 '+(first+1)+' 个音试着再弹'+(input[first]<target[first]?'高':'低')+'一点')
  input.forEach((v,j)=>{if(v!==target[j])$('slots').children[j].classList.add('wrong')})
 }
 logResult(ok,avg)
 msg.textContent=(ok?'✓ ':'')+feedback
}
async function listen(reveal=false){
 if(busy){stop();if(mode!==2)heard=false;reset();update();return}
 unlock();const token=++version;busy=true;update()
 try{await audioReady();await Promise.all([loadBank(voice()),mode===2?loadBank(jamPrefs().voice):null])}catch{if(token===version){stop();msg.textContent='声音未启动，请再试一次'}return}
 if(token!==version)return
 runWave(duration())
 if(mode===2){jam();return}
 reset();heard=true;let offset=.06;const start=ctx.currentTime
 if(!mode){tone(0,start+offset);offset+=1;msg.textContent='参考音 C';later(()=>msg.textContent=reveal?'观察亮起的琴键':'仔细听短句…',.9)}
 else msg.textContent='听鼓点…'
 target.forEach((v,j)=>{
  if(mode)offset+=v
  tone(mode?-13:notes[v],start+offset,mode?.16:.5,.28,mode===1)
  later(()=>{$('slots').children[j].classList.add('focus');if(reveal)flash(mode?0:v)},offset)
  if(!mode)offset+=.56*Number($('speed').value)
 })
 later(()=>{
  busy=false;cancelAnimationFrame(anim);progress(1);update();slots()
  msg.textContent=reveal?(mode?'间隔（毫秒）　'+target.slice(1).map(x=>x*1000).join(' · '):target.map(v=>names[v]).join('　')):'轮到你了'
 },offset+(mode?.27:0))
}
function finishRecording(){
 if(recStart===null)return
 clearTimeout(recTimer);recStart=null;update()
 msg.textContent=take.length?'录好了 · '+take.length+' 个音，收藏后可在记录中找到':'没有录到音符，再试一次吧'
}
$('record').onclick=()=>{
 if(recStart!==null){finishRecording();return}
 if(preview)stop()
 take=[];recStart=performance.now();recTimer=setTimeout(finishRecording,30000)
 msg.textContent='录制中 · 请弹奏琴键';update()
}
function audition(seq,btn){
 const same=preview===btn;stop()
 if(btn===$('replay')){slots();msg.textContent=same?'已停止回放':'正在回放旋律'}
 if(same)return
 unlock();preview=btn;btn.textContent='停止'
 const start=ctx.currentTime+.04
 for(const [n,t,actualPitch] of seq){
  const offset=(t-seq[0][1])/1000
  tone(Number.isFinite(actualPitch)?actualPitch:notes[n],start+offset,.65)
  if(btn===$('replay'))later(()=>flash(n),offset+.04)
 }
 later(()=>{stop();if(btn===$('replay'))msg.textContent='回放结束'},(seq.at(-1)[1]-seq[0][1])/1000+.75)
}
$('replay').onclick=()=>audition(take,$('replay'))
$('store').onclick=()=>{
 if(clips.some(c=>c.seq===take)){msg.textContent='这段旋律已收藏';return}
 const newer=[{date:Date.now(),seq:take},...clips]
 if(write('gym-clips',newer)){clips=newer;msg.textContent='已收藏 · 到「记录」里回听'}else msg.textContent='无法写入本机，请检查可用空间'
}
function historyView(){
 score();$('week').replaceChildren()
 const week=Array.from({length:7},(_,i)=>{
  const d=new Date();d.setDate(d.getDate()-6+i)
  return {n:read('gym-'+day(d),0),label:i===6?'今天':'日一二三四五六'[d.getDay()]}
 })
 const max=Math.max(1,...week.map(d=>d.n))
 for(const d of week){
  const col=document.createElement('div')
  col.innerHTML='<b>'+Number(d.n)+'</b><i style="height:'+(4+68*d.n/max)+'px"></i>'+d.label
  $('week').append(col)
 }
 $('summary').textContent='练习 '+week.filter(d=>d.n).length+' 天 · 共完成 '+week.reduce((a,d)=>a+d.n,0)+' 轮'
 const s=stats()
 $('stats').replaceChildren()
 for(let i=0;i<2;i++){
  const row=document.createElement('p')
  row.textContent=(i?'节奏模仿':'听音复弹')+'　'+(s.tries[i]?s.tries[i]+' 次作答 · '+Math.round(100*s.hits[i]/s.tries[i])+'% 通过'+(i?' · 平均误差 '+Math.round(s.error/s.tries[i])+' ms':''):'今天还没练')
  $('stats').append(row)
 }
 const earRow=document.createElement('p')
 earRow.textContent='单音辨听　'+earSummary()
 $('stats').append(earRow)
 $('clips').replaceChildren()
 if(!clips.length)$('clips').innerHTML='<p>在即兴里录一段旋律，点「收藏」后就能来这里回听。</p>'
 clips.forEach((c,j)=>{
  const row=document.createElement('div');row.className='clip'
  const name=document.createElement('span'),btn=document.createElement('button'),del=document.createElement('button')
  name.textContent=new Date(c.date).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+' · '+c.seq.length+' 音'
  btn.textContent='播放';btn.onclick=()=>audition(c.seq,btn)
  del.textContent='删除';del.onclick=()=>{
   if(!confirm('删除这段收藏的旋律？'))return
   stop();const rest=clips.filter((_,i)=>i!==j)
   if(write('gym-clips',rest))clips=rest
   historyView()
  }
  row.append(name,btn,del);$('clips').append(row)
 })
 $('save').textContent=available?'仅保存在此浏览器，清除网站数据会丢失记录。':'当前浏览器无法保存新记录。'
}
const scale=[0,2,4,5,7,9,11,12]
const pitchNames=['C4','D4','E4','F4','G4','A4','B4','C5']
const degrees=['Do','Re','Mi','Fa','Sol','La','Si','高 Do']
const intervals=['纯一度','大二度','大三度','纯四度','纯五度','大六度','大七度','纯八度']
let pitch=0,choice=null
const earDay=()=>read('gym-ear-'+day(),{total:0,hits:0})
function earSummary(){
 const r=earDay()
 return r.total?'答对 '+r.hits+' / '+r.total+' 题 · 正确率 '+Math.round(100*r.hits/r.total)+'%':'尚未作答'
}
const earStep=()=>[.46,.68,.32][level.selectedIndex]??.46
const exercise=()=>prefs.exercise||'note'
const isNote=()=>exercise()==='note'
const distances=['纯一度','小二度','大二度','小三度','大三度','纯四度','三全音','纯五度','小六度','大六度','小七度','大七度','纯八度']
const chromatic=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
const noteName=n=>chromatic[(n+120)%12]+(4+Math.floor(n/12))
const allNotes=scale.map((_,i)=>i),allSteps=distances.slice(1).map((_,i)=>i+1)
const stepDefault=[2,4,5,7,9,12]
function choose(m){
 endTake()
 const wasHistory=!$('history').hidden
 finishRecording();stop()
 $('studio').hidden=m===3;$('history').hidden=m!==3
 tabs.forEach((b,i)=>{b.classList.toggle('active',m===i);b.setAttribute('aria-pressed',m===i)})
 window.scrollTo(0,0)
 if(m===3){document.body.classList.remove('focus');$('focus').textContent='专注';historyView();return}
 if(wasHistory&&m===mode){if(mode===4){earUpdate();return}if(mode===2)reset();else if(!done && !input.length)reset();return}
 document.body.classList.remove('focus','creative');$('focus').textContent='专注';mode=m;document.body.dataset.mode=m;level.hidden=false;$('earBar').hidden=m!==4;$('rangeOpen').hidden=m!==4
 level.replaceChildren()
 ;(m===4?['标准','慢速','快速']:m===2?['72','88','104']:m?['4 击','5 击','6 击']:['3 音','4 音','5 音']).forEach(s=>level.add(new Option(s+(m===2?' BPM':''),s)))
 level.selectedIndex=prefs['mode'+m]??0
 $('jamTools').hidden=m!==2;$('again').parentElement.hidden=m===2||m===4; $('ear').hidden=m!==4
 fresh()
}
function sheet(settings){
 endTake()
 if(busy||preview){stop();reset()}else cancelFollow()
 finishRecording()
 $('sheetTitle').textContent=settings?'练习设置':'怎样练习'
 $('prefs').hidden=!settings;$('guide').hidden=settings
 $('guideText').textContent=mode===4?guide():[
 '第一个 C 用来定位，不用复弹。等「轮到你了」出现，再按顺序弹后面的音。橙色格子表示音高有偏差，可以重试，或看亮键示范。右上角可以调慢示范。',
 '等示范结束，从第一击开始模仿。系统比较相邻两击的间隔，平均误差不超过 100 毫秒就算通过。早或晚指相对上一击的间隔。','点「选进行」挑伴奏，点和弦可试听、替换、插入或删除。紫色小点表示当前和弦内音。伴奏设置可整体移调，选择乐器、节奏和拍数。点「录旋律」后弹琴，再点「结束」。只保存琴键和时间，不录麦克风或伴奏。新录制会替换未收藏的片段。'
 ][mode]
 $('sheet').showModal()
}
for(const dialog of document.querySelectorAll('dialog')){
 dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return
  const r=dialog.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
 })
}
for(let i=0;i<48;i++){
 const b=document.createElement('i')
 b.style.height=(4+Math.abs(Math.sin(i*.41)*Math.sin(i*.119))*29)+'px';$('wave').append(b)
}
for(let i=0;i<12;i++){
 const path=document.createElementNS('http://www.w3.org/2000/svg','path')
 path.setAttribute('d','M-5 '+(74+i*3)+' Q80 '+(130+i*2)+' 185 '+(95+i*2)+' T370 '+(90+i*4))
 $('grooves').append(path)
}
tabs.forEach((b,i)=>b.onclick=()=>{if(!b.classList.contains('active'))choose(i)})
level.onchange=()=>{if(mode===2){resumeJam=busy;applyJam({bpm:Number(level.value)});return}prefs['mode'+mode]=level.selectedIndex;write('gym-settings',prefs);if(mode===4){stop();if(q)q.opts.mode4=level.selectedIndex;return}fresh()}
play.onclick=()=>{if(mode===4)return earPlay('full');if(preview)stop();listen()}
$('answer').onclick=()=>listen(true);$('again').onclick=reset;$('next').onclick=fresh
$('settings').onclick=()=>sheet(true);$('help').onclick=()=>sheet(false)
$('goal').onclick=()=>choose(3);$('back').onclick=()=>choose(mode)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){finishRecording();if(busy||preview){stop();reset()}else cancelFollow()}
 else{score();if(!$('history').hidden)historyView()}
})

if(location.protocol==='https:'&&window.top===window&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})




