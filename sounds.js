// Sample locations are offsets in semitones from middle C, in 3-second slices.
const banks={
 grand:Array.from({length:17},(_,i)=>i*3-24),
 ep2:Array.from({length:17},(_,i)=>i*3-24),
 nylon:Array.from({length:15},(_,i)=>i*3-21),
 piano:[-24,-12,-5,0,7,12,19],electric:[-24,-12,-5,0,7,12,19],
 'guitar-acoustic':[-20,-12,-5,0,7,12],'bass-electric':[-32,-20,-8,4,7],
 violin:[-5,0,7,12,19],flute:[0,4,9,12,21]
}
const buffers={},pending={}
let wetBus,impulse
const bankFor=id=>id==='velvet'?'grand':id
function loadBank(id){
 id=bankFor(id)
 if(!banks[id]||buffers[id])return
 if(!pending[id])pending[id]=fetch('./'+id+'.mp3').then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
 .then(data=>(ctx||new OfflineAudioContext(1,1,44100)).decodeAudioData(data)).then(b=>{buffers[id]=b})
 .catch(()=>{delete pending[id];$('soundStatus').textContent='采样暂时无法加载，正在使用柔和电琴。'})
 // A stalled sample request must not block playback. Use synth until it arrives.
 const request=pending[id]
 return new Promise(resolve=>{
  const timer=setTimeout(()=>{
   if(ctx&&ctx.state==='running')audioNotice('乐器采样加载较慢，暂用合成音播放。')
   resolve()
  },1800)
  request.then(()=>{clearTimeout(timer);resolve()})
 })
}
function voice(){return $('timbre').value}
function warm(){
 unlock()
 return loadBank(voice())
}
function wireAudio(){
 wetBus=ctx.createGain()
 wetBus.gain.value=(prefs.room||0)/100
 if(!impulse||impulse.sampleRate!==ctx.sampleRate){
  impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*1.05),ctx.sampleRate)
  for(let ch=0;ch<2;ch++){
   const data=impulse.getChannelData(ch)
   for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length)**3
  }
 }
 const room=ctx.createConvolver();room.buffer=impulse
 wetBus.connect(room);room.connect(bus)
}
function instrument(n,t,len,g,id=voice()){
 const key=bankFor(id),bank=banks[key],buffer=buffers[key]
 if(!bank||!buffer){synth(n,t,len,g,false,id);return}
 const i=bank.reduce((best,x,j)=>Math.abs(n-x)<Math.abs(n-bank[best])?j:best,0)
 const src=ctx.createBufferSource(),gain=ctx.createGain()
 src.buffer=buffer
 const rate=2**((n-bank[i])/12)
 src.playbackRate.value=rate
 const rich=['grand','ep2','nylon'].includes(key)
 const decay=rich?Math.min(.35,len*.48):.09
 const end=t+Math.min(len+decay,2.975/rate)
 const peak=g*(id==='velvet'?1.75:rich?1.6:1.4)
 gain.gain.setValueAtTime(0,t)
 gain.gain.linearRampToValueAtTime(peak,t+.003)
 gain.gain.setValueAtTime(peak,Math.max(t+.004,end-decay))
 gain.gain.exponentialRampToValueAtTime(.0001,end)
 if(id==='velvet'){
  const filter=ctx.createBiquadFilter()
  filter.type='highshelf';filter.frequency.value=1450;filter.gain.value=-8
  src.connect(filter).connect(gain)
 }else src.connect(gain)
 gain.connect(bus);gain.connect(wetBus);src.start(t,3*i);src.stop(end)
}
function tone(n,t=ctx.currentTime,len=.42,g=.28,drum=false){
 if(drum)synth(n,t,len,g,true)
 else instrument(n,t,len,g)
}
let demoTimer
function cancelDemo(){
 clearTimeout(demoTimer)
 $('trySound').textContent='试听短句'
 $('tryChord').textContent='试听和弦'
 stop()
}
$('sheet').addEventListener('close',cancelDemo)
$('timbre').addEventListener('change',async()=>{
 cancelDemo()
 const token=version
 prefs.timbre=voice();savePrefs()
 $('soundStatus').textContent='正在准备音色…'
 await warm()
 if(token===version&&(!banks[bankFor(voice())]||buffers[bankFor(voice())]))$('soundStatus').textContent='音色已就绪'
})
async function previewVoice(chord){
 const button=chord?$('tryChord'):$('trySound')
 const playing=button.textContent==='停止'
 cancelDemo()
 if(playing)return
 const token=version
 button.textContent='停止'
 await warm()
 if(token!==version)return
 const start=ctx.currentTime+.05
 if(chord){
  ;[[0,4,7,11],[-3,0,4,7],[-5,-1,2,5],[0,4,7]].forEach((group,i)=>{
   group.forEach((n,j)=>tone(n,start+i*1.15+j*.014,1.02,.17))
  })
 }else{
  ;[0,4,7,11,9,7,4,0].forEach((n,i)=>tone(n,start+i*.38,i===7?1.4:.42))
 }
 demoTimer=setTimeout(cancelDemo,5100)
}
$('trySound').onclick=()=>previewVoice(false)
$('tryChord').onclick=()=>previewVoice(true)
loadBank(voice())

