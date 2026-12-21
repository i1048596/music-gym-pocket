'use strict'
const catalog={
note:['单音辨听','听出最后一个音','先听参考音，再选出题目音。'],
sequence:['短句辨听','按顺序选音','记住全部题目音，依次点选。'],
melody:['旋律音程','听出音程','两个音先后响起，判断它们之间的距离。'],
direction:['音程方向','上行还是下行？','第二个音比第一个音高还是低？'],
harmony:['和声音程','听出音程','两个音同时响起，答完可分开听。'],
find:['寻找目标音','在键盘上找音','先听 C4，再选择指定的音。'],
compare:['音程对比','比较两个音程','先用「自由试听」来回比较，再开始盲听。'],
chord:['和弦性质','听出和弦类型','听和弦的整体色彩，作答后可拆开听。'],
progression:['和弦进行','找出和弦走向','数字代表大调音级，可切换贝斯、和弦与完整伴奏。'],
bass:['低音追踪','依次选出低音','留意每个和弦的最低音，包括转位中的低音。'],
relay:['旋律接龙','接着弹下去','先听前半句，再用琴键录下你的回答。'],
lab:['和声实验室','保持一个音，换和弦','选一个旋律音，在不同背景和弦上反复比较。'],
arrange:['编曲实验室','同一旋律，不同编曲','播放时调整节奏、配器与和声，下一轮生效。']}
const qualities={'大三':[0,4,7],'小三':[0,3,7],'增三':[0,4,8],'减三':[0,3,6],sus2:[0,2,7],sus4:[0,5,7],'大七':[0,4,7,11],'小七':[0,3,7,10],'属七':[0,4,7,10],'半减七':[0,3,6,10],'减七':[0,3,6,9],'大九':[0,4,7,11,14],'小九':[0,3,7,10,14],'属九':[0,4,7,10,14],'加九':[0,4,7,14],'大六':[0,4,7,9]}
const qualityNames=Object.keys(qualities),routes=['1564','1645','6451','4536','2516','1435','6415','1541','1765','6251','1451','4516']
const keysMajor={C:0,G:-5,D:2,A:-3,E:4,B:-1,'F♯':6,'D♭':1,'A♭':-4,'E♭':3,'B♭':-2,F:5}
const pick=a=>a[Math.floor(Math.random()*a.length)]
function shuffle(a){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
const defaults={reference:'完整音阶',key:'C',notation:'音名',size:2,duplicate:true,register:'中音',root:'固定',shape:'柱式',bars:4,layer:'完整伴奏',tempo:84,repeat:1,hold:.75,gap:.6,pause:.48,arp:.23,room:0,balance:45,auto:false,correct:false,wait:1.5,loop:false,pairSet:0}
const opt=k=>prefs[k]??defaults[k],savePrefs=()=>write('gym-settings',prefs)
const isSeq=()=>['note','sequence'].includes(exercise()),creative=()=>['relay','lab','arrange'].includes(exercise()),routeMode=()=>['progression','bass'].includes(exercise())
const pairs=[[1,2],[3,4],[5,7],[8,9],[10,11]]
function pool(){
 if(isSeq())return prefs.noteRange||allNotes
 if(exercise()==='compare')return pairs[opt('pairSet')]
 if(exercise()==='chord')return prefs.qualityRange||[0,1]
 return prefs.intervalRange||stepDefault
}
let q,follow,serial=0,previous=[],answers=[],library=read('gym-library',[]),revisiting=false
function cancelFollow(){clearTimeout(follow);follow=null}
function clearEarLight(){for(const b of $('pitches').children)b.classList.remove('guide')}
function spelled(root,n,steps){
 const pos=names.indexOf(root[0])+steps,i=(pos+70)%7
 const oct=Math.round((n-notes[i])/12),a=n-notes[i]-oct*12
 return names[i]+(a<0?'♭'.repeat(-a):'♯'.repeat(a))+(oct+4)
}
function degreeName(i,fmt=opt('notation')){
 if(fmt==='唱名')return degrees[i]
 if(fmt==='简谱')return i===7?'1̇':String(i+1)
 return spelled(q.key,q.tonic+scale[i],i)
}
function triad(i,minor=false){
 const a=minor?[0,2,3,5,7,8,10]:notes
 return [i,i+2,i+4].map(j=>a[j%7]+12*Math.floor(j/7))
}
function makeQuestion(){
 const type=exercise(),key=opt('key'),tonic=keysMajor[key]+(isSeq()?{'低音':-12,'中音':0,'高音':12}[opt('register')]:0)
 const item={id:Date.now(),type,key,tonic,serial:serial++,opts:{...defaults,...prefs,exercise:type,mode4:level.selectedIndex},range:pool(),base:0}
 if(isSeq()){
  const n=isNote()?1:Number(opt('size'))
  item.solution=opt('duplicate')?Array.from({length:n},()=>pick(pool())):shuffle(pool()).slice(0,n)
 }else if(routeMode()){
  const n=Number(opt('bars'))
  if(type==='progression'){
   item.range=shuffle([...new Set(routes.map(r=>n===8?r+pick(routes):r.slice(0,n)))]).slice(0,4)
   item.solution=[pick(item.range)];item.route=item.solution[0]
  }else{
   item.route=(pick(['1561','1564','1645','4516','6415'])+pick(routes)).slice(0,n)
   item.solution=[...item.route].map((d,j)=>(Number(d)-1+(j?pick([0,2,4]):0))%7)
   if(item.route.startsWith('1561'))item.solution.splice(0,4,0,6,5,4)
   item.range=allNotes.slice(0,7)
  }
 }else if(type==='chord'){
  item.base=tonic-12+(opt('root')==='随机'?Math.floor(Math.random()*12):0)
  item.solution=[pick(pool())]
  item.broken=opt('shape')==='分解'||(opt('shape')==='交替'&&item.serial%2===1)
 }else{
  item.dist=pick(pool());item.sign=type==='direction'?pick([-1,1]):1
  item.base=type==='find'||type==='compare'?0:pick(notes)
  item.solution=[type==='direction'?item.sign:item.dist]
  if(type==='direction')item.range=[1,-1]
  if(type==='find')item.range=[0,...allSteps]
 }
 return item
}
const letters=[0,1,1,2,2,3,3,4,5,5,6,6,7]
function labelFor(v){
 const t=q.type
 if(t==='chord')return qualityNames[v]
 if(t==='progression')return [...v].join(' · ')
 if(t==='direction')return v===1?'上行':'下行'
 if(t==='find')return spelled('C',v,letters[v])
 if(isSeq()||t==='bass')return degreeName(v)
 return distances[v]
}
function explanation(){
 if(isNote())return degreeName(0,'音名')+' → '+degreeName(q.solution[0],'音名')+' · '+intervals[q.solution[0]]
 if(q.type==='chord')return qualities[qualityNames[q.solution[0]]].map(n=>noteName(n+q.base)).join(' · ')
 if(q.dist)return noteName(q.base)+' → '+spelled(noteName(q.base),q.base+q.sign*q.dist,q.sign*letters[q.dist])+' · '+distances[q.dist]+' · '+q.dist+' 半音'
 return q.solution.map(labelFor).join(' → ')
}
function earDuration(){return q&&q.type===exercise()&&!creative()?timeline('full').time:0}
function timeline(kind){
 const events=[],t=q.type,gap=Number(opt('gap')),hold=Number(opt('hold')),arp=Number(opt('arp'))
 let time=0
 function add(n,at=time,len=hold,g=.26,caption='',highlight=null,voiceId){
  events.push({n,at,len,g,caption,highlight,voiceId})
 }
 function line(list,caption=''){
  list.forEach((n,i)=>{add(n,time,Math.min(hold,i===list.length-1?hold:gap),.26,i===0?caption:'');time+=i===list.length-1?hold:gap})
 }
 function chord(list,broken,caption){
  list.forEach((n,j)=>add(n,time+(broken?j*arp:0),hold,.45/Math.sqrt(list.length),j===0?caption:''))
  time+=hold+(broken?(list.length-1)*arp:0)
 }
 function reference(){
  const ref=kind==='ref'?'完整音阶':opt('reference')
  if(ref==='手动'||ref==='仅首次'&&q.serial>0||ref==='每五题'&&q.serial%5!==0)return
  if(ref==='主音'){add(q.tonic,time,hold,.26,'主音');time+=hold}
  else if(ref==='主和弦')chord([0,4,7].map(n=>q.tonic+n),false,'主和弦')
  else scale.forEach((v,i)=>{add(v+q.tonic,time,Math.min(earStep(),hold),.26,degreeName(i),i);time+=earStep()})
  time+=Number(opt('pause'))
 }
 function passage(pattern,caption,lowOnly){
  const beat=60/Number(opt('tempo')),bar=beat*2,layer=opt('layer'),bal=opt('balance')/100
  ;[...pattern].forEach((d,j)=>{
   const i=Number(d)-1,low=t==='bass'?q.solution[j]:i
   if(t==='bass'||layer!=='仅和弦'||lowOnly)add(q.tonic+scale[low]-24,time,bar*.94,.12+.32*bal,j?'':caption,null,'bass-electric')
   if(!lowOnly&&layer!=='仅贝斯'){
    triad(i).forEach((v,k)=>add(q.tonic+v-12,time,bar*.95,.24*(1-bal*.7),!j&&!k?caption:''))
    if(layer==='完整伴奏')add(q.tonic+triad(i)[1]-12,time+beat,beat*.85,.13)
   }
   time+=bar
  })
 }
 function phrase(seq,caption,compare=false){
  if(isSeq()||t==='bass'&&compare)line(seq.map(i=>q.tonic+scale[i]-(t==='bass'?24:0)),caption)
  else if(routeMode())passage(t==='bass'?q.route:seq[0],caption,kind==='single'&&t==='bass')
  else if(t==='chord')chord(qualities[qualityNames[seq[0]]].map(n=>q.base+n),compare||q.broken,caption)
  else if(t==='find'&&!compare)line([0],caption)
  else{
   const end=q.base+(t==='direction'?seq[0]*q.dist:seq[0])
   if(t==='harmony'&&!compare)chord([q.base,end],false,caption)
   else line([q.base,end],caption)
  }
 }
 if(kind==='pair'){
  if(isSeq()){add(q.tonic,time,hold,.25,'主音');time+=hold+.2}
  if(!choice){phrase(answers,'你的选择',true);time+=.45}
  phrase(q.solution,'正确答案',true)
 }else{
  if(isSeq()&&(kind==='full'||kind==='ref'))reference()
  if(kind!=='ref')for(let i=0;i<(kind==='full'?Number(opt('repeat')):1);i++){
   if(i)time+=.6
   phrase(q.solution,'仔细听…')
  }
 }
 return {events,time:time+.08}
}
async function earPlay(kind='full',after){
 cancelFollow()
 if(busy){stop();return}
 if(creative())return creativePlay()
 const token=++version
 busy=true;update();earUpdate()
 const {events,time}=timeline(kind)
 try{await Promise.all([warm(),ctx.resume(),...events.map(e=>loadBank(e.voiceId))])}
 catch{if(token===version){stop();$('earStatus').textContent='声音未启动，请再试一次'}return}
 if(token!==version)return
 const start=ctx.currentTime+.06
 runWave(time)
 events.forEach(e=>{
  instrument(e.n,start+e.at,e.len,e.g,e.voiceId)
  if(e.caption)later(()=>{
   clearEarLight();$('earStatus').textContent=e.caption
   if(e.highlight!==null)$('pitches').querySelector('[data-value="'+e.highlight+'"]')?.classList.add('guide')
  },e.at+.06)
 })
 later(()=>{
  if(kind==='full'||kind==='single')heard=true
  busy=false;clearEarLight();cancelAnimationFrame(anim);progress(1);update();earUpdate()
  if(kind==='full'&&routeMode()&&opt('loop')&&choice===null&&!answers.length)follow=setTimeout(()=>earPlay(),1100)
  else after?.()
 },time)
}
function newEar(saved){
 cancelFollow();heard=false;choice=null;answers=[]
 $('workspace').replaceChildren();$('pitches').replaceChildren()
 const t=exercise(),info=catalog[t]
 $('focus').hidden=creative()
 if(creative())document.body.classList.remove('focus')
 $('title').textContent=info[0];$('task').textContent=info[1];$('hint').textContent=info[2]
 $('tag').textContent=creative()?'CREATE  /  STUDIO':'EAR  /  TRAINING'
 document.body.classList.toggle('creative',creative())
 $('rangeOpen').hidden=creative()||routeMode()
 $('shortcuts').hidden=creative()
 $('earControls').hidden=creative();$('earStats').hidden=!isNote()
 $('pitches').className=''
 level.hidden=!isSeq()
 if(creative()){q=null;createView();return}
 q=saved||makeQuestion();revisiting=!!saved
 $('rangeOpen').textContent='范围 '+pool().length+' ▾'
 if(isSeq()){
  $('tag').textContent=q.key+' MAJOR  /  '+opt('reference')
  $('hint').textContent=q.key+' 大调 · '+opt('reference')+' · 选出'+(isNote()?'最后一个音':q.solution.length+' 个音')
 }
 if(t==='find')$('task').textContent='C4 上方的'+distances[q.dist]
 if(routeMode())$('hint').textContent=q.key+' 大调 · '+opt('layer')+' · '+q.route.length+' 个和弦'
 const grid=$('pitches')
 grid.className=t==='find'?'keyboard':t==='progression'?'intervals two route':q.range.length===2?'two':q.range.length===3?'three':isSeq()||t==='bass'?'':'intervals'
 let white=0
 for(const n of q.range){
  const b=button(labelFor(n),()=>respond(n),grid)
  b.dataset.value=n
  if(isSeq()||t==='bass')el('small',opt('notation')==='音名'?degrees[n]:degreeName(n,'音名'),b)
  if(t==='find'){
   if(scale.includes(n))white++
   else{b.className='sharp';b.style.left=white*12.5+'%'}
  }
 }
 $('ref').hidden=!isSeq();$('free').hidden=routeMode()
 $('previous').disabled=!previous.length
 update();earUpdate()
}
function respond(n){
 if(!heard||choice!==null)return
 if(busy){if(routeMode()&&opt('loop'))stop();else return}
 cancelFollow();answers.push(n)
 if(q.type==='find'){unlock();tone(n)}
 if(answers.length<q.solution.length){earUpdate();return}
 choice=String(answers)===String(q.solution)
 if(!revisiting){
  if(choice)score(1)
  if(isNote()){const r=earDay();r.total++;if(choice)r.hits++;write('gym-ear-'+day(),r)}
 }
 for(const b of $('pitches').children){
  if(q.solution.map(String).includes(b.dataset.value))b.classList.add('right')
  else if(answers.map(String).includes(b.dataset.value))b.classList.add('miss')
 }
 earUpdate()
 const next=()=>{if(opt('auto'))follow=setTimeout(nextQuestion,Number(opt('wait'))*1000)}
 if(!choice&&opt('correct'))follow=setTimeout(()=>earPlay('pair',next),450)
 else next()
}
function earUpdate(){
 if(!q||q.type!==exercise()||creative())return
 $('advance').textContent=busy?'停止':choice!==null?'下一题 →':heard?'重听整题':'▶  开始'
 $('advance').classList.toggle('stopping',busy)
 $('single').hidden=!heard||(!isSeq()&&choice===null&&q.type!=='bass')
 $('single').textContent=q.type==='bass'?'仅听低音':isSeq()?'仅听题目':'重听'
 $('single').disabled=busy
 $('pair').hidden=choice===null;$('pair').disabled=busy
 $('star').textContent=library.some(i=>i.id===q.id)?'★ 已收藏':'☆ 收藏'
 $('earStats').textContent='今日单音 · '+earSummary()
 for(const b of $('pitches').children)b.setAttribute('aria-disabled',String(!heard||(busy&&!(routeMode()&&opt('loop')))||choice!==null))
 if(busy)return
 const inputLine=answers.map(labelFor).join(' → ')
 $('earStatus').textContent=choice===null?(heard?(inputLine?inputLine+'　'+answers.length+'/'+q.solution.length:'请选择答案'):'听完再点选答案'):
 (choice?'✓ 答对了':'你选了 '+inputLine+'，答案是 '+q.solution.map(labelFor).join(' → '))+'\n'+explanation()
}
function nextQuestion(){
 stop();previous.push(q);if(previous.length>40)previous.shift()
 newEar();earPlay()
}
$('advance').onclick=()=>{if(busy)stop();else if(choice!==null)nextQuestion();else earPlay()}
$('single').onclick=()=>earPlay('single')
$('ref').onclick=()=>earPlay('ref')
$('pair').onclick=()=>earPlay('pair')
$('previous').onclick=()=>{const old=previous.pop();if(old)recall(old)}
$('star').onclick=()=>{
 cancelFollow()
 library=library.some(i=>i.id===q.id)?library.filter(i=>i.id!==q.id):[q,...library]
 write('gym-library',library);earUpdate()
}
function recall(item){
 stop();prefs={...defaults,...prefs,...item.opts,exercise:item.type};savePrefs()
 level.selectedIndex=prefs.mode4??0
 syncSound();newEar(item);earPlay()
}
function guide(){
 return catalog[exercise()][2]+' 在「练习选项」调整参数。「上一题」和收藏题仅供复习，不重复计分。切换模式会结束当前播放。'
}
function el(tag,text,parent){
 const e=document.createElement(tag);e.textContent=text;parent?.append(e);return e
}
function button(text,fn,parent){const b=el('button',text,parent);b.onclick=fn;return b}
function drawer(title){
 stop();endTake()
 $('drawerTitle').textContent=title
 $('contents').replaceChildren()
 if(!$('drawer').open)$('drawer').showModal()
 $('drawer').scrollTop=0
 return $('contents')
}
function group(title,parent){
 if(title)el('h3',title,parent)
 const grid=el('div','',parent);grid.className='tiles';return grid
}
$('library').onclick=()=>{
 const out=drawer('练习目录')
 for(const [title,types] of [['音高与记忆',['note','sequence']],['音程',['melody','direction','harmony','find','compare']],['和声',['chord','progression','bass']],['创作',['relay','lab','arrange']]]){
  const g=group(title,out)
  for(const t of types)button(catalog[t][0],()=>selectMode(t),g).classList.toggle('selected',exercise()===t)
 }
 const g=group('我的练习',out)
 button('训练预设',presetView,g);button('收藏题目 · '+library.length,()=>{
  const wrap=drawer('收藏题目')
  if(!library.length)el('p','在练习中点「收藏」，就能在这里重听。',wrap)
  library.forEach((item,j)=>button((j+1)+'  '+catalog[item.type][0]+' · '+item.key+' 大调',()=>{
   $('drawer').close();previous=[];recall(item)
  },wrap))
 },g)
}
function field(parent,key,title,list,obj=prefs,callback=savePrefs){
 const l=el('label',title,parent),check=typeof list==='boolean'
 const input=el(check?'input':'select','',l)
 input.dataset.option=key
 if(check){input.type='checkbox';input.checked=obj[key]??defaults[key]}
 else{
  list.forEach(x=>{const [name,value]=Array.isArray(x)?x:[x,x];input.add(new Option(name,value))})
  input.value=obj[key]??defaults[key]??input.options[0].value
 }
 input.onchange=()=>{
  obj[key]=check?input.checked:typeof (obj[key]??defaults[key])==='number'?Number(input.value):input.value
  callback()
 }
 return input
}
function validSequence(obj){
 return obj.exercise!=='sequence'||obj.duplicate!==false||Number(obj.size||2)<=(obj.noteRange||allNotes).length
}
function selectMode(t){
 stop();serial=0;previous=[];prefs.exercise=t
 if(!validSequence(prefs))prefs.size=2
 if(t==='bass'&&prefs.layer==='仅和弦')prefs.layer='完整伴奏'
 savePrefs();$('drawer').close();fresh();window.scrollTo(0,0)
}
function optionsView(){
 const out=drawer('练习选项'),draft={...prefs,mode4:level.selectedIndex,exercise:exercise()},t=exercise()
 const option=(k,title,list)=>field(out,k,title,list,draft,()=>{})
 if(isSeq())option('mode4','音阶速度',[['标准',0],['慢速',1],['快速',2]])
 if(isSeq()||routeMode()||t==='chord')option('key','大调',Object.keys(keysMajor))
 if(isSeq()||t==='bass')option('notation','显示',['音名','唱名','简谱'])
 if(isSeq()){
  option('reference','参考音',['完整音阶','仅首次','主音','主和弦','每五题','手动'])
  option('register','音区',['低音','中音','高音'])
 }
 if(t==='sequence'){option('size','题目音数',[2,3,4]);option('duplicate','允许重复音',true)}
 if(t==='chord'){option('root','根音',['固定','随机']);option('shape','发声方式',['柱式','分解','交替'])}
 if(routeMode()){
  option('bars','和弦数量',[2,4,8]);option('tempo','速度 BPM',[48,60,72,84,96,112,128])
  option('layer','声部',t==='bass'?['仅贝斯','完整伴奏']:['仅贝斯','仅和弦','完整伴奏'])
  option('loop','循环重听',true)
 }
 if(!creative()){
  option('repeat','每题播放次数',[1,2,3])
  option('correct','答错自动对照',true);option('auto','自动下一题',true)
  option('wait','下一题间隔（秒）',[1,1.5,2,3,5])
  const warning=el('p','',out)
  button('应用选项',()=>{
   if(!validSequence(draft)){warning.textContent='不允许重复时，请扩大音符范围或减少音数。';return}
   Object.assign(prefs,draft);level.selectedIndex=Number(prefs.mode4??0);savePrefs();$('drawer').close();serial=0;fresh()
  },out).className='apply'
 }
 button('声音与音量',()=>{$('drawer').close();sheet(true)},out)
 button('训练预设',presetView,out)
}
$('configure').onclick=optionsView
$('rangeOpen').onclick=()=>{
 const out=drawer('训练范围'),t=exercise()
 if(t==='compare'){
  for(const [i,a] of pairs.entries())button(a.map(n=>distances[n]).join(' / '),()=>{
   prefs.pairSet=i;savePrefs();$('drawer').close();fresh()
  },out).classList.toggle('selected',i===opt('pairSet'))
  return
 }
 const key=isSeq()?'noteRange':t==='chord'?'qualityRange':'intervalRange'
 const all=isSeq()?allNotes:t==='chord'?qualityNames.map((_,i)=>i):allSteps
 const sets=isSeq()?{三音:[0,2,4],五声:[0,1,2,4,5],相邻音:[2,3,4],半音组:[2,3,6,7]}:t==='chord'?{大小三:[0,1],三和弦:[0,1,2,3],挂留:[4,5],七和弦:[6,7,8,9,10],扩展:[11,12,13,14,15]}:{常用:stepDefault,三五度:[3,4,7]}
 let draft=[...pool()]
 const setsGrid=group('',out),grid=group('自由选择',out)
 grid.classList.add('thirds');setsGrid.classList.add('thirds')
 const apply=button('',()=>{
  prefs[key]=draft;savePrefs();$('drawer').close();serial=0;fresh()
 },out);apply.className='apply'
 function render(){
  grid.replaceChildren()
  for(const n of all){
   const b=button(isSeq()?degreeName(n,'音名')+' '+degrees[n]:t==='chord'?qualityNames[n]:distances[n],()=>{
    draft=draft.includes(n)?draft.filter(x=>x!==n):[...draft,n].sort((a,b)=>a-b);render()
   },grid);b.setAttribute('aria-pressed',String(draft.includes(n)))
  }
  const min=t==='sequence'&&!opt('duplicate')?Number(opt('size')):2
  apply.disabled=draft.length<min;apply.textContent=apply.disabled?'至少选择 '+min+' 项':'应用 · '+draft.length+' 项'
 }
 for(const [title,arr] of Object.entries({...sets,全部:all,清空:[]}))button(title,()=>{draft=[...arr];render()},setsGrid)
 render()
}
$('free').onclick=()=>{
 const out=drawer('自由试听'),g=group('点选试听，随时切换',out)
 for(const i of (q.type==='direction'||q.type==='find'?pool():q.range)){
  const text=isSeq()||q.type==='chord'?labelFor(i):distances[i]
  button(text,async()=>{
   stop();const token=version;await warm();if(token!==version)return
   const start=ctx.currentTime+.03
   if(isSeq())tone(q.tonic+scale[i],start,opt('hold'))
   else if(q.type==='chord')qualities[qualityNames[i]].forEach((n,j)=>tone(q.base+n,start+(q.broken?j*opt('arp'):0),opt('hold'),.19))
   else{tone(q.base,start,opt('hold'));tone(q.base+i,start+(q.type==='harmony'?0:opt('gap')),opt('hold'))}
  },g)
 }
 button('返回练习',()=>{stop();$('drawer').close()},out).className='apply'
}
