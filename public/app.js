const $=id=>document.getElementById(id);
const comments=$("comments"),gifts=$("gifts");
let cameraMode="wide", studioLightsOn=true, gestureCycle=0, source=null, connected=false, hostTurn="ali", voiceList=[], mediaAudioContext=null, mediaMixDestination=null, mediaMicSource=null, activeMouthAnalyser=null, currentSpeakingHost="", currentSpeechAudio=null, currentSpeechUrl="", audioSpeaking=false, lastContext="Yayın yeni başladı. İzleyicilere hoş geldiniz deyin.", replyQueue=[], aiBusy=false, autoTimer=null, reconnectTimer=null, autoPaused=false, bargeTimer=null, currentSpeechStartedAt=0, interruptionAttempted=false, lastAutoDialogueAt=0, nextAutoAttemptAt=0;
const savedUsername=()=>{try{return localStorage.getItem("omega_tiktok_autoconnect_disabled")==="1"?"":(localStorage.getItem("omega_tiktok_username")||"2kafadaralsat")}catch{return "2kafadaralsat"}};
const queuedReplyKeys=new Map();
const processedLiveEventIds=new Set();
function rememberLiveEvent(id){
  if(!id)return true;
  const key=String(id).slice(0,80);
  if(processedLiveEventIds.has(key))return false;
  processedLiveEventIds.add(key);
  while(processedLiveEventIds.size>2000)processedLiveEventIds.delete(processedLiveEventIds.values().next().value);
  return true;
}
function commentQualityScore(text){
  const value=String(text||"").trim();
  const words=value.toLocaleLowerCase("tr").split(/\s+/).filter(Boolean);
  if(value.length<12||value.length>240||/https?:\/\//i.test(value))return 0;
  if(/(.)\1{5,}/u.test(value)||words.length>2&&new Set(words).size<=2)return 0;
  if(/\b(şerefsiz|aptal|salak|orospu|amk|siktir|ırkçı)\b/i.test(value))return 0;
  let score=1;
  if(/[?？]/.test(value))score+=2;
  if(/@\w{2,}/.test(value))score+=1;
  if(/\b(komedi|film|müzik|oyun|teknoloji|bilim|spor|yemek|seyahat|hikâye|kültür|genel kültür|sizce|nasıl|neden)\b/i.test(value))score+=2;
  if(words.length>=5&&words.length<=28)score+=1;
  return score;
}
function enqueueReply(item,priority=false){
  const nickname=String(item.nickname||"izleyici").slice(0,40);
  const comment=String(item.comment||"").slice(0,500);
  const key=(nickname+"|"+comment).toLocaleLowerCase("tr");
  const now=Date.now();
  for(const [k,at] of queuedReplyKeys)if(now-at>180000)queuedReplyKeys.delete(k);
  if(queuedReplyKeys.has(key))return;
  queuedReplyKeys.set(key,now);
  const entry={nickname,comment,viewerMemory:item.viewerMemory||null,eventType:String(item.eventType||"comment"),priority:!!priority,score:Number(item.score??(priority?4:0)),attempts:Number(item.attempts||0),queuedAt:now};
  replyQueue.push(entry);
  replyQueue.sort((a,b)=>(b.score||0)-(a.score||0)||a.queuedAt-b.queuedAt);
  while(replyQueue.length>18){const dropped=replyQueue.pop();queuedReplyKeys.delete((dropped.nickname+"|"+dropped.comment).toLocaleLowerCase("tr"));}
}
function retryReply(item){
  const attempts=Number(item?.attempts||0);
  if(attempts>=2){$("connectionText").textContent="Bir izleyici olayı AI yanıtı alınamadığı için iki denemeden sonra beklemeye alındı.";return;}
  const retry={...item,attempts:attempts+1};
  setTimeout(()=>{if(!connected)return;enqueueReply(retry,!!retry.priority);},5000);
}
let wakeLockSentinel=null;
async function requestStudioWakeLock(){
  if(!("wakeLock" in navigator)||document.visibilityState!=="visible")return;
  try{
    if(wakeLockSentinel&&!wakeLockSentinel.released)return;
    wakeLockSentinel=await navigator.wakeLock.request("screen");
    wakeLockSentinel.addEventListener("release",()=>{wakeLockSentinel=null;});
    const status=$("mediaStatus");
    if(status)status.textContent="Medya kaynağı açık. Telefon ekranı uykuya geçmeyecek; yayın boyunca bu sekmeyi açık tut.";
  }catch(error){
    const status=$("mediaStatus");
    if(status)status.textContent="Medya kaynağı çalışıyor; ekran kilidi alınamadı. Android ekran zaman aşımını uzat ve sekmeyi açık tut.";
  }
}
async function releaseStudioWakeLock(){
  if(!wakeLockSentinel)return;
  try{await wakeLockSentinel.release()}catch{}
  wakeLockSentinel=null;
}
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="visible"&&mediaPc)void requestStudioWakeLock();
});
let lastAudienceReplyAt=0;
const lastViewerReplyAt=new Map();
const VIEWER_REPLY_COOLDOWN_MS=5*60*1000;
const AUDIENCE_REPLY_COOLDOWN_MS=45000;
function takeNextReply(){
  const now=Date.now();
  for(let i=replyQueue.length-1;i>=0;i--){
    const queued=replyQueue[i];
    if(now-queued.queuedAt>180000){
      replyQueue.splice(i,1);
      queuedReplyKeys.delete((queued.nickname+"|"+queued.comment).toLocaleLowerCase("tr"));
    }
  }
  if(now-lastAudienceReplyAt<AUDIENCE_REPLY_COOLDOWN_MS)return null;
  for(const [key,at] of lastViewerReplyAt)if(now-at>30*60*1000)lastViewerReplyAt.delete(key);
  while(replyQueue.length){
    const item=replyQueue.shift();
    queuedReplyKeys.delete((item.nickname+"|"+item.comment).toLocaleLowerCase("tr"));
    const viewerKey=item.nickname.toLocaleLowerCase("tr");
    if(now-(lastViewerReplyAt.get(viewerKey)||0)<VIEWER_REPLY_COOLDOWN_MS)continue;
    lastViewerReplyAt.set(viewerKey,now);
    lastAudienceReplyAt=now;
    return item;
  }
  return null;
}
function addFeed(el,html){const empty=el.querySelector(".empty");if(empty)empty.remove();const d=document.createElement("div");d.className="event";d.innerHTML=html;el.prepend(d);while(el.children.length>60)el.lastChild.remove()}
let latestLiveStatus={connected:false,lastEventAt:null};
function refreshConnectionText(){
  const s=latestLiveStatus;
  if(!connected)return;
  const age=s.lastEventAt?Math.max(0,Math.floor((Date.now()-new Date(s.lastEventAt).getTime())/1000)):null;
  const freshness=age===null?"Henüz gerçek olay alınmadı.":age<90?"Son gerçek olay "+age+" sn önce.":"Son gerçek olay "+Math.floor(age/60)+" dk önce; yeni olay bekleniyor.";
  $("connectionText").textContent="@"+(s.username||"")+" hesabının LIVE bağlantısı açık. "+freshness;
}
function setStatus(s){connected=!!s.connected;latestLiveStatus=s||{connected:false};if($("likeCount"))$("likeCount").textContent=connected?String(s.likesReceived||0):"—";if($("commentCount"))$("commentCount").textContent=connected&&s.commentCount!=null?String(s.commentCount):"—";if($("giftCount"))$("giftCount").textContent=connected&&s.giftCount!=null?String(s.giftCount):"—";if($("viewerCount"))$("viewerCount").textContent=connected&&s.viewers!=null?String(s.viewers):"—";if($("followCount"))$("followCount").textContent=connected?String(s.followsReceived||0):"—";if($("shareCount"))$("shareCount").textContent=connected?String(s.sharesReceived||0):"—";const badge=$("liveBadge");badge.textContent=connected?"● TİKTOK CANLI YAYIN BAĞLI":s.connecting?"● BAĞLANIYOR":"● TİKTOK BAĞLI DEĞİL";badge.className="badge "+(connected?"on":"off");$("connectionText").textContent=connected?"@"+s.username+" hesabının LIVE bağlantısı kuruldu.":s.error?"Bağlantı hatası: "+s.error:"Bağlantı yok. Gerçek veri alınmıyor.";if(connected)refreshConnectionText();if(connected&&!autoTimer&&!autoPaused){startAutopilot();$("autoToggle").textContent="OTOPİLOTU DURAKLAT"}if(!connected&&bargeTimer){clearInterval(bargeTimer);bargeTimer=null}if(!connected)$("autoToggle").textContent="OTOPİLOTU DEVAM ETTİR"}
let reconnectAttempt=0;
function scheduleReconnect(){$("connectionText").textContent="TikTok için resmî LIVE yorum/hediye bağlantısı mevcut değil. Yetkili erişim olmadan yeniden bağlanma denenmeyecek."}
async function connect(usernameOverride){const username=(usernameOverride||$("username").value).trim().replace(/^@/,"");if(!username)return alert("TikTok kullanıcı adını bir kez girmen gerekiyor.");if(reconnectTimer){clearTimeout(reconnectTimer);reconnectTimer=null} $("username").value=username;try{localStorage.setItem("omega_tiktok_username",username);localStorage.removeItem("omega_tiktok_autoconnect_disabled")}catch{}$("connect").disabled=true;$("connectionText").textContent="Kaydedilmiş TikTok hesabının LIVE yayını aranıyor...";try{const r=await fetch("/api/tiktok/connect",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username})});const j=await r.json();if(!r.ok)throw new Error(j.detail||j.error);reconnectAttempt=0;setStatus(j.status);return true}catch(e){$("connectionText").textContent=e.message;setStatus({connected:false,error:e.message});return false}finally{$("connect").disabled=false}}
async function disconnect(){if(reconnectTimer)clearTimeout(reconnectTimer);reconnectTimer=null;try{localStorage.setItem("omega_tiktok_autoconnect_disabled","1")}catch{}await fetch("/api/tiktok/disconnect",{method:"POST"});setStatus({connected:false});$("connectionText").textContent="TikTok bağlantısı kullanıcı tarafından kesildi."}
function loadVoices(){if(!("speechSynthesis"in window))return;voiceList=speechSynthesis.getVoices();const tr=voiceList.filter(v=>(v.lang||"").toLowerCase().startsWith("tr"));const list=tr.length?tr:voiceList;for(const id of ["aliVoice","veliVoice"]){const el=$(id);if(!el)continue;const prior=localStorage.getItem("omega_"+id)||"";el.innerHTML="<option value=\"\">Otomatik Türkçe ses</option>";list.forEach(v=>{const o=document.createElement("option");o.value=v.name;o.textContent=v.name+" ("+v.lang+")";el.append(o)});el.value=list.some(v=>v.name===prior)?prior:""}$("voiceStatus").textContent=tr.length+" Türkçe ses bulundu. İki ayrı ses seçebilirsin; cihazında tek ses varsa ton farkı kullanılır."}
["aliVoice","veliVoice"].forEach(id=>$(id).onchange=()=>{try{localStorage.setItem("omega_"+id,$(id).value)}catch{}});
if("speechSynthesis"in window){loadVoices();speechSynthesis.onvoiceschanged=loadVoices}
const OMEGA_REFERENCE_IMAGES={studio:"https://cdn.creativeclaw.co/u/2b634cf1/images/69d02b71-946b-4d53-9fee-31a14a6faa84.png",ali:"https://cdn.creativeclaw.co/u/2b634cf1/images/77661df5-b251-4c76-854d-9a1b47cf8c64.jpg",veli:"https://cdn.creativeclaw.co/u/2b634cf1/images/0468a9d8-5626-4301-9c4b-988ff007ccb2.jpg"};
const omegaStudioImage=new Image();
omegaStudioImage.crossOrigin="anonymous";
omegaStudioImage.src=OMEGA_REFERENCE_IMAGES.studio;
function loadHostImages(){for(const host of ["ali","veli"]){try{const data=localStorage.getItem("omega_"+host+"_image");$(host+"Avatar").src=data||OMEGA_REFERENCE_IMAGES[host]}catch{$(host+"Avatar").src=OMEGA_REFERENCE_IMAGES[host]}}}
function setupImageUpload(host){
  $(host+"Image").addEventListener("change",async e=>{
    const file=e.target.files?.[0];if(!file)return;
    if(!file.type.startsWith("image/"))return alert("Lütfen bir görsel seç.");
    if(file.size>12*1024*1024)return alert("Görsel en fazla 12 MB olabilir.");
    try{
      const bitmap=await createImageBitmap(file);
      const scale=Math.min(1,1400/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext("2d");ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
      let data=canvas.toDataURL("image/webp",.84);
      if(!data.startsWith("data:image/webp"))data=canvas.toDataURL("image/jpeg",.82);
      if(data.length>2_400_000)data=canvas.toDataURL("image/jpeg",.68);
      localStorage.setItem("omega_"+host+"_image",data);
      $(host+"Avatar").src=data;
      $("voiceStatus").textContent=(host==="ali"?"Goca Ali":"Küçük Veli")+" görseli telefona kaydedildi ve yayın sahnesine eklendi.";
    }catch(error){alert("Görsel telefona kaydedilemedi. Daha küçük bir görsel dene. "+(error?.message||""))}
    finally{e.target.value=""}
  })
}
setupImageUpload("ali");setupImageUpload("veli");loadHostImages();
function isSpeaking(){return audioSpeaking||("speechSynthesis"in window&&speechSynthesis.speaking)}
function stopCurrentSpeech(){
  if("speechSynthesis"in window)speechSynthesis.cancel();
  if(currentSpeechAudio){currentSpeechAudio.pause();currentSpeechAudio.src="";currentSpeechAudio=null}
  if(currentSpeechUrl){URL.revokeObjectURL(currentSpeechUrl);currentSpeechUrl=""}
  audioSpeaking=false;currentSpeakingHost="";activeMouthAnalyser=null;currentSpeechStartedAt=0;
  clearHostPoses();
}
function omegaDirectorCut(host,pose){
  const shot=pose==="laughing"||pose==="listening"?"two":host;
  window.Omega3D?.setCamera?.(shot);
  const status=$("modelCameraStatus");
  if(status){const labels={wide:"Genel plan",ali:"Goca Ali yakın plan",veli:"Küçük Veli yakın plan",two:"İkili çekim"};status.textContent="OMEGA DIRECTOR · "+(labels[shot]||"İkili çekim")+(pose==="laughing"?" · Komedi vurgusu":" · Otomatik kamera");}
  document.querySelectorAll("[data-model-camera]").forEach(button=>button.classList.toggle("active",button.dataset.modelCamera===shot));
}
function setHostPose(host,pose){window.Omega3D?.setHostPose?.(host,pose);omegaDirectorCut(host,pose);const el=$(host),other=$(host==="ali"?"veli":"ali");if(!el||!other)return;el.classList.remove("talking","listening","laughing","explaining");other.classList.remove("talking","listening","laughing","explaining");el.classList.add(pose);other.classList.add("listening");const labels={talking:"KONUŞUYOR",listening:"DİNLİYOR",laughing:"GÜLÜYOR",explaining:"ANLATIYOR"};const activeLabel=pose==="talking"?(gestureCycle++%3===0?"ANLATIYOR":"KONUŞUYOR"):labels[pose]||"KONUŞUYOR";$(host+"Pose").textContent=activeLabel;$(other.id+"Pose").textContent="DİNLİYOR"}
function clearHostPoses(){window.Omega3D?.setHostPose?.("ali","ready");window.Omega3D?.setHostPose?.("veli","ready");window.Omega3D?.setCamera?.("wide");const status=$("modelCameraStatus");if(status)status.textContent="OMEGA DIRECTOR · Genel plan · Otomatik bekleme";document.querySelectorAll("[data-model-camera]").forEach(button=>button.classList.toggle("active",button.dataset.modelCamera==="wide"));for(const host of ["ali","veli"]){const el=$(host);el.classList.remove("talking","listening","laughing","explaining");$(host+"Pose").textContent="HAZIR"}}
async function say(host,text,interrupt=false){
  if(isSpeaking()&&!interrupt)return false;
  if(interrupt&&isSpeaking())stopCurrentSpeech();
  const saved=await fetch("/api/line",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({host,text})});
  if(!saved.ok){const j=await saved.json().catch(()=>({}));$("connectionText").textContent=j.error||"Konuşma kaydedilemedi; tekrar önlendi.";return false}
  $(host==="veli"?"veliLine":"aliLine").textContent=text;
  const speakerLabel=host==="veli"?"Küçük Veli":"Goca Ali";
  const priorTurns=String(lastContext||"").split("\n").filter(Boolean);
  priorTurns.push(speakerLabel+": "+text);
  lastContext=priorTurns.slice(-12).join("\n");
  const hostEl=$(host);
  setHostPose(host,/\b(güldüm|güldük|kahkaha|komik|şaka)\b/i.test(text)?"laughing":(/\b(bak|şöyle|anlatayım|dikkat|şimdi)\b/i.test(text)?"explaining":"talking"));
  try{
    const response=await fetch("/api/tts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({host,text})});
    if(!response.ok){const j=await response.json().catch(()=>({}));throw new Error(j.error||"Ses üretilemedi.")}
    const blob=await response.blob();
    const url=URL.createObjectURL(blob);currentSpeechUrl=url;
    const audio=new Audio(url);audio.preload="auto";currentSpeechAudio=audio;audioSpeaking=true;currentSpeakingHost=host;currentSpeechStartedAt=Date.now();interruptionAttempted=false;
    let cleanupAudioGraph=()=>{};
    if(mediaAudioContext&&mediaMixDestination){
      await mediaAudioContext.resume();
      const node=mediaAudioContext.createMediaElementSource(audio);
      const analyser=mediaAudioContext.createAnalyser();analyser.fftSize=256;activeMouthAnalyser=analyser;
      node.connect(analyser);analyser.connect(mediaAudioContext.destination);analyser.connect(mediaMixDestination);
      cleanupAudioGraph=()=>{try{node.disconnect();analyser.disconnect()}catch{}activeMouthAnalyser=null};
    }
    let mouthRaf=0;
    const stopMouthSync=()=>{if(mouthRaf)cancelAnimationFrame(mouthRaf);mouthRaf=0};
    const syncMouth=()=>{if(currentSpeechAudio!==audio||audio.paused)return;if(audio.duration>0)window.Omega3D?.setSpeechProgress?.(host,text,audio.currentTime/audio.duration);mouthRaf=requestAnimationFrame(syncMouth)};
    audio.onplay=()=>{stopMouthSync();syncMouth()};
    await audio.play();
    await new Promise((resolve,reject)=>{audio.onended=()=>{stopMouthSync();cleanupAudioGraph();resolve()};audio.onpause=()=>{if(audio.currentTime<audio.duration){stopMouthSync();cleanupAudioGraph();resolve()}};audio.onerror=()=>{stopMouthSync();cleanupAudioGraph();reject(new Error("Ses dosyası oynatılamadı."))}});
    if(currentSpeechAudio!==audio)return false;
    audio.pause();audio.src="";URL.revokeObjectURL(url);currentSpeechUrl="";
    currentSpeechAudio=null;audioSpeaking=false;currentSpeakingHost="";activeMouthAnalyser=null;currentSpeechStartedAt=0;clearHostPoses();
    return true;
  }catch(error){
    if(currentSpeechAudio){currentSpeechAudio.pause();currentSpeechAudio.src="";currentSpeechAudio=null}
    if(currentSpeechUrl){URL.revokeObjectURL(currentSpeechUrl);currentSpeechUrl=""}
    audioSpeaking=false;currentSpeakingHost="";activeMouthAnalyser=null;clearHostPoses();
    if(mediaPc&&mediaPc.connectionState==="connected"){
      $("voiceStatus").textContent="Yayın sesine TTS eklenemedi: "+error.message;
      return false;
    }
    if(!("speechSynthesis"in window)){$("voiceStatus").textContent=error.message;return false}
    $("voiceStatus").textContent="Sunucu TTS çalışmadı, cihazın yerel sesi kullanılıyor. Bu yerel ses TikTok'a aktarılmaz.";
    setHostPose(host, /\b(güldüm|güldük|kahkaha|komik|şaka|komikmiş)\b/i.test(text)?"laughing":(/\b(bak|şöyle|anlatayım|dikkat|şimdi|dinle)\b/i.test(text)?"explaining":"talking"));const utterance=new SpeechSynthesisUtterance(text);utterance.lang="tr-TR";utterance.rate=host==="ali"?.91:1.04;utterance.pitch=host==="ali"?.82:1.08;
    const voices=voiceList.length?voiceList:speechSynthesis.getVoices();const tr=voices.filter(v=>(v.lang||"").toLowerCase().startsWith("tr"));
    const selected=$(host==="veli"?"veliVoice":"aliVoice")?.value;const fallback=tr.length?tr:voices;
    const chosen=selected?fallback.find(v=>v.name===selected):fallback[host==="ali"?0:Math.min(1,fallback.length-1)];if(chosen)utterance.voice=chosen;
    utterance.onstart=()=>{currentSpeechStartedAt=Date.now();interruptionAttempted=false;currentSpeakingHost=host};
    utterance.onboundary=e=>{if(text.length)window.Omega3D?.setSpeechProgress?.(host,text,Math.max(0,Math.min(.999,(e.charIndex||0)/text.length)))};
    utterance.onend=utterance.onerror=()=>{currentSpeechStartedAt=0;currentSpeakingHost="";clearHostPoses()};speechSynthesis.speak(utterance);return true;
  }
}
const OMEGA_OFFLINE_LINES={
 ali:[
 "Veli, bugün pazarlıkta önce ürünü değil, satıcının ne kadar acele ettiğini anlamaya çalışacağız.",
 "Bir malın fiyatını sormak kolaydır. Asıl mesele, o fiyatın neden öyle olduğunu öğrenmek.",
 "Ben hesap yapmadan adım atmam. Sen de hesap makinesini görünce kaçma yeter.",
 "Şu dükkânda herkes çok konuşuyor. Demek ki sessizce fiyat araştıran biziz.",
 "Alışta acele eden, satışta beklemek zorunda kalır. Bu işin sabır tarafı da var.",
 "Bir traktörün kaportası parlayabilir ama önce motorun sesini dinleyeceğiz.",
 "Sen pazarlığa girince fiyat düşüyor mu bilmiyorum, ama benim tansiyon yükseliyor.",
 "Bugün hedefimiz çok kazanmak değil, yanlış karar vermemek.",
 "Satıcıya önce çayını içir. Sonra fiyatı konuş. İnsan bazen çaydan sonra yumuşar.",
 "Kâr defterine yazmadan önce masraf defterini aç. Yol parası da para.",
 "Bir malı beğenmek başka, o malı doğru fiyata almak başka iştir.",
 "Bana göre iyi tüccar, her fırsata atlayan değil, kötü fırsatı tanıyandır.",
 "Veli, senin fikrini alacağım ama önce şu heyecanını bir kenara park et.",
 "Bugün pazarlıkta üç şey soracağız: geçmişi, durumu ve son fiyatı.",
 "Satış yapınca seviniyoruz; masrafları çıkarınca gerçek yüzümüzü görüyoruz.",
 "Bir köyden eli boş dönmek de tecrübedir. Yeter ki cebimiz boş dönmesin.",
 "Hesabı sağlam tutarsak, yolumuz uzun olsa da başımız ağrımaz.",
 "Ben bu işe gönül verdim ama gönül, muhasebe tutmuyor Veli."
 ],
 veli:[
 "Ali abi, ben heyecanlanmıyorum. Sadece fırsat görünce gözlerim kendi kendine büyüyor.",
 "Satıcı çay ikram ettiyse fiyatı da ikram etsin. İkramın devamı gelsin.",
 "Ben fiyatı düşürürüm de sen her seferinde masraf çıkarıp hevesimi söndürüyorsun.",
 "Traktörün sesini dinledim abi. Sanki o da satışa çıkmak istemiyor.",
 "Pazarlıkta susmak önemli diyorlar. Ben susunca satıcı iyi misin diye soruyor.",
 "Bir malı almadan önce araştıracağız. Sonra da almamak için iyi bir sebep bulacağız.",
 "Benim hesap makinesi hazır. Yalnız bazen tuşlara heyecandan iki kere basıyorum.",
 "Abi, satıcı son fiyat dedi. Ben de son sorumu sordum: Bu gerçekten son mu?",
 "Kârı hesapladım. Bir de yemeği, yolu, konaklamayı ekleyince kâr tatile çıktı.",
 "Ben fırsat kaçırmam abi. En fazla fırsat beni görünce yön değiştirir.",
 "Önce malı inceleyelim, sonra fiyatı konuşalım. Bu cümleyi senden öğrendim.",
 "Satıcı çok emin konuşuyor. Ben de çok emin dinliyorum. Ortada bir denge var.",
 "Bugün pazarlıkta sakin olacağım. Ama fiyatı duyunca yüzümün ne yapacağına karışamam.",
 "Abi, sen tecrübeyi anlatıyorsun, ben de o sırada indirim ihtimalini düşünüyorum.",
 "Bence en iyi alışveriş, eve dönünce tekrar hesap yapmak zorunda kalmadığımız alışveriş.",
 "Ben bu işi çözdüm: Önce soracağız, sonra bakacağız, en son da düşünmek için süre isteyeceğiz.",
 "Satıcıya güvenelim ama kontrolü de bırakmayalım. Senin meşhur sözün bu değil miydi?",
 "Ali abi, bugün az konuşup çok dinleyeceğim. İlk beş dakika için söz veriyorum."
 ]
};
const omegaOfflineCursor={ali:0,veli:0};
function nextOmegaOfflineLine(host){
 const lines=OMEGA_OFFLINE_LINES[host]||OMEGA_OFFLINE_LINES.ali;
 for(let i=0;i<lines.length;i++){
  const index=(omegaOfflineCursor[host]+i)%lines.length;
  const line=lines[index];
  if(!String(lastContext||"").includes(line)){
   omegaOfflineCursor[host]=(index+1)%lines.length;
   return line;
  }
 }
 omegaOfflineCursor[host]=(omegaOfflineCursor[host]+1)%lines.length;
 return lines[omegaOfflineCursor[host]];
}
async function askAI(host,context,interrupt=false){
  if(aiBusy||(isSpeaking()&&!interrupt))return false;
  aiBusy=true;
  try{
    let response=null, result=null;
    for(let attempt=0;attempt<3;attempt++){
      const variation=attempt===0?"":" Önceki cümle tekrar riski taşıdı. Bu kez farklı bir düşünce, kelime seçimi ve konuşma ritmi kullan; aynı fikri başka sözlerle tekrarlama.";
      response=await fetch("/api/ai/line",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({host,context:String(context||"").slice(0,900)+variation})
      });
      result=await response.json().catch(()=>({error:"AI sunucusundan okunabilir yanıt alınamadı."}));
      if(response.status!==409)break;
    }
    if(!response?.ok)throw new Error(result?.error||"AI sohbeti kullanılamıyor.");
    const line=String(result.text||"").trim().replace(/^["“”'\s]+|["“”'\s]+$/g,"").slice(0,500);
    if(!line)throw new Error("AI boş bir konuşma satırı döndürdü.");
    const spoke=await say(host,line,interrupt);
    if(spoke){hostTurn=host==="ali"?"veli":"ali";lastAutoDialogueAt=Date.now();nextAutoAttemptAt=0;}else{nextAutoAttemptAt=Date.now()+15000;}
    return spoke;
  }catch(e){
    const isViewerReply=String(context||"").includes("Gerçek TikTok yorumu/olayı:");
    if(!isViewerReply&&!interrupt&&!autoPaused){
      const offlineLine=nextOmegaOfflineLine(host);
      $("connectionText").textContent="Üretken AI anahtarı bağlı değil. Otopilot yerel özgün diyalog havuzuyla sürüyor; bu bölüm üretken AI değildir.";
      const spoke=await say(host,offlineLine,false);
      if(spoke){hostTurn=host==="ali"?"veli":"ali";lastAutoDialogueAt=Date.now();nextAutoAttemptAt=Date.now()+22000;}
      else nextAutoAttemptAt=Date.now()+15000;
      return spoke;
    }
    $("connectionText").textContent="Otomatik AI sohbeti beklemede: "+e.message;
    return false;
  }finally{aiBusy=false}
}
function renderEvent(e){
  if(e?.id&&!rememberLiveEvent(e.id))return;
  if(e.type==="like"){$("likeCount").textContent=String(e.likesReceived||0);return}
  if(e.type==="follow"){
    addFeed(comments,"➕ <b>"+esc(e.nickname)+"</b> takip etti.<small>Gerçek TikTok takip olayı</small>");
    enqueueReply({nickname:e.nickname,comment:"Gerçekten takip etti. Kısa ve samimi teşekkür et.",viewerMemory:e.viewerMemory,eventType:"follow"},true);return;
  }
  if(e.type==="share"){
    addFeed(comments,"↗️ <b>"+esc(e.nickname)+"</b> yayını paylaştı.<small>Gerçek TikTok paylaşım olayı</small>");
    enqueueReply({nickname:e.nickname,comment:"Yayını paylaştı. Kısa ve samimi teşekkür et.",viewerMemory:e.viewerMemory,eventType:"share"},true);return;
  }
  if(e.type==="comment"){
    const score=commentQualityScore(e.comment);
    addFeed(comments,"<b>"+esc(e.nickname)+"</b>: "+esc(e.comment)+"<small>"+(score>=3?"Seçilebilir yorum · "+score.toFixed(1)+" puan":"Yorum alındı · otomatik yanıta seçilmedi")+"</small>");
    if(score>=3)enqueueReply({nickname:e.nickname,comment:e.comment,viewerMemory:e.viewerMemory,eventType:"comment",score});
  }
  if(e.type==="gift"){
    addFeed(gifts,"🎁 <b>"+esc(e.nickname)+"</b> · "+esc(e.giftName)+" ×"+e.repeatCount+"<small>"+e.diamonds+" elmas · Gerçek TikTok hediyesi</small>");
    renderTop(e.topSupporters||[]);
    // Hediyeler yalnızca ekranda kaydedilir; sunucuların konuşmasını kesmez ve teşekkür kuyruğu oluşturmaz.
  }
}
function renderTop(items){const el=$("leaderboard");if(!items.length)return;el.innerHTML=items.map((x,i)=>'<div class="event">🏆 '+(i+1)+'. <b>'+esc(x.name)+'</b><small>'+x.diamonds+' elmas · '+x.gifts+' hediye</small></div>').join("")}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
let omegaWatchdogTimer=null,omegaWatchdogFailures=0,omegaWatchdogBusy=false;
function paintWatchdog(items,summary){
 const target=$("watchdogChecks");if(!target)return;
 target.replaceChildren();
 for(const item of items){
  const row=document.createElement("div");row.className="event";
  const heading=document.createElement("strong");heading.textContent=(item.ok?"● ":"● ")+item.label+" · "+(item.ok?"NORMAL":"SORUN");
  heading.style.color=item.ok?"#9de0a7":"#ff9a8e";
  const detail=document.createElement("small");detail.textContent=item.detail;
  row.append(heading,detail);target.append(row);
 }
 const status=$("watchdogStatus");if(status)status.textContent=summary;
}
async function runOmegaWatchdog(){
 if(omegaWatchdogBusy)return;
 omegaWatchdogBusy=true;
 const items=[];
 try{
  if(!navigator.onLine)throw new Error("Telefon internet bağlantısı çevrimdışı görünüyor.");
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),8000);
  let health,ready,tts;
  try{
   const responses=await Promise.all([
    fetch("/api/health",{cache:"no-store",signal:controller.signal,credentials:"same-origin"}),
    fetch("/api/ready",{cache:"no-store",signal:controller.signal,credentials:"same-origin"}),
    fetch("/api/tts/status",{cache:"no-store",signal:controller.signal,credentials:"same-origin"})
   ]);
   health=responses[0];ready=responses[1];tts=responses[2];
  }finally{clearTimeout(timeout)}
  if(!health.ok)throw new Error("Uygulama sağlık kontrolü HTTP "+health.status);
  if(!ready.ok)throw new Error("Hazırlık kontrolü HTTP "+ready.status);
  const [healthData,readyData,ttsData]=await Promise.all([health.json(),ready.json(),tts.json()]);
  items.push({label:"Uygulama sunucusu",ok:healthData.ok===true,detail:healthData.ok===true?"Sunucu sağlık uç noktası yanıt veriyor.":"Sunucu sağlık yanıtı beklenen durumda değil."});
  const checks=Array.isArray(readyData.checks)?readyData.checks:[];
  for(const id of ["storage","ai","tts","3d-models","media","rtmp","tiktok"]){
   const check=checks.find(x=>x.id===id);if(!check)continue;
   const ok=["ready","local"].includes(check.state)||(id==="media"&&check.state==="configured");
   items.push({label:check.label,ok,detail:check.detail});
  }
  items.push({label:"Ses motoru",ok:ttsData.ready===true,detail:ttsData.detail||ttsData.provider||"Ses motoru durumu alınamadı."});
  omegaWatchdogFailures=0;
  paintWatchdog(items,"Son otomatik kontrol: "+new Date().toLocaleTimeString("tr-TR")+" · "+items.filter(x=>x.ok).length+"/"+items.length+" kontrol olumlu. Ayar bulunması canlı yayının başladığını kanıtlamaz.");
 }catch(error){
  omegaWatchdogFailures++;
  paintWatchdog([{label:"Bağlantı denetimi",ok:false,detail:error.name==="AbortError"?"Sunucu 8 saniye içinde yanıt vermedi.":"Kontrol başarısız: "+(error.message||"bilinmeyen hata")}],
   "Otomatik denetim başarısız. "+Math.min(omegaWatchdogFailures,6)+" numaralı yeniden deneme döngüsü; bağlantı gelince tekrar kontrol edilecek.");
 }finally{
  omegaWatchdogBusy=false;
 }
}
function startOmegaWatchdog(){
 if(omegaWatchdogTimer)clearInterval(omegaWatchdogTimer);
 runOmegaWatchdog();
 omegaWatchdogTimer=setInterval(runOmegaWatchdog,45000);
}
window.addEventListener("online",()=>{const status=$("watchdogStatus");if(status)status.textContent="İnternet geri geldi. Sistem kontrolleri yenileniyor...";runOmegaWatchdog()});
window.addEventListener("offline",()=>paintWatchdog([{label:"Telefon internet bağlantısı",ok:false,detail:"Cihaz çevrimdışı. Gerçek yorum, AI ve yayın bağlantıları kullanılamaz."}],"İnternet bağlantısı bekleniyor."));
const OMEGA_SHOW_SEGMENTS = [
  { title:"Günün sohbeti", direction:"Günlük hayattan bir gözlem seç. İki arkadaşın doğal sohbeti gibi ilerle; küçük bir fikir ayrılığı ve samimi bir mizah kullan." },
  { title:"Merak köşesi", direction:"Bilim, teknoloji veya genel kültürden doğrulanabilir, zamansız bir merak konusu aç. Emin olmadığın bilgi veya rakam uydurma." },
  { title:"İki kafadarın kapışması", direction:"Goca Ali ve Küçük Veli aynı konuda farklı görüşler savunsun. Tatlı atışma olsun, hakaret ve yapay kahkaha olmasın." },
  { title:"Gündelik hayat", direction:"Yemek, yolculuk, spor, ev hayatı veya alışkanlıklardan bir konu seç. Somut ve kısa örneklerle konuş." },
  { title:"Mini hikâye", direction:"Üçüncü karakter oluşturmadan, iki sunucunun kendi başından geçmiş gibi iddia etmediği, açıkça hayalî kısa bir durum üzerinden sohbet et." },
  { title:"Kapanışa hazırlık", direction:"Sohbetin önceki ayrıntılarına dön, günün konuşmasından kısa bir sonuç çıkar ve izleyicilere doğal bir sonraki konu merakı bırak. Gerçek yayın kapanışı komutu verme." }
];
const omegaShowStartedAt=Date.now();
function omegaProgramSegments(){
 const program=omegaControlState?.program||"sohbet";
 const sets={
  sohbet:OMEGA_SHOW_SEGMENTS,
  "skeç":[
   {title:"Komik açılış",direction:"Goca Ali iddialı bir cümleyle girsin; Küçük Veli hemen açık bulsun."},
   {title:"Yanlış anlama",direction:"İki karakter aynı kelimeyi farklı anlasın. Üçüncü karakter ekleme."},
   {title:"Pazarlık atışması",direction:"Kısa, doğal ve karşılıklı pazarlık diyaloğu kur."},
   {title:"Beklenmedik dönüş",direction:"Yanlış anlaşılmanın komik sonucu ortaya çıksın."},
   {title:"Final esprisi",direction:"Önceki konuşmaya bağlı kısa bir final şakası yap."}
  ],
  ticaret:[
   {title:"Bugünün ticaret konusu",direction:"Hayvan, tarla, traktör veya çiftlik ticaretinden bir başlık seç."},
   {title:"Alış hesabı",direction:"Masraf, nakliye ve riskleri hesaba kat; doğrulanmamış güncel fiyat uydurma."},
   {title:"Pazarlık masası",direction:"Ali ile Veli farklı pazarlık stratejileri savunsun."},
   {title:"Kâr ve risk",direction:"Satış fiyatı, gider ve olası kârı ancak veri varsa sayısallaştır."},
   {title:"Ticaret dersi",direction:"Kısa, uygulanabilir bir sonuç çıkar."}
  ],
  bilgi:[
   {title:"Merak uyandıran soru",direction:"Zamansız, doğrulanabilir bir bilgi sorusu aç."},
   {title:"İki farklı tahmin",direction:"Ali ve Veli kendi tahminlerini söylesin; emin olmadıkları bilgiyi gerçek diye sunmasın."},
   {title:"Açıklama",direction:"Bilgiyi basit ve anlaşılır şekilde açıkla."},
   {title:"Günlük hayata bağla",direction:"Konuyu günlük hayattan bir örnekle anlat."},
   {title:"Kısa özet",direction:"En önemli bilgiyi tek cümleyle toparla."}
  ],
  yarışma:[
   {title:"Bilgi yarışması açılışı",direction:"İki sunucu birbirine kısa bir genel kültür sorusu yöneltsin."},
   {title:"İlk tahmin",direction:"Yanlış cevaplar da olabilir; mizahı karakterlerin atışmasından çıkar."},
   {title:"İkinci soru",direction:"Yeni ve cevabı bilinen bir soru sor."},
   {title:"Cevap ve açıklama",direction:"Doğru cevabı ve kısa gerekçesini açıkla."},
   {title:"İzleyici sorusu",direction:"Gerçek izleyici bağlantısı yoksa izleyici cevabı varmış gibi davranma."}
  ],
  belgesel:[
   {title:"Konuya giriş",direction:"Hayvancılık, tarım, kırsal yaşam veya üretim üzerine bir konu tanıt."},
   {title:"Arka plan",direction:"Genel ve doğrulanabilir bağlam ver; kaynak gerektiren iddiaları kesinleştirme."},
   {title:"Üretim ve emek",direction:"İşin günlük hayattaki uygulamasını iki sunucu üzerinden anlat."},
   {title:"Önemli ayrıntı",direction:"Bir teknik ayrıntıyı sade dille açıkla."},
   {title:"Sonuç",direction:"Kısa bir belgesel özetiyle bitir."}
  ]
 };
 return sets[program]||OMEGA_SHOW_SEGMENTS;
}
function currentShowSegment(){
  const elapsed=Math.max(0,Date.now()-omegaShowStartedAt),segments=omegaProgramSegments();
  const index=Math.floor(elapsed/(5*60*1000))%segments.length;
  return {...segments[index],number:index+1,elapsedMinutes:Math.floor(elapsed/60000)};
}
function renderDailyShowPlan(){
  const target=$("dailyShowPlan");if(!target)return;
  const active=currentShowSegment(),segments=omegaProgramSegments();
  target.replaceChildren();
  for(const [i,segment] of segments.entries()){
    const item=document.createElement("div");item.className="event";
    const title=document.createElement("strong");title.textContent=(i+1)+". "+segment.title+(i===active.number-1?" · ŞİMDİ":"");
    const detail=document.createElement("small");detail.textContent=segment.direction;
    item.append(title,detail);target.append(item);
  }
  const status=$("dailyShowStatus"),program=OMEGA_PROGRAM_NAMES[omegaControlState?.program||"sohbet"]||"Sohbet";
  if(status)status.textContent=program+" yayın akışı: "+active.title+" · "+active.elapsedMinutes+" dakikadır açık. Program bölümleri sırayla değişir.";
}
async function autopilotTick(){
 if(autoPaused||aiBusy||isSpeaking()||Date.now()<nextAutoAttemptAt)return;
 if(connected&&replyQueue.length){
  const item=takeNextReply();
  if(item){
  const m=item.viewerMemory||{};
  const returning=m.returning?" Bu izleyici daha önce de geldi; "+m.comments+" yorum, "+m.gifts+" hediye, "+m.diamonds+" elmas, "+(m.follows||0)+" takip ve "+(m.shares||0)+" paylaşım geçmişi var. Onu tanıdığını doğal ve ölçülü biçimde hissettir; geçmiş bilgileri peş peşe sayma.":"";
  const last=m.lastComment?" Önceki yorumu: "+String(m.lastComment).slice(0,160)+".": "";
  const gift=m.lastGift?" Daha önce gönderdiği son hediye: "+String(m.lastGift).slice(0,40)+".":"";
  const host=hostTurn==="ali"?"Goca Ali":"Küçük Veli";
  const other=hostTurn==="ali"?"Küçük Veli":"Goca Ali";
  const context="Şu anda cevap verecek sunucu "+host+". Diğer sunucu "+other+" dinliyor. Olay türü: "+item.eventType+". İzleyici adı: "+item.nickname+". Gerçek TikTok yorumu/olayı: "+item.comment+". Önce izleyicinin söylediğine doğrudan ve konuyla ilgili cevap ver; adıyla doğal hitap et. Ardından gerekiyorsa dinleyen sunucuya kısa bir soru veya pas at ki sohbet iki kişi arasında devam etsin. Hediye olayı için teşekkür etme ve sohbeti bölme. Yorum yoksa yorum varmış gibi davranma. Tek yanıtta yalnızca 1-3 kısa cümle kur. Standart Türkiye Türkçesi kullan; Ege şivesi kullanma. Goca Ali daha ağırbaşlı, mizahı güçlü ve kendinden emin; Küçük Veli daha hızlı, meraklı ve hazırcevap konuşsun. Tekrarlanan selamlama ve kalıplardan kaçın."+returning+last+gift+" Önceki konuşma: "+lastContext;
  const spoke=await askAI(hostTurn,context);if(!spoke)retryReply(item);return;
  }
 }
 if(Date.now()-lastAutoDialogueAt<22000)return;
 const active=hostTurn==="ali"?"Goca Ali":"Küçük Veli";
 const listener=hostTurn==="ali"?"Küçük Veli":"Goca Ali";
 const segment=currentShowSegment();renderDailyShowPlan();const dialoguePrompt="Canlı yayında iki sunuculu karşılıklı sohbeti sürdür. Şu an yayın bölümü: "+segment.title+". Bu bölümün yönü: "+segment.direction+" Şu an konuşma sırası "+active+" karakterinde; "+listener+" dinliyor. Dinleyen karakterin az önceki sözlerine doğrudan karşılık ver, ona soru sor veya esprili bir itiraz veya beklenmedik bir karşılık üret. Tek başına uzun monolog yapma. 1-3 kısa, canlı cümle kur; gerekirse konuşmayı diğer sunucuya pasla. Goca Ali ağırbaşlı, mizahı güçlü ve kendinden emin; Küçük Veli meraklı, hızlı ve hazırcevap olsun. Standart Türkiye Türkçesi kullan, Ege şivesi kullanma. Son konuşmanın fikrini, kelimelerini ve şakasını tekrarlama. Önceki konuşma: "+lastContext;
 await askAI(hostTurn,dialoguePrompt);
}
function monitorBargeIn(){
  // Hiçbir izleyici olayı sunucunun cümlesini kesmez.
  return;
}
function startAutopilot(){if(autoTimer||autoPaused)return;autoTimer=setInterval(autopilotTick,2000)}
let viewerRefreshTimer=null;
async function refreshViewerMemory(){
  const target=$("viewerMemory");if(!target)return;
  try{
    const response=await fetch("/api/viewers",{credentials:"same-origin"});
    if(!response.ok)throw new Error(response.status===401?"Özel stüdyo oturumu kapalı.":"İzleyici geçmişi alınamadı.");
    const data=await response.json();const viewers=Array.isArray(data.viewers)?data.viewers:[];
    $("rememberedViewerCount").textContent=String(viewers.length);
    $("returningViewerCount").textContent=String(viewers.filter(v=>Number(v.comments||0)+Number(v.gifts||0)+Number(v.follows||0)+Number(v.shares||0)>1).length);
    target.replaceChildren();
    if(!viewers.length){const empty=document.createElement("p");empty.className="empty";empty.textContent="Henüz gerçek izleyici geçmişi yok.";target.append(empty)}
    for(const viewer of viewers.slice(0,12)){
      const item=document.createElement("div");item.className="event viewer-memory-card";
      const title=document.createElement("strong");title.textContent=(viewer.nickname||viewer.username||"İzleyici")+(viewer.username?" · @"+viewer.username:"");
      const stats=document.createElement("small");stats.textContent="💬 "+Number(viewer.comments||0)+" yorum · 🎁 "+Number(viewer.gifts||0)+" hediye · 💎 "+Number(viewer.diamonds||0)+" elmas · ➕ "+Number(viewer.follows||0)+" takip · ↗️ "+Number(viewer.shares||0)+" paylaşım";
      item.append(title,stats);
      if(viewer.lastComment){const comment=document.createElement("p");comment.className="viewer-last-comment";comment.textContent="Son yorum: "+viewer.lastComment;item.append(comment)}
      if(viewer.lastGift){const gift=document.createElement("small");gift.textContent="Son hediye: "+viewer.lastGift;item.append(gift)}
      target.append(item);
    }
    $("viewerMemoryStatus").textContent=viewers.length?"Gerçek TikTok hesap geçmişi güncel. En son görülen 12 hesap listeleniyor.":"Kayıtlı gerçek izleyici yok; sahte hesap oluşturulmadı.";
  }catch(error){$("viewerMemoryStatus").textContent=error.message||"İzleyici geçmişi şu anda alınamıyor."}
}
function scheduleViewerMemoryRefresh(){if(viewerRefreshTimer)clearTimeout(viewerRefreshTimer);viewerRefreshTimer=setTimeout(refreshViewerMemory,1500)}
function listen(){source=new EventSource("/api/stream");source.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.type==="event"){if(m.payload?.at)latestLiveStatus.lastEventAt=m.payload.at;renderEvent(m.payload);scheduleViewerMemoryRefresh();refreshConnectionText()}if(m.type==="status"){setStatus(m.payload);if(!m.payload.connected)scheduleReconnect();else{reconnectAttempt=0;if(reconnectTimer){clearTimeout(reconnectTimer);reconnectTimer=null}}}};source.onerror=()=>{$("connectionText").textContent="Stüdyo sunucusuyla olay akışı yeniden bağlanıyor. TikTok bağlantı durumu ayrıca kontrol ediliyor."}}
$("connect").onclick=()=>connect();$("disconnect").onclick=disconnect;
$("speakAli").onclick=()=>say("ali","Veli kardeşim, bugün yayınımıza katılan herkese hoş geldiniz diyorum! Bakalım bugün neler konuşacağız.");
$("speakVeli").onclick=()=>say("veli","Ali abi, ben hazırım! Ama bu sefer sözü biraz da izleyicilerimize bırakalım.");
$("stop").onclick=()=>{autoPaused=true;if(autoTimer){clearInterval(autoTimer);autoTimer=null}if(bargeTimer){clearInterval(bargeTimer);bargeTimer=null}stopCurrentSpeech();$("autoToggle").textContent="OTOPİLOTU DEVAM ETTİR";$("connectionText").textContent="Otopilot duraklatıldı. Gerçek yorum ve hediyeler alınmaya devam eder."};
$("autoToggle").onclick=()=>{autoPaused=!autoPaused;if(autoPaused){if(autoTimer){clearInterval(autoTimer);autoTimer=null}if(bargeTimer){clearInterval(bargeTimer);bargeTimer=null}stopCurrentSpeech();$("autoToggle").textContent="OTOPİLOTU DEVAM ETTİR"}else{startAutopilot();$("autoToggle").textContent="OTOPİLOTU DURAKLAT"}};
$("previewAI").onclick=async()=>{
  const button=$("previewAI"),status=$("aiPreviewStatus");
  if(button.disabled)return;
  button.disabled=true;button.textContent="AI TEST EDİLİYOR...";
  status.textContent="Sunucu AI sağlayıcısına bağlanıyor. Bu test yayın yapmaz, ses üretmez ve konuşma geçmişine kayıt eklemez.";
  try{
    const response=await fetch("/api/ai/line",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({host:"ali",context:"Yalnızca Goca Ali ve Küçük Veli'nin eğlence stüdyosunda yaptığı doğal sohbet için kısa, özgün bir örnek replik üret. Gerçek izleyici veya canlı yayın olayı varmış gibi davranma."})});
    const result=await response.json().catch(()=>({error:"Sunucudan okunabilir yanıt alınamadı."}));
    if(!response.ok)throw new Error(result.error||"AI testi başarısız.");
    status.textContent="AI bağlantısı çalışıyor. Örnek replik (yayınlanmadı): "+String(result.text||"").slice(0,500);
  }catch(error){status.textContent="AI testi başarısız: "+(error.message||"Bilinmeyen hata");}
  finally{button.disabled=false;button.textContent="AI DİYALOĞUNU TEST ET"}
};
$("sayManual").onclick=()=>{const t=$("manualLine").value.trim();if(t){say("ali",t);$("manualLine").value=""}};
$("username").value=savedUsername()||"2kafadaralsat";
function refreshReadiness(){
  fetch("/api/ready").then(r=>r.json()).then(data=>{
    const target=$("readinessChecks");if(!target)return;
    target.replaceChildren();
    const labels={ready:"HAZIR",configured:"AYARLI",local:"YEREL MOTOR",waiting:"BEKLENİYOR","needs-config":"AYAR GEREKİYOR",manual:"MANUEL KOŞUL"};
    for(const check of data.checks||[]){
      const item=document.createElement("div");item.className="event";
      const heading=document.createElement("strong");heading.textContent=check.label+" · "+(labels[check.state]||"KONTROL");
      const detail=document.createElement("div");detail.textContent=check.detail;
      item.append(heading,detail);target.append(item);
    }
  }).catch(()=>{
    const target=$("readinessChecks");if(target)target.textContent="Hazırlık bilgisi alınamadı. Sunucu bağlantısını kontrol et.";
  });
}

let omegaControlState={schedule:[],drafts:[]};
const OMEGA_DAY_NAMES=["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
const OMEGA_PROGRAM_NAMES={sohbet:"İki Kafadar Sohbet","skeç":"Komedi Skeçi",ticaret:"Al-Sat ve Ticaret",bilgi:"Merak ve Bilgi",yarışma:"Yarışma",belgesel:"Belgesel"};
async function omegaControlPost(payload){
 const response=await fetch("/api/omega/control",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||"OMEGA kontrol işlemi tamamlanamadı.");
 return data;
}
function renderOmegaSchedule(){
 const target=$("omegaScheduleList");if(!target)return;target.replaceChildren();
 if(!omegaControlState.schedule.length){const p=document.createElement("p");p.className="empty";p.textContent="Henüz çizelge kaydı yok.";target.append(p);return}
 const sorted=omegaControlState.schedule.slice().sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time));
 for(const item of sorted){const row=document.createElement("div");row.className="event";row.textContent=OMEGA_DAY_NAMES[item.day]+" · "+item.time+" · "+(OMEGA_PROGRAM_NAMES[item.program]||item.program);target.append(row)}
}
function renderOmegaDrafts(drafts){
 const target=$("omegaDraftList");if(!target)return;target.replaceChildren();
 if(!drafts?.length){const p=document.createElement("p");p.className="empty";p.textContent="Henüz paylaşım taslağı yok.";target.append(p);return}
 for(const draft of drafts){const row=document.createElement("div");row.className="event";const title=document.createElement("b");title.textContent=(draft.platform||"").toUpperCase()+" · "+draft.title;const caption=document.createElement("p");caption.textContent=draft.caption;const state=document.createElement("small");state.textContent="TASLAK · "+new Date(draft.createdAt).toLocaleString("tr-TR")+" · Otomatik paylaşım yapılmadı";row.append(title,caption,state);target.append(row)}
}
async function loadOmegaControlTower(){
 const status=$("omegaControlStatus");if(!status)return;
 try{
  const response=await fetch("/api/omega/control",{cache:"no-store",credentials:"same-origin"});
  if(!response.ok)throw new Error(response.status===401?"Özel stüdyo oturumu gerekli.":"Kontrol kulesi verileri alınamadı.");
  const data=await response.json();omegaControlState.program=data.program||"sohbet";omegaControlState.studioMood=data.studioMood||"warm";window.__omegaPendingStudioMood=omegaControlState.studioMood;omegaControlState.schedule=data.schedule||[];omegaControlState.drafts=data.drafts||[];
  $("omegaProgram").value=omegaControlState.program;$("omegaMood").value=omegaControlState.studioMood;window.Omega3D?.setStudioMood?.(omegaControlState.studioMood);renderDailyShowPlan();
  renderOmegaSchedule();renderOmegaDrafts(data.drafts||[]);
  const m=data.metrics||{};
  $("omegaAnalyticsStatus").textContent="Gerçek kayıtlar · "+(m.today||"bugün")+" · Platform dışı tahmin yok.";
  const metrics=[["Kaydedilen replik",m.savedDialogueLines],["Sohbet hafızası",m.rememberedTurns],["Konu başlığı",m.topics],["Gerçek olay",m.realEvents],["Gerçek yorum",m.comments],["Hediye olayı",m.gifts],["Kayıtlı izleyici",m.viewers]];
  const metricTarget=$("omegaAnalyticsMetrics");metricTarget.replaceChildren();
  for(const [label,value] of metrics){const item=document.createElement("div");item.className="event";item.textContent=label+": "+Number(value||0);metricTarget.append(item)}
  $("omegaPublisherStatus").textContent="Taslak arşivi açık. TikTok LIVE yorumları: "+(data.integrations?.tiktokLiveComments==="not_connected"?"bağlı değil":"bağlı")+" · YouTube canlı sohbeti: "+(data.integrations?.youtubeLiveChat==="not_connected"?"bağlı değil":"bağlı")+". Otomatik paylaşım kapalı.";
  status.textContent="Kontrol kulesi hazır · "+(OMEGA_PROGRAM_NAMES[data.program]||data.program)+" · Ücretsiz mod · Otomatik yayın ve paylaşım kapalı.";
 }catch(error){status.textContent=error.message;$("omegaAnalyticsStatus").textContent="Analiz alınamadı: "+error.message}
}
function setupOmegaControlTower(){
 if(window.omegaControlTowerReady)return;window.omegaControlTowerReady=true;
 $("omegaSaveProgram")?.addEventListener("click",async()=>{
  const button=$("omegaSaveProgram");button.disabled=true;
  try{const program=$("omegaProgram").value;await omegaControlPost({action:"set_program",program});omegaControlState.program=program;renderDailyShowPlan();$("omegaControlStatus").textContent="Program türü kaydedildi. Günlük yayın akışı "+(OMEGA_PROGRAM_NAMES[program]||program)+" formatına geçti."}
  catch(e){$("omegaControlStatus").textContent=e.message}finally{button.disabled=false}
 });
 $("omegaSaveMood")?.addEventListener("click",async()=>{
  const button=$("omegaSaveMood");button.disabled=true;
  try{const mood=$("omegaMood").value;await omegaControlPost({action:"set_mood",mood});const applied=window.Omega3D?.setStudioMood?.(mood);$("omegaControlStatus").textContent=applied?"Stüdyo ışık profili kaydedildi ve 3D sahneye uygulandı.":"Işık profili kaydedildi. 3D sahne henüz yüklenmedi; sahneyi açınca yeniden uygula."}
  catch(e){$("omegaControlStatus").textContent=e.message}finally{button.disabled=false}
 });
 document.querySelectorAll("[data-omega-emotion]").forEach(button=>button.addEventListener("click",()=>{
  const emotion=button.dataset.omegaEmotion;window.Omega3D?.setHostEmotion?.("ali",emotion);window.Omega3D?.setHostEmotion?.("veli",emotion);
  $("omegaControlStatus").textContent="Goca Ali ve Küçük Veli için "+emotion+" yüz ifadesi uygulandı. Bu, sahne önizlemesidir.";
 }));
 $("omegaAddSchedule")?.addEventListener("click",()=>{
  omegaControlState.schedule.push({day:Number($("omegaScheduleDay").value),time:$("omegaScheduleTime").value,program:$("omegaScheduleProgram").value});
  omegaControlState.schedule=omegaControlState.schedule.slice(0,14);renderOmegaSchedule();
 });
 $("omegaSaveSchedule")?.addEventListener("click",async()=>{
  const button=$("omegaSaveSchedule");button.disabled=true;
  try{const data=await omegaControlPost({action:"save_schedule",schedule:omegaControlState.schedule});omegaControlState.schedule=data.control.schedule||[];renderOmegaSchedule();$("omegaControlStatus").textContent="Haftalık yayın çizelgesi Neon kalıcı kaydına gönderildi. Bu çizelge yayın başlatmaz."}
  catch(e){$("omegaControlStatus").textContent=e.message}finally{button.disabled=false}
 });
 $("omegaCreateDraft")?.addEventListener("click",async()=>{
  const button=$("omegaCreateDraft");button.disabled=true;
  try{
   const data=await omegaControlPost({action:"create_draft",platform:$("omegaDraftPlatform").value,title:$("omegaDraftTitle").value,caption:$("omegaDraftCaption").value});
   omegaControlState.drafts=data.control.drafts||[];renderOmegaDrafts(omegaControlState.drafts);$("omegaDraftTitle").value="";$("omegaDraftCaption").value="";
   $("omegaPublisherStatus").textContent="Taslak kaydedildi. Hiçbir sosyal medya hesabına gönderilmedi.";
  }catch(e){$("omegaPublisherStatus").textContent=e.message}finally{button.disabled=false}
 });
 void loadOmegaControlTower();
}

let studioBooted=false;
async function bootStudio(){
  if(studioBooted)return;
  studioBooted=true;
  window.dispatchEvent(new Event("mhr:studio-ready"));
  $("studioLockStatus").textContent="Özel stüdyo oturumu açıldı. Bağlantılar yükleniyor...";
  $("studioLock").classList.add("unlocked");
  setupOmegaControlTower();
  listen();
  refreshViewerMemory();
  setInterval(refreshViewerMemory,60000);
  fetch("/api/tts/status").then(r=>r.json()).then(s=>{$("voiceStatus").textContent=s.ready?(s.provider==="local-espeak-ng"?"Sunucu Türkçe ses motoru hazır. Ali ve Veli ayrı tonlarda konuşur; yayın sesi WebRTC ses kanalına eklenir.":"Bulut TTS motoru hazır: "+s.model):(s.detail||"Ses motoru hazır değil; sunucu TTS ayarlarını kontrol et.")}).catch(()=>{$("voiceStatus").textContent="Ses motoru durumu alınamadı."});
  fetch("/api/status").then(r=>r.json()).then(s=>{setStatus(s);renderTop(s.topSupporters||[]);if(!autoTimer&&!autoPaused){startAutopilot();$("autoToggle").textContent="OTOPİLOTU DURAKLAT"}}).catch(()=>{});
  fetch("/api/events").then(r=>r.json()).then(items=>items.reverse().forEach(renderEvent)).catch(()=>{});
  refreshReadiness();setInterval(refreshReadiness,30000);startOmegaWatchdog();renderDailyShowPlan();setInterval(renderDailyShowPlan,30000);
  refreshBroadcastStatus();setInterval(refreshBroadcastStatus,10000);
}
$("logoutStudio").onclick=async()=>{try{await fetch("/api/logout",{method:"POST",credentials:"same-origin"});}finally{window.location.reload()}};
$("unlockStudio").onclick=async()=>{
  const token=$("adminToken").value.trim();
  if(!token){$("studioLockStatus").textContent="Stüdyo erişim anahtarını gir.";return}
  $("unlockStudio").disabled=true;
  $("studioLockStatus").textContent="Anahtar doğrulanıyor...";
  try{
    const response=await fetch("/api/session",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({token})});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error||"Giriş yapılamadı.");
    $("studioLockStatus").textContent="Giriş başarılı. Özel stüdyo açılıyor...";
    await bootStudio();
  }catch(error){$("studioLockStatus").textContent=error.message}
  finally{$("unlockStudio").disabled=false}
};
fetch("/api/status",{credentials:"same-origin"}).then(r=>{if(r.ok)return bootStudio();$("studioLockStatus").textContent="Stüdyo kilitli. Sunucuda tanımlı OMEGA_ADMIN_TOKEN anahtarını gir."}).catch(()=>{$("studioLockStatus").textContent="Sunucuya ulaşılamadı. Dağıtımın çalıştığını kontrol et."});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
let mhrInstallPrompt=null;
const mhrInstallButton=$("installMhrApp");
const mhrInstallStatus=$("installMhrStatus");
function mhrIsInstalled(){
 return window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone===true;
}
if(mhrInstallButton&&mhrInstallStatus){
 if(mhrIsInstalled()){mhrInstallButton.hidden=true;mhrInstallStatus.textContent="MHR AI TV bu cihaza uygulama olarak kurulmuş."}
 window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();mhrInstallPrompt=event;
  mhrInstallButton.textContent="MHR AI TV'Yİ KUR";
  mhrInstallStatus.textContent="Kurulum hazır. Düğmeye dokun.";
 });
 mhrInstallButton.addEventListener("click",async()=>{
  if(mhrIsInstalled()){mhrInstallButton.hidden=true;mhrInstallStatus.textContent="Uygulama zaten kurulu.";return}
  if(!mhrInstallPrompt){
   mhrInstallStatus.textContent=/Android/i.test(navigator.userAgent)
    ?"Chrome menüsü ⋮ > Ana ekrana ekle veya Uygulamayı yükle yolunu kullan."
    :"Chrome/Edge menüsü > Uygulamayı yükle veya Bu siteyi uygulama olarak yükle yolunu kullan.";
   return;
  }
  const prompt=mhrInstallPrompt;mhrInstallPrompt=null;
  await prompt.prompt();
  const choice=await prompt.userChoice;
  mhrInstallStatus.textContent=choice?.outcome==="accepted"?"Kurulum başlatıldı.":"Kurulum ertelendi; istediğinde tekrar deneyebilirsin.";
 });
 window.addEventListener("appinstalled",()=>{
  mhrInstallButton.hidden=true;mhrInstallStatus.textContent="MHR AI TV bu cihaza kuruldu.";
 });
}
const FIVE_HOUR_MS=5*60*60*1000;
const FIVE_HOUR_STORAGE_KEY="omega_five_hour_broadcast_started_at";
let fiveHourTimer=null;
function renderFiveHourStatus(){
 const el=$("fiveHourStatus");if(!el)return;
 let started=0;try{started=Number(localStorage.getItem(FIVE_HOUR_STORAGE_KEY)||0)}catch{}
 if(!started){el.textContent="5 saatlik yayın hedefi: Henüz başlamadı.";return}
 const elapsed=Math.max(0,Date.now()-started),remaining=Math.max(0,FIVE_HOUR_MS-elapsed);
 const fmt=ms=>{const total=Math.floor(ms/1000);return [Math.floor(total/3600),Math.floor(total%3600/60),total%60].map(n=>String(n).padStart(2,"0")).join(":")};
 el.textContent=remaining>0?"5 saatlik yayın hedefi: "+fmt(elapsed)+" geçti · "+fmt(remaining)+" kaldı.": "5 saatlik yayın hedefi tamamlandı. Yayın otomatik durdurulmadı; istersen devam edebilir.";
}
function startFiveHourClock(serverStartedAt){
 const serverStart=Date.parse(serverStartedAt||"");
 try{
  if(Number.isFinite(serverStart)&&serverStart>0)localStorage.setItem(FIVE_HOUR_STORAGE_KEY,String(serverStart));
  else if(!localStorage.getItem(FIVE_HOUR_STORAGE_KEY))localStorage.setItem(FIVE_HOUR_STORAGE_KEY,String(Date.now()));
 }catch{}
 renderFiveHourStatus();
 if(!fiveHourTimer)fiveHourTimer=setInterval(renderFiveHourStatus,1000);
}
function stopFiveHourClock(){
 if(fiveHourTimer){clearInterval(fiveHourTimer);fiveHourTimer=null}
 try{localStorage.removeItem(FIVE_HOUR_STORAGE_KEY)}catch{}
 renderFiveHourStatus();
}
async function refreshBroadcastStatus(){
  try{
    const r=await fetch("/api/broadcast/status");const s=await r.json();
    $("broadcastStatus").textContent=s.running?"FFmpeg RTMP aktarımı çalışıyor.":(s.error||"RTMP aktarımı kapalı.");
    if(s.running)startFiveHourClock(s.startedAt);else stopFiveHourClock();
    $("ingestLink").textContent=s.ingestUrl?"Medya kaynağı yayın sayfası: "+s.ingestUrl:"MediaMTX adresi sunucuya MEDIAMTX_PUBLIC_URL olarak tanımlanmalı.";
    if(s.ingestUrl){$("ingestLink").innerHTML='Medya kaynağı yayın sayfası: <a target="_blank" rel="noopener" href="'+esc(s.ingestUrl)+'">'+esc(s.ingestUrl)+'</a>'}
  }catch{$("broadcastStatus").textContent="Yayın sunucusu durumu alınamadı."}
}
$("startBroadcast").onclick=async()=>{
  const serverUrl=$("rtmpServer").value.trim(),streamKey=$("rtmpKey").value.trim();
  if(!mediaPc||mediaPc.connectionState!=="connected")return alert("Önce GÖRÜNTÜ + MİKROFONU BAĞLA düğmesiyle gerçek medya kaynağını bağla.");
  if(!serverUrl||!streamKey)return alert("TikTok RTMP sunucu adresi ve yayın anahtarını gir.");
  $("startBroadcast").disabled=true;$("broadcastStatus").textContent="RTMP aktarımı başlatılıyor...";
  try{const r=await fetch("/api/broadcast/start",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({serverUrl,streamKey})});const j=await r.json();if(!r.ok)throw new Error(j.error||"Aktarım başlatılamadı.");$("broadcastStatus").textContent=j.message;$("rtmpKey").value="";await refreshBroadcastStatus()}catch(e){$("broadcastStatus").textContent=e.message}finally{$("startBroadcast").disabled=false}
};
$("stopBroadcast").onclick=async()=>{
  try{const r=await fetch("/api/broadcast/stop",{method:"POST",credentials:"same-origin"});const j=await r.json();if(!r.ok)throw new Error(j.error);$("broadcastStatus").textContent="RTMP aktarımı durduruldu.";stopFiveHourClock()}catch(e){$("broadcastStatus").textContent=e.message}
};

let mediaPc=null, mediaStream=null, mediaCanvasStream=null, mediaResourceUrl="", mediaAuthorization="", drawFrame=0, mediaDisconnectTimer=0;
function drawBroadcastScene(){
  const canvas=$("broadcastCanvas");if(!canvas)return;
  const ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height,t=performance.now()/1000;
  // Prefer the real Three.js scene for outgoing video whenever both rigged hosts are loaded.
  const stage3d=window.Omega3D;
  const stageCanvas=stage3d?.getCanvas?.();
  if(stageCanvas){
    try{
      ctx.drawImage(stageCanvas,0,0,w,h);
      const top=ctx.createLinearGradient(0,0,0,115);
      top.addColorStop(0,"rgba(3,7,13,.78)");top.addColorStop(1,"rgba(3,7,13,0)");
      ctx.fillStyle=top;ctx.fillRect(0,0,w,115);
      ctx.textAlign="left";ctx.fillStyle="#e9d1a5";ctx.font="700 22px system-ui";
      ctx.fillText("MHR AI TV",48,48);
      ctx.fillStyle="#fff";ctx.font="600 13px system-ui";ctx.fillText("GOCA ALİ  •  KÜÇÜK VELİ",50,72);
      const bottom=ctx.createLinearGradient(0,h-105,0,h);
      bottom.addColorStop(0,"rgba(3,7,13,0)");bottom.addColorStop(1,"rgba(3,7,13,.88)");
      ctx.fillStyle=bottom;ctx.fillRect(0,h-105,w,105);
      ctx.textAlign="center";ctx.fillStyle="#f2dfbd";ctx.font="700 18px Georgia,serif";
      ctx.fillText("MHR AI TV • CANLI STÜDYO",w/2,h-28);
      ctx.textAlign="left";ctx.fillStyle="#e9d1a5";ctx.font="700 12px system-ui";ctx.fillText("STÜDYO YAYINI",64,104);
      ctx.fillStyle="#d95757";ctx.beginPath();ctx.arc(46,100,5,0,Math.PI*2);ctx.fill();
      return;
    }catch(error){console.warn("3D yayın görüntüsü alınamadı, güvenli stüdyo yedeğine dönülüyor.",error)}
  }
  // Reuse the saved OMEGA AI TV studio reference as the visual fallback when rigged 3D models are absent.
  if(omegaStudioImage.complete&&omegaStudioImage.naturalWidth){
    try{
      ctx.drawImage(omegaStudioImage,0,0,w,h);
      const shade=ctx.createLinearGradient(0,0,0,h);shade.addColorStop(0,"rgba(3,7,13,.18)");shade.addColorStop(1,"rgba(3,7,13,.58)");
      ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#e9d1a5";ctx.font="700 22px system-ui";ctx.textAlign="left";ctx.fillText("AL-SAT PEŞİNDE AI TV",48,48);
      ctx.fillStyle="#fff";ctx.font="600 13px system-ui";ctx.fillText("GOCA ALİ  •  KÜÇÜK VELİ",50,72);
      ctx.fillStyle="#d95757";ctx.beginPath();ctx.arc(34,100,5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#f2dfbd";ctx.font="700 18px Georgia,serif";ctx.textAlign="center";ctx.fillText("İKİ KAFADAR • STÜDYO REFERANS GÖRÜNTÜSÜ",w/2,h-28);
      return;
    }catch(error){console.warn("Kayıtlı stüdyo görseli yayın tuvaline aktarılamadı; yerel yedek sahne kullanılacak.",error)}
  }
  const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,"#090e18");bg.addColorStop(.55,"#182433");bg.addColorStop(1,"#05080d");ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  const wall=ctx.createLinearGradient(0,70,0,540);wall.addColorStop(0,"#1c2a3b");wall.addColorStop(1,"#080d15");ctx.fillStyle=wall;ctx.fillRect(0,70,w,470);
  ctx.strokeStyle="rgba(211,174,111,.45)";ctx.lineWidth=2;ctx.strokeRect(55,100,w-110,385);
  ctx.textAlign="center";ctx.fillStyle="#e9d1a5";ctx.font="700 30px Georgia,serif";ctx.fillText("İKİ KAFADAR AI TV OMEGA",w/2,143);ctx.fillStyle="rgba(229,236,245,.7)";ctx.font="600 13px system-ui";ctx.fillText("TALK SHOW",w/2,167);
  if(studioLightsOn){for(const x of [160,640,1120]){const glow=ctx.createRadialGradient(x,100,2,x,100,155);glow.addColorStop(0,"rgba(255,221,169,.34)");glow.addColorStop(1,"rgba(255,221,169,0)");ctx.fillStyle=glow;ctx.fillRect(x-155,0,310,290);ctx.fillStyle="#f3d7aa";ctx.beginPath();ctx.ellipse(x,38,34,8,0,0,Math.PI*2);ctx.fill()}}
  const hostData=[{id:"aliAvatar",host:"ali",name:"GOCA ALİ"},{id:"veliAvatar",host:"veli",name:"KÜÇÜK VELİ"}];
  let frames;if(cameraMode==="ali")frames=[{...hostData[0],x:330,y:190,w:610,h:385,large:true},{...hostData[1],x:1000,y:330,w:215,h:145,large:false}];else if(cameraMode==="veli")frames=[{...hostData[1],x:330,y:190,w:610,h:385,large:true},{...hostData[0],x:1000,y:330,w:215,h:145,large:false}];else frames=[{...hostData[0],x:105,y:195,w:465,h:340,large:true},{...hostData[1],x:710,y:195,w:465,h:340,large:true}];
  for(const host of frames){const img=$(host.id),active=currentSpeakingHost===host.host,x=host.x,y=host.y,iw=host.w,ih=host.h;ctx.save();ctx.shadowColor=active?"rgba(224,181,112,.42)":"rgba(0,0,0,.5)";ctx.shadowBlur=active?30:18;ctx.fillStyle="#0b111a";ctx.fillRect(x-7,y-7,iw+14,ih+14);ctx.shadowBlur=0;ctx.strokeStyle=active?"#d9b477":"rgba(210,220,232,.28)";ctx.lineWidth=active?3:1;ctx.strokeRect(x-5,y-5,iw+10,ih+10);ctx.beginPath();ctx.rect(x,y,iw,ih);ctx.clip();
    if(img&&img.complete&&img.naturalWidth){const scale=Math.max(iw/img.naturalWidth,ih/img.naturalHeight)*(active?1.025:1),sw=iw/scale,sh=ih/scale,sx=(img.naturalWidth-sw)/2,sy=(img.naturalHeight-sh)/2;ctx.drawImage(img,sx,sy,sw,sh,x,y+Math.sin(t*(active?1.3:.45))*(active?1.2:.3),iw,ih);const shade=ctx.createLinearGradient(0,y,0,y+ih);shade.addColorStop(.48,"rgba(4,8,14,0)");shade.addColorStop(1,"rgba(4,8,14,.76)");ctx.fillStyle=shade;ctx.fillRect(x,y,iw,ih)}else{const p=ctx.createLinearGradient(x,y,x+iw,y+ih);p.addColorStop(0,"#27374a");p.addColorStop(1,"#101722");ctx.fillStyle=p;ctx.fillRect(x,y,iw,ih);ctx.textAlign="center";ctx.fillStyle="#e8d5b2";ctx.font="600 20px system-ui";ctx.fillText(host.name,x+iw/2,y+ih/2);ctx.fillStyle="#aab5c2";ctx.font="12px system-ui";ctx.fillText("Sunucu fotoğrafını panelden yükle",x+iw/2,y+ih/2+25)}
    ctx.fillStyle="rgba(5,10,17,.92)";ctx.fillRect(x,y+ih-(host.large?54:34),iw,host.large?54:34);ctx.fillStyle="#d5ae70";ctx.fillRect(x,y+ih-(host.large?54:34),4,host.large?54:34);ctx.textAlign="left";ctx.fillStyle="#f3ead9";ctx.font=host.large?"700 17px system-ui":"700 12px system-ui";ctx.fillText(host.name,x+16,y+ih-(host.large?22:13));ctx.restore()}
  const floor=ctx.createLinearGradient(0,535,0,h);floor.addColorStop(0,"#18202a");floor.addColorStop(1,"#070a10");ctx.fillStyle=floor;ctx.fillRect(0,535,w,h-535);
  ctx.fillStyle="rgba(5,9,15,.96)";ctx.beginPath();ctx.moveTo(45,565);ctx.lineTo(1235,565);ctx.lineTo(1165,690);ctx.lineTo(115,690);ctx.closePath();ctx.fill();ctx.strokeStyle="rgba(214,177,116,.72)";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(45,565);ctx.lineTo(1235,565);ctx.stroke();ctx.textAlign="center";ctx.fillStyle="#dfc18f";ctx.font="700 17px Georgia,serif";ctx.fillText("İKİ KAFADAR AI TV OMEGA  •  İKİ KAFADAR",w/2,632);
  const vignette=ctx.createRadialGradient(w/2,h/2,170,w/2,h/2,780);vignette.addColorStop(.45,"rgba(0,0,0,0)");vignette.addColorStop(1,"rgba(0,0,0,.48)");ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);ctx.textAlign="left";ctx.fillStyle="#e9d1a5";ctx.font="700 12px system-ui";ctx.fillText("STÜDYO YAYINI",64,42);ctx.fillStyle="#d95757";ctx.beginPath();ctx.arc(46,38,5,0,Math.PI*2);ctx.fill();
}
document.querySelectorAll(".camera-choice").forEach(button=>button.addEventListener("click",()=>{cameraMode=button.dataset.camera;window.Omega3D?.setCamera?.(cameraMode);document.querySelectorAll(".camera-choice").forEach(x=>x.classList.toggle("active",x===button));const labels={wide:"Genel stüdyo planı",ali:"Goca Ali yakın planı",veli:"Küçük Veli yakın planı"};$("cameraStatus").textContent=labels[cameraMode]+" seçildi. Seçim yayın görüntüsüne uygulanır.";drawBroadcastScene()}));
$("studioLights").onclick=()=>{studioLightsOn=!studioLightsOn;$("studioLights").textContent=studioLightsOn?"IŞIKLARI KAPAT":"IŞIKLARI AÇ";$("cameraStatus").textContent=studioLightsOn?"Stüdyo ışıkları açık.":"Stüdyo ışıkları kapalı.";drawBroadcastScene()};
let localRecorder=null,localRecorderChunks=[],localRecordMicStream=null,localRecordCanvasStream=null,localRecordObjectUrl="";
async function startLocalRecording(){
 if(localRecorder&&localRecorder.state==="recording")return;
 if(mediaPc)throw new Error("Canlı aktarım açıkken ayrı kayıt başlatılamaz. Önce canlı aktarımı durdur.");
 if(!window.MediaRecorder)throw new Error("Bu tarayıcı yerel WebM video kaydını desteklemiyor. Güncel Chrome veya Edge kullan.");
 const canvas=$("broadcastCanvas");
 if(!canvas)throw new Error("Yayın sahnesi bulunamadı.");
 $("recordStart").disabled=true;
 $("recordStatus").textContent="Kayıt hazırlanıyor. Mikrofon izni istenebilir...";
 try{
  if(!mediaAudioContext||mediaAudioContext.state==="closed")mediaAudioContext=new (window.AudioContext||window.webkitAudioContext)();
  await mediaAudioContext.resume();
  if(!mediaMixDestination)mediaMixDestination=mediaAudioContext.createMediaStreamDestination();
  let micReady=false;
  try{
   localRecordMicStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
   mediaMicSource=mediaAudioContext.createMediaStreamSource(localRecordMicStream);
   mediaMicSource.connect(mediaMixDestination);micReady=true;
  }catch(error){
   localRecordMicStream=null;
  }
  drawBroadcastScene();
  localRecordCanvasStream=canvas.captureStream(30);
  const tracks=[...localRecordCanvasStream.getVideoTracks(),...mediaMixDestination.stream.getAudioTracks()];
  const stream=new MediaStream(tracks);
  const supported=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(type=>MediaRecorder.isTypeSupported(type));
  localRecorderChunks=[];
  localRecorder=new MediaRecorder(stream,supported?{mimeType:supported}:{});
  localRecorder.ondataavailable=event=>{if(event.data&&event.data.size)localRecorderChunks.push(event.data)};
  localRecorder.onerror=event=>{$("recordStatus").textContent="Video kaydı hatası: "+(event.error?.message||"bilinmeyen hata")};
  localRecorder.onstop=()=>{
   const type=localRecorder?.mimeType||"video/webm";
   const blob=new Blob(localRecorderChunks,{type});
   if(localRecordObjectUrl)URL.revokeObjectURL(localRecordObjectUrl);
   localRecordObjectUrl=URL.createObjectURL(blob);
   const link=$("recordDownload");
   link.href=localRecordObjectUrl;
   link.download="mhr-ai-tv-"+new Date().toISOString().replace(/[:.]/g,"-")+".webm";
   link.textContent="VİDEOYU İNDİR ("+(blob.size/1024/1024).toFixed(1)+" MB)";
   link.hidden=!blob.size;
   $("recordStatus").textContent=blob.size?"Kayıt tamamlandı. Video bu cihazda hazır; indirme bağlantısına dokun.":"Kayıt dosyası boş oluştu. Tarayıcı izinlerini ve sahne görüntüsünü kontrol et.";
   $("recordStart").disabled=false;$("recordStop").disabled=true;
   localRecordCanvasStream?.getTracks().forEach(track=>track.stop());localRecordCanvasStream=null;
   localRecordMicStream?.getTracks().forEach(track=>track.stop());localRecordMicStream=null;
   if(mediaMicSource){try{mediaMicSource.disconnect()}catch{}mediaMicSource=null}
   if(mediaAudioContext&&mediaAudioContext.state!=="closed")void mediaAudioContext.close();
   mediaAudioContext=null;mediaMixDestination=null;activeMouthAnalyser=null;localRecorder=null;
   void releaseStudioWakeLock();
  };
  localRecorder.start(1000);
  $("recordStop").disabled=false;
  $("recordStatus").textContent=micReady?"Kayıt sürüyor: hareketli 3D sahne, sunucu konuşmaları ve mikrofon sesi kaydediliyor.":"Kayıt sürüyor: hareketli 3D sahne ve sunucu konuşmaları kaydediliyor. Mikrofon izni verilmedi.";
  void requestStudioWakeLock();
  const paint=()=>{if(!localRecorder||localRecorder.state!=="recording")return;drawBroadcastScene();drawFrame=requestAnimationFrame(paint)};
  drawFrame=requestAnimationFrame(paint);
 }catch(error){
  $("recordStatus").textContent=error.message||"Yerel video kaydı başlatılamadı.";
  $("recordStart").disabled=false;$("recordStop").disabled=true;
  localRecordCanvasStream?.getTracks().forEach(track=>track.stop());localRecordCanvasStream=null;
  localRecordMicStream?.getTracks().forEach(track=>track.stop());localRecordMicStream=null;
  if(mediaAudioContext&&mediaAudioContext.state!=="closed")void mediaAudioContext.close();
  mediaAudioContext=null;mediaMixDestination=null;mediaMicSource=null;
 }
}
function stopLocalRecording(){
 if(!localRecorder||localRecorder.state!=="recording")return;
 if(currentSpeechAudio)stopCurrentSpeech();
 if(drawFrame)cancelAnimationFrame(drawFrame);drawFrame=0;
 $("recordStatus").textContent="Video dosyası tamamlanıyor...";
 $("recordStop").disabled=true;
 localRecorder.stop();
}
$("recordStart")?.addEventListener("click",()=>void startLocalRecording());
$("recordStop")?.addEventListener("click",stopLocalRecording);
function waitIce(pc){
  if(pc.iceGatheringState==="complete")return Promise.resolve();
  return new Promise(resolve=>{
    const timer=setTimeout(done,8000);
    function done(){clearTimeout(timer);pc.removeEventListener("icegatheringstatechange",check);resolve()}
    function check(){if(pc.iceGatheringState==="complete")done()}
    pc.addEventListener("icegatheringstatechange",check);
  });
}
async function startMediaPublisher(){
  if(mediaPc)return;
  if(location.protocol!=="https:"&&location.hostname!=="localhost"&&location.hostname!=="127.0.0.1")throw new Error("Mikrofon ve WebRTC için stüdyo HTTPS üzerinden açılmalı.");
  const status=await (await fetch("/api/broadcast/status")).json();
  if(!status.ingestUrl)throw new Error("Sunucuda MEDIAMTX_PUBLIC_URL tanımlı değil.");
  const credentialsResponse=await fetch("/api/media/credentials",{cache:"no-store"});
  const credentials=await credentialsResponse.json().catch(()=>({}));
  if(!credentialsResponse.ok||!credentials.username||!credentials.password)throw new Error(credentials.error||"MediaMTX yayıncı kimliği alınamadı.");
  mediaAuthorization="Basic "+btoa(credentials.username+":"+credentials.password);
  if(!navigator.mediaDevices?.getUserMedia)throw new Error("Bu tarayıcıda mikrofon erişimi yok. HTTPS bağlantısıyla aç.");
  $("mediaStart").disabled=true;$("mediaStatus").textContent="Mikrofon izni bekleniyor...";
  try{
    mediaStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
    void requestStudioWakeLock();
    mediaAudioContext=new (window.AudioContext||window.webkitAudioContext)();await mediaAudioContext.resume();
    mediaMixDestination=mediaAudioContext.createMediaStreamDestination();
    mediaMicSource=mediaAudioContext.createMediaStreamSource(mediaStream);mediaMicSource.connect(mediaMixDestination);
    drawBroadcastScene();
    const canvas=$("broadcastCanvas");
    mediaCanvasStream=canvas.captureStream(30);
    const combined=new MediaStream([...mediaCanvasStream.getVideoTracks(),...mediaMixDestination.stream.getAudioTracks()]);
    mediaPc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
    combined.getTracks().forEach(track=>mediaPc.addTrack(track,combined));
    mediaPc.onconnectionstatechange=()=>{
      const pc=mediaPc;
      if(!pc)return;
      const state=pc.connectionState;
      $("mediaStatus").textContent="WebRTC medya bağlantısı: "+state;
      if(mediaDisconnectTimer){clearTimeout(mediaDisconnectTimer);mediaDisconnectTimer=0}
      if(state==="failed"){
        void recoverMediaPublisher(pc,"WebRTC bağlantısı başarısız oldu.");
      }else if(state==="disconnected"){
        mediaDisconnectTimer=setTimeout(()=>{
          mediaDisconnectTimer=0;
          if(mediaPc===pc&&pc.connectionState==="disconnected")void recoverMediaPublisher(pc,"WebRTC bağlantısı koptu.");
        },6000);
      }
    };
    const offer=await mediaPc.createOffer();
    await mediaPc.setLocalDescription(offer);
    await waitIce(mediaPc);
    const whip=status.ingestUrl.replace(/\/omega\/publish\/?$/,"/omega/whip");
    const response=await fetch(whip,{method:"POST",headers:{"Content-Type":"application/sdp","Accept":"application/sdp","Authorization":mediaAuthorization},body:mediaPc.localDescription.sdp});
    if(!response.ok)throw new Error("MediaMTX WebRTC bağlantısı reddedildi (HTTP "+response.status+"). HTTPS/CORS ve 8889/8189 portlarını kontrol et.");
    const answer=await response.text();
    mediaResourceUrl=response.headers.get("Location")?new URL(response.headers.get("Location"),whip).toString():"";
    await mediaPc.setRemoteDescription({type:"answer",sdp:answer});
    $("mediaStatus").textContent="Görüntü ve mikrofon MediaMTX'e bağlandı. TikTok'a aktarmak için RTMP aktarımını başlat.";
    drawFrame=requestAnimationFrame(function loop(){drawBroadcastScene();drawFrame=requestAnimationFrame(loop)});
  }catch(error){
    await stopMediaPublisher();
    $("mediaStatus").textContent=error.message||"Medya kaynağı başlatılamadı.";
  }finally{$("mediaStart").disabled=false}
}
async function recoverMediaPublisher(pc,message){
  if(mediaPc!==pc)return;
  await stopMediaPublisher();
  $("mediaStatus").textContent=message+" Medya kaynağı temizlendi. Yeniden bağlanmak için “GÖRÜNTÜ + MİKROFONU BAĞLA” düğmesine dokun.";
}
async function stopMediaPublisher(){
  await releaseStudioWakeLock();
  if(mediaDisconnectTimer){clearTimeout(mediaDisconnectTimer);mediaDisconnectTimer=0}
  stopCurrentSpeech();
  if(drawFrame)cancelAnimationFrame(drawFrame);drawFrame=0;
  if(mediaResourceUrl){try{await fetch(mediaResourceUrl,{method:"DELETE",headers:{"Authorization":mediaAuthorization}})}catch{}}
  mediaResourceUrl="";mediaAuthorization="";
  if(mediaPc){mediaPc.close();mediaPc=null}
  for(const stream of [mediaStream,mediaCanvasStream])if(stream)stream.getTracks().forEach(t=>t.stop());
  mediaStream=null;mediaCanvasStream=null;
  if(mediaMicSource){try{mediaMicSource.disconnect()}catch{}mediaMicSource=null}
  if(mediaAudioContext){try{await mediaAudioContext.close()}catch{}mediaAudioContext=null}mediaMixDestination=null;activeMouthAnalyser=null;
  if($("mediaStatus"))$("mediaStatus").textContent="Medya kaynağı kapatıldı.";
  drawBroadcastScene();
}
$("mediaStart").onclick=()=>startMediaPublisher().catch(error=>{$("mediaStatus").textContent=error.message||"Medya kaynağı başlatılamadı."});
$("mediaStop").onclick=stopMediaPublisher;
drawBroadcastScene();

setInterval(refreshConnectionText,15000);
