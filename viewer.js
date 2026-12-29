(async()=>{'use strict';const $=id=>document.getElementById(id),stage=$('stage');let renderer;try{
const catalogueResponse=await fetch('models.json?v=original-studio-29');if(!catalogueResponse.ok)throw Error('Model catalogue unavailable');
const catalogue=await catalogueResponse.json(),requested=new URL(location.href).searchParams.get('model'),model=catalogue.find(m=>m.id===requested)||catalogue[0],selector=$('model-select');
selector.replaceChildren();for(const item of catalogue){const option=document.createElement('option');option.value=item.id;option.textContent=item.label;selector.append(option)}selector.value=model.id;selector.disabled=false;document.title='FREIVOKH · '+model.label;
$('model-stage').textContent=model.stage||'';$('model-note').textContent=model.note||'';
selector.onchange=()=>{const url=new URL(location.href);url.searchParams.set('model',selector.value);location.assign(url.href)};
const dark02=model.id==='model02';
document.documentElement.classList.toggle('dark-mode-02',dark02);
document.body.classList.toggle('original-studio',model.id==='original');
$('explode').hidden=!model.explode;document.querySelector('.options').classList.toggle('compact',!model.explode);

renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;stage.prepend(renderer.domElement);renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Interactive turntable. Drag to rotate; arrow keys rotate; plus and minus zoom.');
const scene=new THREE.Scene();scene.background=new THREE.Color(model.id==='original'?0x41494b:0xefefeb);const camera=new THREE.PerspectiveCamera(35,1,.003,30);const root=new THREE.Group();scene.add(root);
if(dark02){
 const backdrop=document.createElement('canvas');backdrop.width=backdrop.height=512;
 const ctx=backdrop.getContext('2d'),halo=ctx.createRadialGradient(256,280,0,256,280,355);
 halo.addColorStop(0,'#485155');halo.addColorStop(.65,'#30383b');halo.addColorStop(1,'#202628');
 ctx.fillStyle=halo;ctx.fillRect(0,0,512,512);
 scene.background=new THREE.CanvasTexture(backdrop);scene.background.colorSpace=THREE.SRGBColorSpace;
}
const hdrInfo=new RGBELoader().parse(await(await fetch('studio.hdr')).arrayBuffer());const hdr=new THREE.DataTexture(hdrInfo.data,hdrInfo.width,hdrInfo.height,THREE.RGBAFormat,hdrInfo.type);hdr.colorSpace=THREE.LinearSRGBColorSpace;hdr.mapping=THREE.EquirectangularReflectionMapping;hdr.needsUpdate=true;const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromEquirectangular(hdr).texture;pmrem.dispose();hdr.dispose();scene.add(new THREE.HemisphereLight(0xffffff,0xb9b6aa,.85));for(const [p,power]of[[[-.5,1,.5],1.5],[[.7,.5,-.4],.65]]){let l=new THREE.DirectionalLight(0xffffff,power);l.position.set(...p);scene.add(l)}
const floor=new THREE.Mesh(new THREE.PlaneGeometry(20,20),new THREE.MeshStandardMaterial({color:0xe8e9e3,roughness:.65}));floor.rotation.x=-Math.PI/2;floor.position.y=-.001;floor.visible=false;scene.add(floor);
function typed(b64,type){const b=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return new type(b.buffer)}
const response=await fetch(''+model.file+'?v=original-studio-29');if(!response.ok)throw Error('Model file unavailable');const raw=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).text(),data=JSON.parse(raw),wheelMaterials=[];let triangles=0;
const motionParts=[];const platter=new THREE.Group(),recordGroup=new THREE.Group();root.add(platter);platter.add(recordGroup);recordGroup.visible=false;
// Fine directional machining detail, generated locally for the historical finishes.
function machiningTexture(radial=false){const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');ctx.fillStyle='#eeeeee';ctx.fillRect(0,0,512,512);let seed=29;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
for(let i=0;i<700;i++){const shade=Math.round(220+random()*30);ctx.strokeStyle=`rgb(${shade},${shade},${shade})`;ctx.lineWidth=.35+random()*.45;ctx.beginPath();if(radial){ctx.arc(256,256,random()*365,0,Math.PI*2)}else{const y=random()*512;ctx.moveTo(0,y);ctx.lineTo(512,y)}ctx.stroke()}const texture=new THREE.CanvasTexture(c);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return texture}
const brushedFinish=model.sourceMaterials?machiningTexture():null,turnedFinish=model.sourceMaterials?machiningTexture(true):null;
function historicalFinish(mat,m,ob){
 const acrylic=/acrylic|clear cover/i.test(m.name),metal=m.metal>.5,original=model.finishProfile==='original-brushed';
 mat.color.setRGB(...m.color);mat.metalness=m.metal;mat.roughness=m.rough;mat.specularIntensity=original?1:.3;mat.envMapIntensity=original?.85:.25;mat.transmission=0;mat.transparent=false;mat.opacity=1;mat.depthWrite=true;mat.side=THREE.FrontSide;
 if(metal){mat.roughness=original?(/chrome|polished/i.test(m.name)?.22:.34):.52;mat.roughnessMap=/concentric tool marks/i.test(m.name)?turnedFinish:brushedFinish;mat.envMapIntensity=original?1:.25;}
 if(acrylic){const brown=/dark brown/i.test(m.name),smoked=/black smoked|smoke grey/i.test(m.name);mat.metalness=0;mat.color.setRGB(1,1,1);mat.roughness=original?.065:.16;mat.transmission=original?.98:.88;mat.thickness=/D4|drive pulley/i.test(ob.name)?.019:.0095;mat.ior=1.49;mat.envMapIntensity=original?.75:.18;mat.attenuationColor.setRGB(...(brown?[.16,.047,.012]:smoked?[.12,.14,.13]:[.97,.99,1]));mat.attenuationDistance=brown?.012:smoked?.018:.8;}
 // Let the other layers show through without washing the smoked plates out.
 if(dark02&&/black smoked/i.test(m.name)){
  mat.color.setRGB(.009,.012,.014);mat.transmission=0;mat.transparent=true;
  mat.opacity=.77;mat.depthWrite=false;mat.roughness=.24;mat.specularIntensity=.36;mat.envMapIntensity=.32;
 }
 if(dark02&&/^(?:G\.[123] Record support insert|E Rotating PTFE thrust bearing and record locator)$/.test(ob.name)){
  mat.color.setRGB(.024,.028,.031);mat.roughness=.52;mat.metalness=0;mat.envMapIntensity=.36;
 }
 if(dark02&&metal){mat.envMapIntensity=.43;mat.roughness=.48;}
 // Composite original acrylic layers directly: screen-space refraction cannot see other glass layers.
 if(original&&acrylic){const brown=/dark brown/i.test(m.name);mat.transmission=0;mat.transparent=true;mat.depthWrite=false;mat.opacity=brown?.88:1;mat.color.setRGB(...(brown?[.055,.018,.006]:[.58,.65,.68]));mat.roughness=.11;mat.specularIntensity=.45;mat.envMapIntensity=.32;
  if(!brown){
   // Give the clear platter and drive wheel more body without brightening grazing reflections.
   mat.opacity=/^D[14] /.test(ob.name)?.38:.28;
   mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nfloat acrylicFresnel = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.5);\ndiffuseColor.a = mix(diffuseColor.a, 0.68, acrylicFresnel);')};mat.customProgramCacheKey=()=> 'original-layered-acrylic-v2';}
 }
 if(!acrylic&&m.trans>.5){mat.transmission=.8;mat.thickness=.003;mat.ior=1.45;mat.roughness=.12;}
}
function machiningUV(geo){geo.computeBoundingBox();const box=geo.boundingBox,c=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),diameter=Math.max(size.x,size.z,.001),p=geo.attributes.position,n=geo.attributes.normal,uv=[];
 for(let i=0;i<p.count;i++){const x=p.getX(i)-c.x,z=p.getZ(i)-c.z;if(Math.abs(n.getY(i))>.7)uv.push(x/diameter+.5,z/diameter+.5);else uv.push(Math.atan2(z,x)/(2*Math.PI)+.5,(p.getY(i)-box.min.y)/.008)}geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));}
function createMesh(ob){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(typed(ob.position,Float32Array),3));geo.setAttribute('normal',new THREE.BufferAttribute(typed(ob.normal,Float32Array),3));let indices=[],offset=0;for(const g of ob.groups){let ids=typed(g.index,Uint32Array);for(let v of ids)indices.push(v);geo.addGroup(offset,ids.length,g.material);offset+=ids.length}geo.setIndex(indices);if(model.sourceMaterials)machiningUV(geo);triangles+=indices.length/3;const mats=ob.materials.map(m=>{let isWheel=/flywheel|drive pulley/i.test(ob.name),smoke=m.trans>.5;const isMetal=/metal|steel|aluminium|graphite machining|powder coat|tin-plated/i.test(m.name),isAccent=/green|LED accent/i.test(m.name),isAcrylic=/acrylic|smoke grey/i.test(m.name),isRubber=/neoprene|elastomer|rubber|PTFE record|cradle/i.test(m.name);let color=new THREE.Color().setRGB(...m.color);
if(/Vinyl/i.test(m.name))color.setRGB(.012,.016,.014);else if(/Record label/i.test(m.name))color.setRGB(.12,.20,.15);else if(isMetal)color.setRGB(.085,.085,.085);else if(isAccent)color.setRGB(.24,.40,.29);else if(isAcrylic)color.setRGB(.29,.40,.33);else if(isRubber)color.setRGB(.022,.027,.024);
const mat=new THREE.MeshPhysicalMaterial({color,metalness:0,roughness:isMetal?.62:isAcrylic?.16:smoke?.38:.8,transmission:smoke?(isAcrylic?.85:isAccent?.22:.32):0,thickness:smoke?.012:0,ior:1.45,envMapIntensity:.07,clearcoat:0,specularIntensity:.12,side:THREE.DoubleSide});
if(isAccent&&m.strength>0){mat.emissive.setRGB(.055,.12,.075);mat.emissiveIntensity=.08}if(isWheel){mat.color.setRGB(.045,.11,.07);mat.transmission=0;mat.roughness=.48;mat.emissiveIntensity=0}else if(isAcrylic){mat.transmission=0;mat.transparent=true;mat.opacity=/edges/i.test(m.name)?.62:.44;mat.depthWrite=false;mat.side=THREE.FrontSide}if(ob.name==='R Level target ring')mat.color.setRGB(.045,.07,.055);if(model.sourceMaterials)historicalFinish(mat,m,ob);mat.name=m.name;if(isWheel)wheelMaterials.push(mat);return mat});const mesh=new THREE.Mesh(geo,mats);mesh.name=ob.name;
if(model.finishProfile==='original-brushed'&&ob.materials.some(m=>/clear cast acrylic/i.test(m.name))&&/^D[134]/.test(ob.name)){const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geo,35),new THREE.LineBasicMaterial({color:0x6e7d7f,transparent:true,opacity:.38,depthWrite:false}));edges.name='Acrylic edge definition';mesh.add(edges)}
return mesh}

for(const ob of data){if(/^(Motor lead|DC input lead|Tonearm signal cable)/i.test(ob.name))continue;const mesh=createMesh(ob);mesh.userData.explodeY=ob.explode_y||0;motionParts.push(mesh);(ob.rotating?platter:root).add(mesh)}
// The historical export placed the dial ridges in a different coordinate frame.
// Fit the ring rigidly to the actual dial centre and shaft axis, in viewer metres.
function seatDialKnurl(root){
 const centre=name=>{
  const g=root.getObjectByName(name)?.geometry;
  if(!g)return null;
  g.computeBoundingBox();return g.boundingBox.getCenter(new THREE.Vector3());
 };
 const dial=centre('Reference arm broad rear adjustment dial'),shaft=centre('Reference arm dial threaded end');
 const ridges=root.children.filter(m=>/^Reference dial edge knurl \d{2}$/.test(m.name));
 if(!dial||!shaft||ridges.length!==80)return;
 const [a,b,c,d]=['00','20','40','60'].map(id=>centre('Reference dial edge knurl '+id));
 const origin=a.clone().lerp(c,.5);
 const normal=a.sub(c).cross(b.sub(d)).normalize(),axis=dial.clone().sub(shaft).normalize();
 if(normal.dot(axis)<0)normal.negate();
 const rotation=new THREE.Quaternion().setFromUnitVectors(normal,axis);
 const transform=new THREE.Matrix4().makeRotationFromQuaternion(rotation);
 transform.setPosition(dial.sub(origin.applyQuaternion(rotation)));
 for(const ridge of ridges)ridge.geometry.applyMatrix4(transform);
}
if(model.id==='original')seatDialKnurl(root);
// Fine printed crosshair on the spirit-level cover; leave the bubble unobscured.
const levelCover=data.find(o=>o.name==='R Transparent spirit level cover');
if(levelCover){const positions=typed(levelCover.position,Float32Array),box=new THREE.Box3();for(let i=0;i<positions.length;i+=3)box.expandByPoint(new THREE.Vector3(positions[i],positions[i+1],positions[i+2]));const center=box.getCenter(new THREE.Vector3()),markY=box.max.y+.00012,crosshair=new THREE.Group(),ink=new THREE.MeshBasicMaterial({color:0x294035});
for(const axis of ['x','z'])for(const sign of [-1,1]){const a=new THREE.Vector3(center.x,markY,center.z),b=a.clone();a[axis]+=sign*.0026;b[axis]+=sign*.0071;const vector=b.clone().sub(a),stroke=new THREE.Mesh(new THREE.CylinderGeometry(.00010,.00010,vector.length(),8),ink);stroke.position.copy(a.clone().add(b).multiplyScalar(.5));stroke.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),vector.normalize());crosshair.add(stroke)}
crosshair.name='Spirit level • fine crosshair';crosshair.userData.explodeY=levelCover.explode_y;root.add(crosshair);motionParts.push(crosshair)}
let updateMotorLead=()=>{};if(model.motorRoute){
const routeResponse=await fetch(''+model.motorRoute+'?v=23');if(!routeResponse.ok)throw Error('Motor lead route unavailable');const motorRoute=await routeResponse.json();
function motorLeadPath(amount){
 const a=new THREE.Vector3(...motorRoute.start),d=new THREE.Vector3(...motorRoute.end);a.y+=motorRoute.pcb_explode_y*amount;d.y+=motorRoute.motor_explode_y*amount;
 const direction=d.clone().sub(a);direction.y=0;direction.normalize();const run=motorRoute.run+amount*.010,b=a.clone().addScaledVector(direction,run),c=d.clone().addScaledVector(direction,-run),diagonal=c.clone().sub(b).normalize(),r=motorRoute.bend;
 const points=[a,b.clone().addScaledVector(direction,-r),b.clone().addScaledVector(diagonal,r),c.clone().addScaledVector(diagonal,-r),c.clone().addScaledVector(direction,r),d],tangents=[direction,direction,diagonal,diagonal,direction,direction],left=Array(6).fill(r*.55),right=Array(6).fill(r*.55);
 for(const [i,j]of[[0,1],[2,3],[4,5]]){const length=points[i].distanceTo(points[j])/3;right[i]=length;left[j]=length}
 const path=new THREE.CurvePath();for(let i=0;i<5;i++)path.add(new THREE.CubicBezierCurve3(points[i],points[i].clone().addScaledVector(tangents[i],right[i]),points[i+1].clone().addScaledVector(tangents[i+1],-left[i+1]),points[i+1]));return path;
}
const motorLead=new THREE.Mesh(new THREE.TubeGeometry(motorLeadPath(0),80,motorRoute.radius,10,false),new THREE.MeshStandardMaterial({color:0x343d36,roughness:.72,metalness:0,envMapIntensity:.1}));motorLead.name='PCB to motor • Z-shaped lead';root.add(motorLead);
updateMotorLead=amount=>{const old=motorLead.geometry;motorLead.geometry=new THREE.TubeGeometry(motorLeadPath(amount),80,motorRoute.radius,10,false);old.dispose()}

}
const recordResponse=await fetch('record-v2.json.gz?v=lp-review-8');if(!recordResponse.ok)throw Error('Record model unavailable');const recordData=JSON.parse(await new Response(recordResponse.body.pipeThrough(new DecompressionStream('gzip'))).text());
// Procedural vinyl and paper detail, confined to the browser preview.
function canvasTexture(size,paint){const canvas=document.createElement('canvas');canvas.width=canvas.height=size;paint(canvas.getContext('2d'),size);const texture=new THREE.CanvasTexture(canvas);texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return texture}
const vinylTexture=canvasTexture(2048,(ctx,n)=>{ctx.fillStyle='#b2c0b5';ctx.fillRect(0,0,n,n);for(let i=0;i<260;i++){const r=n*(.18+i*.000115*10);if(r>n*.488)break;ctx.beginPath();ctx.arc(n/2,n/2,r,0,Math.PI*2);ctx.strokeStyle=i%5===0?'#889d8f':'#a1b2a6';ctx.lineWidth=i%5===0?1.3:.8;ctx.stroke()}for(const radius of [.185,.255,.335,.425,.483]){ctx.beginPath();ctx.arc(n/2,n/2,n*radius,0,Math.PI*2);ctx.strokeStyle='#82998a';ctx.lineWidth=2;ctx.stroke()}});vinylTexture.colorSpace=THREE.SRGBColorSpace;
const grooveTexture=canvasTexture(2048,(ctx,n)=>{ctx.fillStyle='#808080';ctx.fillRect(0,0,n,n);for(let i=0;i<260;i++){const r=n*(.18+i*.00115);if(r>n*.488)break;ctx.beginPath();ctx.arc(n/2,n/2,r,0,Math.PI*2);ctx.strokeStyle=i%2?'#a0a0a0':'#606060';ctx.lineWidth=1;ctx.stroke()}});
const labelTexture=canvasTexture(1024,(ctx,n)=>{ctx.fillStyle='#e4e0d2';ctx.fillRect(0,0,n,n);ctx.strokeStyle='#9aa493';ctx.lineWidth=4;for(const r of [470,450,88]){ctx.beginPath();ctx.arc(512,512,r,0,Math.PI*2);ctx.stroke()}ctx.fillStyle='#344b3d';ctx.textAlign='center';ctx.font='52px Georgia,serif';ctx.fillText('F R E I V O K H',512,292);ctx.font='23px Arial,sans-serif';ctx.fillText('REFERENCE PRESSING',512,355);ctx.font='26px Arial,sans-serif';ctx.fillText('SIDE A',512,720);ctx.font='19px Arial,sans-serif';ctx.fillText('STEREO  /  33⅓ RPM  /  12 INCH',512,772);ctx.font='16px Arial,sans-serif';ctx.fillText('DESIGN STUDY',512,814)});labelTexture.colorSpace=THREE.SRGBColorSpace;
function finishRecordMesh(mesh){const label=/label/i.test(mesh.name),body=/Pressed LP/i.test(mesh.name),p=mesh.geometry.attributes.position,uv=[];const diameter=label?.0972:.3048;for(let i=0;i<p.count;i++)uv.push(p.getX(i)/diameter+.5,-p.getZ(i)/diameter+.5);mesh.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));for(const mat of mesh.material){if(label){mat.color.setRGB(1,1,1);mat.map=labelTexture;mat.roughness=.92;mat.specularIntensity=.08}else if(body){mat.color.setRGB(1,1,1);mat.map=vinylTexture;mat.bumpMap=grooveTexture;mat.bumpScale=.00008;mat.transmission=.62;mat.thickness=.0018;mat.transparent=true;mat.opacity=.72;mat.depthWrite=false;mat.roughness=.28;mat.specularIntensity=.32;mat.envMapIntensity=.22;mat.ior=1.46;mat.attenuationColor.setRGB(.66,.75,.68);mat.attenuationDistance=.016}else{mat.color.setRGB(.22,.32,.25);mat.transparent=true;mat.opacity=.22;mat.depthWrite=false;mat.roughness=.35;mat.specularIntensity=.24}mat.needsUpdate=true}}

const recordBounds=new THREE.Box3();for(const ob of recordData){const mesh=createMesh(ob);finishRecordMesh(mesh);recordGroup.add(mesh)}
const rimMaterial=new THREE.MeshPhysicalMaterial({color:0x789180,transparent:true,opacity:.55,roughness:.32,metalness:0,specularIntensity:.2,envMapIntensity:.15});for(const y of [.11002,.10898]){const rim=new THREE.Mesh(new THREE.TorusGeometry(.15195,.00038,8,256),rimMaterial);rim.rotation.x=Math.PI/2;rim.position.y=y;recordGroup.add(rim)}
recordBounds.setFromObject(recordGroup);let padTop=-Infinity;root.traverse(ob=>{if(ob.isMesh&&/^G(?:\.\d)? Record support insert$/.test(ob.name)){ob.geometry.computeBoundingBox();padTop=Math.max(padTop,ob.geometry.boundingBox.max.y)}});if(!Number.isFinite(padTop))throw Error('Record support height unavailable');recordGroup.position.y=padTop-recordBounds.min.y;const recordBaseY=recordGroup.position.y,recordExplodeY=Math.max(0,...data.filter(o=>o.component&&o.component.startsWith("06_Platter_Weight_Pod")).map(o=>o.explode_y))+.035;
const bounds=new THREE.Box3().setFromObject(root),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());root.position.set(-center.x,-bounds.min.y,-center.z);const targetY=size.y/2,referenceFitDistance=Math.max(size.x,size.y,size.z)*2.4;let fitDistance=referenceFitDistance;
let azimuth=-.49,polar=1.34,distance=fitDistance,pan=new THREE.Vector3(0,targetY,0),dirty=true,orbit=false,light=true,spinning=false,explodeAmount=0,explodeTarget=0,last=0;const pointers=new Map();let pinch=0;
function applyExplosion(amount,adjustCamera=true){
 const old=explodeAmount;for(const mesh of motionParts)mesh.position.y=mesh.userData.explodeY*amount;recordGroup.position.y=recordBaseY+recordExplodeY*amount;
 if(adjustCamera){pan.y+=(amount-old)*recordExplodeY*.5;distance*=(1+.65*amount)/(1+.65*old)}
 updateMotorLead(amount);explodeAmount=amount;dirty=true;
}
function resize(){renderer.setSize(stage.clientWidth,stage.clientHeight);camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix();const previousFit=fitDistance;fitDistance=referenceFitDistance*Math.max(1,.80/camera.aspect);distance*=fitDistance/previousFit;dirty=true}new ResizeObserver(resize).observe(stage);resize();
function view(name){pan.set(0,targetY+explodeAmount*recordExplodeY*.5,0);distance=fitDistance*(1+.65*explodeAmount);if(name==='psu'){pan.set(0,size.y*.3,0);distance=fitDistance*.6;polar=1.8;azimuth=-.30}else if(name==='top'){polar=.015;azimuth=0}else if(name==='side'){polar=Math.PI/2;azimuth=-1.4;distance=fitDistance*(1+.65*explodeAmount)*1.1}else if(name==='under'){polar=2.6;azimuth=.55}else if(name==='opposite'){polar=1.16;azimuth=-.58}else{polar=1.34;azimuth=-.49}document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===name)));dirty=true}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>view(b.dataset.view);
$('explode').onclick=()=>{explodeTarget=explodeTarget?0:1;$('explode').setAttribute('aria-pressed',String(Boolean(explodeTarget)));$('explode').textContent=explodeTarget?'Assemble':'Explode';dirty=true};$('spin').onclick=()=>{spinning=!spinning;$('spin').setAttribute('aria-pressed',String(spinning));$('spin').textContent=spinning?'Pause platter':'Spin platter';dirty=true};$('record').onclick=()=>{recordGroup.visible=!recordGroup.visible;$('record').setAttribute('aria-pressed',String(recordGroup.visible));$('record').textContent=recordGroup.visible?'Hide record':'Show record';dirty=true};$('orbit').onclick=()=>{orbit=!orbit;$('orbit').setAttribute('aria-pressed',String(orbit));dirty=true};$('reset').onclick=()=>{orbit=false;spinning=false;platter.rotation.y=0;explodeTarget=0;applyExplosion(0,false);$('explode').setAttribute('aria-pressed','false');$('explode').textContent='Explode';$('spin').setAttribute('aria-pressed','false');$('spin').textContent='Spin platter';$('orbit').setAttribute('aria-pressed','false');view('perspective')};
function draw(){
// Shift the framing upward during explosion without moving component geometry.
const width=stage.clientWidth,height=stage.clientHeight;
if(explodeAmount>0)camera.setViewOffset(width,height,0,height*.10*explodeAmount,width,height);else camera.clearViewOffset();
camera.position.set(pan.x+distance*Math.sin(polar)*Math.sin(azimuth),pan.y+distance*Math.cos(polar),pan.z+distance*Math.sin(polar)*Math.cos(azimuth));camera.lookAt(pan);renderer.render(scene,camera)}
function zoom(f){distance=THREE.MathUtils.clamp(distance*f,.22,Math.max(2,fitDistance*2));dirty=true}const canvas=renderer.domElement;canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))},{passive:false});canvas.oncontextmenu=e=>e.preventDefault();canvas.onpointerdown=e=>{canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});pinch=0};canvas.onpointermove=e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size>1){let [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)zoom(pinch/d);pinch=d}else if(e.shiftKey||e.buttons===2){const scale=distance*.001;pan.x-=(e.clientX-old.x)*scale;pan.y+=(e.clientY-old.y)*scale}else{azimuth-=(e.clientX-old.x)*.006;polar=THREE.MathUtils.clamp(polar-(e.clientY-old.y)*.006,.015,3.1);document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'))}dirty=true};canvas.onpointerup=canvas.onpointercancel=e=>{pointers.delete(e.pointerId);pinch=0};canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft')azimuth-=.1;if(e.key==='ArrowRight')azimuth+=.1;if(e.key==='ArrowUp')polar=Math.max(.015,polar-.1);if(e.key==='ArrowDown')polar=Math.min(3.1,polar+.1);if(e.key==='+'||e.key==='=')zoom(.9);if(e.key==='-')zoom(1.1);if(e.key==='Home')view('perspective');dirty=true};
$('fallback').hidden=true;$('status').hidden=true;window.freivokhViewer={ready:true,model:model.label,modelId:model.id,objects:root.children.length,triangles,getState:()=>({light,orbit,spinning,record:recordGroup.visible,exploded:explodeTarget===1,explodeAmount,platterAngle:platter.rotation.y,azimuth,polar,distance})};function frame(t){const delta=last?Math.min((t-last)/1000,.1):0;if(explodeAmount!==explodeTarget){const gap=explodeTarget-explodeAmount;applyExplosion(Math.abs(gap)<.001?explodeTarget:explodeAmount+gap*Math.min(1,delta*7))}if(orbit){azimuth+=delta*.13;dirty=true}if(spinning){platter.rotation.y=(platter.rotation.y-delta*Math.PI*2*(100/3)/60)%(Math.PI*2);dirty=true}last=t;if(dirty){draw();dirty=false}requestAnimationFrame(frame)}requestAnimationFrame(frame);
}catch(e){$('status').textContent='Could not start 3D view: '+e.message+'. Please reload to try again.';console.error(e)}})();
