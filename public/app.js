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
function enqueueReply(item,priority=false){
  const nickname=String(item.nickname||"izleyici").slice(0,40);
  const comment=String(item.comment||"").slice(0,500);
  const key=(nickname+"|"+comment).toLocaleLowerCase("tr");
  const now=Date.now();
  for(const [k,at] of queuedReplyKeys)if(now-at>120000)queuedReplyKeys.delete(k);
  if(queuedReplyKeys.has(key))return;
  queuedReplyKeys.set(key,now);
  const entry={nickname,comment,viewerMemory:item.viewerMemory||null,eventType:String(item.eventType||"comment"),priority:!!priority,attempts:Number(item.attempts||0),queuedAt:now};
  if(priority)replyQueue.unshift(entry);else replyQueue.push(entry);
  while(replyQueue.length>30){const dropped=replyQueue.pop();queuedReplyKeys.delete((dropped.nickname+"|"+dropped.comment).toLocaleLowerCase("tr"));}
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
let priorityReplyStreak=0;
const lastViewerReplyAt=new Map();
const VIEWER_REPLY_COOLDOWN_MS=30000;
function takeNextReply(){
  const now=Date.now();
  for(let i=replyQueue.length-1;i>=0;i--){
    const queued=replyQueue[i];
    if(now-queued.queuedAt>180000){
      replyQueue.splice(i,1);
      queuedReplyKeys.delete((queued.nickname+"|"+queued.comment).toLocaleLowerCase("tr"));
    }
  }
  for(const [key,at] of lastViewerReplyAt)if(now-at>10*60*1000)lastViewerReplyAt.delete(key);
  let scans=replyQueue.length;
  while(scans-->0&&replyQueue.length){
    const normalIndex=replyQueue.findIndex(item=>!item.priority);
    const useNormal=normalIndex>=0&&(priorityReplyStreak>=3||!replyQueue[0].priority);
    const item=replyQueue.splice(useNormal?normalIndex:0,1)[0];
    const viewerKey=item.nickname.toLocaleLowerCase("tr");
    if(!item.priority&&(now-(lastViewerReplyAt.get(viewerKey)||0)<VIEWER_REPLY_COOLDOWN_MS)){
      replyQueue.push(item);
      continue;
    }
    priorityReplyStreak=item.priority?priorityReplyStreak+1:0;
    queuedReplyKeys.delete((item.nickname+"|"+item.comment).toLocaleLowerCase("tr"));
    if(!item.priority)lastViewerReplyAt.set(viewerKey,now);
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
function setStatus(s){connected=!!s.connected;latestLiveStatus=s||{connected:false};if($("likeCount"))$("likeCount").textContent=String(s.likesReceived||0);if($("commentCount")&&s.commentCount!=null)$("commentCount").textContent=String(s.commentCount);if($("giftCount")&&s.giftCount!=null)$("giftCount").textContent=String(s.giftCount);if($("viewerCount"))$("viewerCount").textContent=s.viewers==null?"—":String(s.viewers);if($("followCount"))$("followCount").textContent=String(s.followsReceived||0);if($("shareCount"))$("shareCount").textContent=String(s.sharesReceived||0);const badge=$("liveBadge");badge.textContent=connected?"● TİKTOK CANLI YAYIN BAĞLI":s.connecting?"● BAĞLANIYOR":"● TİKTOK BAĞLI DEĞİL";badge.className="badge "+(connected?"on":"off");$("connectionText").textContent=connected?"@"+s.username+" hesabının LIVE bağlantısı kuruldu.":s.error?"Bağlantı hatası: "+s.error:"Bağlantı yok. Gerçek veri alınmıyor.";if(connected)refreshConnectionText();if(connected&&!autoTimer&&!autoPaused){startAutopilot();$("autoToggle").textContent="OTOPİLOTU DURAKLAT"}if(!connected&&autoTimer){clearInterval(autoTimer);autoTimer=null}if(!connected&&bargeTimer){clearInterval(bargeTimer);bargeTimer=null}if(!connected)$("autoToggle").textContent="OTOPİLOTU DEVAM ETTİR"}
let reconnectAttempt=0;
function scheduleReconnect(){if(!savedUsername())return;$("connectionText").textContent="TikTok bağlantısı sunucuda arka planda yeniden deneniyor. Telefon tarayıcısının açık kalması gerekmiyor."}
async function connect(usernameOverride){const username=(usernameOverride||$("username").value).trim().replace(/^@/,"");if(!username)return alert("TikTok kullanıcı adını bir kez girmen gerekiyor.");if(reconnectTimer){clearTimeout(reconnectTimer);reconnectTimer=null} $("username").value=username;try{localStorage.setItem("omega_tiktok_username",username);localStorage.removeItem("omega_tiktok_autoconnect_disabled")}catch{}$("connect").disabled=true;$("connectionText").textContent="Kaydedilmiş TikTok hesabının LIVE yayını aranıyor...";try{const r=await fetch("/api/tiktok/connect",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username})});const j=await r.json();if(!r.ok)throw new Error(j.detail||j.error);reconnectAttempt=0;setStatus(j.status);return true}catch(e){$("connectionText").textContent=e.message;setStatus({connected:false,error:e.message});scheduleReconnect();return false}finally{$("connect").disabled=false}}
async function disconnect(){if(reconnectTimer)clearTimeout(reconnectTimer);reconnectTimer=null;try{localStorage.setItem("omega_tiktok_autoconnect_disabled","1")}catch{}await fetch("/api/tiktok/disconnect",{method:"POST"});setStatus({connected:false});$("connectionText").textContent="TikTok bağlantısı kullanıcı tarafından kesildi."}
function loadVoices(){if(!("speechSynthesis"in window))return;voiceList=speechSynthesis.getVoices();const tr=voiceList.filter(v=>(v.lang||"").toLowerCase().startsWith("tr"));const list=tr.length?tr:voiceList;for(const id of ["aliVoice","veliVoice"]){const el=$(id);if(!el)continue;const prior=localStorage.getItem("omega_"+id)||"";el.innerHTML="<option value=\"\">Otomatik Türkçe ses</option>";list.forEach(v=>{const o=document.createElement("option");o.value=v.name;o.textContent=v.name+" ("+v.lang+")";el.append(o)});el.value=list.some(v=>v.name===prior)?prior:""}$("voiceStatus").textContent=tr.length+" Türkçe ses bulundu. İki ayrı ses seçebilirsin; cihazında tek ses varsa ton farkı kullanılır."}
["aliVoice","veliVoice"].forEach(id=>$(id).onchange=()=>{try{localStorage.setItem("omega_"+id,$(id).value)}catch{}});
if("speechSynthesis"in window){loadVoices();speechSynthesis.onvoiceschanged=loadVoices}
function loadHostImages(){for(const host of ["ali","veli"]){try{const data=localStorage.getItem("omega_"+host+"_image");if(data)$(host+"Avatar").src=data}catch{}}}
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
function setHostPose(host,pose){window.Omega3D?.setHostPose?.(host,pose);const el=$(host),other=$(host==="ali"?"veli":"ali");if(!el||!other)return;el.classList.remove("talking","listening","laughing","explaining");other.classList.remove("talking","listening","laughing","explaining");el.classList.add(pose);other.classList.add("listening");const labels={talking:"KONUŞUYOR",listening:"DİNLİYOR",laughing:"GÜLÜYOR",explaining:"ANLATIYOR"};const activeLabel=pose==="talking"?(gestureCycle++%3===0?"ANLATIYOR":"KONUŞUYOR"):labels[pose]||"KONUŞUYOR";$(host+"Pose").textContent=activeLabel;$(other.id+"Pose").textContent="DİNLİYOR"}
function clearHostPoses(){window.Omega3D?.setHostPose?.("ali","ready");window.Omega3D?.setHostPose?.("veli","ready");for(const host of ["ali","veli"]){const el=$(host);el.classList.remove("talking","listening","laughing","explaining");$(host+"Pose").textContent="HAZIR"}}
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
    audio.ontimeupdate=()=>{if(audio.duration>0)window.Omega3D?.setSpeechProgress?.(host,text,audio.currentTime/audio.duration)};
    await audio.play();
    await new Promise((resolve,reject)=>{audio.onended=()=>{cleanupAudioGraph();resolve()};audio.onpause=()=>{if(audio.currentTime<audio.duration){cleanupAudioGraph();resolve()}};audio.onerror=()=>{cleanupAudioGraph();reject(new Error("Ses dosyası oynatılamadı."))}});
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
    setHostPose(host, /\b(güldüm|güldük|kahkaha|komik|şaka)\b/i.test(text)?"laughing":(/\b(bak|şöyle|anlatayım|dikkat|şimdi)\b/i.test(text)?"explaining":"talking"));const utterance=new SpeechSynthesisUtterance(text);utterance.lang="tr-TR";utterance.rate=host==="ali"?.91:1.04;utterance.pitch=host==="ali"?.82:1.08;
    const voices=voiceList.length?voiceList:speechSynthesis.getVoices();const tr=voices.filter(v=>(v.lang||"").toLowerCase().startsWith("tr"));
    const selected=$(host==="veli"?"veliVoice":"aliVoice")?.value;const fallback=tr.length?tr:voices;
    const chosen=selected?fallback.find(v=>v.name===selected):fallback[host==="ali"?0:Math.min(1,fallback.length-1)];if(chosen)utterance.voice=chosen;
    utterance.onstart=()=>{currentSpeechStartedAt=Date.now();interruptionAttempted=false;currentSpeakingHost=host};
    utterance.onboundary=e=>{if(text.length)window.Omega3D?.setSpeechProgress?.(host,text,Math.max(0,Math.min(.999,(e.charIndex||0)/text.length)))};
    utterance.onend=utterance.onerror=()=>{currentSpeechStartedAt=0;currentSpeakingHost="";clearHostPoses()};speechSynthesis.speak(utterance);return true;
  }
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
    addFeed(comments,"<b>"+esc(e.nickname)+"</b>: "+esc(e.comment)+"<small>Gerçek TikTok yorumu</small>");
    enqueueReply({nickname:e.nickname,comment:e.comment,viewerMemory:e.viewerMemory,eventType:"comment"});
  }
  if(e.type==="gift"){
    addFeed(gifts,"🎁 <b>"+esc(e.nickname)+"</b> · "+esc(e.giftName)+" ×"+e.repeatCount+"<small>"+e.diamonds+" elmas · Gerçek TikTok hediyesi</small>");
    renderTop(e.topSupporters||[]);
    enqueueReply({nickname:e.nickname,comment:"Gerçek hediye gönderdi: "+e.giftName+". İçten ve farklı bir teşekkür et.",viewerMemory:e.viewerMemory,eventType:"gift"},true);
  }
}
function renderTop(items){const el=$("leaderboard");if(!items.length)return;el.innerHTML=items.map((x,i)=>'<div class="event">🏆 '+(i+1)+'. <b>'+esc(x.name)+'</b><small>'+x.diamonds+' elmas · '+x.gifts+' hediye</small></div>').join("")}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function autopilotTick(){
 if(!connected||autoPaused||aiBusy||isSpeaking()||Date.now()<nextAutoAttemptAt)return;
 if(replyQueue.length){
  const item=takeNextReply();if(!item)return;
  const m=item.viewerMemory||{};
  const returning=m.returning?" Bu izleyici daha önce de geldi; "+m.comments+" yorum, "+m.gifts+" hediye, "+m.diamonds+" elmas, "+(m.follows||0)+" takip ve "+(m.shares||0)+" paylaşım geçmişi var. Onu tanıdığını doğal ve ölçülü biçimde hissettir; geçmiş bilgileri peş peşe sayma.":"";
  const last=m.lastComment?" Önceki yorumu: "+String(m.lastComment).slice(0,160)+".": "";
  const gift=m.lastGift?" Daha önce gönderdiği son hediye: "+String(m.lastGift).slice(0,40)+".":"";
  const host=hostTurn==="ali"?"Goca Ali":"Küçük Veli";
  const other=hostTurn==="ali"?"Küçük Veli":"Goca Ali";
  const context="Şu anda cevap verecek sunucu "+host+". Diğer sunucu "+other+" dinliyor. Olay türü: "+item.eventType+". İzleyici adı: "+item.nickname+". Gerçek TikTok yorumu/olayı: "+item.comment+". Önce izleyicinin söylediğine doğrudan ve konuyla ilgili cevap ver; adıyla doğal hitap et. Ardından gerekiyorsa dinleyen sunucuya kısa bir soru veya pas at ki sohbet iki kişi arasında devam etsin. Hediye, takip veya paylaşım için kısa ve samimi teşekkür et. Yorum yoksa yorum varmış gibi davranma. Tek yanıtta yalnızca 1-3 kısa cümle kur. Standart Türkiye Türkçesi kullan; Ege şivesi kullanma. Goca Ali daha ağırbaşlı, pazarlıkçı ve kendinden emin; Küçük Veli daha hızlı, meraklı ve hazırcevap konuşsun. Tekrarlanan selamlama ve kalıplardan kaçın."+returning+last+gift+" Önceki konuşma: "+lastContext;
  const spoke=await askAI(hostTurn,context);if(!spoke)retryReply(item);return;
 }
 if(Date.now()-lastAutoDialogueAt<22000)return;
 const active=hostTurn==="ali"?"Goca Ali":"Küçük Veli";
 const listener=hostTurn==="ali"?"Küçük Veli":"Goca Ali";
 const dialoguePrompt="Canlı yayında iki sunuculu karşılıklı sohbeti sürdür. Şu an konuşma sırası "+active+" karakterinde; "+listener+" dinliyor. Dinleyen karakterin az önceki sözlerine doğrudan karşılık ver, ona soru sor veya esprili bir itiraz/pazarlık karşılığı üret. Tek başına uzun monolog yapma. 1-3 kısa, canlı cümle kur; gerekirse konuşmayı diğer sunucuya pasla. Goca Ali ağırbaşlı, pazarlıkçı ve kendinden emin; Küçük Veli meraklı, hızlı ve hazırcevap olsun. Konu hayvancılık, alım-satım, çiftlik işleri, yol maceraları veya canlı yayındaki gündelik sohbet olabilir. Standart Türkiye Türkçesi kullan, Ege şivesi kullanma. Son konuşmanın fikrini, kelimelerini ve şakasını tekrarlama. Önceki konuşma: "+lastContext;
 await askAI(hostTurn,dialoguePrompt);
}
function monitorBargeIn(){
  if(!connected||autoPaused||aiBusy||!isSpeaking()||!currentSpeechStartedAt||interruptionAttempted)return;
  if(Date.now()-currentSpeechStartedAt<14000)return;
  // Normal comments wait for the current sentence to finish. Only priority live events may gently interrupt.
  if(!replyQueue.some(item=>item.priority&&["gift","follow","share"].includes(item.eventType)))return;
  const priorityIndex=replyQueue.findIndex(item=>item.priority&&["gift","follow","share"].includes(item.eventType));
  if(priorityIndex<0)return;
  const queued=replyQueue.splice(priorityIndex,1)[0];
  queuedReplyKeys.delete((queued.nickname+"|"+queued.comment).toLocaleLowerCase("tr"));
  priorityReplyStreak++;
  interruptionAttempted=true;
  const interruptedHost=currentSpeakingHost;
  const nextHost=interruptedHost==="ali"?"veli":"ali";
  const context="Seyircinin konuşma sırasında araya giren gerçek yorumu. Kullanıcı adı: "+queued.nickname+". Yorum/olay: "+queued.comment+". Önceki konuşma: "+lastContext+". Konuşmayı nazikçe böl, önce izleyiciye cevap ver ve sonra sohbete dön.";
  askAI(nextHost,context,true).then(spoke=>{if(!spoke)retryReply(queued)});
}
function startAutopilot(){if(autoTimer||autoPaused)return;autoTimer=setInterval(autopilotTick,2000);if(!bargeTimer)bargeTimer=setInterval(monitorBargeIn,2500)}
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
$("autoToggle").onclick=()=>{autoPaused=!autoPaused;if(autoPaused){if(autoTimer){clearInterval(autoTimer);autoTimer=null}if(bargeTimer){clearInterval(bargeTimer);bargeTimer=null}stopCurrentSpeech();$("autoToggle").textContent="OTOPİLOTU DEVAM ETTİR"}else{if(connected)startAutopilot();$("autoToggle").textContent="OTOPİLOTU DURAKLAT"}};
$("previewAI").onclick=async()=>{
  const button=$("previewAI"),status=$("aiPreviewStatus");
  if(button.disabled)return;
  button.disabled=true;button.textContent="AI TEST EDİLİYOR...";
  status.textContent="Sunucu AI sağlayıcısına bağlanıyor. Bu test yayın yapmaz, ses üretmez ve konuşma geçmişine kayıt eklemez.";
  try{
    const response=await fetch("/api/ai/line",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({host:"ali",context:"Yalnızca Goca Ali ve Küçük Veli'nin çiftlik stüdyosunda yaptığı doğal sohbet için kısa, özgün bir örnek replik üret. Gerçek izleyici veya canlı yayın olayı varmış gibi davranma."})});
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
let studioBooted=false;
async function bootStudio(){
  if(studioBooted)return;
  studioBooted=true;
  $("studioLockStatus").textContent="Özel stüdyo oturumu açıldı. Bağlantılar yükleniyor...";
  $("studioLock").classList.add("unlocked");
  listen();
  refreshViewerMemory();
  setInterval(refreshViewerMemory,60000);
  fetch("/api/tts/status").then(r=>r.json()).then(s=>{$("voiceStatus").textContent=s.ready?(s.provider==="local-espeak-ng"?"Sunucu Türkçe ses motoru hazır. Ali ve Veli ayrı tonlarda konuşur; yayın sesi WebRTC ses kanalına eklenir.":"Bulut TTS motoru hazır: "+s.model):(s.detail||"Ses motoru hazır değil; sunucu TTS ayarlarını kontrol et.")}).catch(()=>{$("voiceStatus").textContent="Ses motoru durumu alınamadı."});
  fetch("/api/status").then(r=>r.json()).then(async s=>{setStatus(s);renderTop(s.topSupporters||[]);if(!s.connected&&!s.connecting&&savedUsername())await connect(savedUsername())}).catch(()=>{});
  fetch("/api/events").then(r=>r.json()).then(items=>items.reverse().forEach(renderEvent)).catch(()=>{});
  refreshReadiness();setInterval(refreshReadiness,30000);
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
  const ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,"#526b4b");sky.addColorStop(.55,"#8e8059");sky.addColorStop(1,"#34271d");
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  const omega3d=window.Omega3D;
  // Always publish the live Three.js canvas, including its animated procedural
  // fallback hosts. Requiring uploaded GLB files here silently switched the
  // actual TikTok output to a flat 2D placeholder scene.
  if(omega3d?.getCanvas){
    ctx.drawImage(omega3d.getCanvas(),0,0,w,h);
    ctx.fillStyle="#f3d18c";ctx.font="bold 38px system-ui";ctx.textAlign="center";ctx.fillText("İKİ KAFADAR AI TV OMEGA",w/2,68);
    ctx.textAlign="left";ctx.fillStyle="#ff5555";ctx.beginPath();ctx.arc(82,62,12,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff";ctx.font="bold 20px system-ui";ctx.fillText("GERÇEK ZAMANLI 3D YAYIN",105,70);
    return;
  }
  const focus={wide:[w/2,h/2,1],ali:[255,300,1.55],veli:[635,300,1.55]}[cameraMode]||[w/2,h/2,1];
  ctx.save();ctx.translate(w/2,h/2);ctx.scale(focus[2],focus[2]);ctx.translate(-focus[0],-focus[1]);
  // Depth layers: studio wall, timber floor and perspective stage.
  ctx.fillStyle="#263b2d";ctx.fillRect(0,0,w,112);
  ctx.strokeStyle="#6b815d";ctx.lineWidth=8;
  for(let x=80;x<w;x+=220){ctx.beginPath();ctx.moveTo(x,112);ctx.lineTo(x-35,440);ctx.stroke()}
  ctx.fillStyle="#705033";ctx.beginPath();ctx.moveTo(0,470);ctx.lineTo(w,470);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
  ctx.strokeStyle="#9a7046";ctx.lineWidth=3;
  for(let x=-100;x<w+100;x+=150){ctx.beginPath();ctx.moveTo(w/2,470);ctx.lineTo(x,h);ctx.stroke()}
  if(studioLightsOn){ctx.fillStyle="#f3d18c";ctx.globalAlpha=.9;ctx.beginPath();ctx.arc(180,130,38,0,Math.PI*2);ctx.arc(640,130,38,0,Math.PI*2);ctx.arc(1080,130,38,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
  ctx.fillStyle="#f3d18c";ctx.font="bold 38px system-ui";ctx.textAlign="center";ctx.fillText("İKİ KAFADAR AI TV OMEGA",w/2,68);
  const hosts=[{id:"aliAvatar",x:115,label:"GOCA ALİ",line:$("aliLine")?.textContent||""},{id:"veliAvatar",x:495,label:"KÜÇÜK VELİ",line:$("veliLine")?.textContent||""}];
  for(const host of hosts){
    const x=host.x,y=155,iw=280,ih=280,img=$(host.id);
    ctx.fillStyle="#171f18";ctx.fillRect(x-15,y-15,iw+30,ih+30);
    ctx.fillStyle="#d6ae6d";ctx.fillRect(x-9,y-9,iw+18,ih+18);
    ctx.fillStyle="#24352a";ctx.fillRect(x,y,iw,ih);
    if(img&&img.complete&&img.naturalWidth){const scale=Math.max(iw/img.naturalWidth,ih/img.naturalHeight),sw=iw/scale,sh=ih/scale,sx=(img.naturalWidth-sw)/2,sy=(img.naturalHeight-sh)/2;const active=currentSpeakingHost===(host.id==="aliAvatar"?"ali":"veli"),bob=active?Math.sin(performance.now()/115)*5:Math.sin(performance.now()/620)*1.5;ctx.save();ctx.translate(x+iw/2,y+ih/2+bob);ctx.rotate(active?Math.sin(performance.now()/210)*.012:0);ctx.drawImage(img,sx,sy,sw,sh,-iw/2,-ih/2,iw,ih);ctx.restore();if(active){ctx.font="42px system-ui";ctx.textAlign="center";ctx.fillText("✋",x+iw-22,y+ih-10+Math.sin(performance.now()/160)*7)}}
    else{ctx.fillStyle="#fff";ctx.font="bold 30px system-ui";ctx.fillText(host.label,x+iw/2,y+145)}
    ctx.fillStyle="#fff";ctx.font="bold 26px system-ui";ctx.fillText(host.label,x+iw/2,470);
    ctx.fillStyle="#fff";ctx.fillRect(x-18,105,iw+36,38);ctx.fillStyle="#233329";ctx.font="18px system-ui";ctx.fillText(String(host.line).slice(0,54),x+iw/2,131);
  }
  ctx.fillStyle="#6e5638";ctx.fillRect(70,520,w-140,110);
  ctx.fillStyle="#d3b17a";ctx.fillRect(70,510,w-140,16);
  if(currentSpeakingHost){
    const hostX=currentSpeakingHost==="ali"?255:635;
    let level=0;
    if(activeMouthAnalyser){
      const samples=new Uint8Array(activeMouthAnalyser.frequencyBinCount);
      activeMouthAnalyser.getByteFrequencyData(samples);
      level=samples.reduce((a,b)=>a+b,0)/samples.length/255;
    }else{
      const elapsed=Math.max(0,(Date.now()-currentSpeechStartedAt)/1000);
      level=.18+.42*Math.abs(Math.sin(elapsed*8.1))+.22*Math.abs(Math.sin(elapsed*13.7));
    }
    level=Math.max(.08,Math.min(1,level));
    const mx=hostX,my=390,open=3+level*13;
    ctx.save();
    ctx.fillStyle="#4b2020";ctx.strokeStyle="#2b1110";ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(mx,my,13,open,0,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle="#d98b86";ctx.beginPath();ctx.ellipse(mx,my+open*.34,8,Math.max(1,open*.25),0,0,Math.PI);ctx.fill();
    ctx.restore();
  }
  ctx.textAlign="left";ctx.fillStyle="#ff5555";ctx.beginPath();ctx.arc(82,62,12,0,Math.PI*2);ctx.fill();ctx.fillStyle="#fff";ctx.font="bold 20px system-ui";ctx.fillText("YAYIN KAYNAĞI",105,70);
  ctx.restore();
}

document.querySelectorAll(".camera-choice").forEach(button=>button.addEventListener("click",()=>{cameraMode=button.dataset.camera;window.Omega3D?.setCamera?.(cameraMode);document.querySelectorAll(".camera-choice").forEach(x=>x.classList.toggle("active",x===button));const labels={wide:"Genel stüdyo planı",ali:"Goca Ali yakın planı",veli:"Küçük Veli yakın planı"};$("cameraStatus").textContent=labels[cameraMode]+" seçildi. Seçim yayın görüntüsüne uygulanır.";drawBroadcastScene()}));
$("studioLights").onclick=()=>{studioLightsOn=!studioLightsOn;$("studioLights").textContent=studioLightsOn?"IŞIKLARI KAPAT":"IŞIKLARI AÇ";$("cameraStatus").textContent=studioLightsOn?"Stüdyo ışıkları açık.":"Stüdyo ışıkları kapalı.";drawBroadcastScene()};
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
