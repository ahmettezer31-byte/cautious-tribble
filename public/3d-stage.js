import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js";

const canvas=document.getElementById("modelCanvas");
const status=document.getElementById("modelStatus");
const stage=document.getElementById("modelStage");
if(canvas&&status){
 let renderer;
 try{renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})}
 catch(error){status.textContent="Bu telefonda WebGL 3D desteği açılamadı. 2D yayın sahnesi kullanılabilir. "+(error?.message||"");renderer=null}
 if(renderer){
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
 renderer.setSize(960,540,false);
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.08;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.shadowMap.enabled=true;
 const scene=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(38,16/9,.1,120);
 const cameraTargets={wide:new THREE.Vector3(0,2.2,9.5),ali:new THREE.Vector3(-2.5,1.65,5.6),veli:new THREE.Vector3(2.5,1.65,5.6),two:new THREE.Vector3(0,1.8,7.1)};
 const lookTargets={wide:new THREE.Vector3(0,.15,0),ali:new THREE.Vector3(-1.65,.35,0),veli:new THREE.Vector3(1.65,.35,0),two:new THREE.Vector3(0,.1,0)};
 let cameraMode3d="wide",cameraLook=new THREE.Vector3(0,.15,0),cameraTarget=cameraTargets.wide.clone();camera.position.copy(cameraTarget);camera.lookAt(cameraLook);
 function setCamera(mode){if(!cameraTargets[mode])return;cameraMode3d=mode;cameraTarget.copy(cameraTargets[mode]);}
 document.querySelectorAll("[data-model-camera]").forEach(button=>button.addEventListener("click",()=>{setCamera(button.dataset.modelCamera);document.querySelectorAll("[data-model-camera]").forEach(b=>b.classList.toggle("active",b===button));const label={wide:"Genel plan",ali:"Goca Ali yakın plan",veli:"Küçük Veli yakın plan",two:"İkili çekim"};const out=document.getElementById("modelCameraStatus");if(out)out.textContent="3D kamera: "+label[cameraMode3d]}));
 const hemi=new THREE.HemisphereLight(0xdce8f5,0x18212d,1.25);scene.add(hemi);
 const key=new THREE.DirectionalLight(0xffe2c0,2.35);key.position.set(-3,7,6);key.castShadow=true;scene.add(key);
 const rim=new THREE.DirectionalLight(0xb8d5ff,1.1);rim.position.set(5,4,-4);scene.add(rim);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(24,18),new THREE.MeshStandardMaterial({color:0x111722,metalness:.22,roughness:.42}));
 floor.rotation.x=-Math.PI/2;floor.position.y=-1.65;floor.receiveShadow=true;scene.add(floor);

 // Profesyonel televizyon stüdyosu: LED duvar, yayın masası, ışık ve kamera dekoru.
 const wall=new THREE.MeshStandardMaterial({color:0x101827,roughness:.72});
 const trim=new THREE.MeshStandardMaterial({color:0x344258,metalness:.62,roughness:.32});
 const black=new THREE.MeshStandardMaterial({color:0x080c13,metalness:.32,roughness:.28});
 const gold=new THREE.MeshStandardMaterial({color:0xb58b50,metalness:.72,roughness:.24});
 const glass=new THREE.MeshStandardMaterial({color:0x263e59,metalness:.35,roughness:.22,transparent:true,opacity:.78});
 const soft=new THREE.MeshStandardMaterial({color:0x202c3c,roughness:.5});
 function box3(parent,mat,p,s,r=[0,0,0]){const o=new THREE.Mesh(new THREE.BoxGeometry(...s),mat);o.position.set(...p);o.rotation.set(...r);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
 function cyl3(parent,mat,p,rt,rb,h){const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,24),mat);o.position.set(...p);o.castShadow=true;parent.add(o);return o}
 function ball3(parent,mat,p,s){const o=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),mat);o.position.set(...p);o.scale.set(...s);o.castShadow=true;parent.add(o);return o}
 scene.background=new THREE.Color(0x080d16);
 // Deep broadcast wall and acoustic side panels.
 box3(scene,wall,[0,1.35,-3.05],[17,6.4,.42]);
 for(let x=-7.6;x<=7.61;x+=.48){box3(scene,trim,[x,1.35,-2.78],[.025,5.95,.05]);}
 // Central LED wall with channel identity.
 const led=document.createElement("canvas");led.width=2048;led.height=768;const lx=led.getContext("2d");
 const grad=lx.createLinearGradient(0,0,2048,768);grad.addColorStop(0,"#101d32");grad.addColorStop(.52,"#18283f");grad.addColorStop(1,"#0a1322");lx.fillStyle=grad;lx.fillRect(0,0,2048,768);
 lx.strokeStyle="rgba(210,174,112,.72)";lx.lineWidth=7;lx.strokeRect(35,35,1978,698);
 for(let i=0;i<9;i++){lx.strokeStyle="rgba(100,154,202,"+(.09+i*.012)+")";lx.lineWidth=3;lx.beginPath();lx.moveTo(90+i*220,690);lx.bezierCurveTo(250+i*180,410,390+i*150,540,540+i*150,130);lx.stroke();}
 lx.textAlign="center";lx.textBaseline="middle";lx.fillStyle="#f4dfbd";lx.font="800 116px system-ui";lx.fillText("MHR AI TV",1024,320);lx.fillStyle="#d8b579";lx.font="700 72px system-ui";lx.fillText("AI TV CANLI STÜDYO",1024,438);lx.fillStyle="rgba(240,244,250,.78)";lx.font="600 32px system-ui";lx.fillText("CANLI YAYIN  •  EĞLENCE  •  SOHBET",1024,555);
 const ledTexture=new THREE.CanvasTexture(led);ledTexture.colorSpace=THREE.SRGBColorSpace;
 const ledPanel=new THREE.Mesh(new THREE.PlaneGeometry(10.2,3.82),new THREE.MeshBasicMaterial({map:ledTexture}));ledPanel.position.set(0,2.25,-2.79);scene.add(ledPanel);
 // Side screens and illuminated framing.
 for(const x of [-6.2,6.2]){box3(scene,black,[x,1.65,-2.7],[2.1,3.35,.12]);const glow=new THREE.MeshStandardMaterial({color:x<0?0x315b7c:0x6d5032,emissive:x<0?0x183a58:0x38210c,emissiveIntensity:1.2,roughness:.35});box3(scene,glow,[x,1.65,-2.61],[1.82,3.05,.045]);for(let y=.25;y<3.1;y+=.48)box3(scene,gold,[x,y,-2.57],[1.45,.012,.018]);}
 // Modern broadcast desk with dark lacquer and metal trim.
 box3(scene,black,[0,-.66,1.03],[5.8,.84,.88]);box3(scene,trim,[0,-.2,1.03],[5.95,.12,.94]);box3(scene,gold,[0,-.61,1.49],[5.55,.045,.035]);
 box3(scene,soft,[0,-.68,1.49],[4.9,.48,.035]);
 // Two broadcast microphones and desk monitors.
 for(const x of [-1.62,1.62]){cyl3(scene,black,[x,-.02,.92],.075,.12,.13);cyl3(scene,gold,[x,.22,.92],.026,.026,.5);box3(scene,black,[x,.48,.92],[.16,.27,.16],[0,0,-.27*(x<0?1:-1)]);ball3(scene,black,[x,.63,.92],[.14,.17,.14]);box3(scene,glass,[x,-.04,.48],[.72,.34,.045],[-.28,0,0]);}
 // Presenter chairs with restrained finishes.
 for(const x of [-1.68,1.68]){const seat=new THREE.MeshStandardMaterial({color:x<0?0x263b50:0x343b49,roughness:.7});box3(scene,seat,[x,-.35,-.28],[1.05,1.55,.25]);box3(scene,seat,[x,-1.03,-.25],[1.12,.18,.92]);for(const dx of [-.42,.42])box3(scene,trim,[x+dx,-1.28,-.25],[.08,.62,.08]);for(const dz of [-.35,.35])box3(scene,trim,[x,-1.28,-.25+dz],[.08,.62,.08]);}
 // Softbox key lights and subtle rim lighting.
 for(const x of [-4.2,0,4.2]){box3(scene,black,[x,4.35,.1],[1.18,.08,.48]);const light=new THREE.PointLight(0xffe5c8,8,8,2);light.position.set(x,3.9,.25);scene.add(light);const panel=new THREE.Mesh(new THREE.PlaneGeometry(.95,.3),new THREE.MeshBasicMaterial({color:0xffe7c3}));panel.position.set(x,4.29,.1);scene.add(panel);}
 for(const x of [-7.2,7.2]){box3(scene,trim,[x,1.25,.0],[.12,4.5,.12]);const strip=new THREE.MeshStandardMaterial({color:0x9bc5e8,emissive:0x35648c,emissiveIntensity:1.8});box3(scene,strip,[x+.08,1.5,.08],[.035,3.8,.04]);}
 // Discreet broadcast camera silhouettes at the far edges.
 for(const x of [-7.6,7.6]){box3(scene,black,[x,-.35,2.65],[.52,.78,.55]);cyl3(scene,trim,[x,-.08,2.65],.12,.12,.35);box3(scene,black,[x,.18,2.65],[.5,.28,.65]);ball3(scene,glass,[x,.18,2.98],[.13,.13,.1]);}
 const faceFill=new THREE.DirectionalLight(0xffe9d5,1.05);faceFill.position.set(0,2.8,7);scene.add(faceFill);

 const loader=new GLTFLoader(),slots={ali:null,veli:null},mixers=[];
 const poseState={ali:"ready",veli:"ready"},blinkState={ali:{next:2.4,phase:0},veli:{next:3.1,phase:0}};
 const morphs={ali:[],veli:[]},heads={ali:[],veli:[]},jaws={ali:[],veli:[]},arms={ali:[],veli:[]},eyes={ali:[],veli:[]},torsos={ali:[],veli:[]},emotionState={ali:'neutral',veli:'neutral'};
 const clipPatterns={ready:/idle|stand|breath|wait|rest|neutral|bekle|dur/i,talking:/talk|speak|conversation|chat|talking|konus/i,listening:/listen|hear|attention|dinle/i,laughing:/laugh|smile|joy|happy|kahkaha|gül/i,explaining:/explain|gesture|point|present|wave|anlat|el/i};
 function chooseClip(slot,pose){
  if(!slot?.mixer||!slot.clips?.length)return;
  const pattern=clipPatterns[pose]||clipPatterns.ready;
  let clip=slot.clips.find(c=>pattern.test(c.name));
  if(!clip&&pose!=="ready")clip=slot.clips.find(c=>clipPatterns.ready.test(c.name));
  if(!clip)clip=slot.clips[0];
  const next=slot.mixer.clipAction(clip);
  if(slot.activeAction===next)return;
  next.reset().setLoop(THREE.LoopRepeat,Infinity).fadeIn(.22).play();
  if(slot.activeAction)slot.activeAction.fadeOut(.22);
  slot.activeAction=next;slot.activeClip=clip.name;
 }
 function scanRig(name,root){
  morphs[name]=[];heads[name]=[];jaws[name]=[];arms[name]=[];eyes[name]=[];torsos[name]=[];
  root.traverse(o=>{
   if(o.isBone&&/(head|neck|kafa|boyun)/i.test(o.name))heads[name].push({bone:o,baseY:o.rotation.y,baseX:o.rotation.x,lastY:0,lastX:0});
   if(o.isBone&&/(spine|chest|torso|ribcage|abdomen|waist|omurga|gogus|göğüs|bel)/i.test(o.name)&&!/(hand|finger)/i.test(o.name))torsos[name].push({bone:o,lastX:0,lastY:0,phase:name==="ali"?0:1.7});
   if(o.isBone&&/(jaw|mandible|lowerjaw|çene|cene)/i.test(o.name))jaws[name].push({bone:o,baseX:o.rotation.x,last:0});
   if(o.isBone&&/(eye|eyeball|goz)/i.test(o.name))eyes[name].push({bone:o,lastY:0,lastX:0,side:/(left|\.l|_l|sol)/i.test(o.name)?-1:1});
   if(o.isBone&&/(shoulder|upperarm|lowerarm|forearm|elbow|hand|kol|dirsek|bilek)/i.test(o.name)&&!/(thumb|finger|index|middle|ring|pinky)/i.test(o.name))arms[name].push({bone:o,side:/(left|\.l|_l|\.L|_L|sol)/i.test(o.name)?-1:1,last:0});
   if(o.isMesh&&o.morphTargetDictionary&&o.morphTargetInfluences){
    for(const [key,index] of Object.entries(o.morphTargetDictionary)){
     const k=key.toLowerCase().replace(/[^a-z0-9]/g,"");let kind=null;
     const araVisemes={visemepp:"visemeM",visemeff:"visemeF",visemeth:"visemeTH",visemedd:"visemeDD",visemekk:"visemeKK",visemech:"visemeCH",visemess:"visemeSS",visemenn:"visemeNN",visemerr:"visemeRR",visemeaa:"visemeA",visemee:"visemeI",visemei:"visemeI",visemeo:"visemeO",visemeu:"visemeU"};
     if(araVisemes[k])kind=araVisemes[k];
     else if(/blink|eyedown|eyelidclose|göz/.test(k))kind="blink";
     else if(/jawopen|mouthopen|moutha|aah/.test(k))kind="visemeA";
     else if(/mouthi/.test(k))kind="visemeI";
     else if(/moutho|mouthu/.test(k))kind="visemeO";
     else if(/mouthf|teeth/.test(k))kind="visemeF";
     else if(/mouthclose|lipclose/.test(k))kind="visemeM";
     else if(/mouth/.test(k))kind="mouth";
     else if(/smile|happy|mouthsmile/.test(k))kind="smile";
     else if(/frown|sad|browdown/.test(k))kind="sad";
     else if(/angry|anger|browlower/.test(k))kind="angry";
     else if(/surprise|mouthopenwide|browraise/.test(k))kind="surprised";
     if(kind)morphs[name].push({mesh:o,index,kind});
    }
   }
  });
 }
 function setHostPose(name,pose){
  if(!slots[name])return;poseState[name]=pose||"ready";chooseClip(slots[name],poseState[name]);
  const other=name==="ali"?"veli":"ali";
  if(pose!=="ready"&&pose!=="listening"){poseState[other]="listening";chooseClip(slots[other],"listening")}
  else if(pose==="ready"){poseState[other]="ready";chooseClip(slots[other],"ready")}
 }
 function setHostEmotion(name,emotion){
  if(!emotionState[name])return;
  const allowed=["neutral","happy","sad","angry","surprised"];
  emotionState[name]=allowed.includes(emotion)?emotion:"neutral";
  window.__omegaEmotion={name,value:emotionState[name],until:performance.now()+5000};
 }
 function setStudioMood(mood){
  const profiles={
   warm:{hemi:1.25,key:2.35,rim:1.1,exposure:1.08},
   bright:{hemi:1.7,key:3.0,rim:1.35,exposure:1.16},
   night:{hemi:.58,key:1.15,rim:.72,exposure:.92},
   neutral:{hemi:1.1,key:2.0,rim:.85,exposure:1.02}
  };
  const p=profiles[mood]||profiles.warm;
  hemi.intensity=p.hemi;key.intensity=p.key;rim.intensity=p.rim;renderer.toneMappingExposure=p.exposure;
  renderer.render(scene,camera);
  return mood in profiles;
 }
 function setSpeechProgress(name,text,progress){
  const chars=[...(text||"").toLocaleLowerCase("tr-TR").replace(/[^a-zçğıöşü]/g,"")];
  if(!chars.length||!slots[name])return;
  const idx=Math.min(chars.length-1,Math.floor(Math.max(0,Math.min(.999,progress))*chars.length));
  const ch=chars[idx];
  let shape="mouth";
  if("pbm".includes(ch))shape="visemeM";
  else if("fv".includes(ch))shape="visemeF";
  else if("dt".includes(ch))shape="visemeDD";
  else if("kgğ".includes(ch))shape="visemeKK";
  else if("çcşj".includes(ch))shape="visemeCH";
  else if("sz".includes(ch))shape="visemeSS";
  else if("nl".includes(ch))shape="visemeNN";
  else if(ch==="r")shape="visemeRR";
  else if("ae".includes(ch))shape="visemeA";
  else if("ıi".includes(ch))shape="visemeI";
  else if("oö".includes(ch))shape="visemeO";
  else if("uü".includes(ch))shape="visemeU";
  window.__omegaViseme={name,shape,until:performance.now()+115};
  const t=(text||"").toLocaleLowerCase("tr-TR");
  emotionState[name]=/harika|müthiş|sevindim|teşekkür|maşallah|güzel haber|başardık|yaşasın/.test(t)?"happy":/kızdım|sinir|olmaz böyle|ayıp|haksız|kandır|yalan/.test(t)?"angry":/şaşır|vay canına|inanamıyorum|gerçekten mi|yok artık/.test(t)?"surprised":/üzgün|maalesef|kötü haber|geçmiş olsun|üzüldüm/.test(t)?"sad":"neutral";
  window.__omegaEmotion={name,value:emotionState[name],until:performance.now()+Math.max(1200,(text||"").length*38)};
 }
 function animateFace(name,t,dt){
  const pose=poseState[name],talking=["talking","explaining","laughing"].includes(pose),vis=window.__omegaViseme?.name===name&&window.__omegaViseme.until>performance.now()?window.__omegaViseme.shape:null;
  for(const m of morphs[name]){
   const current=m.mesh.morphTargetInfluences[m.index]||0;let target=0;
   if(m.kind==="mouth"&&talking)target=vis?0:(pose==="laughing"?.22:.12+Math.max(0,Math.sin(t*13+(name==="ali"?0:1.4)))*.58);
   if(m.kind===vis)target=vis==="visemeM"?.08:vis==="visemeF"?.16:vis==="visemeI"?.24:vis==="visemeO"||vis==="visemeU"?.38:vis==="visemeTH"||vis==="visemeDD"||vis==="visemeKK"||vis==="visemeCH"||vis==="visemeSS"||vis==="visemeNN"||vis==="visemeRR"?.28:.72;
   if(m.kind==="smile")target=emotionState[name]==="happy"?.68:(pose==="laughing"?.8:pose==="explaining"?.22:0);
   if(m.kind==="sad")target=emotionState[name]==="sad"?.55:0;
   if(m.kind==="angry")target=emotionState[name]==="angry"?.7:0;
   if(m.kind==="surprised")target=emotionState[name]==="surprised"?.75:0;
   if(m.kind==="blink"){const b=blinkState[name];target=b.phase>0?Math.min(1,b.phase/.075,1):0}
   m.mesh.morphTargetInfluences[m.index]=THREE.MathUtils.damp(current,target,18,dt);
  }
  // Jaw-bone fallback for rigs that do not contain viseme blend shapes.
  const jawOpen=vis==="visemeM"?.012:vis==="visemeF"?.035:vis==="visemeI"?.075:vis==="visemeO"||vis==="visemeU"?.16:vis==="visemeA"?.24:vis==="visemeTH"||vis==="visemeDD"||vis==="visemeKK"||vis==="visemeCH"||vis==="visemeSS"||vis==="visemeNN"||vis==="visemeRR"?.055:(talking?.045+.045*Math.abs(Math.sin(t*11)):0);
  for(const j of jaws[name]){
   j.bone.rotation.x-=j.last;
   const target=jawOpen;
   j.last=THREE.MathUtils.damp(j.last,target,20,dt);
   j.bone.rotation.x+=j.last;
  }
  const b=blinkState[name];b.phase-=dt;if(b.phase<=0&&t>=b.next){b.phase=.13;b.next=t+2.2+Math.abs(Math.sin(t*(name==="ali"?1.3:1.7)))*3.4}
  for(const h of heads[name]){
   h.bone.rotation.y-=h.lastY;h.bone.rotation.x-=h.lastX;
   const turn=pose==="listening"?(name==="ali"?.22:-.22):(pose==="talking"||pose==="explaining"?(name==="ali"?.12:-.12):0);
   const yaw=turn+.025*Math.sin(t*1.4+(name==="ali"?0:1));
   const pitch=pose==="listening"?.035*Math.sin(t*1.1):.018*Math.sin(t*2.1);
   h.lastY=THREE.MathUtils.damp(h.lastY,yaw,5,dt);h.lastX=THREE.MathUtils.damp(h.lastX,pitch,5,dt);
   h.bone.rotation.y+=h.lastY;h.bone.rotation.x+=h.lastX;
  }
  for(const e of eyes[name]){
   e.bone.rotation.y-=e.lastY;e.bone.rotation.x-=e.lastX;
   const partner=name==="ali"?0.16:-0.16;
   const glance=pose==="listening"?partner:pose==="talking"||pose==="explaining"?partner*0.55:partner*0.25;
   e.lastY=THREE.MathUtils.damp(e.lastY,glance*e.side,8,dt);
   e.lastX=THREE.MathUtils.damp(e.lastX,emotionState[name]==="surprised"?-0.08:0,8,dt);
   e.bone.rotation.y+=e.lastY;e.bone.rotation.x+=e.lastX;
  }
  for(const torso of torsos[name]){
   torso.bone.rotation.x-=torso.lastX;torso.bone.rotation.y-=torso.lastY;
   const breath=Math.sin(t*1.65+torso.phase)*.012;
   const speechSway=talking?Math.sin(t*1.15+torso.phase)*.012:0;
   torso.lastX=THREE.MathUtils.damp(torso.lastX,breath+(pose==="listening"?-.006:0),3.5,dt);
   torso.lastY=THREE.MathUtils.damp(torso.lastY,speechSway,3,dt);
   torso.bone.rotation.x+=torso.lastX;torso.bone.rotation.y+=torso.lastY;
  }
  for(const a of arms[name]){
   a.bone.rotation.z-=a.last;
   const active=pose==="explaining"?.24:pose==="laughing"?.12:pose==="talking"?.075:pose==="listening"?.025:0;
   const wave=active*(.65+.35*Math.sin(t*3.2+(a.side<0?1.4:0)));
   a.last=THREE.MathUtils.damp(a.last,wave*a.side,7,dt);
   a.bone.rotation.z+=a.last;
  }
 }

 function disposeSlot(name){const old=slots[name];if(!old)return;scene.remove(old.group);old.mixer?.stopAllAction();const mi=mixers.indexOf(old.mixer);if(mi>=0)mixers.splice(mi,1);old.group.traverse(o=>{if(o.isMesh){o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose()}});if(old.url)URL.revokeObjectURL(old.url);slots[name]=null;morphs[name]=[];heads[name]=[];jaws[name]=[];arms[name]=[];eyes[name]=[];torsos[name]=[];emotionState[name]='neutral'}
 function fitModel(root,x){const box=new THREE.Box3().setFromObject(root);const size=box.getSize(new THREE.Vector3());const center=box.getCenter(new THREE.Vector3());const max=Math.max(size.x,size.y,size.z)||1;root.scale.setScalar(2.65/max);root.position.set(x-center.x*root.scale.x,-1.62-box.min.y*root.scale.y,0);root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material){const mats=Array.isArray(o.material)?o.material:[o.material];for(const mat of mats){mat.side=THREE.FrontSide;if("roughness" in mat){const n=(mat.name||"").toLowerCase();if(/skin|face|body|head|hand|neck|ear/.test(n)){mat.roughness=Math.max(mat.roughness??.75,.76);mat.metalness=0}else if(/cloth|shirt|coat|pants|fabric|hair|beard/.test(n)){mat.roughness=Math.max(mat.roughness??.82,.84);mat.metalness=0}else if(/eye|glass|lens/.test(n)){mat.roughness=Math.min(mat.roughness??.3,.32)}else{mat.roughness=Math.max(mat.roughness??.7,.62)}}mat.needsUpdate=true}}}})}
 function makeFallbackCharacter(name){
  const group=new THREE.Group(),parts={};
  const ali=name==="ali";
  const skin=new THREE.MeshStandardMaterial({color:ali?0xc98b63:0xd8a47c,roughness:.82});
  const plaid=document.createElement("canvas");plaid.width=256;plaid.height=256;
  const plaidCtx=plaid.getContext("2d");plaidCtx.fillStyle=ali?"#263b52":"#315b80";plaidCtx.fillRect(0,0,256,256);
  plaidCtx.strokeStyle=ali?"#b34d43":"#a9c5dc";plaidCtx.lineWidth=13;
  for(let n=0;n<=256;n+=64){plaidCtx.beginPath();plaidCtx.moveTo(n,0);plaidCtx.lineTo(n,256);plaidCtx.stroke();plaidCtx.beginPath();plaidCtx.moveTo(0,n);plaidCtx.lineTo(256,n);plaidCtx.stroke()}
  plaidCtx.strokeStyle="rgba(20,25,32,.65)";plaidCtx.lineWidth=5;
  for(let n=32;n<=256;n+=64){plaidCtx.beginPath();plaidCtx.moveTo(n,0);plaidCtx.lineTo(n,256);plaidCtx.stroke();plaidCtx.beginPath();plaidCtx.moveTo(0,n);plaidCtx.lineTo(256,n);plaidCtx.stroke()}
  const plaidTexture=new THREE.CanvasTexture(plaid);plaidTexture.wrapS=plaidTexture.wrapT=THREE.RepeatWrapping;plaidTexture.repeat.set(2,3);
  const shirt=new THREE.MeshStandardMaterial({map:plaidTexture,roughness:.88});
  const trousers=new THREE.MeshStandardMaterial({color:ali?0x343b43:0x51453b,roughness:.9});
  const dark=new THREE.MeshStandardMaterial({color:0x24201d,roughness:.9});
  const eyeMat=new THREE.MeshStandardMaterial({color:0x171412,roughness:.4});
  const white=new THREE.MeshStandardMaterial({color:0xf2e9d9,roughness:.5});
  const mouthMat=new THREE.MeshStandardMaterial({color:0x542a28,roughness:.8});
  function ball(parent,mat,pos,scale,segments=24){const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,segments,16),mat);mesh.position.set(...pos);mesh.scale.set(...scale);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
  function limb(parent,mat,a,b,r1,r2){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),dir=end.clone().sub(start);const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,dir.length(),16),mat);mesh.position.copy(start).add(end).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());mesh.castShadow=true;parent.add(mesh);return mesh}
  // Stylized, fully procedural stand-in. User GLB rig replaces this as soon as uploaded.
  const torso=new THREE.Group();torso.position.y=.05;group.add(torso);parts.torso=torso;
  ball(torso,shirt,[0,.05,0],[.57,.77,.34],32);
  ball(torso,shirt,[0,.67,0],[.34,.18,.3],24);
  const vest=new THREE.MeshStandardMaterial({color:ali?0x382d27:0x34363a,roughness:.96});
  box3(torso,vest,[-.31,.05,.285],[.25,.78,.075]);
  box3(torso,vest,[.31,.05,.285],[.25,.78,.075]);
  const vestEdge=new THREE.MeshStandardMaterial({color:ali?0x5b493b:0x55585d,roughness:.9});
  box3(torso,vestEdge,[-.18,.38,.333],[.018,.12,.012]);
  box3(torso,vestEdge,[.18,.38,.333],[.018,.12,.012]);
  limb(torso,trousers,[-.23,-.48,0],[-.28,-1.25,0],.22,.16);
  limb(torso,trousers,[.23,-.48,0],[.28,-1.25,0],.22,.16);
  ball(torso,dark,[-.28,-1.28,.09],[.2,.11,.34]);
  ball(torso,dark,[.28,-1.28,.09],[.2,.11,.34]);
  const head=new THREE.Group();head.position.set(0,.98,.015);torso.add(head);parts.head=head;
  ball(head,skin,[0,.02,0],[.43,.53,.38],32);
  ball(head,skin,[-.41,.015,0],[.095,.15,.11]);ball(head,skin,[.41,.015,0],[.095,.15,.11]);
  ball(head,skin,[0,-.055,.365],[.105,.15,.115]);ball(head,skin,[0,-.115,.43],[.095,.085,.085]);
  ball(head,skin,[-.19,-.16,.285],[.15,.105,.09]);ball(head,skin,[.19,-.16,.285],[.15,.105,.09]);
  ball(head,white,[-.15,.1,.33],[.083,.06,.04]);ball(head,white,[.15,.1,.33],[.083,.06,.04]);
  ball(head,eyeMat,[-.15,.1,.369],[.032,.04,.02]);ball(head,eyeMat,[.15,.1,.369],[.032,.04,.02]);
  const brow=new THREE.MeshStandardMaterial({color:ali?0x34251d:0x4a3328,roughness:1});parts.browMat=brow;
  const mouth=ball(head,mouthMat,[0,-.245,.374],[.105,.018,.022]);parts.mouth=mouth;
  // Animated eyelids and expressive brows for the free fallback faces.
  const eyeLids=[
   ball(head,skin,[-.15,.1,.382],[.088,.002,.045]),
   ball(head,skin,[.15,.1,.382],[.088,.002,.045])
  ];
  const brows=[
   ball(head,brow,[-.15,.205,.345],[.105,.028,.04]),
   ball(head,brow,[.15,.205,.345],[.105,.028,.04])
  ];
  parts.eyeLids=eyeLids;parts.brows=brows;
  // Additional free procedural facial detail: nose bridge, nostrils, ears,
  // eye highlights and brows make the fallback hosts read more clearly in 3D.
  ball(head,skin,[0,.015,.405],[.075,.115,.105]);
  ball(head,skin,[-.045,-.035,.485],[.052,.04,.052]);
  ball(head,skin,[.045,-.035,.485],[.052,.04,.052]);
  ball(head,eyeMat,[-.164,.112,.392],[.012,.014,.008]);
  ball(head,eyeMat,[.136,.112,.392],[.012,.014,.008]);
  const earInner=new THREE.MeshStandardMaterial({color:0x9d6252,roughness:.9});
  ball(head,earInner,[-.438,.018,.072],[.025,.075,.035]);
  ball(head,earInner,[.438,.018,.072],[.025,.075,.035]);
  // Shirt collar, front placket, buttons and chest pocket.
  const collar=new THREE.MeshStandardMaterial({color:ali?0xd7d1b8:0xc9d7e4,roughness:.85});
  ball(torso,collar,[-.14,.62,.275],[.16,.12,.075]);
  ball(torso,collar,[.14,.62,.275],[.16,.12,.075]);
  box3(torso,collar,[0,.12,.337],[.055,.62,.025]);
  const buttonMat=new THREE.MeshStandardMaterial({color:0xd9bd83,metalness:.25,roughness:.45});
  for(const y of [.32,.12,-.08,-.28])ball(torso,buttonMat,[0,y,.36],[.025,.025,.012],12);
  box3(torso,shirt,[.32,.13,.29],[.24,.28,.035]);
  box3(torso,buttonMat,[.32,.13,.315],[.19,.025,.012]);
  cyl3(torso,skin,[0,.78,0],.18,.2,.32);
  if(ali){
   const hair=new THREE.MeshStandardMaterial({color:0x30231d,roughness:1});
   ball(head,hair,[0,.39,-.015],[.43,.2,.38],24);
   ball(head,hair,[-.19,.28,.18],[.16,.18,.22]);
   ball(head,hair,[.19,.28,.18],[.16,.18,.22]);
   ball(head,skin,[0,-.08,.35],[.22,.13,.13]);
   ball(head,dark,[0,-.31,.34],[.24,.11,.16]);
   // Distinct older-host moustache and short beard texture.
   ball(head,dark,[-.115,-.205,.405],[.14,.065,.075]);
   ball(head,dark,[.115,-.205,.405],[.14,.065,.075]);
   ball(head,dark,[0,-.39,.315],[.23,.12,.13]);
   const greyHair=new THREE.MeshStandardMaterial({color:0x887d70,roughness:1});
   for(let n=0;n<5;n++)ball(head,greyHair,[-.24+n*.12,.25,.31],[.025,.025,.018],10);
   const cap=new THREE.MeshStandardMaterial({color:0x795535,roughness:.96});
   ball(head,cap,[0,.49,-.01],[.44,.16,.4],28);
   const brim=new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.045,32),cap);brim.position.set(0,.39,.035);head.add(brim);
  }else{
   const cap=new THREE.MeshStandardMaterial({color:0x4c5055,roughness:.94});
   ball(head,cap,[0,.42,-.01],[.43,.13,.39]);
   const brim=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.045,32),cap);brim.position.set(0,.34,.02);head.add(brim);
   // Cap seam and front badge distinguish Küçük Veli.
   const seam=new THREE.MeshStandardMaterial({color:0x858b92,roughness:.8});
   ball(head,seam,[0,.445,.34],[.095,.055,.025],16);
   ball(head,buttonMat,[0,.445,.367],[.035,.035,.012],12);
  }
  const arms=[];
  for(const side of [-1,1]){
   const pivot=new THREE.Group();pivot.position.set(side*.49,.55,0);torso.add(pivot);
   limb(pivot,shirt,[0,0,0],[side*.08,-.43,0],.19,.14);
   limb(pivot,skin,[side*.08,-.43,0],[side*.12,-.78,.04],.13,.09);
   ball(pivot,skin,[side*.12,-.83,.05],[.12,.13,.1]);
   // Palm, thumb and fingers give the gesturing hands a readable silhouette.
   for(let finger=0;finger<4;finger++){
    const fx=side*.12+(finger-1.5)*.045;
    limb(pivot,skin,[fx,-.88,.065],[fx+side*.012,-.97,.075],.022,.016);
   }
   ball(pivot,skin,[side*.19,-.87,.08],[.045,.07,.04]);
   arms.push({pivot,side});
  }
  // Trouser belt, belt buckle and shoe toe caps.
  const belt=new THREE.MeshStandardMaterial({color:0x29231e,roughness:.8});
  box3(torso,belt,[0,-.43,.025],[.48,.085,.38]);
  box3(torso,buttonMat,[0,-.43,.225],[.11,.075,.025]);
  ball(torso,dark,[-.28,-1.3,.27],[.19,.095,.22]);
  ball(torso,dark,[.28,-1.3,.27],[.19,.095,.22]);
  group.scale.set(ali?1:0.91,ali?1:0.98,1);group.position.set(ali?-1.65:1.65,-.15,0);
  group.rotation.y=ali?.1:-.1;
  scene.add(group);
  return {group,torso,head,mouth,arms,eyeLids:parts.eyeLids,brows:parts.brows,phase:ali?0:1.8,ali};
 }
 function animateFallback(name,t,dt){
  const slot=slots[name],p=slot?.procedural;if(!p)return;
  const talking=["talking","explaining","laughing"].includes(poseState[name]);
  p.torso.position.y=.05+Math.sin(t*1.7+p.phase)*.025;
  p.torso.rotation.z=Math.sin(t*1.1+p.phase)*.018+(poseState[name]==="listening"?(p.ali?-.025:.025):0);
  // Eye contact: the listener turns toward the active speaker; the speaker
  // glances back between phrases instead of staring straight ahead.
  const targetYaw=poseState[name]==="listening"?(p.ali?.24:-.24):(p.ali?.09:-.09);
  const headTurn=targetYaw+.035*Math.sin(t*1.3+p.phase);
  p.head.rotation.y=THREE.MathUtils.damp(p.head.rotation.y,headTurn,5,dt);
  const nod=poseState[name]==="listening"?.018*Math.sin(t*1.8+p.phase):talking?.035*Math.sin(t*4.1+p.phase):.012*Math.sin(t*.9+p.phase);
  p.head.rotation.x=THREE.MathUtils.damp(p.head.rotation.x,nod,6,dt);
  // Subtle shoulder and torso response makes the dialogue feel less mechanical.
  p.torso.rotation.x=THREE.MathUtils.damp(p.torso.rotation.x,talking?-.018*Math.sin(t*2.2+p.phase):.008*Math.sin(t*.8+p.phase),4,dt);
  const vis=window.__omegaViseme?.name===name&&window.__omegaViseme.until>performance.now()?window.__omegaViseme.shape:null;
  const open=vis==="visemeA"?.24:vis==="visemeO"?.17:vis==="visemeI"?.09:vis==="visemeM"?.015:talking?.07+Math.abs(Math.sin(t*12+p.phase))*.1:0;
  p.mouth.scale.y=THREE.MathUtils.damp(p.mouth.scale.y,.018+open,.32,dt);
  // Staggered natural blinks; eyelids close briefly and reopen smoothly.
  const blinkCycle=(t+(p.ali?0:1.15))%3.7;
  const blink=Math.max(0,1-Math.abs(blinkCycle-3.55)/.12);
  p.eyeLids.forEach(lid=>{lid.scale.y=THREE.MathUtils.damp(lid.scale.y,.002+blink*.062,26,dt)});
  const emotion=window.__omegaEmotion?.name===name?window.__omegaEmotion.value:"neutral";
  const browLift=emotion==="surprised"?.055:emotion==="angry"?-.035:talking?.012:0;
  p.brows.forEach((brow,index)=>{brow.position.y=THREE.MathUtils.damp(brow.position.y,.205+browLift,8,dt);brow.rotation.z=THREE.MathUtils.damp(brow.rotation.z,(emotion==="angry"?(index===0?-.13:.13):0),8,dt)});
  p.arms.forEach(({pivot,side},index)=>{
   const explaining=poseState[name]==="explaining",laughing=poseState[name]==="laughing",listening=poseState[name]==="listening";
   // Alternate open-hand emphasis between left and right arms, with a small
   // beat on key words. Listening hosts keep their hands relaxed.
   const emphasis=explaining?(index===0?.48:.19):laughing?.31:talking?(index===0?.23:.11):listening?.025:0;
   const beat=.72+.28*Math.sin(t*(explaining?4.2:2.8)+p.phase+index*1.9);
   const targetZ=side*emphasis*beat;
   const targetX=talking?-.07-.025*Math.sin(t*3+p.phase+index):listening?.015:0;
   pivot.rotation.z=THREE.MathUtils.damp(pivot.rotation.z,targetZ,6,dt);
   pivot.rotation.x=THREE.MathUtils.damp(pivot.rotation.x,targetX,5,dt);
   pivot.rotation.y=THREE.MathUtils.damp(pivot.rotation.y,talking?side*.035*Math.sin(t*2+p.phase+index):0,5,dt);
  });
 }
 // Use only the approved Goca Ali and Küçük Veli GLB character assets.
 // Do not create procedural toy-like stand-ins while the real models load.
 slots.ali=null;
 slots.veli=null;
 status.textContent="Goca Ali ve Küçük Veli'nin gerçek 3D karakter modelleri yükleniyor...";
 const diag=document.getElementById("modelDiagnostics");if(diag)diag.textContent="Gerçek karakter modelleri sunucudan yükleniyor.";
 const modelDbName="omega-character-models";
 function openModelDb(){
  return new Promise((resolve,reject)=>{
   if(!("indexedDB"in window)){reject(new Error("Bu tarayıcı yerel 3D model saklamayı desteklemiyor."));return}
   const request=indexedDB.open(modelDbName,1);
   request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains("models"))db.createObjectStore("models")};
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error||new Error("Model deposu açılamadı."));
  });
 }
 async function saveModelFile(name,file){
  if(!/\.glb$/i.test(file.name))return;
  const db=await openModelDb();
  try{await new Promise((resolve,reject)=>{const tx=db.transaction("models","readwrite");tx.objectStore("models").put({blob:file.slice(0,file.size,file.type),fileName:file.name,savedAt:Date.now()},name);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error("Model kaydedilemedi."));tx.onabort=()=>reject(tx.error||new Error("Model kaydı iptal edildi."))})}
  finally{db.close()}
 }
 async function readSavedModel(name){
  const db=await openModelDb();
  try{return await new Promise((resolve,reject)=>{const tx=db.transaction("models","readonly"),request=tx.objectStore("models").get(name);request.onsuccess=()=>resolve(request.result||null);request.onerror=()=>reject(request.error||new Error("Kayıtlı model okunamadı."))})}
  finally{db.close()}
 }
 const modelLoadGeneration={ali:0,veli:0};
 async function loadModel(name,file,restore=false){
  if(!file)return;
  if(!/\.(glb|gltf)$/i.test(file.name)){status.textContent="Yalnızca .glb veya .gltf dosyası seç.";return}
  const generation=++modelLoadGeneration[name];
  if(!restore&&/\.glb$/i.test(file.name)){
   try{await saveModelFile(name,file)}catch(error){status.textContent="Model açılacak ancak telefona kalıcı kaydedilemedi: "+(error?.message||"Depolama sınırı")}
  }
  if(generation!==modelLoadGeneration[name])return;
  const url=null;status.textContent=(name==="ali"?"Goca Ali":"Küçük Veli")+" modeli yükleniyor...";
  try{
   const bytes=await file.arrayBuffer();
   const gltf=await loader.parseAsync(bytes,window.location.origin+"/models/");
   if(generation!==modelLoadGeneration[name]){
    gltf.scene.traverse(o=>{if(o.isMesh){o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose()}});
    return;
   }
   const root=gltf.scene;const group=new THREE.Group();group.add(root);fitModel(root,name==="ali"?-1.65:1.65);
   let mixer=null;if(gltf.animations?.length){mixer=new THREE.AnimationMixer(root);mixers.push(mixer)}
   disposeSlot(name);scene.add(group);
   slots[name]={group,mixer, url,clips:gltf.animations||[],activeAction:null,activeClip:""};scanRig(name,root);chooseClip(slots[name],"ready");
   root.rotation.y=(name==="ali" ? .12 : -.12);
   const diag2=document.getElementById("modelDiagnostics");if(diag2){const lines=["ali","veli"].map(key=>{const v=slots[key];return (key==="ali"?"Goca Ali":"Küçük Veli")+": "+(v?(v.clips.length+" animasyon, "+(v.activeClip||"klip yok")+" aktif, "+morphs[key].filter(m=>m.kind==="mouth"||m.kind.startsWith("viseme")).length+" ağız hedefi, "+jaws[key].length+" çene kemiği, "+morphs[key].filter(m=>m.kind==="blink").length+" göz hedefi, "+heads[key].length+" baş kemiği, "+arms[key].length+" kol kemiği"):"henüz yüklenmedi")});diag2.textContent=lines.join(" · ")}
   const names=Object.entries(slots).filter(([,v])=>v).map(([k])=>k==="ali"?"Goca Ali":"Küçük Veli");
   status.textContent=names.join(" ve ")+" 3D modeli yüklendi. "+(gltf.animations?.length?gltf.animations.length+" animasyon klibi bulundu.":"Animasyon klibi bulunamadı; model sabit durabilir.");
   const empty=stage.querySelector(".empty-model");if(empty)empty.remove();
  }catch(err){
   if(generation===modelLoadGeneration[name])status.textContent="Model açılamadı: "+(err?.message||"Dosya biçimini kontrol et.");
  }
 }
 document.getElementById("aliModelFile")?.addEventListener("change",e=>loadModel("ali",e.target.files?.[0]));
 document.getElementById("veliModelFile")?.addEventListener("change",e=>loadModel("veli",e.target.files?.[0]));
 status.textContent="Goca Ali ve Küçük Veli'nin 3D modelleri yükleniyor...";
 const modelLoadFailures=[];
 Promise.all(["ali","veli"].map(async name=>{
  const modelPath=name==="ali"?"/models/Goca_Ali.glb":"/models/K_k_Veli.glb";
  try{
   // Always prefer the current studio model from the server. Older models
   // cached on the phone may be low-quality test assets and must not override it.
   const response=await fetch(modelPath,{cache:"no-store"});
   if(!response.ok)throw new Error("Güncel sunucu modeli bulunamadı (HTTP "+response.status+").");
   const blob=await response.blob();
   if(!blob.size)throw new Error("Güncel model dosyası boş geldi.");
   await loadModel(name,new File([blob],modelPath.split("/").pop(),{type:"model/gltf-binary"}),true);
  }catch(serverError){
   try{
    const saved=await readSavedModel(name);
    if(!saved?.blob)throw serverError;
    await loadModel(name,new File([saved.blob],saved.fileName||name+".glb",{type:"model/gltf-binary"}),true);
    status.textContent=(name==="ali"?"Goca Ali":"Küçük Veli")+" için telefondaki kayıtlı yedek model kullanılıyor.";
   }catch(error){
    modelLoadFailures.push(name==="ali"?"Goca Ali":"Küçük Veli");
    status.textContent=(name==="ali"?"Goca Ali":"Küçük Veli")+" modeli yüklenemedi: "+(error?.message||"Ağ veya depolama hatası");
   }
  }
  if(!slots[name])modelLoadFailures.push(name==="ali"?"Goca Ali":"Küçük Veli");
 })).then(()=>{
  const loaded=Object.values(slots).filter(Boolean).length;
  if(loaded===2)status.textContent="Goca Ali ve Küçük Veli'nin iki GLB 3D modeli yüklendi. Animasyon, iskelet ve yüz hedefleri aşağıdaki tanıda listeleniyor.";
  else if(loaded===1)status.textContent="2 modelden 1'i yüklendi. Eksik model: "+(modelLoadFailures.join(", ")||"yükleme kontrol ediliyor")+". Diğer sunucunun modeli de yüklenemedi.";
  else status.textContent="Gerçek 3D karakter modelleri yüklenemedi: "+(modelLoadFailures.join(", ")||"Dosya bağlantısını kontrol et")+". Oyuncak yedek karakter gösterilmeyecek.";
 });
 // Gerçek GLB modelleri yüklenene kadar sahne boş kalır; oyuncak yedek üretilmez.
 const clock=new THREE.Clock();
 function resizeStage(){
  const width=Math.max(1,Math.floor(stage.clientWidth||canvas.clientWidth||960));
  const height=Math.max(1,Math.round(width*9/16));
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  renderer.setSize(width,height,false);
  camera.aspect=width/height;
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
 }
 const resizeObserver=typeof ResizeObserver!=="undefined"?new ResizeObserver(resizeStage):null;
 if(resizeObserver)resizeObserver.observe(stage);
 else window.addEventListener("resize",resizeStage,{passive:true});
 canvas.addEventListener("webglcontextlost",event=>{
  event.preventDefault();
  status.textContent="Telefonun 3D grafik belleği sıfırlandı. Sayfayı yenileyerek 3D sahneyi yeniden aç.";
 });
 canvas.addEventListener("webglcontextrestored",()=>{status.textContent="3D grafik bağlantısı geri geldi. Sahne yeniden çiziliyor.";resizeStage()});
 resizeStage();
 function animate(){requestAnimationFrame(animate);if(document.hidden)return;const dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;mixers.forEach(m=>m.update(dt));animateFallback("ali",t,dt);animateFallback("veli",t,dt);animateFace("ali",t,dt);animateFace("veli",t,dt);camera.position.lerp(cameraTarget,1-Math.exp(-dt*3.5));cameraLook.lerp(lookTargets[cameraMode3d],1-Math.exp(-dt*3.5));camera.lookAt(cameraLook);renderer.render(scene,camera)}
 animate();
 window.Omega3D={renderer,scene,slots,getCanvas:()=>canvas,hasModel:name=>!!slots[name],setHostPose,setHostEmotion,setStudioMood,setSpeechProgress,poseState,morphs,jaws,arms,setCamera,resize:resizeStage};
 if(window.__omegaPendingStudioMood)setStudioMood(window.__omegaPendingStudioMood);
 window.dispatchEvent(new Event("omega3dready"));
 }
}