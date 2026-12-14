import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js";

const canvas=document.getElementById("modelCanvas");
const status=document.getElementById("modelStatus");
const stage=document.getElementById("modelStage");
if(canvas&&status){
 const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
 renderer.setSize(960,540,false);
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.shadowMap.enabled=true;
 const scene=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(34,16/9,.1,100);
 camera.position.set(0,2.2,9.5);
 const hemi=new THREE.HemisphereLight(0xffe7c0,0x24372a,2.1);scene.add(hemi);
 const key=new THREE.DirectionalLight(0xffd99a,3.1);key.position.set(-3,7,6);key.castShadow=true;scene.add(key);
 const rim=new THREE.DirectionalLight(0x9dbbff,1.4);rim.position.set(5,4,-4);scene.add(rim);
 const floor=new THREE.Mesh(new THREE.CircleGeometry(5,64),new THREE.MeshStandardMaterial({color:0x304332,roughness:.88}));
 floor.rotation.x=-Math.PI/2;floor.position.y=-1.65;floor.receiveShadow=true;scene.add(floor);
 const grid=new THREE.GridHelper(10,20,0x8b774d,0x53664a);grid.position.y=-1.63;scene.add(grid);
 const loader=new GLTFLoader(),slots={ali:null,veli:null},mixers=[];
 function disposeSlot(name){const old=slots[name];if(!old)return;scene.remove(old.group);old.mixer?.stopAllAction();old.group.traverse(o=>{if(o.isMesh){o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose()}});if(old.url)URL.revokeObjectURL(old.url);slots[name]=null}
 function fitModel(root,x){const box=new THREE.Box3().setFromObject(root);const size=box.getSize(new THREE.Vector3());const center=box.getCenter(new THREE.Vector3());const max=Math.max(size.x,size.y,size.z)||1;root.scale.setScalar(2.65/max);root.position.set(x-center.x*root.scale.x,-1.62-box.min.y*root.scale.y,0);root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material){o.material.side=THREE.FrontSide}}})}
 async function loadModel(name,file){
  if(!file)return;
  if(!/\.(glb|gltf)$/i.test(file.name)){status.textContent="Yalnızca .glb veya .gltf dosyası seç.";return}
  disposeSlot(name);const url=URL.createObjectURL(file);status.textContent=(name==="ali"?"Goca Ali":"Küçük Veli")+" modeli yükleniyor...";
  try{
   const gltf=await loader.loadAsync(url);const root=gltf.scene;const group=new THREE.Group();group.add(root);fitModel(root,name==="ali"?-1.65:1.65);scene.add(group);
   let mixer=null;if(gltf.animations?.length){mixer=new THREE.AnimationMixer(root);gltf.animations.forEach(clip=>mixer.clipAction(clip).play());mixers.push(mixer)}
   slots[name]={group,mixer,url,clips:gltf.animations||[]};
   const names=Object.entries(slots).filter(([,v])=>v).map(([k])=>k==="ali"?"Goca Ali":"Küçük Veli");
   status.textContent=names.join(" ve ")+" 3D modeli yüklendi. "+(gltf.animations?.length?gltf.animations.length+" animasyon klibi bulundu.":"Animasyon klibi bulunamadı; model sabit durabilir.");
   const empty=stage.querySelector(".empty-model");if(empty)empty.remove();
  }catch(err){URL.revokeObjectURL(url);status.textContent="Model açılamadı: "+(err?.message||"Dosya biçimini kontrol et.") }
 }
 document.getElementById("aliModelFile")?.addEventListener("change",e=>loadModel("ali",e.target.files?.[0]));
 document.getElementById("veliModelFile")?.addEventListener("change",e=>loadModel("veli",e.target.files?.[0]));
 const empty=document.createElement("div");empty.className="empty-model";empty.textContent="İki karakterin .GLB / .GLTF modellerini seçerek 3D sahneye yükle.";stage.append(empty);
 const clock=new THREE.Clock();
 function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);mixers.forEach(m=>m.update(dt));renderer.render(scene,camera)}
 animate();
 window.Omega3D={renderer,scene,slots,getCanvas:()=>canvas,hasModel:name=>!!slots[name]};
 window.addEventListener("resize",()=>{renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.render(scene,camera)});
}