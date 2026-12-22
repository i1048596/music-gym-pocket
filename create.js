'use strict'
const arrangements=['1564','6451','1645','4536']
const instruments=[['C5 三角钢琴','grand'],['C5 暖音钢琴','velvet'],['明亮电钢琴','ep2'],['尼龙弦吉他','nylon'],['钢琴','piano'],['木吉他','guitar-acoustic'],['电钢琴','electric'],['小提琴','violin'],['长笛','flute'],['贝斯','bass-electric'],['纯正弦','纯净正弦']]
const backing={Cmaj7:[0,4,7,11],Am7:[-3,0,4,7],Fmaj7:[-7,-3,0,4],Dm7:[-10,-7,-3,0],G7:[-5,-1,2,5],Em7:[-8,-5,-1,2],Bm7b5:[-1,2,5,9]}
const roots={Cmaj7:0,Am7:9,Fmaj7:5,Dm7:2,G7:7,Em7:4,Bm7b5:11}
const relations=['根音','小二度 / ♭9','大二度 / 9','小三度','大三度','纯四度 / 11','增四度 / ♯11','纯五度','小六度 / ♭13','大六度 / 13','小七度','大七度']
const seeds=[[0,1,2,4,5,4,2,1],[2,4,5,4,2,1,0,1],[4,2,3,4,5,6,7,4]]
const craft={tempo:84,pattern:'1564',style:'流动分解',bass:'根音',lead:'grand',oct:0,tonality:'大调',pad:'Cmaj7',mel:0,explain:false,task:'自然结束'}
Object.assign(craft,read('gym-craft',{}))
let seed=0,recordTime=null,recordEnd,reply=[],session=read('gym-replies',[])
function saveCraft(){write('gym-craft',craft)}
function endTake(){
 clearTimeout(recordEnd)
 if(recordTime!==null){
  recordTime=null
  if($('relayRecord')){
   $('relayRecord').textContent='录下接句'
   $('earStatus').textContent=reply.length?'已录 '+reply.length+' 个音，点「合起来听」比较。':'还没有弹奏'
  }
 }
}
function createView(){
 endTake()
 const w=$('workspace'),t=exercise()
 const g=group('',w)
 const btn=button(t==='relay'?'听前半句':t==='lab'?'循环试听':'播放编曲',()=>creativePlay(),g)
 btn.id='studioStart'
 button('停止',()=>{stop();endTake()},g)
 const set=(k,title,list,fn=()=>{})=>field(w,k,title,list,craft,()=>{saveCraft();fn()})
 const keyboard=(cb)=>{
  const row=el('div','',w);row.className='craftKeys'
  scale.forEach((n,i)=>{
   const b=button(names[i%7]+(i===7?'⁵':''),()=>{},row)
   b.onpointerdown=e=>{if(e.button===0)cb(i)}
   b.onclick=e=>{if(!e.detail)cb(i)}
  })
  return row
 }
 if(t==='relay'){
  set('task','接句目标',['自然结束','留下期待','固定节奏换旋律','固定旋律换节奏'])
  el('p','前半句 · '+seeds[seed].map(i=>degrees[i]).join(' '),w)
  const row=group('',w)
  button('换个开头',()=>{stop();seed=(seed+1)%seeds.length;reply=[];newEar()},row)
  button('录下接句',()=>{
   if(recordTime!==null){endTake();return}
   stop();unlock();reply=[];recordTime=performance.now()
   $('relayRecord').textContent='结束录制'
   $('earStatus').textContent='正在记录琴键 · 最长 30 秒'
   recordEnd=setTimeout(endTake,30000)
  },row).id='relayRecord'
  keyboard(i=>{
   unlock();tone(scale[i],ctx.currentTime,.7)
   if(recordTime!==null){
    reply.push([i,performance.now()-recordTime])
    if(reply.length>=180)endTake()
   }
  })
  const controls=group('',w)
  button('合起来听',()=>creativePlay('answer'),controls)
  button('保存这个版本',()=>{
   endTake()
   if(!reply.length){$('earStatus').textContent='请先录下你的接句';return}
   const newer=[{seed,reply,date:Date.now(),tempo:craft.tempo},...session]
   if(write('gym-replies',newer)){session=newer;showReplies();$('earStatus').textContent='已保存，可以对比不同版本。'}
  },controls)
  const history=el('div','',w)
  function showReplies(){
   history.replaceChildren()
   session.forEach((item,i)=>{
    const line=el('div','',history);line.className='clip'
    el('span','开头 '+(item.seed+1)+' · '+item.reply.length+' 音',line)
    button('回听',()=>creativePlay('answer',item),line)
    button('删除',()=>{if(confirm('删除这个接句版本？')){session.splice(i,1);write('gym-replies',session);showReplies()}},line)
   })
  }
  showReplies()
 }else if(t==='lab'){
  const pads=group('背景和弦',w);pads.classList.add('thirds')
  for(const name of Object.keys(backing))button(name,()=>{craft.pad=name;change()},pads)
  el('h3','旋律音',w)
  const row=keyboard(i=>{craft.mel=i;change()})
  set('explain','显示音符关系',true,refresh)
  function refresh(){
   Array.from(pads.children).forEach(b=>b.classList.toggle('selected',b.textContent===craft.pad))
   Array.from(row.children).forEach((b,i)=>b.classList.toggle('selected',i===craft.mel))
   const diff=(scale[craft.mel]-roots[craft.pad]+12)%12
   $('earStatus').textContent=craft.pad+'  +  '+noteName(scale[craft.mel])+(craft.explain?' · '+(craft.pad==='Bm7b5'&&diff===6?'减五度':relations[diff]):'')
  }
  function change(){saveCraft();refresh();creativePlay()}
  refresh()
 }else{
  el('p','固定旋律 · 1  3  5  6 ｜ 5  3  2  1',w)
  set('pattern','和弦进行',arrangements)
  set('tonality','调式',['大调','自然小调'])
  set('lead','主奏乐器',instruments,()=>{if(ctx)loadBank(craft.lead)})
  set('style','节奏型',['流动分解','柱式长音','切分律动'])
  set('bass','低音走向',['根音','根音与五度','级进连接','关闭'])
  set('oct','主奏八度',[['低八度',-12],['原位',0],['高八度',12]])
 }
 if(t!=='lab')set('tempo','速度 BPM',[56,68,76,84,96,108,120,132])
 if(t!=='lab')$('earStatus').textContent=t==='relay'?'先听一句，再按「录下接句」。':'更改参数后，下一轮会使用新编曲。'
 update()
}
async function creativePlay(kind='start',item){
 endTake();stop()
 const type=exercise(),token=++version
 if(type==='relay'&&kind==='answer'&&!item&&!reply.length){$('earStatus').textContent='请先录下你的接句';return}
 busy=true;update()
 try{await Promise.all([warm(),ctx.resume(),loadBank('electric'),loadBank('bass-electric'),loadBank(craft.lead)])}
 catch{if(token===version)stop();return}
 if(token!==version)return
 if(type==='relay'){
  const step=30/(item?.tempo||craft.tempo),start=ctx.currentTime+.06
  seeds[item?.seed??seed].forEach((n,i)=>tone(scale[n],start+i*step,step*1.5))
  let duration=8*step
  if(kind==='answer'){
   const a=item?.reply||reply
   for(const [n,t] of a)tone(scale[n],start+duration+(t-a[0][1])/1000,.7)
   duration+=(a.at(-1)[1]-a[0][1])/1000+.7
  }
  runWave(duration);later(stop,duration+.1);return
 }
 let start=ctx.currentTime+.05
 function loop(){
  if(token!==version)return
  start=Math.max(start,ctx.currentTime+.02)
  if(type==='lab'){
   backing[craft.pad].forEach(n=>instrument(n-12,start,2.45,.17,'electric'))
   tone(scale[craft.mel],start+.24,1.9,.31)
   start+=2.15
  }else{
   const beat=60/craft.tempo,minor=craft.tonality==='自然小调',s=minor?[0,2,3,5,7,8,10]:notes
   ;[...craft.pattern].forEach((v,j)=>{
    const i=Number(v)-1,ch=triad(i,minor),at=start+j*4*beat
    const bass=ch[0]-24,next=s[Number(craft.pattern[(j+1)%4])-1]-24
    const low=(n,step)=>instrument(n,at+step*beat,beat*1.95,.19,'bass-electric')
    if(craft.bass!=='关闭'){
     low(bass,0)
     low(craft.bass==='根音与五度'?ch[2]-24:craft.bass==='级进连接'?next+Math.sign(bass-next):bass,2)
    }
    if(craft.style==='流动分解')for(let k=0;k<8;k++)instrument(ch[[0,1,2,1][k%4]]-12,at+beat*k/2,beat,.135,'electric')
    else for(const step of craft.style==='切分律动'?[0,1.5,2.5]:[0,2])ch.forEach(n=>instrument(n-12,at+beat*step,beat*(craft.style==='切分律动'?.75:2),.115,'electric'))
    for(let k=0;k<2;k++)instrument(s[[0,2,4,5,4,2,1,0][j*2+k]]+craft.oct,at+2*k*beat,beat*1.8,.27,craft.lead)
    later(()=>$('earStatus').textContent='当前和弦 · '+ch.map(n=>noteName(n-12)).join('  '),at-ctx.currentTime)
   })
   start+=16*beat
  }
  later(loop,start-ctx.currentTime-.12)
 }
 loop()
}
