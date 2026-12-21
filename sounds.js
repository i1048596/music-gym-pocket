// Sample locations are offsets in semitones from middle C, in 3-second slices.
const banks={
 piano:[-24,-12,-5,0,7,12,19],electric:[-24,-12,-5,0,7,12,19],
 'guitar-acoustic':[-20,-12,-5,0,7,12],'bass-electric':[-32,-20,-8,4,7],
 violin:[-5,0,7,12,19],flute:[0,4,9,12,21]
}
const buffers={},pending={}
let wetBus,impulse
function loadBank(id){
 if(!banks[id]||buffers[id])return
 if(!pending[id])pending[id]=fetch('./'+id+'.mp3').then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
 .then(data=>ctx.decodeAudioData(data)).then(b=>{buffers[id]=b})
 .catch(()=>{delete pending[id];$('soundStatus').textContent='采样暂时无法加载，正在使用柔和电琴。'})
 return pending[id]
}
function voice(){return $('timbre').value}
function warm(){
 unlock()
 return loadBank(voice())
}
function wireAudio(){
 wetBus=ctx.createGain()
 wetBus.gain.value=(prefs.room||0)/100
 if(!impulse){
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
 const bank=banks[id],buffer=buffers[id]
 if(!bank||!buffer){synth(n,t,len,g,false,id);return}
 const i=bank.reduce((best,x,j)=>Math.abs(n-x)<Math.abs(n-bank[best])?j:best,0)
 const src=ctx.createBufferSource(),gain=ctx.createGain()
 src.buffer=buffer
 const rate=2**((n-bank[i])/12)
 src.playbackRate.value=rate
 const end=t+Math.min(len,2.98/rate)
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(g*1.4,t+.006)
 gain.gain.setValueAtTime(g*1.4,Math.max(t+.01,end-.12));gain.gain.linearRampToValueAtTime(0,end)
 src.connect(gain);gain.connect(bus);gain.connect(wetBus);src.start(t,3*i);src.stop(end)
}
function tone(n,t=ctx.currentTime,len=.42,g=.28,drum=false){
 if(drum)synth(n,t,len,g,true)
 else instrument(n,t,len,g)
}
$('timbre').addEventListener('change',async()=>{
 $('soundStatus').textContent='正在准备音色…'
 await warm()
 if(!banks[voice()]||buffers[voice()])$('soundStatus').textContent='音色已就绪'
})
$('trySound').onclick=async()=>{
 const token=version
 await warm()
 if(version===token)[0,4,7].forEach((n,i)=>tone(n,ctx.currentTime+i*.3,.85))
}
