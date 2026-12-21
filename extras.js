'use strict'
function syncSound(){
 for(const id of ids)if(prefs[id]!=null)$(id).value=prefs[id]
 $('audioPrefs').replaceChildren()
 const fieldSound=(key,label,options)=>field($('audioPrefs'),key,label,options,prefs,()=>{savePrefs();if(wetBus)wetBus.gain.value=opt('room')/100;update()})
 fieldSound('hold','音长（秒）',[.3,.5,.75,1,1.5,2])
 fieldSound('gap','两音间隔（秒）',[.32,.45,.6,.8,1,1.3])
 fieldSound('pause','参考音后停顿（秒）',[.25,.48,.8,1.2,2])
 fieldSound('arp','分解间隔（秒）',[.12,.23,.35,.5,.75])
 fieldSound('room','空间混响',['0','10','20','35','50'])
 fieldSound('balance','伴奏低音占比',[20,35,45,60,80])
}
let presets=read('gym-presets',[])
function presetView(){
 const out=drawer('训练预设')
 const input=el('input','',out)
 input.placeholder='给当前练习起个名字';input.maxLength=30
 button('保存当前设置',()=>{
  if(!input.value.trim()){input.focus();return}
  presets.unshift({name:input.value.trim(),settings:{...prefs},craft:{...craft}})
  write('gym-presets',presets);presetView()
 },out).className='apply'
 presets.forEach((entry,i)=>{
  const row=el('div','',out);row.className='clip'
  el('span',entry.name,row)
  button('载入',()=>{
   prefs={...entry.settings};Object.assign(craft,entry.craft);saveCraft()
   level.selectedIndex=prefs.mode4??0;syncSound();selectMode(prefs.exercise||'note')
  },row)
  button('删除',()=>{if(confirm('删除这个预设？')){presets.splice(i,1);write('gym-presets',presets);presetView()}},row)
 })
}
$('focus').onclick=()=>{
 const active=document.body.classList.toggle('focus')
 $('focus').textContent=active?'退出专注':'专注'
 window.scrollTo(0,0)
}
let screenLock=null,keep=false
async function acquire(){
 try{
  screenLock=await navigator.wakeLock.request('screen')
  $('wake').textContent='常亮已开启 · 点此关闭'
  screenLock.onrelease=()=>{$('wake').textContent='常亮已暂停 · 重新开启'}
 }catch{keep=false;$('wake').textContent='当前设备或省电模式不支持常亮'}
}
$('wake').onclick=async()=>{
 if(screenLock&&!screenLock.released){
  keep=false;await screenLock.release();$('wake').textContent='保持屏幕常亮'
 }else{keep=true;await acquire()}
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)endTake()
 else if(keep)acquire()
})
const dataKey=/^gym-(?:settings|library|clips|replies|presets|craft|(?:ear-|detail-)?\d{4}-\d\d-\d\d)$/
function snapshot(){
 const result={}
 for(const k of Object.keys(localStorage))if(dataKey.test(k))result[k]=JSON.parse(localStorage.getItem(k))
 return result
}
$('export').onclick=()=>{
 try{
  const url=URL.createObjectURL(new Blob([JSON.stringify({format:'MusicGym-1',data:snapshot()})],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download='MusicGym-'+day()+'.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
 }catch{$('save').textContent='无法读取本机数据，请检查浏览器权限。'}
}
$('import').onclick=()=>$('backup').click()
function validData(data){
 if(!data||Array.isArray(data)||typeof data!=='object')return false
 const ints=(list,max,min=0)=>Array.isArray(list)&&list.length>=2&&list.length<=max+1&&list.every(n=>Number.isInteger(n)&&n>=min&&n<=max)
 function settingsOk(s){
  return s&&typeof s==='object'&&!Array.isArray(s)&&(!s.exercise||Object.hasOwn(catalog,s.exercise))&&
   (!s.noteRange||ints(s.noteRange,7))&&(!s.intervalRange||ints(s.intervalRange,12,1))&&(!s.qualityRange||ints(s.qualityRange,qualityNames.length-1))&&
   (!s.key||Object.hasOwn(keysMajor,s.key))&&(!s.pairSet||pairs[s.pairSet])&&validSequence(s)
 }
 for(const [k,v] of Object.entries(data)){
  if(!dataKey.test(k)||v==null)return false
  if(k==='gym-settings'&&!settingsOk(v))return false
  if(k==='gym-craft'&&(!backing[v.pad]||!arrangements.includes(v.pattern)||!(v.tempo>=40&&v.tempo<=200)))return false
  if(k==='gym-presets'&&(!Array.isArray(v)||!v.every(x=>settingsOk(x.settings))))return false
  if(k==='gym-library'&&(!Array.isArray(v)||!v.every(x=>Object.hasOwn(catalog,x.type)&&Array.isArray(x.solution)&&Array.isArray(x.range)&&settingsOk(x.opts))))return false
  if(['gym-clips','gym-replies'].includes(k)&&(!Array.isArray(v)||!v.every(x=>Array.isArray(x.seq||x.reply)&&(x.seq||x.reply).length>0&&(x.seq||x.reply).length<=180&&(x.seq||x.reply).every(a=>a[0]>=0&&a[0]<=7&&a[1]>=0&&a[1]<=31000))))return false
  if(k.startsWith('gym-detail-')&&(!Array.isArray(v.tries)||!Array.isArray(v.hits)))return false
  if(/^gym-\d/.test(k)&&!Number.isSafeInteger(v))return false
 }
 return true
}
$('backup').onchange=async()=>{
 const f=$('backup').files[0];$('backup').value=''
 if(!f)return
 try{
  if(f.size>8e6)throw Error()
  const file=JSON.parse(await f.text(),(k,v)=>{
   if(['__proto__','constructor','prototype'].includes(k))throw Error()
   return v
  })
  if(file.format!=='MusicGym-1'||!validData(file.data))throw Error()
  if(!confirm('将用备份里的同名记录和设置覆盖本机数据，其他记录保留。继续吗？'))return
  const old=snapshot()
  try{for(const [k,v] of Object.entries(file.data))localStorage.setItem(k,JSON.stringify(v))}
  catch(e){for(const k of Object.keys(file.data))if(!Object.hasOwn(old,k))localStorage.removeItem(k)
   for(const [k,v] of Object.entries(old))localStorage.setItem(k,JSON.stringify(v));throw e}
  location.reload()
 }catch{$('save').textContent='导入失败，请检查备份格式和剩余空间。'}
}
if(!Object.hasOwn(catalog,exercise()))prefs.exercise='note'
syncSound();score();choose(4)
