/* Společný 3D základ pro vlastní velké hry herny: three.js + pomůcky (K). Sestavuje se přes src/build.mjs. */
import * as T from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const K = {};
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, smooth=(a,b,x)=>{ x=clamp((x-a)/(b-a)); return x*x*(3-2*x); };
Object.assign(K,{clamp,lerp,smooth});
K.damp=(a,b,l,dt)=>lerp(a,b,1-Math.exp(-l*dt));
K.dAng=(a,b)=>{ let d=(b-a)%(Math.PI*2); if(d>Math.PI)d-=Math.PI*2; if(d<-Math.PI)d+=Math.PI*2; return d; };
K.rng=s=>()=>{ s|=0; s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
/* ---- šum ---- */
const h2=(x,y,s)=>{ let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1274126177)|0; n=Math.imul(n^n>>>13,1274126177); return ((n^n>>>16)>>>0)/4294967296; };
K.hash=h2;
K.noise=(x,y,s=0)=>{ const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v); return lerp(lerp(h2(i,j,s),h2(i+1,j,s),a),lerp(h2(i,j+1,s),h2(i+1,j+1,s),a),b); };
K.fbm=(x,y,o=4,s=0)=>{ let v=0,a=.5,n=0; for(let k=0;k<o;k++){ v+=a*K.noise(x,y,s+k*17); n+=a; a*=.5; x=x*2+13.7; y=y*2+7.3; } return v/n; };
/* ---- uložení ---- */
K.store={get(k,d){ try{ const v=localStorage.getItem('hh_'+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } }, set(k,v){ try{ localStorage.setItem('hh_'+k,JSON.stringify(v)); }catch(e){} }};
/* ---- zvuk ---- */
let A=null, master=null, noiseBuf=null;
K.muted=()=>K.store.get('muted',false);
K.audio=()=>{ if(!A){ const C=window.AudioContext||window.webkitAudioContext; if(!C) return null; A=new C(); master=A.createGain(); const c=A.createDynamicsCompressor(); master.connect(c).connect(A.destination); noiseBuf=A.createBuffer(1,A.sampleRate*2,A.sampleRate); const d=noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; }
  if(A.state==='suspended') A.resume(); master.gain.value=K.muted()||K.paused?0:.8; return A; };
K.master=()=>master; K.noiseBuf=()=>noiseBuf;
K.tone=(f,d=.15,type='sine',v=.15,when=0,to=0)=>{ if(K.muted()||!A) return; const t=A.currentTime+when,o=A.createOscillator(),g=A.createGain(); o.type=type; o.frequency.setValueAtTime(f,t); if(to) o.frequency.exponentialRampToValueAtTime(to,t+d); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(v,t+.01); g.gain.exponentialRampToValueAtTime(.0001,t+d); o.connect(g).connect(master); o.start(t); o.stop(t+d+.05); };
K.hiss=(d=.2,f=1200,v=.2,to=0,q=1,when=0,type='bandpass')=>{ if(K.muted()||!A) return; const t=A.currentTime+when,s=A.createBufferSource(),b=A.createBiquadFilter(),g=A.createGain(); s.buffer=noiseBuf; b.type=type; b.Q.value=q; b.frequency.setValueAtTime(f,t); if(to) b.frequency.exponentialRampToValueAtTime(to,t+d); g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(v,t+.012); g.gain.exponentialRampToValueAtTime(.0001,t+d); s.connect(b).connect(g).connect(master); s.start(t,Math.random()); s.stop(t+d+.05); };
K.sfx={ok(){K.tone(660,.12,'triangle',.2);K.tone(990,.2,'triangle',.2,.1);},bad(){K.tone(200,.25,'sawtooth',.08,0,110);},tap(){K.tone(740,.05,'sine',.1);},win(){[523,659,784,1047,784,1047].forEach((f,i)=>K.tone(f,.25,'triangle',.18,i*.12));},boom(){K.hiss(.7,500,.5,60,.6);K.tone(110,.5,'sine',.4,0,35);}};
K.say=t=>{ if(K.muted()||!window.speechSynthesis) return; try{ speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(t); u.lang='cs-CZ'; u.rate=1.15; const v=speechSynthesis.getVoices().find(v=>/^cs/i.test(v.lang)); if(!v) return; u.voice=v; speechSynthesis.speak(u); }catch(e){} };
/* ---- rozhraní ---- */
const ui=document.createElement('div'); ui.id='ui';
K.ui=ui;
K.el=h=>{ const t=document.createElement('template'); t.innerHTML=h.trim(); return t.content.firstElementChild; };
K.add=(h,p=ui)=>{ const e=typeof h==='string'?K.el(h):h; p.append(e); return e; };
let tEl=null,tTm=0;
K.toast=(t,ms=1800)=>{ if(!tEl) tEl=K.add('<div class="toast"></div>'); tEl.innerHTML=t; tEl.classList.add('on'); clearTimeout(tTm); tTm=setTimeout(()=>tEl.classList.remove('on'),ms); };
let menuEl=null;
/* menu({title, html, items:[{t,s,fn,c,dis}], wide}) */
K.menu=o=>{ K.closeMenu(); K.touch(false); menuEl=K.add(`<div class="menu ${o.cls||''}"><div class="box"><h1>${o.title}</h1>${o.html||''}<div class="items ${o.grid?'grid':''}"></div>${o.foot||''}</div></div>`); const L=menuEl.querySelector('.items');
  (o.items||[]).forEach(i=>{ const b=K.el(`<button class="mb ${i.c||''}" ${i.dis?'disabled':''}>${i.t}${i.s?`<small>${i.s}</small>`:''}</button>`); b.onclick=()=>{ K.audio(); K.sfx.tap(); i.fn(b); }; L.append(b); }); return menuEl; };
K.closeMenu=()=>{ if(menuEl){ menuEl.remove(); menuEl=null; } }; K.inMenu=()=>!!menuEl;
K.starRow=n=>`<div class="stars">${[0,1,2].map(i=>`<i class="${i<n?'':'off'}">★</i>`).join('')}</div>`;
K.stars=n=>{ if(n>0) try{ parent.postMessage({hopsalek:'stars',n},'*'); }catch(e){} };
/* ---- vstup ---- */
K.keys=new Set(); K.stick={x:0,y:0,on:false}; K.onKey=null; K.isTouch=matchMedia('(pointer:coarse)').matches;
const norm=e=>e.code;
addEventListener('keydown',e=>{ if(/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); K.audio(); if(e.repeat) return; K.keys.add(norm(e)); K.onKey&&K.onKey(e.code); });
addEventListener('keyup',e=>K.keys.delete(norm(e))); addEventListener('blur',()=>K.keys.clear());
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('pointerdown',()=>K.audio(),true);
K.down=(...c)=>c.some(k=>K.keys.has(k));
K.axis=()=>{ let x=(K.down('ArrowRight','KeyD')?1:0)-(K.down('ArrowLeft','KeyA')?1:0), y=(K.down('ArrowUp','KeyW')?1:0)-(K.down('ArrowDown','KeyS')?1:0); if(K.stick.on){ x=K.stick.x; y=K.stick.y; } return {x,y}; };
const pads=[]; let padsOn=false;
K.touch=on=>{ padsOn=on; pads.forEach(p=>p.style.display=on&&K.isTouch?'':'none'); if(!on){ K.stick.on=false; K.stick.x=K.stick.y=0; K.keys.clear(); } };
K.padBtn=(txt,code,css)=>{ const b=K.add(`<button class="pad" style="${css};display:none">${txt}</button>`); const off=()=>{ K.keys.delete(code); b.classList.remove('on'); };
  b.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); b.setPointerCapture(e.pointerId); K.keys.add(code); b.classList.add('on'); K.audio(); K.onKey&&K.onKey(code); }); b.addEventListener('pointerup',off); b.addEventListener('pointercancel',off); pads.push(b); return b; };
K.joystick=()=>{ const z=K.add('<div class="joyz" style="display:none"><div class="joy"><i></i></div></div>'),j=z.firstElementChild,k=j.firstElementChild; let id=null,ox=0,oy=0; pads.push(z);
  z.addEventListener('pointerdown',e=>{ id=e.pointerId; z.setPointerCapture(id); ox=e.clientX; oy=e.clientY; j.style.left=ox+'px'; j.style.top=(oy-z.getBoundingClientRect().top)+'px'; j.classList.add('on'); K.stick.on=true; K.stick.x=K.stick.y=0; });
  z.addEventListener('pointermove',e=>{ if(e.pointerId!==id) return; let dx=(e.clientX-ox)/50,dy=(e.clientY-oy)/50,l=Math.hypot(dx,dy); if(l>1){dx/=l;dy/=l;} K.stick.x=dx; K.stick.y=-dy; k.style.transform=`translate(${dx*36}px,${dy*36}px)`; });
  const up=e=>{ if(e.pointerId!==id) return; id=null; K.stick.on=false; K.stick.x=K.stick.y=0; j.classList.remove('on'); k.style.transform=''; }; z.addEventListener('pointerup',up); z.addEventListener('pointercancel',up); return z; };
/* ---- vykreslování ---- */
K.quality=K.store.get('hlQ','auto');
K.start=(o={})=>{
  document.body.append(ui);
  let r; try{ r=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'}); }catch(e){ ui.innerHTML='<div class="menu"><div class="box"><h1>Tahle hra potřebuje 3D grafiku</h1><p>Prohlížeč ji nemá zapnutou. Zkus jiný prohlížeč nebo zařízení.</p></div></div>'; throw e; }
  document.body.prepend(r.domElement); r.domElement.className='gl';
  r.shadowMap.enabled=true; r.shadowMap.type=T.PCFSoftShadowMap; r.toneMapping=T.ACESFilmicToneMapping; r.toneMappingExposure=o.exposure||1;
  const scene=new T.Scene(), cam=new T.PerspectiveCamera(o.fov||60,1,o.near||.1,o.far||2000);
  const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:K.quality==='low'?0:4});
  const comp=new EffectComposer(r,rt), bloom=new UnrealBloomPass(new T.Vector2(4,4),o.bloom??.35,o.bloomR??.5,o.bloomT??.85);
  comp.addPass(new RenderPass(scene,cam)); comp.addPass(bloom); comp.addPass(new OutputPass());
  const fin=new ShaderPass({uniforms:{tDiffuse:{value:null},vig:{value:o.vig??.28},tint:{value:new T.Vector3(1,1,1)},flash:{value:0},fcol:{value:new T.Color('#fff')},sat:{value:o.sat??1.08},ab:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D tDiffuse;uniform float vig,flash,sat,ab;uniform vec3 tint,fcol;varying vec2 v;void main(){vec2 d=v-.5;vec3 c=texture2D(tDiffuse,v).rgb;if(ab>0.){c.r=texture2D(tDiffuse,v-d*ab).r;c.b=texture2D(tDiffuse,v+d*ab).b;}float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat)*tint;c*=1.-vig*smoothstep(.25,.85,length(d)*1.15);gl_FragColor=vec4(mix(c,fcol,flash),1.);}'});
  comp.addPass(fin);
  let scale=K.quality==='low'?.7:1; const maxD=K.quality==='high'?2:1.5;
  const size=()=>{ const w=innerWidth||1,h=innerHeight||1,d=Math.min(devicePixelRatio||1,maxD)*scale; r.setPixelRatio(d); r.setSize(w,h); comp.setPixelRatio(d); comp.setSize(w,h); cam.aspect=w/h; cam.updateProjectionMatrix(); K.onSize&&K.onSize(w,h); };
  addEventListener('resize',size); size();
  Object.assign(K,{r,scene,cam,comp,bloom,fin:fin.uniforms});
  K.time=0; K.slow=1; K.paused=false; let last=0,acc=0,n=0,upd=null;
  K.loop=f=>{ upd=f; };
  K.low=()=>scale<.75;
  K.step=(dt,draw)=>{ K.time+=dt; K.wind.value=K.time; upd&&upd(dt*K.slow,K.time,dt); if(draw) comp.render(dt); };
  const fr=ts=>{ requestAnimationFrame(fr); if(K.paused||document.hidden||K.manual){ last=0; return; } const raw=last?(ts-last)/1000:.016; last=ts; const dt=Math.min(.05,raw); K.step(dt,true);
    if(K.quality==='auto'&&raw<.5){ acc+=raw; n++; if(acc>2){ const f=n/acc; if(f<34&&scale>.5){ scale=Math.max(.5,scale-.15); if(scale<.7) bloom.enabled=o.keepBloom||false; size(); } acc=n=0; } } };
  requestAnimationFrame(fr);
  document.addEventListener('visibilitychange',()=>{ if(A) document.hidden?A.suspend():A.resume(); });
  return K;
};
/* obloha + odlesky: vrátí {sky,sun(dir),env} */
K.sky=(el=20,az=140,o={})=>{ const s=new Sky(); s.scale.setScalar(o.size||4000); const u=s.material.uniforms; u.turbidity.value=o.turb??4; u.rayleigh.value=o.ray??1.4; u.mieCoefficient.value=o.mie??.004; u.mieDirectionalG.value=.8; const d=new T.Vector3().setFromSphericalCoords(1,T.MathUtils.degToRad(90-el),T.MathUtils.degToRad(az)); u.sunPosition.value.copy(d);
  s.material.onBeforeCompile=sh=>{ sh.uniforms.dim={value:o.dim??.5}; sh.fragmentShader='uniform float dim;\n'+sh.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );','gl_FragColor = vec4( min(retColor*dim, vec3(6.)), 1.0 );'); };
  const p=new T.PMREMGenerator(K.r), sc=new T.Scene(); sc.add(s); const env=p.fromScene(sc,0,.1,o.size*2||9000).texture; K.scene.add(s); K.scene.environment=env; K.scene.environmentIntensity=o.env??.6; p.dispose(); return {sky:s,dir:d,env}; };
/* gradientní obloha (noc, stylizované světy) */
K.dome=(stops,o={})=>{ const c=document.createElement('canvas'); c.width=o.w||1024; c.height=512; const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,512); stops.forEach(([p,k])=>g.addColorStop(p,k)); x.fillStyle=g; x.fillRect(0,0,c.width,512); o.paint&&o.paint(x,c.width,512); const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; t.mapping=T.EquirectangularReflectionMapping; K.scene.background=t; const p=new T.PMREMGenerator(K.r); K.scene.environment=p.fromEquirectangular(t).texture; K.scene.environmentIntensity=o.env??.6; p.dispose(); return t; };
K.sun=(dir,o={})=>{ const l=new T.DirectionalLight(o.color||'#fff1d8',o.i??3); l.castShadow=true; const s=o.span||40,m=K.quality==='low'?1024:2048; l.shadow.mapSize.set(m,m); Object.assign(l.shadow.camera,{left:-s,right:s,top:s,bottom:-s,near:1,far:o.far||300}); l.shadow.bias=o.bias??-.0006; l.shadow.normalBias=o.nb??.05; l.userData.dir=dir.clone().normalize(); K.scene.add(l,l.target); l.follow=p=>{ const q=s*2/m*8; l.target.position.set(Math.round(p.x/q)*q,p.y,Math.round(p.z/q)*q); l.position.copy(l.target.position).addScaledVector(l.userData.dir,o.dist||120); }; l.follow(new T.Vector3()); return l; };
/* ---- textury ---- */
K.canvasTex=(w,h,draw,o={})=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new T.CanvasTexture(c); if(o.srgb!==false) t.colorSpace=T.SRGBColorSpace; t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=8; if(o.rep) t.repeat.set(...[].concat(o.rep,o.rep).slice(0,2)); return t; };
/* pixelová textura: fn(u,v)->[r,g,b] 0..255 */
K.pixTex=(n,fn,o={})=>K.canvasTex(n,n,(c)=>{ const im=c.createImageData(n,n),d=im.data; for(let y=0;y<n;y++)for(let x=0;x<n;x++){ const p=fn(x/n,y/n),i=(y*n+x)*4; d[i]=p[0];d[i+1]=p[1];d[i+2]=p[2];d[i+3]=p[3]??255; } c.putImageData(im,0,0); },o);
/* opakovatelný šum v rozsahu 0..1 */
K.tnoise=(u,v,f,s=0)=>{ const x=u*f,y=v*f,i=Math.floor(x),j=Math.floor(y),a=smooth(0,1,x-i),b=smooth(0,1,y-j),m=q=>((q%f)+f)%f; return lerp(lerp(h2(m(i),m(j),s),h2(m(i+1),m(j),s),a),lerp(h2(m(i),m(j+1),s),h2(m(i+1),m(j+1),s),a),b); };
K.tfbm=(u,v,f,o=4,s=0)=>{ let r=0,a=.5,n=0; for(let k=0;k<o;k++){ r+=a*K.tnoise(u,v,f,s+k); n+=a; a*=.5; f*=2; } return r/n; };
K.normTex=(n,hf,str=2,o={})=>{ const H=new Float32Array(n*n); for(let y=0;y<n;y++)for(let x=0;x<n;x++) H[y*n+x]=hf(x/n,y/n); const g=(x,y)=>H[((y+n)%n)*n+(x+n)%n]; return K.pixTex(n,(u,v)=>{ const x=Math.round(u*n),y=Math.round(v*n); let a=(g(x-1,y)-g(x+1,y))*str*n/64,b=(g(x,y-1)-g(x,y+1))*str*n/64,l=1/Math.hypot(a,b,1); return [(a*l*.5+.5)*255,(-b*l*.5+.5)*255,(l*.5+.5)*255]; },{srgb:false,...o}); };
/* ---- geometrie ---- */
K.mat=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.8,metalness:0,...o});
K.mesh=(g,m,x=0,y=0,z=0,p)=>{ const e=new T.Mesh(g,m); e.position.set(x,y,z); e.castShadow=e.receiveShadow=true; p&&p.add(e); return e; };
K.rbox=(w,h,d,r=.05,s=2)=>new RoundedBoxGeometry(w,h,d,s,r);
/* obarvená geometrie do jednoho meshe: parts [[geom,color,{p,r,s}],...] */
const _c=new T.Color(), _m=new T.Matrix4(), _q=new T.Quaternion(), _e=new T.Euler();
K.merge=parts=>{ const gs=parts.map(([g,c,o={}])=>{ g=g.index?g.toNonIndexed():g.clone(); for(const k of Object.keys(g.attributes)) if(!['position','normal'].includes(k)) g.deleteAttribute(k); const s=o.s==null?[1,1,1]:Array.isArray(o.s)?o.s:[o.s,o.s,o.s]; _m.compose(new T.Vector3(...(o.p||[0,0,0])),_q.setFromEuler(_e.set(...(o.r||[0,0,0]))),new T.Vector3(...s)); g.applyMatrix4(_m); const n=g.attributes.position.count,a=new Float32Array(n*3); _c.set(c); for(let i=0;i<n;i++){ a[i*3]=_c.r;a[i*3+1]=_c.g;a[i*3+2]=_c.b; } g.setAttribute('color',new T.BufferAttribute(a,3)); return g; }); return mergeGeometries(gs); };
K.vmat=(o={})=>new T.MeshStandardMaterial({vertexColors:true,roughness:.85,...o});
K.jitter=(g,a,seed=1)=>{ g=mergeVertices((()=>{ const q=g.clone(); q.deleteAttribute('uv'); q.deleteAttribute('normal'); return q; })(),1e-3); const p=g.attributes.position; for(let i=0;i<p.count;i++) p.setXYZ(i,p.getX(i)+(h2(i,1,seed)-.5)*a,p.getY(i)+(h2(i,2,seed)-.5)*a,p.getZ(i)+(h2(i,3,seed)-.5)*a); g=g.toNonIndexed(); g.computeVertexNormals(); return g; };
/* instance: set(i,x,y,z,ry,s,color) */
K.inst=(g,m,n,o={})=>{ const I=new T.InstancedMesh(g,m,n); I.castShadow=o.cast!==false; I.receiveShadow=o.recv!==false; I.frustumCulled=!!o.cull; I.n=0; const v=new T.Vector3(),s=new T.Vector3(); I.put=(i,x,y,z,ry=0,sc=1,col,rx=0,rz=0)=>{ Array.isArray(sc)?s.set(...sc):s.setScalar(sc); I.setMatrixAt(i,_m.compose(v.set(x,y,z),_q.setFromEuler(_e.set(rx,ry,rz)),s)); if(col!=null) I.setColorAt(i,_c.set(col)); I.instanceMatrix.needsUpdate=true; if(I.instanceColor) I.instanceColor.needsUpdate=true; }; I.push=(...a)=>{ if(I.n<n) I.put(I.n++,...a); I.count=I.n; }; I.count=0; (o.parent||K.scene).add(I); return I; };
/* ---- částice ---- */
K.dot=(()=>{ let t; return ()=>t||(t=K.canvasTex(64,64,c=>{ const g=c.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.4,'rgba(255,255,255,.55)'); g.addColorStop(1,'rgba(255,255,255,0)'); c.fillStyle=g; c.fillRect(0,0,64,64); })); })();
K.particles=(max,o={})=>{ const g=new T.BufferGeometry(),P=new Float32Array(max*3),C=new Float32Array(max*4),S=new Float32Array(max); g.setAttribute('position',new T.BufferAttribute(P,3)); g.setAttribute('pc',new T.BufferAttribute(C,4)); g.setAttribute('ps',new T.BufferAttribute(S,1));
  const m=new T.ShaderMaterial({uniforms:{map:{value:o.map||K.dot()},h:{value:600}},transparent:true,depthWrite:false,blending:o.add?T.AdditiveBlending:T.NormalBlending,vertexShader:'attribute vec4 pc;attribute float ps;varying vec4 c;uniform float h;void main(){c=pc;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(400.,ps*h/max(.1,-p.z));}',fragmentShader:'uniform sampler2D map;varying vec4 c;void main(){gl_FragColor=c*texture2D(map,gl_PointCoord);}'});
  const pts=new T.Points(g,m); pts.frustumCulled=false; pts.renderOrder=5; (o.parent||K.scene).add(pts); const L=Array.from({length:max},()=>({t:0,l:0})); let k=0;
  return {pts,emit(x,y,z,vx,vy,vz,life,size,col,a=1,grow=0,grav=0,drag=0){ const q=L[k]; k=(k+1)%max; _c.set(col); Object.assign(q,{x,y,z,vx,vy,vz,t:life,l:life,s:size,r:_c.r,g:_c.g,b:_c.b,a,grow,grav,drag}); },
    update(dt){ const buf=K.r.getDrawingBufferSize(new T.Vector2()); m.uniforms.h.value=buf.y*K.cam.projectionMatrix.elements[5]*.5; for(let i=0;i<max;i++){ const q=L[i]; if(q.t<=0){ if(S[i]){ S[i]=0; C[i*4+3]=0; P[i*3+1]=-9999; } continue; } q.t-=dt; q.vy-=q.grav*dt; const d=Math.exp(-q.drag*dt); q.vx*=d;q.vy*=d;q.vz*=d; q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt; const f=clamp(q.t/q.l); P[i*3]=q.x;P[i*3+1]=q.y;P[i*3+2]=q.z; S[i]=q.s+q.grow*(q.l-q.t); C[i*4]=q.r;C[i*4+1]=q.g;C[i*4+2]=q.b; C[i*4+3]=q.a*Math.min(1,f*2.2)*Math.min(1,(1-f)*12+.25); } g.attributes.position.needsUpdate=g.attributes.pc.needsUpdate=g.attributes.ps.needsUpdate=true; }}; };
/* voda s vlnkami a odlesky */
K.water=(w,h,o={})=>{ const n=K.normTex(256,(u,v)=>K.tfbm(u,v,6,4,3),1.6); n.repeat.set(o.rep||20,(o.rep||20)*h/w); const m=new T.MeshStandardMaterial({color:o.color||'#1d5b74',roughness:o.rough??.12,metalness:o.metal??.35,normalMap:n,normalScale:new T.Vector2(o.ns||.35,o.ns||.35),transparent:true,opacity:o.op??.88}); const q=new T.Mesh(new T.PlaneGeometry(w,h),m); q.rotation.x=-Math.PI/2; q.receiveShadow=true; q.tick=t=>{ n.offset.set(t*.012,t*.018); }; K.scene.add(q); return q; };
/* ---- stromy s texturovanými korunami: K.tree(druh) -> {trunk,leaf,tm,lm}; K.forest(druh,max,parent).push(x,y,z,ry,s,barva) ---- */
const leafTex=(kind)=>K.canvasTex(256,256,c=>{ const r=K.rng(kind.length*31+7); c.clearRect(0,0,256,256);
  if(kind==='pine'||kind==='snow'){ for(let q=0;q<2;q++) for(let i=0;i<190;i++){ const t=i/190,x=128+(q?0:0),y=250-t*244,w=(1-t)*.92+.1,l=(26+88*w)*(.75+r()*.4); for(const s of [-1,1]){ const g=70+r()*95; c.strokeStyle=kind==='snow'&&r()<.55?`rgb(${222+r()*33},${232+r()*23},${245+r()*10})`:`rgb(${g*.55},${g*.95},${g*.6})`; c.lineWidth=2.6+r()*2.4; c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo(x+s*l*.55,y-6-r()*10,x+s*l,y+12+r()*12); c.stroke(); } } c.strokeStyle='#4a3626'; c.lineWidth=5; c.beginPath(); c.moveTo(128,254); c.lineTo(128,30); c.stroke(); }
  else { c.strokeStyle='#5c4a36'; for(let i=0;i<12;i++){ c.lineWidth=2.5; c.beginPath(); c.moveTo(128,128); const a=r()*6.3; c.lineTo(128+Math.cos(a)*100,128+Math.sin(a)*100); c.stroke(); } for(let i=0;i<420;i++){ const a=r()*6.3,d=Math.sqrt(r())*108,x=128+Math.cos(a)*d,y=128+Math.sin(a)*d,b=130+r()*120; c.save(); c.translate(x,y); c.rotate(r()*6.3); c.fillStyle=`rgb(${b},${b*(.93+r()*.07)},${b*.85})`; c.beginPath(); c.ellipse(0,0,kind==='sakura'?6.5:10,kind==='sakura'?5.5:5,0,0,7); c.fill(); c.restore(); } } },{});
const barkTex=()=>K.pixTex(64,(u,v)=>{ const n=K.tnoise(u,v,10,2)*.6+K.tnoise(u,v*.25,16,4)*.5; const q=105+n*120; return [q,q*.96,q*.9]; });
const TR={}; let bark=null;
K.tree=(kind,seed=1)=>{ const key=kind+seed; if(TR[key]) return TR[key]; const r=K.rng(seed*97+3),P=[],N=[],U=[],C=[]; const pine=kind==='pine'||kind==='snow';
  const quad=(o,ax,ay,n,w,h,sh)=>{ const v=[[-.5,0],[.5,0],[.5,1],[-.5,0],[.5,1],[-.5,1]]; for(const [a,b] of v){ P.push(o.x+ax.x*a*w+ay.x*b*h,o.y+ax.y*a*w+ay.y*b*h,o.z+ax.z*a*w+ay.z*b*h); N.push(n.x,n.y,n.z); U.push(a+.5,b); C.push(sh,sh,sh); } }, V=T.Vector3;
  const H=pine?9.5:kind==='birch'?8:7, tw=pine?.2:kind==='birch'?.13:.26;
  if(pine){ const L=9; for(let i=0;i<L;i++){ const t=i/(L-1),y=1.3+t*7.4,R=(1-t)*2.35+.5,n=i<6?7:5; for(let k=0;k<n;k++){ const a=k/n*6.283+i*1.3+r()*.4,d=new V(Math.cos(a),-.34-.18*(1-t)+r()*.12,Math.sin(a)).normalize(),s=new V(-Math.sin(a),0,Math.cos(a)); quad(new V(0,y,0),s,d,new V(d.x*.7,.75,d.z*.7).normalize(),R*.95,R,.62+.38*t); } } const a=new V(1,0,0),u=new V(0,1,0); quad(new V(0,8,0),a,u,u,.9,1.9,1); quad(new V(0,8,0),new V(0,0,1),u,u,.9,1.9,1); }
  else { const n=kind==='bush'?16:kind==='birch'?34:46,cy=kind==='bush'?.6:kind==='birch'?5.6:5.1,rx=kind==='bush'?.9:kind==='birch'?1.35:2.3,ry=kind==='bush'?.6:kind==='birch'?2.4:1.9; for(let i=0;i<n;i++){ const d=new V(r()-.5,r()-.5,r()-.5).normalize(),q=.45+.55*Math.sqrt(r()),c=new V(d.x*rx*q,cy+d.y*ry*q,d.z*rx*q),a=new V(r()-.5,r()-.5,r()-.5).normalize(),b=new V().crossVectors(a,d).normalize(); a.crossVectors(b,new V(r()-.5,r()-.5,r()-.5)).normalize(); const u=new V().crossVectors(a,b).normalize(),s=kind==='bush'?1.1:2+r()*.7; quad(c.addScaledVector(u,-s/2),a,u,new V(d.x,d.y*.8+.35,d.z).normalize(),s,s,.55+.45*clamp((d.y*q+1)/1.7)); } }
  const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('normal',new T.Float32BufferAttribute(N,3)); g.setAttribute('uv',new T.Float32BufferAttribute(U,2)); g.setAttribute('color',new T.Float32BufferAttribute(C,3));
  const parts=[[new T.CylinderGeometry(tw*.3,tw*1.25,H*.86,7),'#fff',{p:[0,H*.43-.2,0]}]]; if(!pine&&kind!=='bush') for(let i=0;i<5;i++){ const a=i*1.26+r(),t=.9+r()*.3; parts.push([new T.CylinderGeometry(tw*.18,tw*.5,2.4,5),'#fff',{p:[Math.cos(a)*.75,H*.5+i*.25,Math.sin(a)*.75],r:[Math.sin(a)*.75*t,0,-Math.cos(a)*.75*t]}]); }
  bark=bark||barkTex(); const lt=leafTex(kind); const lm=new T.MeshStandardMaterial({map:lt,vertexColors:true,alphaTest:.42,side:T.DoubleSide,roughness:.85,envMapIntensity:.9}); 
  lm.onBeforeCompile=s=>{ s.uniforms.uT=K.wind; s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat wp=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17;\n#else\nfloat wp=0.;\n#endif\ntransformed.xz+=vec2(sin(uT*1.6+wp+position.y*.4),cos(uT*1.3+wp+position.x*.6))*.018*position.y;'); s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
  return TR[key]={trunk:kind==='bush'?null:K.merge(parts),leaf:g,tm:new T.MeshStandardMaterial({color:kind==='birch'?'#e9e4d8':kind==='sakura'?'#5a4038':'#6b5240',roughness:.95}),lm}; };
K.wind={value:0};
K.forest=(kind,max,parent,seed=1)=>{ const t=K.tree(kind,seed), a=t.trunk&&K.inst(t.trunk,t.tm,max,{parent}), b=K.inst(t.leaf,t.lm,max,{parent}); return {a,b,get n(){return b.n;},push(x,y,z,ry,s,c){ a&&a.push(x,y,z,ry,s); b.push(x,y,z,ry,s,c); },put(i,x,y,z,ry,s,c){ a&&a.put(i,x,y,z,ry,s); b.put(i,x,y,z,ry,s,c); },set count(n){ if(a)a.count=n; b.count=n; }}; };
/* ---- animovaná postava ----
 K.human({skin,cloth,cloth2,trim,hair,style,head,scale,armor,skirt}) -> {g,b(kosti),hand,anim(dt,s)}
 s={run:0..1,air,atk:{k,t},dash,block,hurt,die,cast,bow,sit,wave,phase} ; dopředu = +Z */
const cap=(r,l,c,x,y,z,s,rr)=>[new T.CapsuleGeometry(r,l,5,12),c,{p:[x,y,z],s,r:rr}], ell=(r,c,x,y,z,s,rr)=>[new T.SphereGeometry(r,18,14),c,{p:[x,y,z],s,r:rr}], cyl=(a,b,h,c,x,y,z,rr,n=16,op)=>[new T.CylinderGeometry(a,b,h,n,1,!!op),c,{p:[x,y,z],r:rr}], bx=(w,h,d,c,x,y,z,rr,r=.02)=>[new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.1,h/2.1,d/2.1)),c,{p:[x,y,z],r:rr}];
K.P={cap,ell,cyl,bx};
K.human=(o={})=>{
  const sk=o.skin||'#e8b48c',c1=o.cloth||'#39518c',c2=o.cloth2||'#26324f',tr=o.trim||'#c9a24a',hr=o.hair||'#4a2f1d',mt=o.metal||'#aab4c0',boot=o.boot||'#3a2a20',g=new T.Group(),b={}; const mat=o.mat||K.vmat({roughness:.72,metalness:o.armor?.25:0,envMapIntensity:.9});
  const bone=(n,p,x,y,z,parts)=>{ const q=new T.Group(); q.position.set(x,y,z); q.rotation.order='YXZ'; (p?b[p]:g).add(q); b[n]=q; if(parts&&parts.length){ const m=new T.Mesh(K.merge(parts),mat); m.castShadow=true; m.receiveShadow=true; q.add(m); q.m=m; } return q; };
  const H=o.head||'hair', sl=o.sleeve===false?sk:c1, A=o.armor;
  bone('hips',null,0,.93,0,[ell(.15,c2,0,0,0,[1.12,.8,.85]),cyl(.155,.16,.07,tr,0,.075,0),bx(.07,.06,.03,'#f0d890',0,.075,.155),...(o.skirt?[cyl(.16,o.skirt===2?.42:.27,o.skirt===2?.8:.34,c1,0,o.skirt===2?-.36:-.12,0,null,18,true)]:[]),...(o.sash?[bx(.09,.42,.02,tr,.1,-.18,.14,[.12,0,.1]),bx(.08,.36,.02,tr,.17,-.16,.12,[.1,.3,.2])]:[])]);
  if(o.skirt) mat.side=T.DoubleSide;
  bone('chest','hips',0,.1,0,[ell(.17,c1,0,.24,0,[1.12,1.25,.8]),ell(.15,c1,0,.07,0,[1,.95,.8]),ell(.1,c1,.17,.38,0,[1,.8,.9]),ell(.1,c1,-.17,.38,0,[1,.8,.9]),cap(.055,.08,sk,0,.5,0),...(o.collar!==false?[[new T.TorusGeometry(.085,.03,8,18),tr,{p:[0,.455,.005],r:[PIH,0,0]}]]:[]),...(A?[ell(.18,mt,0,.27,.02,[1.12,1,.84]),bx(.03,.26,.03,tr,0,.28,.165),ell(.115,mt,.225,.42,0,[1,.75,1]),ell(.115,mt,-.225,.42,0,[1,.75,1]),cyl(.118,.118,.02,tr,.225,.385,0),cyl(.118,.118,.02,tr,-.225,.385,0)]:[]),...(o.wrap?[bx(.05,.5,.02,tr,.05,.24,.135,[0,0,.5]),bx(.05,.5,.02,tr,-.05,.24,.142,[0,0,-.5])]:[]),...(o.pack?[bx(.26,.3,.15,'#7a5230',0,.24,-.2),cyl(.06,.06,.32,'#b9a06a',0,.44,-.2,[0,0,PIH])]:[]),...(o.quiver?[cyl(.055,.045,.42,'#6a452a',-.06,.3,-.17,[0,0,.4]),...[0,1,2,3].map(i=>cyl(.008,.008,.2,'#eee',-.16+i*.02,.56,-.17+(i%2)*.03,[0,0,.4],5))]:[])]);
  const face=[ell(.135,sk,0,.12,0,[.9,1.08,.96]),ell(.028,sk,0,.1,.128),ell(.022,sk,.122,.12,0),ell(.022,sk,-.122,.12,0)], eye=(c='#1d2233')=>[ell(.022,'#fff',.05,.14,.112,[1,1.15,.5]),ell(.022,'#fff',-.05,.14,.112,[1,1.15,.5]),ell(.0125,c,.049,.139,.123),ell(.0125,c,-.049,.139,.123),bx(.045,.01,.01,hr,.05,.18,.122,[0,0,.12]),bx(.045,.01,.01,hr,-.05,.18,.122,[0,0,-.12])]; const mouth=bx(.05,.01,.01,'#a85a48',0,.055,.122);
  const HD={hair:[...face,...eye(),mouth,ell(.146,hr,0,.155,-.02,[.95,.98,.98]),ell(.07,hr,.05,.235,.07,[1.3,.6,1]),ell(.06,hr,-.06,.232,.075,[1.1,.55,1])],
    long:[...face,...eye(),mouth,ell(.15,hr,0,.155,-.025,[.98,1,.98]),ell(.12,hr,0,.02,-.09,[1,1.7,.55]),ell(.06,hr,.06,.232,.075,[1.3,.55,1])],
    beard:[...face,...eye(),ell(.145,o.bald?sk:hr,0,.165,-.02,[.95,.95,.98]),ell(.1,hr,0,.02,.07,[.95,1.25,.65]),ell(.04,hr,0,.075,.125,[1.3,.4,.5])],
    ninja:[ell(.145,c1,0,.12,0,[.94,1.08,.98]),bx(.2,.06,.05,sk,0,.145,.105),ell(.014,o.eye||'#1d2233',.048,.146,.133,[1.5,.8,.6]),ell(.014,o.eye||'#1d2233',-.048,.146,.133,[1.5,.8,.6]),cyl(.142,.142,.035,tr,0,.2,0,[.12,0,0]),ell(.09,c1,0,.02,.02,[1.2,.8,1.1])],
    samurai:[ell(.135,'#241a22',0,.1,0,[.92,1.05,.96]),ell(.02,o.eye||'#ff4433',.05,.12,.118,[1.6,.6,.6]),ell(.02,o.eye||'#ff4433',-.05,.12,.118,[1.6,.6,.6]),ell(.17,c2,0,.2,-.01,[1,.8,1.05]),cyl(.17,.25,.12,c2,0,.12,-.05,[-.25,0,0],18,true),bx(.03,.2,.02,tr,.08,.34,.1,[-.2,0,-.45]),bx(.03,.2,.02,tr,-.08,.34,.1,[-.2,0,.45]),ell(.03,tr,0,.26,.14),bx(.13,.06,.04,'#7a2020',0,.045,.105)],
    helm:[...face,...eye(),ell(.16,mt,0,.17,-.015,[.98,.95,1]),cyl(.158,.162,.03,tr,0,.17,-.01),bx(.022,.11,.02,mt,0,.14,.15),bx(.025,.12,.2,o.plume||'#c43030',0,.33,-.03,[.2,0,0],.012)],
    hood:[ell(.13,'#16131c',0,.12,.01,[.9,1.05,.9]),ell(.016,o.eye||'#ffcc55',.045,.13,.118),ell(.016,o.eye||'#ffcc55',-.045,.13,.118),ell(.165,c1,0,.15,-.045,[1,1.15,1]),ell(.05,c1,0,.3,-.1)],
    wizard:[...face,...eye(),ell(.145,hr,0,.13,-.03,[.98,1,.95]),ell(.1,hr,0,-.03,.075,[.9,o.beardL||1.7,.55]),cyl(.27,.27,.02,c1,0,.235,0,[-.12,0,0],26),cyl(.02,.15,.4,c1,0,.43,-.03,[-.18,0,0],18),cyl(.153,.153,.045,tr,0,.262,0,[-.12,0,0],20)],
    skull:[ell(.13,'#e8e2d0',0,.14,0,[.92,1,.98]),bx(.13,.07,.12,'#dcd5c0',0,.04,.04),ell(.032,'#1a1418',.048,.13,.105),ell(.032,'#1a1418',-.048,.13,.105),ell(.012,o.eye||'#6dffb0',.048,.13,.13),ell(.012,o.eye||'#6dffb0',-.048,.13,.13),bx(.1,.012,.02,'#1a1418',0,.055,.1)],
    frog:[ell(.17,sk,0,.11,.01,[1.1,.85,1]),ell(.055,sk,.085,.24,.04),ell(.055,sk,-.085,.24,.04),ell(.04,'#fff',.09,.245,.07),ell(.04,'#fff',-.09,.245,.07),ell(.02,'#111',.092,.245,.1),ell(.02,'#111',-.092,.245,.1),bx(.2,.014,.02,'#2b5a2b',0,.07,.165)]};
  bone('head','chest',0,.52,0,HD[H]);
  for(const [s,n] of [[1,'L'],[-1,'R']]){
    bone('a'+n,'chest',s*.215,.38,0,[cap(.058,.2,o.bone?'#e0d9c4':sl,0,-.13,0,o.bone?[.5,1,.5]:null),...(o.wide?[cyl(.07,.13,.2,c1,0,-.2,0,null,14,true)]:[])]);
    bone('e'+n,'a'+n,0,-.27,0,[cap(.046,.18,o.bone?'#e0d9c4':o.glove?c2:sk,0,-.11,0,o.bone?[.5,1,.5]:null),...(A||o.brace?[cyl(.058,.05,.14,A?mt:tr,0,-.13,0)]:[]),ell(.052,o.bone?'#e8e2d0':o.glove||sk,0,-.255,0,[.85,1.1,.95])]);
    bone('l'+n,'hips',s*.09,-.04,0,[cap(.082,.27,o.bone?'#e0d9c4':c2,0,-.2,0,o.bone?[.45,1,.45]:null)]);
    bone('k'+n,'l'+n,0,-.41,0,[cap(.062,.24,o.bone?'#e0d9c4':c2,0,-.17,0,o.bone?[.5,1,.5]:null),...(o.bone?[]:[cyl(.074,.066,.24,boot,0,-.27,0)]),...(A?[ell(.075,mt,0,-.01,.03,[1,1,.7]),bx(.09,.24,.04,mt,0,-.19,.055)]:[]),bx(.11,.085,.25,o.bone?'#e0d9c4':boot,0,-.43,.045,null,.035)]); }
  if(o.bone){ b.chest.remove(b.chest.m); const m=new T.Mesh(K.merge([cap(.03,.4,'#d8d0ba',0,.2,-.04),...[0,1,2,3].map(i=>[new T.TorusGeometry(.13-i*.008,.016,6,16),'#e8e2d0',{p:[0,.36-i*.075,0],r:[PIH,0,0],s:[1.1,.8,1]}]),cap(.025,.34,'#e8e2d0',0,.42,0,null,[0,0,PIH])]),mat); m.castShadow=true; b.chest.add(m); b.chest.m=m; }
  const hand=new T.Group(); hand.position.set(0,-.26,.01); b.eR.add(hand); const handL=new T.Group(); handL.position.set(0,-.26,.01); b.eL.add(handL);
  g.scale.setScalar(o.scale||1); const cur={}, Z=['hips','chest','head','aL','aR','eL','eR','lL','lR','kL','kR']; Z.forEach(k=>cur[k]=[0,0,0]); let hy=.93,ph=Math.random()*6;
  const me={g,b,hand,handL,mat,anim(dt,s={}){ const t=K.time,P={},r=s.run||0; ph+=dt*(5+r*6.2)*(s.rate||1); const br=Math.sin(t*2+ph*.01)*.02, set=(k,x=0,y=0,z=0)=>P[k]=[x,y,z]; let y=.93,l=12;
    set('hips'); set('chest',br); set('head',-br); set('aL',.05,0,.14); set('aR',.05,0,-.14); set('eL',-.25); set('eR',-.25); set('lL',-.03,.1,.03); set('lR',-.03,-.1,-.03); set('kL',.06); set('kR',.06);
    if(s.stance){ set('aR',-.7,0,-.25); set('eR',-.85); set('aL',-.45,0,.25); set('eL',-1.1); set('lL',-.35,.15,.08); set('lR',.22,-.2,-.08); set('kL',.45); set('kR',.35); set('chest',.12+br,-.25); set('head',-.08,.25); y=.88; }
    if(r>.05){ const c=Math.sin(ph),d=Math.cos(ph),a=r*.95; P.lL=[-c*a-.12*r,0,.02]; P.lR=[c*a-.12*r,0,-.02]; P.kL=[.15+Math.max(0,d)*1.45*r,0,0]; P.kR=[.15+Math.max(0,-d)*1.45*r,0,0]; P.aL=[c*a*.85,0,.14]; P.aR=[-c*a*.85,0,-.14]; P.eL=[-.45-r*.75,0,0]; P.eR=[-.45-r*.75,0,0]; P.chest=[.1+.18*r,-c*.16*r,0]; P.head=[-.12*r,c*.1*r,0]; P.hips=[0,c*.1*r,d*.03]; y=.93-.05*r+Math.abs(d)*.055*r; l=20; if(s.narutoo){ P.aL=[1.05,0,.35]; P.aR=[1.05,0,-.35]; P.eL=P.eR=[-.1,0,0]; P.chest[0]=.5; P.head[0]=-.4; } }
    if(s.air){ const up=s.vy>0; P.lL=[up?-.95:-.5,0,.05]; P.kL=[up?1.5:.7,0,0]; P.lR=[up?.15:.25,0,-.05]; P.kR=[up?.9:.6,0,0]; P.aL=[up?-1.1:-.6,0,.9]; P.aR=[up?.5:-.4,0,-.9]; P.chest=[.15,0,0]; l=14; if(s.spin!=null) P.hips=[s.spin,0,0]; }
    if(s.dash){ P.chest=[.65,0,0]; P.head=[-.5,0,0]; P.aL=[1.2,0,.3]; P.aR=[1.2,0,-.3]; P.lL=[-.9,0,0]; P.lR=[.7,0,0]; P.kL=[.8,0,0]; P.kR=[.7,0,0]; y=.8; l=30; }
    if(s.block){ P.aL=[-1.35,.2,.1]; P.eL=[-1.2,0,0]; P.aR=[-1.2,-.3,-.1]; P.eR=[-1.3,0,0]; P.chest=[.1,0,0]; }
    if(s.atk){ const q=s.atk.t,k=s.atk.k,w=smooth(0,.3,q)*(1-smooth(.75,1,q)),x=smooth(.22,.55,q); l=34; const T_=[
        ()=>{ P.aR=[lerp(-2.5,-.5,x),lerp(-.6,.9,x),lerp(-.7,.2,x)]; P.eR=[lerp(-1.4,-.15,x),0,0]; P.chest=[.15,lerp(-.75,.7,x),0]; P.lL=[-.7,0,.05]; P.kL=[.6,0,0]; P.lR=[.5,0,-.05]; y=.84; },
        ()=>{ P.aR=[lerp(-1,-1.7,x),lerp(1.1,-1.1,x),0]; P.eR=[lerp(-1.2,-.1,x),0,0]; P.chest=[.1,lerp(.8,-.75,x),0]; P.lR=[-.7,0,-.05]; P.kR=[.6,0,0]; P.lL=[.5,0,.05]; y=.84; },
        ()=>{ P.aR=[lerp(-3.1,-.25,x),0,-.1]; P.aL=[lerp(-3,-.35,x),0,.15]; P.eR=[lerp(-1,-.1,x),0,0]; P.eL=[lerp(-1,-.3,x),0,0]; P.chest=[lerp(-.35,.6,x),0,0]; P.lL=[-.8,0,.05]; P.kL=[.9,0,0]; P.lR=[.7,0,-.05]; P.kR=[.5,0,0]; y=lerp(.98,.74,x); },
        ()=>{ P.aR=[-1.5,-.2,-1.2]; P.eR=[-.1,0,0]; P.aL=[-1.3,0,1.2]; P.chest=[.2,.1,0]; P.lL=[-.6,0,.3]; P.kL=[.8,0,0]; P.lR=[.4,0,-.3]; y=.8; P.hips=[0,q*PI2*1.0,0]; },
        ()=>{ P.aR=[lerp(.4,-1.6,x),0,-.05]; P.eR=[lerp(-1.6,-.05,x),0,0]; P.chest=[.2,lerp(-.6,.5,x),0]; P.lL=[-.9,0,0]; P.kL=[.8,0,0]; P.lR=[.7,0,0]; y=.82; }]; T_[k%5](); if(w<1&&k!==3){ } }
    if(s.cast){ const q=s.cast; P.aR=[lerp(-2.6,-1.5,q),0,-.1]; P.eR=[-.2,0,0]; P.aL=[-1.2,.3,.2]; P.eL=[-.6,0,0]; P.chest=[lerp(-.2,.2,q),0,0]; l=22; }
    if(s.bow){ P.aL=[-1.55,.1,.1]; P.eL=[-.05,0,0]; P.aR=[-1.5,-.5,-.2]; P.eR=[lerp(-.4,-2.2,Math.min(1,s.bow*1.6)),0,0]; P.chest=[0,-.55,0]; P.head=[0,.55,0]; l=20; }
    if(s.wave){ P.aR=[-2.7,0,-.3+Math.sin(t*9)*.3]; P.eR=[-.4,0,0]; } if(s.talk){ P.aR=[-.6+Math.sin(t*4)*.25,0,-.15]; P.eR=[-1.1+Math.sin(t*5)*.2,0,0]; P.head=[Math.sin(t*3)*.06,Math.sin(t*1.7)*.1,0]; }
    if(s.hurt){ P.chest=[-.4,.2,0]; P.head=[-.3,0,0]; P.aL=[-.4,0,.8]; P.aR=[-.4,0,-.8]; l=30; }
    if(s.die){ const q=smooth(0,1,s.die); P.hips=[-1.5*q,0,0]; y=lerp(.93,.16,q); P.aL=[-.3,0,1.1]; P.aR=[-.3,0,-1.1]; P.kL=[.4,0,0]; P.lL=[-.3,0,.2]; }
    if(s.over) s.over(P); const f=1-Math.exp(-l*dt); for(const k of Z){ const c=cur[k],p=P[k]; for(let i=0;i<3;i++) c[i]+=(p[i]-c[i])*(k==='hips'&&(s.spin!=null||s.atk&&s.atk.k===3)?1:f); b[k].rotation.set(c[0],c[1],c[2]); } hy+=(y-hy)*f; b.hips.position.y=hy; me.ph=ph; }}; return me; };
const PIH=Math.PI/2, PI2=Math.PI*2;
K.flash=(h,v)=>{ h.mat.emissive.set('#ffffff'); h.mat.emissiveIntensity=v; };
/* zbraně */
K.weapon=(k,o={})=>{ const c=o.c||'#dfe8f2',h=o.h||'#3a2a2a',t=o.t||'#c9a24a'; const W={katana:[bx(.016,.98,.04,c,0,.62,0,[.04,0,0],.006),cyl(.045,.045,.015,t,0,.12,0),cyl(.018,.018,.26,h,0,-.01,0)],sword:[bx(.02,.8,.07,c,0,.53,0,null,.008),bx(.03,.035,.24,t,0,.12,0),cyl(.019,.019,.2,h,0,.01,0),ell(.032,t,0,-.1,0)],axe:[cyl(.02,.02,.9,'#6a4a30',0,.25,0),bx(.03,.26,.2,c,0,.58,.12,null,.01),bx(.035,.1,.12,'#777',0,.58,-.05)],staff:[cyl(.02,.025,1.5,'#6a4a30',0,.2,0),ell(.075,o.gem||'#6fd0ff',0,1.02,0),[new T.TorusGeometry(.09,.015,6,18),t,{p:[0,1.02,0]}]],bow:[[new T.TorusGeometry(.5,.018,6,24,2.3),'#7a4a28',{p:[0,0,-.32],r:[0,-PIH,0]}]],club:[cyl(.09,.04,.8,'#6b4a30',0,.36,0,null,9),...[0,1,2,3,4].map(i=>[new T.ConeGeometry(.02,.08,5),'#ccc',{p:[Math.cos(i*1.3)*.1,.5+i*.05,Math.sin(i*1.3)*.1],r:[Math.sin(i*1.3)*1.5,0,-Math.cos(i*1.3)*1.5]}])],shield:[cyl(.27,.27,.035,o.c||'#2f5fb8',0,0,0,[PIH,0,0],24),[new T.TorusGeometry(.27,.022,8,28),t,{}],ell(.06,t,0,0,.03,[1,1,.6])]}[k]; const m=new T.Mesh(K.merge(W),new T.MeshStandardMaterial({vertexColors:true,metalness:k==='bow'||k==='club'?0:.55,roughness:.3,emissive:o.glow||'#000',emissiveIntensity:o.gi||0})); m.castShadow=true; if(k!=='shield') m.rotation.x=PIH; return m; };
/* stopa čepele */
K.trail=(n,color,o={})=>{ const g=new T.BufferGeometry(),p=new Float32Array(n*6),a=new Float32Array(n*2),ix=[]; for(let i=0;i<n-1;i++){ const q=i*2; ix.push(q,q+1,q+2,q+2,q+1,q+3); } g.setAttribute('position',new T.BufferAttribute(p,3)); g.setAttribute('al',new T.BufferAttribute(a,1)); g.setIndex(ix); const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{c:{value:new T.Color(color)},k:{value:o.i||2.2}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:'attribute float al;varying float v;void main(){v=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;uniform float k;varying float v;void main(){gl_FragColor=vec4(c*k*(v+.15),v);}'})); m.frustumCulled=false; K.scene.add(m); const L=[]; return {m,color:c=>m.material.uniforms.c.value.set(c),push(A,B){ L.unshift([A.x,A.y,A.z,B.x,B.y,B.z,1]); if(L.length>n) L.pop(); },tick(dt){ for(const q of L) q[6]-=dt*(o.fade||6); while(L.length&&L[L.length-1][6]<=0) L.pop(); for(let i=0;i<n;i++){ const q=L[Math.min(i,L.length-1)]; if(q){ p.set(q.slice(0,6),i*6); const v=i<L.length?Math.max(0,q[6])**2:0; a[i*2]=v*.1; a[i*2+1]=v; } else a[i*2]=a[i*2+1]=0; } g.attributes.position.needsUpdate=g.attributes.al.needsUpdate=true; },clear(){L.length=0;}}; };
window.T=T; window.K=K; window.THREE=T;
