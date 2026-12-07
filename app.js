{
const ROT={
b1:`! investidor não lê planta · decide pelo que enxerga
Seu investidor não vai ler a planta do seu projeto.
Ele vai decidir pelo que conseguir enxergar.`,
b2:`! planta e tabela pedem imaginação · quem imagina demais adia
Planta, tabela de áreas, imagem parada:
tudo isso pede que ele imagine o resto.
E quem precisa imaginar demais adia a decisão.`,
b3:`! mostrar funcionando antes de existir · lugar, terreno, pessoas, tipologias
Na Take3d, a gente mostra o espaço funcionando antes de ele existir:
o lugar, o terreno, as pessoas circulando,
cada tipologia com a área na tela.`,
b4:`! foi assim no hotel de Campos do Jordão
Foi assim no hotel de Campos do Jordão que eu mostrei aqui.`,
b5:`! projeto para investidores · me chama · começa pela ordem das cenas
Se você tem um projeto para apresentar a investidores, me chama.
A gente começa pela ordem das cenas.`};
const $=id=>document.getElementById(id);
const S={stream:null,rec:null,chunks:[],wps:2.6,run:false,y:0,acc:0,last:0,lvl:0,noise:0,talk:false,hang:0,wake:null,blob:null,mime:'',rot:0,ac:null,heard:0,calib:[]};
const store={g(k){try{return localStorage.getItem(k)}catch(e){return null}},s(k,v){try{localStorage.setItem(k,v)}catch(e){}},d(k){try{localStorage.removeItem(k)}catch(e){}}};
const cur=()=>$('story').value, text=()=>store.g('tpc2_'+cur())||ROT[cur()];
const words=t=>t.split('\n').filter(l=>!l.startsWith('!')).join(' ').split(/\s+/).filter(Boolean).length;
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n.toFixed(1).replace('.',',');
function msg(t,ms=4000){$('msg').textContent=t;$('msg').style.display='block';clearTimeout(msg.t);msg.t=setTimeout(()=>$('msg').style.display='none',ms)}
S.rot=+(store.g('tpc_rot')||0);

/* guias do locutor: o fundo é trocado depois, então a gravação só precisa de você
   centralizado, do peito para cima, sempre no mesmo tamanho (igual para 01 e 02) */
function guides(){
  $('band').style.top='25%';   // área que vai para a montagem: 1080x960 no meio do quadro
  $('head').style.top='31%';   // topo da cabeça
  $('eye').style.top='42%';    // linha dos olhos
}
$('story').onchange=guides;

/* áudio: o AudioContext nasce no toque (exigência do iOS) */
function ensureAC(){
  try{if(!S.ac)S.ac=new (window.AudioContext||window.webkitAudioContext)();if(S.ac.state!=='running')S.ac.resume()}catch(e){}
}

/* câmera: grava sempre por um canvas 1080x1920 em pé, o que se vê é o que grava */
const cv=$('cv'),cx=cv.getContext('2d');
function setCanvas(){const k=+$('res').value===2160?2:1;cv.width=1080*k;cv.height=1920*k}
function draw(){
  const v=$('cam');
  if(v.readyState>=2){
    let vw=v.videoWidth,vh=v.videoHeight;const W=cv.width,H=cv.height;
    cx.save();cx.translate(W/2,H/2);cx.rotate(S.rot*Math.PI/180);
    const rw=S.rot%180?vh:vw, rh=S.rot%180?vw:vh;     // tamanho depois de girar
    const s=Math.max(W/rw,H/rh);                        // preenche o quadro em pé (corta as sobras)
    cx.drawImage(v,-vw*s/2,-vh*s/2,vw*s,vh*s);cx.restore();
  }
  requestAnimationFrame(draw);
}
async function camOn(){
  ensureAC();
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){msg('Este navegador não libera a câmera. Abra no Safari.',8000);return}
  try{
    if(S.stream)S.stream.getTracks().forEach(t=>t.stop());
    const h=+$('res').value;
    S.stream=await navigator.mediaDevices.getUserMedia({
      video:{facingMode:'user',width:{ideal:h===2160?3840:1920},height:{ideal:h===2160?2160:1080},frameRate:{ideal:30,max:30}},
      audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    const v=$('cam');v.srcObject=S.stream;try{await v.play()}catch(e){}
    setCanvas();
    setTimeout(()=>{const vs=S.stream.getVideoTracks()[0].getSettings();
      $('info').textContent=`câmera ${v.videoWidth||vs.width}×${v.videoHeight||vs.height} → grava ${cv.width}×${cv.height}`},700);
    audio();
    $('playBtn').disabled=false;$('camBtn').textContent='Reiniciar câmera';$('camBtn').classList.remove('pri');$('playBtn').classList.add('pri');
  }catch(e){msg('Câmera ou microfone negados: '+(e.message||e.name),8000)}
}
$('camBtn').onclick=camOn;$('res').onchange=()=>{if(S.stream)camOn()};
$('rotBtn').onclick=()=>{S.rot=(S.rot+90)%360;store.s('tpc_rot',S.rot);msg('Rotação '+S.rot+'°',1200)};

/* detector de fala: limiar aprendido no silêncio antes de começar */
let an=null,buf=null;
function audio(){
  try{
    ensureAC();
    const src=S.ac.createMediaStreamSource(S.stream);
    an=S.ac.createAnalyser();an.fftSize=1024;buf=new Float32Array(an.fftSize);src.connect(an);
    const loop=()=>{an.getFloatTimeDomainData(buf);let s=0;for(const v of buf)s+=v*v;const r=Math.sqrt(s/buf.length);
      S.lvl=S.lvl*0.5+r*0.5;
      if(S.calib)S.calib.push(S.lvl);
      if(S.lvl>0.0005)S.heard=performance.now();
      const thr=Math.max(0.003,S.noise*2.2);
      if(S.noise&&S.lvl>thr){S.talk=true;S.hang=0.6}
      const p=Math.min(100,S.lvl/Math.max(thr,0.003)*50);
      $('lvl').style.height=p+'%';$('pmi').style.width=p+'%';
      requestAnimationFrame(loop)};
    loop();
  }catch(e){msg('Sem leitura do microfone: o texto só rola com a voz. Confira a permissão do microfone.',8000)}
}

/* teleprompter */
function render(){
  const t=text();
  $('txt').innerHTML=t.split('\n').map(l=>l.startsWith('!')?`<span class="need">${esc(l.slice(1).trim())}</span>`:esc(l)).join('\n');
  $('txt').style.fontSize=Math.round(Math.min(innerWidth/9.5,52))+'px';
  $('tg').textContent=fmt(words(t)/S.wps);
}
function lineY(){return Math.round(innerHeight*0.16)}
function pxps(){const h=$('txt').scrollHeight;return Math.max(12,h/(words(text())/S.wps))}
function tick(ts){
  if(!S.run)return;
  const dt=Math.min(0.1,(ts-S.last)/1000);S.last=ts;S.acc+=dt;
  if(S.hang>0){S.hang-=dt;if(S.hang<=0)S.talk=false}
  // rolagem só pela voz (regra do Lohan, 07/12): sem ritmo fixo, nem automático nem por opção
  if(performance.now()-S.heard>3000&&S.acc>3&&!S.warned){S.warned=true;msg('Microfone sem sinal: o texto só rola quando você fala.',5000)}
  const moving=S.talk;
  if(moving)S.y+=pxps()*dt;
  $('txt').style.transform=`translateY(${lineY()-S.y}px)`;
  $('el').textContent=fmt(S.acc);
  $('vad').textContent=S.talk?'falando ▸':'pausa';
  requestAnimationFrame(tick);
}
$('slow').onclick=()=>{S.wps=Math.max(1.6,+(S.wps-.2).toFixed(1));render()};
$('fast').onclick=()=>{S.wps=Math.min(3.6,+(S.wps+.2).toFixed(1));render()};
let ty=null;$('sc').addEventListener('touchstart',e=>{ty=e.touches[0].clientY},{passive:true});
$('sc').addEventListener('touchmove',e=>{if(ty==null)return;const y=e.touches[0].clientY;S.y=Math.max(0,S.y-(y-ty));ty=y},{passive:true});

/* gravação a partir do canvas (sempre em pé) + áudio do microfone */
function pickMime(){for(const m of ['video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'])if(window.MediaRecorder&&MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(m))return m;return ''}
async function play(){
  ensureAC();
  if(!S.stream){msg('Ligue a câmera primeiro.');return}
  if(!window.MediaRecorder||!cv.captureStream){msg('Este iOS não grava pelo navegador. Atualize o iOS.',8000);return}
  const out=cv.captureStream(30);S.stream.getAudioTracks().forEach(t=>out.addTrack(t));
  S.mime=pickMime();S.chunks=[];
  const h=+$('res').value;
  try{S.rec=new MediaRecorder(out,S.mime?{mimeType:S.mime,videoBitsPerSecond:h>=2160?40e6:16e6,audioBitsPerSecond:192e3}:{})}catch(e){S.rec=new MediaRecorder(out)}
  S.rec.ondataavailable=e=>{if(e.data&&e.data.size)S.chunks.push(e.data)};
  S.rec.onstop=finish;
  try{S.wake=await navigator.wakeLock?.request('screen')}catch(e){}
  render();S.y=0;S.acc=0;S.talk=false;S.warned=false;S.heard=performance.now();
  $('setup').style.display='none';$('prompt').style.display='flex';
  $('mark').style.top=(lineY()-10)+'px';$('txt').style.transform=`translateY(${lineY()}px)`;
  S.rec.start(1000);
  // 1 s de silêncio: mede o ruído da sala e começa sozinho, sem tocar na tela
  S.calib=[];$('vad').textContent='silêncio…';
  setTimeout(()=>{const c=S.calib.sort((a,b)=>a-b);S.noise=c.length?c[Math.floor(c.length*0.7)]:0.002;S.calib=null;
    S.run=true;S.last=performance.now();requestAnimationFrame(tick)},1200);
}
$('playBtn').onclick=play;
$('stopBtn').onclick=()=>{S.run=false;if(S.rec&&S.rec.state!=='inactive')S.rec.stop()};
function finish(){
  try{S.wake&&S.wake.release()}catch(e){}
  S.blob=new Blob(S.chunks,{type:S.mime||'video/mp4'});
  const ext=(S.mime||'').includes('webm')?'webm':'mp4';
  const name=`bloco0${cur().slice(1)}_${new Date().toTimeString().slice(0,8).replace(/:/g,'')}.${ext}`;
  const url=URL.createObjectURL(S.blob);
  $('out').src=url;$('dl').href=url;$('dl').download=name;$('saveBtn').dataset.name=name;
  $('meta').textContent=`${name} · ${cv.width}×${cv.height} · ${fmt(S.acc)} s · ${(S.blob.size/1048576).toFixed(1)} MB`;
  $('prompt').style.display='none';$('done').style.display='flex';
}
$('saveBtn').onclick=async()=>{
  const f=new File([S.blob],$('saveBtn').dataset.name,{type:S.blob.type});
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]})}catch(e){}}
  else{$('dl').click()}
};
$('againBtn').onclick=()=>{$('done').style.display='none';$('setup').style.display='flex';$('out').removeAttribute('src')};

$('edBtn').onclick=()=>{$('ta').value=text();$('edit').style.display='flex'};
$('saveTxt').onclick=()=>{store.s('tpc2_'+cur(),$('ta').value);$('edit').style.display='none'};
$('resetTxt').onclick=()=>{store.d('tpc2_'+cur());$('ta').value=ROT[cur()]};
$('closeTxt').onclick=()=>{$('edit').style.display='none'};

setCanvas();guides();render();draw();
if(!window.isSecureContext)msg('Abra por um endereço https://, sem isso o iPhone não libera a câmera.',10000);
}
