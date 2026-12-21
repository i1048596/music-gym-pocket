'use strict'
const $=id=>document.getElementById(id)
const names=['C','D','E','F','G','A','B'],notes=[0,2,4,5,7,9,11],sol=['Do','Re','Mi','Fa','Sol','La','Si']
const tabs=[...document.querySelectorAll('nav button')],level=$('level'),play=$('play'),keys=$('keys'),msg=$('msg')
const chords=['Am7','Fmaj7','Cmaj7','G']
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
function unlock(){
 ctx??=new (window.AudioContext||window.webkitAudioContext)()
 if(ctx.state!=='running')ctx.resume().catch(()=>msg.textContent='请再点一次播放')
 if(!bus){bus=ctx.createGain();bus.gain.value=Number($('volume').value)/100;bus.connect(ctx.destination)}
}
function tone(n,t=ctx.currentTime,len=.42,g=.28,drum=false){
 const sound=drum?0:$('timbre').selectedIndex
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
 if(mode===4)clearEarLight()
 version++;timers.forEach(clearTimeout);timers.clear();cancelAnimationFrame(anim)
 bus?.disconnect();bus=null;busy=false
 if(preview){preview.textContent='播放';preview=null}
 progress(0);update();if(mode===4)earUpdate()
}
function duration(){if(mode===4)return earDuration();return mode===2?960/Number(level.value):mode===1?target.reduce((a,b)=>a+b,0)+.33:1.06+target.length*.56*Number($('speed').value)}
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
 const label=busy?'停止播放':mode===4?(heard?'重听整题':isNote()?'播放音阶与单音':exercise()==='find'?'播放起始音':'播放音程'):mode===2?'播放伴奏':heard?'再听一次':'播放示范'
 play.setAttribute('aria-label',label);$('label').textContent=label
 play.innerHTML='<svg viewBox="0 0 24 24">'+(busy?'<rect x="5" y="5" width="14" height="14" rx="3"/>':'<path d="M6 3 21 12 6 21Z"/>')+'</svg>'
 $('duration').textContent=mode===2?level.value+' BPM':duration().toFixed(1)+' s'
 $('answer').disabled=busy;$('again').disabled=busy
 $('record').textContent=recStart===null?'● 录旋律':'■ 结束'
 $('replay').disabled=$('store').disabled=!take.length||recStart!==null
}
function slots(){
 $('slots').replaceChildren()
 const list=mode===2?chords:target
 list.forEach((v,i)=>{
  const el=document.createElement('span')
  el.className='slot'+(mode===2?' chord':i<input.length?' filled':heard&&!busy&&i===input.length?' focus':'')
  el.textContent=mode===2?v:i<input.length?(mode?'●':names[input[i]]):'·'
  $('slots').append(el)
 })
}
function reset(){
 if(mode===4){earUpdate();return}
 input=[];done=false;slots();$('feedback').replaceChildren()
 msg.textContent=mode===2?'试着只用三个音，弹一句，再留一点空白':heard?'轮到你了':mode?'点播放听鼓点，再模仿':'点播放听短句，也可以先试试琴键'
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
 keys.replaceChildren()
 for(let i=0;i<(mode===1?1:mode===2?7:[3,5,7][k]);i++){
  const b=document.createElement('button')
  if(mode===1){b.className='pad';b.textContent='轻触打拍'}else b.innerHTML='<small>'+sol[i]+'</small>'+names[i]
  b.onpointerdown=e=>{if(e.button===0)tap(i,e.timeStamp)}
  b.onclick=e=>{if(!e.detail)tap(i,performance.now())}
  keys.append(b)
 }
 reset();update()
}
function flash(i){const b=keys.children[i];b.classList.add('lit');setTimeout(()=>b.classList.remove('lit'),155)}
function tap(i,time){
 if((busy||done)&&mode!==2)return
 unlock();tone(mode===1?-13:notes[i],ctx.currentTime,mode===1?.16:.65,.28,mode===1);flash(i)
 if(mode===2){
  if(recStart!==null){
   take.push([i,Math.round(performance.now()-recStart)])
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
function jam(){
 const beat=60/Number(level.value),bar=beat*4
 let start=ctx.currentTime+.08
 function schedule(){
  if(start<ctx.currentTime)start=ctx.currentTime+.05
  ;[[-15,-5,0,4],[-19,-3,0,4],[-24,-5,-1,4],[-17,-5,-1,2]].forEach((ch,j)=>{
   const t=start+j*bar
   ch.forEach((n,h)=>tone(n,t+h*.025,bar*1.2,.14))
   tone(ch[1],t+beat*2,beat*2,.1)
   later(()=>Array.from($('slots').children).forEach((b,i)=>b.classList.toggle('filled',i===j)),t-ctx.currentTime)
  })
  start+=bar*4;later(schedule,start-ctx.currentTime-.3)
 }
 schedule()
}
async function listen(reveal=false){
 if(busy){stop();if(mode!==2)heard=false;reset();update();return}
 unlock();const token=++version;busy=true;update()
 try{await ctx.resume()}catch{stop();msg.textContent='声音未启动，请再试一次';return}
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
 for(const [n,t] of seq){
  const offset=(t-seq[0][1])/1000
  tone(notes[n],start+offset,.65)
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
const exercise=()=>$('exercise').value
const isNote=()=>exercise()==='note'
const earDuration=()=>isNote()?8*earStep()+1.32:intervalLength()
const distances=['纯一度','小二度','大二度','小三度','大三度','纯四度','三全音','纯五度','小六度','大六度','小七度','大七度','纯八度']
const chromatic=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']
const noteName=n=>chromatic[(n+120)%12]+(4+Math.floor(n/12))
const allNotes=scale.map((_,i)=>i),allSteps=distances.slice(1).map((_,i)=>i+1)
const stepDefault=[2,4,5,7,9,12]
function pool(){
 const saved=isNote()?prefs.noteRange:prefs.intervalRange
 return saved?.length>=2?saved:isNote()?allNotes:stepDefault
}
const pick=arr=>arr[Math.floor(Math.random()*arr.length)]
let draft=[]
function renderRange(){
 const notesMode=isNote()
 $('options').replaceChildren()
 for(const i of notesMode?allNotes:allSteps){
  const b=document.createElement('button')
  b.textContent=notesMode?pitchNames[i]+' '+degrees[i]:distances[i]
  b.setAttribute('aria-pressed',String(draft.includes(i)))
  b.onclick=()=>{
   draft=draft.includes(i)?draft.filter(x=>x!==i):[...draft,i].sort((a,b)=>a-b)
   b.setAttribute('aria-pressed',String(draft.includes(i)))
   rangeCount()
  }
  $('options').append(b)
 }
 rangeCount()
}
function rangeCount(){
 $('applyRange').disabled=draft.length<2
 $('applyRange').textContent=draft.length<2?'至少选两项':'应用 · '+draft.length+' 项'
}
$('rangeOpen').onclick=()=>{
 stop()
 draft=[...pool()]
 $('rangeHint').textContent=isNote()?'至少选两个音。参考音阶仍完整播放，题目只从所选音中抽取。':'至少选两个音程。四种音程练习共用这个范围，单音范围单独保存。'
 $('presets').style.gridTemplateColumns=isNote()?'repeat(3,minmax(0,1fr))':'1fr 1fr'
 const sets=isNote()?[['三音',[0,2,4]],['五声',[0,1,2,4,5]],['相邻音',[2,3,4]],['半音组',[2,3,6,7]],['全部八音',allNotes]]:[['三度与五度',[3,4,7]],['常用音程',stepDefault],['全部音程',allSteps]]
 $('presets').replaceChildren()
 for(const [name,list] of [...sets,['清空',[]]]){
  const b=document.createElement('button');b.textContent=name
  b.onclick=()=>{draft=[...list];renderRange()}
  $('presets').append(b)
 }
 renderRange();$('rangeSheet').showModal();$('rangeSheet').scrollTop=0
}
$('cancelRange').onclick=()=>$('rangeSheet').close()
$('applyRange').onclick=()=>{
 if(draft.length<2)return
 if(String(draft)===String(pool())){$('rangeSheet').close();return}
 prefs[isNote()?'noteRange':'intervalRange']=[...draft]
 write('gym-settings',prefs);$('rangeSheet').close();fresh()
}
const exerciseSelect=$('exercise')
if([...exerciseSelect.options].some(opt=>opt.value===prefs.exercise))exerciseSelect.value=prefs.exercise
for(const [i,opt] of [...exerciseSelect.options].entries()){
 const b=document.createElement('button')
 b.textContent=['单音','旋律','方向','和声','找音'][i]
 b.setAttribute('aria-label',opt.text)
 b.onclick=()=>{
  if(exercise()===opt.value)return
  exerciseSelect.value=opt.value
  exerciseSelect.onchange()
 }
 $('modes').append(b)
}
exerciseSelect.onchange=()=>{
 prefs.exercise=exercise();write('gym-settings',prefs)
 fresh()
}
let base=0,direction=1
const intervalGap=()=>[.78,1.1,.55][level.selectedIndex]??.78
const intervalLength=()=>exercise()==='harmony'?1.5:exercise()==='find'?1:intervalGap()+1
const directionName=d=>d===1?'上行':'下行'
function newInterval(){
 pitch=pick(pool());direction=exercise()==='direction'?pick([-1,1]):1
 base=exercise()==='find'?0:pick([0,2,4,5,7,9,11])
 const type=exercise()
 $('title').textContent=$('exercise').selectedOptions[0].text
 $('tag').textContent='04  /  INTERVALS'
 $('task').textContent={melody:'两个音相隔多远？',direction:'上行还是下行？',harmony:'两个音相隔多远？',find:'C4 上方的'+distances[pitch]}[type]
 $('hint').textContent={melody:'先后播放两个上行音，听出它们之间的音程。',direction:'听两个音，判断第二个音比第一个高还是低。',harmony:'两个音一起响。作答后可分开听，核对音程。',find:'先听起始音，再在键盘上选出目标音。'}[type]
 const grid=$('pitches')
 grid.className=type==='find'?'keyboard':type==='direction'||pool().length===2?'intervals two':'intervals'
 const answers=type==='direction'?[1,-1]:type==='find'?[0,...allSteps]:pool()
 const expected=type==='direction'?direction:pitch
 let white=0
 for(const n of answers){
  const b=document.createElement('button')
  b.dataset.value=n
  b.textContent=type==='direction'?(n===1?'↗ 上行':'↘ 下行'):type==='find'?intervalName(n):distances[n]
  if(type==='find'){
   if(scale.includes(n))white++
   else{b.className='sharp';b.style.left=white*12.5+'%'}
  }
  b.onclick=()=>{
   if(busy||!heard||choice!==null)return
   choice=n
   if(n===expected)score(1)
   else b.classList.add('miss')
   grid.querySelector('[data-value="'+expected+'"]').classList.add('right')
   if(type==='find'){unlock();tone(n,ctx.currentTime,.8)}
   earUpdate()
  }
  grid.append(b)
 }
 update();earUpdate()
}
function intervalName(end){
 const delta=end-base
 const letters=[0,1,1,2,2,3,3,4,5,5,6,6,7]
 const pos=scale.indexOf(base)+Math.sign(delta)*letters[Math.abs(delta)]
 const degree=(pos+14)%7,octave=Math.floor(pos/7)
 const alteration=end-(scale[degree]+12*octave)
 return names[degree]+(alteration<0?'♭'.repeat(-alteration):'♯'.repeat(alteration))+(4+octave)
}
function intervalFeedback(){
 const type=exercise(),second=base+direction*pitch
 const right=choice===(type==='direction'?direction:pitch)
 const answer=type==='direction'?directionName(direction):type==='find'?intervalName(second):distances[pitch]
 return (right?'✓ 答对了':'正确答案是'+answer)+'\n'+noteName(base)+' → '+intervalName(second)+' · '+distances[pitch]+' · '+pitch+' 个半音'
}
function playInterval(start,compare){
 const type=exercise(),second=base+direction*pitch
 const gap=intervalGap()
 const status=$('earStatus')
 let length=intervalLength()
 if(compare){
  const wrong=choice!==(type==='direction'?direction:pitch)
  const chosen=type==='direction'?base+choice*pitch:base+choice
  const pairs=wrong?[chosen,second]:[second]
  pairs.forEach((end,j)=>{
   const t=j*(gap+1.25)
   tone(base,start+t,.85);tone(end,start+t+gap,.85)
   later(()=>status.textContent=(wrong&&!j?'你的选择':'正确音程')+' · '+noteName(base)+' → '+intervalName(end),t+.05)
  })
  length=(pairs.length-1)*(gap+1.25)+gap+1
 }else if(type==='harmony'){
  status.textContent='听两个音同时响起…'
  tone(base,start,1.45,.22);tone(second,start,1.45,.22)
 }else{
  status.textContent=type==='find'?'起始音 · C4':'听第一个音，再听第二个音…'
  tone(base,start,.85)
  if(type!=='find')tone(second,start+gap,.85)
 }
 runWave(length)
 later(()=>{heard=true;busy=false;cancelAnimationFrame(anim);progress(1);update();earUpdate()},length)
}
function clearEarLight(){
 for(const el of $('pitches').children)el.classList.remove('guide')
}
function earUpdate(){
 $('single').disabled=busy||!heard
 $('pair').disabled=busy||choice===null
 $('advance').disabled=false
 $('advance').textContent=busy?'停止':choice!==null?'下一题 →':heard?'重听整题':'▶  开始'
 $('advance').classList.toggle('stopping',busy)
 $('single').hidden=!heard||(!isNote()&&choice===null)
 $('pair').hidden=choice===null

 $('earStats').hidden=!isNote()
 $('single').textContent=isNote()?'重听单音':exercise()==='find'?'重听起音':'重听音程'
 $('earStats').textContent='今日辨音 · '+earSummary()
 for(const b of $('pitches').children)b.setAttribute('aria-disabled',String(busy||!heard||choice!==null))
 if(!isNote()){
  $('earStatus').textContent=choice!==null?intervalFeedback():heard?'请选择答案':'听完再点选答案'
  return
 }
 if(choice===null){
  $('earStatus').textContent=heard?'刚才最后一个音是哪一个？':'听完最后一个音，再点选答案'
 }else{
  const result=choice===pitch?'✓ 答对了':('你选了 '+pitchNames[choice]+'，答案是 '+pitchNames[pitch])
  $('earStatus').textContent=result+'\nC4 → '+pitchNames[pitch]+' · '+intervals[pitch]
 }
}
function newEar(){
 choice=null;heard=false
 $('pitches').replaceChildren()
 Array.from($('modes').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===exerciseSelect.selectedIndex)))
 $('rangeOpen').textContent='范围 '+pool().length+' ▾'
 $('rangeOpen').setAttribute('aria-label','训练范围，已选 '+pool().length+(isNote()?' 个音':' 个音程'))
 level.hidden=['find','harmony'].includes(exercise())
 if(!isNote())return newInterval()
 pitch=pick(pool())
 $('pitches').className=pool().length===2?'two':pool().length===3?'three':''
 $('title').textContent='单音辨听'
 $('task').textContent='听出最后一个音'
 $('hint').textContent='先听 C 大调上行音阶，停顿后会响起一个单音。'
 $('tag').textContent='04  /  EAR TRAINING'
 $('pitches').replaceChildren()
 pitchNames.forEach((name,i)=>{
  const b=document.createElement('button')
  b.hidden=!pool().includes(i)
  b.innerHTML=name+'<small>'+degrees[i]+'</small>'
  b.onclick=()=>{
   if(busy||!heard||choice!==null)return
   choice=i
   const r=earDay();r.total++
   if(choice===pitch){r.hits++;score(1)}else b.classList.add('miss')
   write('gym-ear-'+day(),r)
   $('pitches').children[pitch].classList.add('right')
   earUpdate()
  }
  $('pitches').append(b)
 })
 update();earUpdate()
}
async function earPlay(kind){
 if(busy){stop();return}
 if(kind==='pair'&&choice===null||kind==='single'&&!heard)return
 const token=++version
 busy=true;update();earUpdate()
 try{unlock();await ctx.resume()}catch{
  if(token===version){stop();$('earStatus').textContent='声音未启动，请再点一次播放'}
  return
 }
 if(token!==version)return
 const start=ctx.currentTime+.05,step=earStep()
 const pair=kind==='pair',full=kind==='full'
 if(!isNote()){playInterval(start,pair);return}
 const seq=pair?(choice===pitch?[0,pitch]:[0,choice,pitch]):[pitch]
 const offset=full?8*step+.48:0
 const length=offset+(seq.length-1)*.88+.84
 runWave(length)
 if(full){
  $('earStatus').textContent='先听音阶 · C4 到 C5'
  scale.forEach((n,i)=>{
   tone(n,start+i*step,Math.min(step*1.2,.68))
   later(()=>{clearEarLight();$('earStatus').textContent=pitchNames[i]+' · '+degrees[i];$('pitches').children[i].classList.add('guide')},.05+i*step)
  })
  later(()=>{clearEarLight();$('earStatus').textContent='准备听单音…'},.05+8*step)
 }
 seq.forEach((n,i)=>{
  const t=offset+i*.88
  tone(scale[n],start+t,.75)
  later(()=>{
   clearEarLight()
   if(pair){
    const label=i===0?'主音':i===seq.length-1?'正确音':'你选的音'
    $('earStatus').textContent=label+' · '+pitchNames[n]
    $('pitches').children[n].classList.add('guide')
   }else $('earStatus').textContent='听这个音…'
  },.05+t)
 })
 later(()=>{
  heard=true;busy=false;cancelAnimationFrame(anim);progress(1);clearEarLight();update();earUpdate()
 },length)
}
$('single').onclick=()=>earPlay('single')
$('pair').onclick=()=>earPlay('pair')
$('advance').onclick=()=>{
 if(busy){stop();return}
 if(choice!==null)newEar()
 earPlay('full')
}
function choose(m){
 const wasHistory=!$('history').hidden
 finishRecording();stop()
 $('studio').hidden=m===3;$('history').hidden=m!==3
 tabs.forEach((b,i)=>{b.classList.toggle('active',m===i);b.setAttribute('aria-pressed',m===i)})
 window.scrollTo(0,0)
 if(m===3){historyView();return}
 if(wasHistory&&m===mode){if(mode===4){earUpdate();return}if(mode===2)reset();else if(!done && !input.length)reset();return}
 mode=m;document.body.dataset.mode=m;level.hidden=false;$('earBar').hidden=m!==4;$('rangeOpen').hidden=m!==4
 level.replaceChildren()
 ;(m===4?['标准','慢速','快速']:m===2?['72','88','104']:m?['4 击','5 击','6 击']:['3 音','4 音','5 音']).forEach(s=>level.add(new Option(s+(m===2?' BPM':''),s)))
 level.selectedIndex=prefs['mode'+m]??0
 $('jamTools').hidden=m!==2;$('again').parentElement.hidden=m===2||m===4; $('ear').hidden=m!==4
 fresh()
}
function sheet(settings){
 if(busy||preview){stop();reset()}
 finishRecording()
 $('sheetTitle').textContent=settings?'练习设置':'怎样练习'
 $('prefs').hidden=!settings;$('guide').hidden=settings
 $('guideText').textContent=mode===4&&!isNote()?'旋律音程先后播放两个音，和声音程同时播放。方向练习只判断升降。寻找目标音时从 C4 向上找指定音程。答完点对照听，先听你的选择，再听正确音程。训练范围控制出题音程，不影响单音辨听。':mode===4?'先听 C4 到 C5，再听随机单音。上行音阶会亮键，题目音不亮。可单独重听，选定后只统计第一次答案。对照听会先放低音 Do，再放正确音。答错时还会在两者之间播放你选的音。右上角可调音阶速度。':[
 '第一个 C 用来定位，不用复弹。等「轮到你了」出现，再按顺序弹后面的音。橙色格子表示音高有偏差，可以重试，或看亮键示范。右上角可以调慢示范。',
 '等示范结束，从第一击开始模仿。系统比较相邻两击的间隔，平均误差不超过 100 毫秒就算通过。早或晚指相对上一击的间隔。','点播放，亮起的和弦会随伴奏变化。点「录旋律」后弹琴，再点「结束」。只保存琴键和时间，不录麦克风或伴奏。新录制会替换未收藏的片段。'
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
level.onchange=()=>{prefs['mode'+mode]=level.selectedIndex;write('gym-settings',prefs);if(mode===4){stop();return}fresh()}
play.onclick=()=>{if(mode===4)return earPlay('full');if(preview)stop();listen()}
$('answer').onclick=()=>listen(true);$('again').onclick=reset;$('next').onclick=fresh
$('settings').onclick=()=>sheet(true);$('help').onclick=()=>sheet(false)
$('goal').onclick=()=>choose(3);$('back').onclick=()=>choose(mode)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){finishRecording();if(busy||preview){stop();reset()}}
 else{score();if(!$('history').hidden)historyView()}
})
score();choose(4)
if(location.protocol==='https:'&&window.top===window&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})




