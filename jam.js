'use strict'
// Written in C major / A minor. The keyboard and the backing share the transposition.
const jamBook=[
 ['流行','原来的夜晚','Am7 Fmaj7 Cmaj7 G',72,0],
 ['流行','公路晴天','C G Am F',104,2],
 ['流行','并肩走','C Am F G',92,1],
 ['流行','逆光','F G Em Am',88,0],
 ['流行','八小节副歌','C G Am Em F C Dm G',100,1],
 ['抒情','写给明天','F G Em Am Dm G C Cmaj7',72,1],
 ['抒情','靠窗的座位','C Em Am G F Em Dm G',68,1],
 ['抒情','晚风','Cadd9 Gsus4 Am7 Fmaj7',76,0],
 ['抒情','迟到的信','Fmaj7 C Dm7 Am7',64,1],
 ['抒情','落日余温','C C7 F Fm',70,0],
 ['R&B','蓝色霓虹','Dm9 G13 Cmaj9 Am7',78,2],
 ['R&B','半杯冰','Fmaj9 Em7 Dm9 G7',82,2],
 ['R&B','旧唱片','Am9 Dm9 G13 Cmaj9',76,3],
 ['R&B','深夜电台','Fmaj7 E7 Am9 Gm7 C7 Fmaj7 Dm7 G7',74,2],
 ['R&B','慢半拍','Dm7 Em7 Fmaj7 Em7',86,2],
 ['爵士','二五一','Dm7 G7 Cmaj7 Cmaj7',96,3],
 ['爵士','回转','Cmaj7 A7 Dm7 G7',108,3],
 ['爵士','小调归途','Bm7b5 E7 Am7 Am7',84,3],
 ['爵士','五度循环','Cmaj7 Fmaj7 Bm7b5 Em7 Am7 Dm7 G7 Cmaj7',92,1],
 ['爵士','雨中漫步','Em7 A7 Dm7 G7 Cmaj7 Fmaj7 Dm7 G7',112,3],
 ['小调','远行','Am G F E7',84,1],
 ['小调','潮汐','Am Em F G',80,0],
 ['小调','无人街道','Am Dm Em Am',72,1],
 ['小调','追光','Am F G Em',110,2],
 ['小调','暗涌','Am G Dm E7',92,2],
 ['氛围','静水','Cmaj7 Fmaj7',60,0],
 ['氛围','呼吸','Am7 Dm7',66,1],
 ['氛围','午后','Fmaj9 Cmaj9',64,0],
 ['氛围','悬浮','Csus2 Gsus4 Fadd9 Gsus4',70,1],
 ['氛围','极光','Cmaj7 Em7 Fmaj7 Dm7',68,0]
]
const jamPatterns=['舒展柱式','流动分解','切分律动','摇摆伴奏']
const jamTypes={'':[0,4,7],m:[0,3,7],maj7:[0,4,7,11],m7:[0,3,7,10],7:[0,4,7,10],sus2:[0,2,7],sus4:[0,5,7],add9:[0,4,7,14],maj9:[0,4,7,11,14],m9:[0,3,7,10,14],13:[0,4,7,10,16,21],m7b5:[0,3,6,10]}
const jamRoots=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B']
const jamPrefs=()=>prefs.jam??={index:0,key:'C',bpm:[72,88,104][prefs.mode2]||72,pattern:0,beats:4,mix:55,voice:'electric',saved:[]}
function savedJam(p){
 return p.custom?(p.own||[]).some(x=>x.custom.join(' ')===p.custom.join(' ')&&x.key===p.key&&x.bpm===p.bpm&&x.pattern===p.pattern&&x.beats===p.beats&&x.voice===p.voice&&x.mix===p.mix):p.saved.includes(p.index)
}
function jamList(){const p=jamPrefs();return p.custom||jamBook[p.index][2].split(' ')}
function jamOffset(){return keysMajor[jamPrefs().key]}
function parseChord(code,key=jamPrefs().key){
 const [,root,suffix]=code.match(/^([A-G]♭?)(.*)$/)
 const pitch=(jamRoots.indexOf(root)+keysMajor[key]+12)%12
 const label=names.includes(root)?spelled(key,pitch,names.indexOf(root)).replace(/\d+$/,''):jamRoots[pitch]
 const rootNote=pitch>6?pitch-12:pitch
 const tones=jamTypes[suffix].map(n=>{let v=rootNote+n;while(v>8)v-=12;while(v< -7)v+=12;return v}).sort((a,b)=>a-b)
 return {label:label+suffix,bass:pitch-24,tones}
}
function jamKey(i){return scale[i]+jamOffset()}
function jamNote(i){return spelled(jamPrefs().key,jamKey(i),i).replace(/\d+$/,'')}
function jamLabels(){
 const p=jamPrefs()
 $('tag').textContent='JAM  /  '+p.key+' 大调 · '+jamNote(5)+' 小调'
 $('title').textContent=p.custom?'自选进行':jamBook[p.index][1]
 $('task').textContent='和弦进行'
 $('hint').textContent=jamPatterns[p.pattern]+' · 每个和弦 '+p.beats+' 拍 · 点和弦可替换'
 $('jamLibrary').textContent='选进行 · '+jamBook.length
 $('jamFavorite').textContent=savedJam(p)?'★':'☆'
 $('jamFavorite').setAttribute('aria-pressed',String(savedJam(p)))
 level.replaceChildren()
 for(let n=50;n<=160;n++)level.add(new Option(n+' BPM',n))
 level.value=p.bpm
}
function jamSlots(){
 const row=$('slots');row.replaceChildren()
 row.style.setProperty('--cols',Math.min(4,jamList().length))
 jamList().forEach((code,i)=>{
  const b=button(parseChord(code).label,()=>editChord(i),row);b.className='slot chord'
 })
}
let resumeJam=false
function openJam(title){
 resumeJam=busy
 finishRecording()
 return drawer(title)
}
function applyJam(changes){
 Object.assign(jamPrefs(),changes);savePrefs()
 const resume=resumeJam;resumeJam=false
 $('drawer').close();fresh()
 if(resume)listen()
}
function jamLibraryView(){
 const p=jamPrefs(),out=openJam('选择和弦进行')
 const bar=el('div','',out);bar.className='jamFilter'
 const rows=el('div','',out)
 function render(filter){
  rows.replaceChildren()
  for(const b of bar.children)b.classList.toggle('selected',b.textContent===filter)
  if(filter==='收藏')for(const [i,entry] of (p.own||[]).entries()){
   const b=button('',()=>applyJam(entry),rows);b.className='jamRow'
   const head=el('div','',b)
   el('b','★ 自编进行 '+(i+1),head)
   el('small',entry.key+' · '+entry.bpm+' BPM',head)
   el('span',entry.custom.map(c=>parseChord(c,entry.key).label).join(' · '),b)
  }
  jamBook.forEach(([genre,name,pattern,bpm,style],index)=>{
   if(filter==='收藏'?!p.saved.includes(index):filter!=='全部'&&genre!==filter)return
   const b=button('',()=>applyJam({index,custom:null,bpm,pattern:style,beats:4}),rows)
   b.className='jamRow'+(!p.custom&&p.index===index?' current':'')
   const head=el('div','',b)
   el('b',(p.saved.includes(index)?'★ ':'')+name,head)
   el('small',genre+' · '+bpm+' BPM',head)
   el('span',pattern.split(' ').map(c=>parseChord(c).label).join('  ·  '),b)
  })
  if(!rows.children.length)el('p','选好喜欢的进行，在即兴页点 ☆ 收藏。',rows)
  $('drawer').scrollTop=0
 }
 for(const f of ['全部',...new Set(jamBook.map(x=>x[0])),'收藏'])button(f,()=>render(f),bar)
 render('全部')
}
function jamSettings(){
 const out=openJam('伴奏设置'),draft={...jamPrefs()}
 function option(k,title,list){field(out,k,title,list,draft,()=>{})}
 option('key','整体移调',Object.keys(keysMajor).map((k,i)=>[k+' 大调 / '+spelled(k,keysMajor[k]+9,5).replace(/\d+$/,'')+' 小调',k]))
 option('pattern','伴奏节奏',jamPatterns.map((s,i)=>[s,i]))
 option('beats','每个和弦',[['2 拍',2],['4 拍',4],['8 拍',8]])
 option('voice','伴奏乐器',instruments)
 option('mix','伴奏音量',[20,35,55,75,95])
 el('p','速度可在封面调整。琴键和伴奏会一起移调。旋律单独录制，最长 30 秒。',out)
 button('应用设置',()=>applyJam(draft),out).className='apply'
}
function editChord(i){
 const out=openJam('修改第 '+(i+1)+' 个和弦')
 const list=jamList().slice(),[,root,suffix]=list[i].match(/^([A-G]♭?)(.*)$/)
 const draft={root,suffix}
 field(out,'root','根音',jamRoots.map(r=>[parseChord(r).label,r]),draft,()=>{})
 field(out,'suffix','和弦类型',Object.keys(jamTypes).map(k=>[k||'大三和弦',k]),draft,()=>{})
 const change=()=>draft.root+draft.suffix
 button('试听这个和弦',async()=>{
  stop();const token=version;unlock();await loadBank(jamPrefs().voice)
  if(token===version)jamHit(change(),ctx.currentTime+.03,1.1)
 },out)
 const controls=group('',out)
 button('删除',()=>{list.splice(i,1);applyJam({custom:list})},controls).disabled=list.length<=1
 button('插入到后面',()=>{list.splice(i+1,0,change());applyJam({custom:list})},controls).disabled=list.length>=8
 button('替换和弦',()=>{list[i]=change();applyJam({custom:list})},out).className='apply'
}
function jamHit(code,t,len,broken=false){
 const p=jamPrefs(),{tones,bass}=parseChord(code)
 const amp=p.mix/100
 instrument(bass,t,len*.95,.32*amp,p.voice)
 tones.forEach((n,i)=>instrument(n,t+i*(broken?.02:.007),len,.42*amp/Math.sqrt(tones.length),p.voice))
}
function jam(){
 const p=jamPrefs(),list=jamList(),beat=60/p.bpm,bar=beat*p.beats
 let start=ctx.currentTime+.08,j=0
 function schedule(){
  if(start<ctx.currentTime)start=ctx.currentTime+.04
  const i=j++%list.length,code=list[i],{tones,bass}=parseChord(code)
  const t=start
  for(let k=0;k<p.beats;k+=2){
   const at=t+k*beat
   if(p.pattern===0)jamHit(code,at,beat*2,true)
   else if(p.pattern===1){
    instrument(bass,at,beat*1.8,.28*p.mix/100,p.voice)
    for(let h=0;h<4;h++)instrument(tones[[0,1,tones.length-1,1][h]],at+h*beat/2,beat*.91,.3*p.mix/100,p.voice)
   }else{
    jamHit(code,at,beat*.78)
    jamHit(code,at+beat*(p.pattern===2?1.5:1+2/3),beat*(p.pattern===2?.43:.3))
   }
  }
  later(()=>{
   Array.from($('slots').children).forEach((b,h)=>b.classList.toggle('filled',h===i))
   Array.from(keys.children).forEach((b,h)=>b.classList.toggle('chordNote',tones.some(n=>(n-jamKey(h))%12===0)))
  },t-ctx.currentTime)
  start+=bar;later(schedule,start-ctx.currentTime-.18)
 }
 schedule()
}
$('jamLibrary').onclick=jamLibraryView
$('jamSettings').onclick=jamSettings
$('jamFavorite').onclick=()=>{
 const p=jamPrefs(),on=savedJam(p)
 if(p.custom){
  const {custom,key,bpm,pattern,beats,voice,mix}=p
  p.own=on?p.own.filter(x=>!savedJam({...p,own:[x]})):[{custom:[...custom],key,bpm,pattern,beats,voice,mix},...(p.own||[])]
 }else p.saved=on?p.saved.filter(i=>i!==p.index):[...p.saved,p.index]
 savePrefs();$('jamFavorite').textContent=on?'☆':'★'
 $('jamFavorite').setAttribute('aria-pressed',String(!on))
 if(recStart===null)msg.textContent=on?'已移出收藏':'已存入「选进行 → 收藏」'
}
