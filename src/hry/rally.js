/* RALLY ŠAMPIONÁT – rychlostní zkoušky na čas, fyzika smyku, spolujezdec */
const {clamp,lerp,smooth,damp}=K, V=T.Vector3, PI=Math.PI;
const STAGES=[
 {id:'les',n:'Podzimní les',s:'šotolina · 1,9 km',seed:11,len:1900,surf:.78,el:24,az:215,sky:{turb:5,ray:1.6,dim:.42},sun:'#ffe2b4',si:3.4,fog:'#c3cbd0',fd:[60,620],road:'#8a7458',grass:['#5d6b32','#8a7a38'],rock:'#77706a',hill:26,tree:'leaf',dust:'#b79b74',med:[74,90,118]},
 {id:'snih',n:'Zimní průsmyk',s:'sníh a led · 2 km',seed:29,len:2000,surf:.5,el:15,az:150,sky:{turb:2,ray:2.2,dim:.42},sun:'#ffe9d2',si:3,fog:'#d3e0ee',fd:[60,560],road:'#c9d6e2',grass:['#eef4fa','#dfeaf4'],rock:'#79808c',hill:44,tree:'snow',dust:'#ffffff',med:[76,92,122]},
 {id:'poust',n:'Rudý kaňon',s:'písek · 2,2 km',seed:47,len:2200,surf:.7,el:32,az:250,sky:{turb:7,ray:1,dim:.42},sun:'#ffdcae',si:3.9,fog:'#e3bf98',fd:[90,760],road:'#c48d5c',grass:['#b9743f','#cf9152'],rock:'#a4502f',hill:52,tree:'cactus',dust:'#dba673',med:[90,108,140]},
 {id:'noc',n:'Noční asfalt',s:'asfalt po dešti · 2,3 km',seed:83,len:2300,surf:.98,el:3,az:200,sky:{turb:8,ray:3,dim:.3,env:.5},sun:'#8fa6ff',si:1.1,fog:'#1a2442',fd:[40,480],road:'#34363c',grass:['#1f3a2a','#2b4530'],rock:'#4b5260',hill:34,tree:'pine',dust:'#9fb0c8',night:1,med:[84,101,132]}];
const CARS=[{n:'Skokan RS',c:'#1c55d8',a:'#ffd23f'},{n:'Rosnička GT',c:'#16864a',a:'#ffffff'},{n:'Ropucha Evo',c:'#d3222b',a:'#ffffff'},{n:'Bílý čolek',c:'#e9edf2',a:'#e8333a'}];
K.start({fov:62,far:5000,near:.2,bloom:.22,bloomT:1.1,bloomR:.4,vig:.35});
const S=K.scene, cam=K.cam;
let st=null, world=null, car=null, C=null, mode='menu', time=0, cd=0, camMode=0, pickS=0, pickC=K.store.get('rlCar',0), ghost=null, rec=[], camP=new V(), camL=new V(), shake=0;

/* ---------- trať ---------- */
function makePath(st){
  const r=K.rng(st.seed), P=[]; let x=0,z=0,a=0,k=0,s=0; const segs=[]; let left=st.len+260;
  segs.push([70,0]); left-=70;
  while(left>0){ const L=50+r()*90, t=r(); const c=t<.3?0:(r()<.5?-1:1)*(t<.6?1/(95+r()*70):t<.86?1/(48+r()*26):1/(25+r()*10)); const len=Math.abs(c)>1/38?Math.min(L*.6,1.7/Math.abs(c)):Math.min(L,c?1.5/Math.abs(c):L); segs.push([len,c]); segs.push([18+r()*30,0]); left-=len+30; }
  // směr udržujeme zhruba dopředu, aby se trať nekřížila
  let h=0; for(const g of segs){ const nh=h+g[0]*g[1]; if(Math.abs(nh)>1.25) g[1]=-g[1]; h+=g[0]*g[1]; }
  const notes=[]; let run=0;
  for(const [L,c] of segs){ if(c){ const R=1/Math.abs(c),ang=L*Math.abs(c),d=c<0?'pravá':'levá',lv=R<38?(ang>1.3?'vracečka':'ostrá'):R<76?'střední':'rychlá'; notes.push({s:run,d:c<0?1:-1,lv,R,txt:lv==='vracečka'?`${d} vracečka`:`${lv} ${d}`}); }
    for(let q=0;q<L;q+=2){ k=lerp(k,c,.16); a+=k*2; x+=Math.sin(a)*2; z+=Math.cos(a)*2; P.push({x,z,a,k}); } run+=Math.ceil(L/2)*2; }
  return {P,notes};
}
function buildWorld(st){
  if(world){ S.remove(world.g); world.g.traverse(o=>{ o.geometry&&o.geometry.dispose(); }); S.remove(world.sky); S.remove(world.sun,world.sun.target); }
  const g=new T.Group(); S.add(g);
  const {P,notes}=makePath(st), N=P.length, seed=st.seed;
  const sk=K.sky(st.el,st.az,{...st.sky}); const sun=K.sun(sk.dir,{color:st.sun,i:st.si,span:46,dist:140,far:320});
  S.fog=new T.Fog(st.fog,...st.fd); K.r.toneMappingExposure=st.night?1.7:1.3;
  // výška trati = vyhlazený terén
  const base=(x,z)=>(K.fbm(x*.0042,z*.0042,4,seed)-.5)*st.hill*2.1+(K.fbm(x*.02,z*.02,2,seed+5)-.5)*5;
  let h=P.map(p=>base(p.x,p.z)); for(let it=0;it<3;it++){ const q=h.slice(); let sum=0; const w=16; for(let i=-w;i<=w;i++) sum+=q[clamp(i,0,N-1)]; for(let i=0;i<N;i++){ h[i]=sum/(2*w+1); sum+=q[Math.min(N-1,i+w+1)]-q[Math.max(0,i-w)]; } }
  for(let i=0;i<N;i++){ const c=Math.sin(i*2/st.len*PI*2*7+seed)*.5+.5; h[i]+=smooth(.86,1,c)*1.1*(Math.abs(P[i].k)<.004?1:0.3); P[i].y=h[i]; }
  // mřížka pro hledání nejbližšího bodu
  const cs=24, grid=new Map(); P.forEach((p,i)=>{ const k=Math.floor(p.x/cs)+','+Math.floor(p.z/cs); (grid.get(k)||grid.set(k,[]).get(k)).push(i); });
  const near=(x,z,rad=2)=>{ let b=-1,bd=1e9; const X=Math.floor(x/cs),Z=Math.floor(z/cs); for(let i=-rad;i<=rad;i++)for(let j=-rad;j<=rad;j++){ const L=grid.get((X+i)+','+(Z+j)); if(L) for(const k of L){ const d=(P[k].x-x)**2+(P[k].z-z)**2; if(d<bd){bd=d;b=k;} } } return b<0?null:{i:b,d:Math.sqrt(bd)}; };
  const W=4.3;
  const lat=(x,z,n)=>{ const p=P[n.i], s=(x-p.x)*Math.sin(p.a)+(z-p.z)*Math.cos(p.a), i2=clamp(n.i+(s>0?1:-1),0,N-1), f=clamp(Math.abs(s)/2); return {off:(x-p.x)*Math.cos(p.a)-(z-p.z)*Math.sin(p.a), y:lerp(p.y,P[i2].y,f)}; };
  const H=(x,z,n=near(x,z))=>{ let b=base(x,z); if(!n) return b; const l=lat(x,z,n), d=Math.min(n.d,Math.abs(l.off)+ (n.d>6?n.d:0)); const D=Math.max(Math.abs(l.off),n.d*.98-1); const t=smooth(W+1.2,26,D); const ditch=-.45*smooth(W-.2,W+1.3,D)*(1-smooth(W+1.3,W+4,D)); const crown=-.09*(D/W)*(D/W)*(D<W?1:1); return lerp(l.y+(D<W?crown:-.09),b+(t>.2?3*smooth(8,30,D)*(st.id==='poust'?3:1):0),t)+ditch+(D>W?(K.noise(x*.35,z*.35,seed+9)-.5)*.35*Math.min(1,(D-W)/3):0); };
  // terén po dílech kolem trati
  const colA=new T.Color(st.grass[0]),colB=new T.Color(st.grass[1]),colR=new T.Color(st.rock),cc=new T.Color();
  const gn=K.normTex(256,(u,v)=>K.tfbm(u,v,24,4,1),.7), gt=K.pixTex(256,(u,v)=>{ const n=K.tfbm(u,v,24,4,2),m=K.tfbm(u,v,6,3,7),c=190+n*75-m*30; return [c,c,c*.97]; });
  const tm=new T.MeshStandardMaterial({vertexColors:true,map:gt,normalMap:gn,roughness:st.id==='snih'?.75:.96,envMapIntensity:.8});
  const CH=96, seen=new Set(), chunks=[]; for(const p of P){ const X=Math.floor(p.x/CH),Z=Math.floor(p.z/CH); for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++) seen.add((X+i)+','+(Z+j)); }
  for(const key of seen){ const [X,Z]=key.split(',').map(Number); const c=near((X+.5)*CH,(Z+.5)*CH,4), sg=c&&c.d<72?48:16; const pg=new T.PlaneGeometry(CH,CH,sg,sg); pg.rotateX(-PI/2); const p=pg.attributes.position,uv=pg.attributes.uv,co=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){ const x=p.getX(i)+(X+.5)*CH,z=p.getZ(i)+(Z+.5)*CH,n=near(x,z); const y=H(x,z,n); p.setXYZ(i,x,y-(n&&n.d<W+.3?.12:0)-(sg===16?.4:0),z); uv.setXY(i,x/7,z/7); }
    pg.computeVertexNormals(); const nn=pg.attributes.normal; for(let i=0;i<p.count;i++){ const x=p.getX(i),z=p.getZ(i),sl=nn.getY(i),f=K.fbm(x*.03,z*.03,3,seed+3); cc.copy(colA).lerp(colB,smooth(.3,.7,f)); cc.lerp(colR,smooth(.86,.66,sl)); if(st.id==='poust') cc.multiplyScalar(.86+.28*K.noise(3,p.getY(i)*.55,seed)); co[i*3]=cc.r;co[i*3+1]=cc.g;co[i*3+2]=cc.b; }
    pg.setAttribute('color',new T.BufferAttribute(co,3)); const m=new T.Mesh(pg,tm); m.receiveShadow=true; g.add(m); chunks.push(m); }
  // vozovka
  const rc=new T.Color(st.road), asphalt=st.night, rt=K.pixTex(512,(u,v)=>{ const n=K.tfbm(u,v,40,3,4),b=K.tfbm(u,v,5,4,6); const ru=Math.exp(-(((u-.3)/.07)**2))+Math.exp(-(((u-.7)/.07)**2)); let f=(.88+n*.3)*(asphalt?.95+ru*.04:1+.12*b-ru*.2); let e=1; let r=rc.r**.4545*255*f,gg=rc.g**.4545*255*f,bb=rc.b**.4545*255*f; if(asphalt&&(Math.abs(u-.04)<.009||Math.abs(u-.96)<.009||(Math.abs(u-.5)<.008&&(v*2%1)<.5))){ r=gg=bb=215; } if(!asphalt){ const g2=Math.abs(u-.5)*2; e=1-smooth(.82,1,g2+(b-.5)*.35); } return [Math.min(255,r),Math.min(255,gg),Math.min(255,bb),e*255]; });
  const rn=K.normTex(512,(u,v)=>K.tfbm(u,v,asphalt?64:28,3,4)+(asphalt?0:-.25*(Math.exp(-(((u-.3)/.07)**2))+Math.exp(-(((u-.7)/.07)**2)))),asphalt?.4:.55);
  const puddle=st.night?K.pixTex(256,(u,v)=>{ const w=smooth(.5,.62,K.tfbm(u,v,4,4,8)); const r=lerp(200,18,w); return [r,r,r]; },{srgb:false}):null;
  const rp=[],ru=[],ri=[]; const M=8; for(let i=0;i<N;i++){ const p=P[i]; for(let j=0;j<=M;j++){ const o=(j/M-.5)*2*(W+.35),x=p.x+Math.cos(p.a)*o,z=p.z-Math.sin(p.a)*o; rp.push(x,p.y-.09*Math.min(1,(o/W)**2)+.02-(j===0||j===M?.06:0),z); ru.push(j/M,i*2/9); } if(i<N-1) for(let j=0;j<M;j++){ const q=i*(M+1)+j; ri.push(q,q+M+1,q+1,q+1,q+M+1,q+M+2); } }
  const rg=new T.BufferGeometry(); rg.setAttribute('position',new T.Float32BufferAttribute(rp,3)); rg.setAttribute('uv',new T.Float32BufferAttribute(ru,2)); rg.setIndex(ri); rg.computeVertexNormals();
  const rm=new T.Mesh(rg,new T.MeshStandardMaterial({map:rt,normalMap:rn,roughnessMap:puddle,roughness:puddle?1:st.id==='snih'?.42:.92,transparent:!asphalt,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})); rm.receiveShadow=true; g.add(rm);
  // vegetace
  const r=K.rng(seed*7+1), trees=[], solids=new Map(); const addSolid=(x,z,R)=>{ const k=Math.floor(x/8)+','+Math.floor(z/8); (solids.get(k)||solids.set(k,[]).get(k)).push([x,z,R]); };
  const blob=(R,x,y,z,c,sd)=>[K.jitter(new T.IcosahedronGeometry(R,2),R*.3,sd),c,{p:[x,y,z]}];
  const vm=K.vmat({roughness:.92}), mk=(k,n,cols,sd)=>({f:K.forest(k,n,g,sd),cols});
  const insts=st.tree==='cactus'?[K.merge([[new T.CapsuleGeometry(.38,3.4,4,10),'#5f7d3f',{p:[0,2,0]}],[new T.CapsuleGeometry(.24,.9,4,8),'#668645',{p:[.75,2.4,0]}],[new T.CapsuleGeometry(.24,.5,4,8),'#668645',{p:[.42,1.9,0],r:[0,0,PI/2]}],[new T.CapsuleGeometry(.22,.8,4,8),'#668645',{p:[-.72,3,0]}],[new T.CapsuleGeometry(.22,.4,4,8),'#668645',{p:[-.4,2.6,0],r:[0,0,PI/2]}]]),K.merge([blob(.7,0,.4,0,'#8d8a4a',1),blob(.5,.5,.3,.2,'#7d7a3e',2)])].map(q=>({f:K.inst(q,vm,700,{parent:g}),cols:null})):st.tree==='leaf'?[mk('oak',1100,['#e08a2c','#c9601f','#d9a02e','#b8481c','#9a9a3a']),mk('birch',1100,['#f0c63c','#e6b52e','#d8c84a']),mk('pine',1500,['#a8c890','#8fb07c','#b9cf9a'])]:st.tree==='snow'?[mk('snow',2400,['#ffffff','#e6eef6']),mk('pine',500,['#90ad98'])]:[mk('pine',2600,['#8fae8c','#7d9c80','#a0b890']),mk('oak',700,['#7f9a4e','#6c8a48'])];
  const rock=K.inst(K.jitter(new T.IcosahedronGeometry(1,1),.55,4),K.mat(st.rock,{roughness:.95,flatShading:true}),700,{parent:g});
  for(let q=0,tr=0;tr<(st.tree==='cactus'?1600:7200);tr++){ const p=P[Math.floor(r()*N)], o=(r()<.5?-1:1)*(W+3.6+Math.pow(r(),1.7)*85), x=p.x+Math.cos(p.a)*o+(r()-.5)*8,z=p.z-Math.sin(p.a)*o+(r()-.5)*8,n=near(x,z); if(!n||n.d<W+3.4) continue; if(st.tree!=='cactus'&&K.fbm(x*.02,z*.02,2,seed+8)<.4) continue; const s=.7+r()*.65, I=insts[Math.floor(r()*insts.length)]; I.f.push(x,H(x,z,n)-.15,z,r()*6.3,[s,s*(.85+r()*.35),s],I.cols?I.cols[Math.floor(r()*I.cols.length)]:null); if(n.d<16) addSolid(x,z,.38); }
  for(let i=0;i<(st.id==='poust'?700:300);i++){ const p=P[Math.floor(r()*N)],o=(r()<.5?-1:1)*(W+3+r()*r()*60),x=p.x+Math.cos(p.a)*o,z=p.z-Math.sin(p.a)*o,n=near(x,z); if(!n||n.d<W+2.6) continue; const s=.3+r()*r()*(st.id==='poust'?4.5:1.8); if(n.d<s+W+1.5) continue; rock.push(x,H(x,z,n),z,r()*6,[s,s*(.6+r()*.6),s],null,r(),r()); if(s>.6&&n.d<16) addSolid(x,z,s*.8); }
  // tráva u cesty
  if(st.id!=='poust'){ const b=new T.BufferGeometry(),v=[]; for(let i=0;i<7;i++){ const a=i*.9,dx=Math.cos(a),dz=Math.sin(a),o=i*.045; v.push(dx*o-.03*dz,0,dz*o+.03*dx, dx*o+.03*dz,0,dz*o-.03*dx, dx*(o+.17),.42+(i%3)*.12,dz*(o+.17)); } b.setAttribute('position',new T.Float32BufferAttribute(v,3)); b.setAttribute('normal',new T.Float32BufferAttribute(v.map((_,i)=>i%3===1?1:0),3)); const I=K.inst(b,K.mat(st.id==='snih'?'#b9ad84':'#ffffff',{side:T.DoubleSide}),9000,{parent:g,cast:false}); for(let i=0;i<9000;i++){ const p=P[Math.floor(r()*N)],o=(r()<.5?-1:1)*(W+.7+r()*r()*11),x=p.x+Math.cos(p.a)*o,z=p.z-Math.sin(p.a)*o; if(st.id==='snih'&&i%4) continue; cc.copy(colA).lerp(colB,r()).multiplyScalar(1.15); I.push(x,H(x,z)-.03,z,r()*6,.7+r()*.9,cc); } }
  // svodidla/patníky v zatáčkách, šipky, diváci
  const post=K.inst(K.merge([[new T.BoxGeometry(.13,.95,.13),'#f4f4f4',{p:[0,.45,0]}],[new T.BoxGeometry(.14,.18,.14),'#e8333a',{p:[0,.74,0]}]]),K.vmat({emissive:st.night?'#222':'#000'}),900,{parent:g});
  const arrowT=K.canvasTex(128,128,c=>{ c.fillStyle='#e8333a'; c.fillRect(0,0,128,128); c.strokeStyle='#fff'; c.lineWidth=20; c.beginPath(); c.moveTo(42,20); c.lineTo(86,64); c.lineTo(42,108); c.stroke(); }), am=new T.MeshStandardMaterial({map:arrowT,side:T.DoubleSide,emissive:'#fff',emissiveMap:arrowT,emissiveIntensity:st.night?.6:.08}); const am2=am.clone(); am2.map=arrowT.clone(); am2.map.repeat.x=-1; am2.emissiveMap=am2.map; 
  const ag=new T.PlaneGeometry(1.5,1.5); for(let i=30;i<N-20;i+=6){ const p=P[i]; if(Math.abs(p.k)>.012) for(const s of [-1,1]){ const o=s*(W+.75); post.push(p.x+Math.cos(p.a)*o,p.y-.2,p.z-Math.sin(p.a)*o,p.a); } }
  const pplM=K.vmat(), ppl=['#e8333a','#2f6fe8','#ffc531','#25b65c','#ff8a1f','#8a4fe0'].map(c=>K.inst(K.merge([[new T.CapsuleGeometry(.2,.55,3,8),c,{p:[0,1.05,0]}],[new T.CylinderGeometry(.09,.09,.8,6),'#28324c',{p:[-.1,.4,0]}],[new T.CylinderGeometry(.09,.09,.8,6),'#28324c',{p:[.1,.4,0]}],[new T.SphereGeometry(.16,10,8),'#e9b48c',{p:[0,1.65,0]}],[new T.CapsuleGeometry(.06,.5,2,6),c,{p:[.3,1.55,0],r:[0,0,-.5]}],[new T.CapsuleGeometry(.06,.5,2,6),c,{p:[-.3,1.55,0],r:[0,0,.5]}]]),pplM,60,{parent:g}));
  for(const nt of notes){ const i=Math.min(N-1,Math.floor(nt.s/2)+4), p=P[i]; if(nt.R<76){ const j=Math.min(N-1,i+5),q=P[j],o=nt.d*(W+2.1); for(let k=0;k<3;k++){ const w=P[Math.min(N-1,j+k*3)],x=w.x+Math.cos(w.a)*o,z=w.z-Math.sin(w.a)*o; const m=new T.Mesh(ag,nt.d>0?am:am2); m.position.set(x,H(x,z)+1.05,z); m.rotation.y=w.a+PI; g.add(m); } }
    if(r()<.45){ const o=nt.d*(W+4+r()*3); for(let k=0;k<7;k++){ const q=P[Math.min(N-1,i+Math.floor(r()*8))],oo=o+(r()-.5)*2.5,x=q.x+Math.cos(q.a)*oo,z=q.z-Math.sin(q.a)*oo; ppl[Math.floor(r()*6)].push(x,H(x,z),z,q.a-nt.d*PI/2,.9+r()*.2); } } }
  // startovní a cílová brána
  const gate=(i,txt,col)=>{ const p=P[i],G=new T.Group(); G.position.set(p.x,p.y,p.z); G.rotation.y=p.a; const tube=K.mat(col,{roughness:.35}); for(const s of [-1,1]) K.mesh(new T.CylinderGeometry(.5,.62,5.4,18),tube,s*(W+1.6),2.3,0,G); K.mesh(K.rbox((W+1.6)*2+1.2,1.7,1.1,.45,5),tube,0,5.4,0,G); const t=K.canvasTex(1024,128,c=>{ c.fillStyle=col; c.fillRect(0,0,1024,128); c.fillStyle='#fff'; c.font='800 96px "Baloo 2",Arial'; c.textAlign='center'; c.fillText(txt,512,100); }); for(const s of [-1,1]){ const m=new T.Mesh(new T.PlaneGeometry(9.6,1.2),new T.MeshStandardMaterial({map:t,emissive:'#fff',emissiveMap:t,emissiveIntensity:.25})); m.position.set(0,5.4,s*.57); if(s<0) m.rotation.y=PI; G.add(m); } g.add(G); };
  const i0=14,i1=Math.min(N-60,Math.floor(st.len/2)); gate(i0+4,'START','#1f8f4e'); gate(i1,'CÍL','#d3222b');
  world={g,P,notes,N,near,lat,H,W,sun,sky:sk.sky,solids,i0,i1}; 
}
/* ---------- auto ---------- */
function makeCar(def,isGhost){
  const g=new T.Group(), b=new T.Group(); g.add(b);
  const lv=K.canvasTex(1024,246,(c,w,h)=>{ c.clearRect(0,0,w,h); c.fillStyle=def.a; for(const [x,d] of [[60,150],[250,60],[340,26]]){ c.beginPath(); c.moveTo(x,h-20); c.lineTo(x+170,20); c.lineTo(x+170+d,20); c.lineTo(x+d,h-20); c.fill(); } });
  const paint=new T.MeshPhysicalMaterial({color:def.c,metalness:.45,roughness:.32,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:1.5}), acc=new T.MeshPhysicalMaterial({color:def.a,roughness:.35,clearcoat:1}), dark=K.mat('#15171c',{roughness:.6}), glass=new T.MeshPhysicalMaterial({color:'#0c141c',roughness:.05,metalness:.2,clearcoat:1,envMapIntensity:1.8}), chrome=K.mat('#c9ced6',{metalness:1,roughness:.25});
  // karoserie: profil vytažený do šířky se zúžením nahoře
  const loft=(pts,hw,taper,mat,yT)=>{ const sh=new T.Shape(); pts.forEach(([z,y],i)=>i?sh.lineTo(z,y):sh.moveTo(z,y)); const q=new T.ExtrudeGeometry(sh,{depth:hw*2,bevelEnabled:true,bevelSize:.055,bevelThickness:.07,bevelSegments:4,steps:1,curveSegments:10}); q.translate(0,0,-hw); const p=q.attributes.position; for(let i=0;i<p.count;i++){ const z=p.getX(i),y=p.getY(i),x=p.getZ(i); const t=1-taper*smooth(yT[0],yT[1],y)-.07*smooth(1.2,2.15,Math.abs(z)); p.setXYZ(i,-x*t,y,z); } q.computeVertexNormals(); return K.mesh(q,mat,0,0,0,b); };
  const arch=(cz,r,y0)=>{ const a=[]; for(let i=0;i<=10;i++){ const t=PI-i/10*PI; a.push([cz-Math.cos(PI-t)*r*-1*-1,y0+Math.sin(t)*r]); } return a; };
  const wz=[1.32,-1.28], R=.33, body=[[-2.02,.34]]; for(const z of [wz[1],wz[0]]) for(let i=0;i<=12;i++){ const t=PI-i/12*PI; body.push([z+Math.cos(t)*.43,.34+Math.sin(t)*.43]); } body.push([2.08,.32],[2.16,.5],[2.1,.68],[1.75,.82],[.95,.95],[-1.55,1.0],[-2.02,.96],[-2.12,.7],[-2.1,.42]);
  loft(body,.84,.05,paint,[.6,1]); loft([[-1.5,.98],[.92,.93],[.22,1.4],[-.15,1.46],[-.95,1.44],[-1.62,1.02]],.72,.17,glass,[.95,1.46]);
  loft([[.3,1.375],[.12,1.43],[-.95,1.46],[-1.12,1.4],[-.95,1.41],[.1,1.395]],.63,.0,paint,[.9,1.4]);
  const bx=(w,h,d,m,x,y,z,r=.03)=>K.mesh(K.rbox(w,h,d,r,3),m,x,y,z,b);
  // sloupky, blatníky, prahy, spoilery
  for(const s of [-1,1]){ const A=bx(.06,.62,.07,paint,s*.67,1.18,.6); A.rotation.set(-.98,0,s*.2); const B=bx(.06,.46,.12,paint,s*.68,1.2,-.35); B.rotation.z=s*.2; const D=bx(.07,.58,.2,paint,s*.67,1.2,-1.28); D.rotation.set(.92,0,s*.2);
    for(const z of wz){ const f=new T.TorusGeometry(.45,.075,10,24,PI); const m=K.mesh(f,paint,s*.87,.36,z,b); m.rotation.y=PI/2; m.scale.z=1.5; }
    bx(.1,.12,1.75,dark,s*.88,.3,.02); { const pl=new T.Mesh(new T.PlaneGeometry(1.75,.42),new T.MeshPhysicalMaterial({map:lv,transparent:true,roughness:.3,clearcoat:1,polygonOffset:true,polygonOffsetFactor:-1})); pl.position.set(s*.918,.68,.02); pl.rotation.y=s*PI/2; b.add(pl); } const mir=bx(.2,.12,.12,paint,s*.93,1.06,.55,.05); bx(.02,.03,.2,chrome,s*.915,.78,-.35,.01);
    const door=new T.Mesh(new T.CircleGeometry(.24,28),new T.MeshStandardMaterial({map:K.canvasTex(128,128,c=>{ c.fillStyle='#fff'; c.fillRect(0,0,128,128); c.fillStyle='#14182b'; c.font='800 84px "Baloo 2",Arial'; c.textAlign='center'; c.fillText('7',64,94); })})); door.position.set(s*.921,.68,.12); door.rotation.y=s*PI/2; b.add(door);
    bx(.3,.13,.06,new T.MeshStandardMaterial({color:'#fff',emissive:'#fff4d6',emissiveIntensity:2.4}),s*.6,.62,2.17,.04); bx(.28,.12,.05,isGhost?dark:(g.userData.tail=g.userData.tail||new T.MeshStandardMaterial({color:'#a01018',emissive:'#ff1a22',emissiveIntensity:.8})),s*.58,.74,-2.155,.03);
    const wing=bx(.04,.3,.3,dark,s*.72,1.36,-1.93); bx(.05,.4,.02,dark,s*.55,.3,-2.05); const ex=K.mesh(new T.CylinderGeometry(.05,.05,.18,14),chrome,s*.42,.32,-2.12,b); ex.rotation.x=PI/2; }
  bx(1.62,.05,.36,acc,0,1.5,-1.94,.02); bx(1.62,.05,.2,dark,0,1.34,-1.9,.02); bx(1.5,.22,.1,dark,0,.42,2.1); bx(1.78,.05,.28,dark,0,.25,2.12,.02); bx(.8,.13,.05,dark,0,.6,2.18); bx(1.72,.2,.12,dark,0,.4,-2.14); bx(.62,.16,.03,K.mat('#f4f4f0'),0,.62,-2.165,.01); bx(1.5,.04,.03,acc,0,.87,-2.12,.01); for(const x of [-.36,-.12,.12,.36]) bx(.03,.2,.16,dark,x,.28,-2.12,.01); bx(1.6,.18,.12,dark,0,.36,-2.08); bx(.5,.07,.5,dark,0,1.49,-.1,.03); bx(.36,.03,.42,dark,0,.92,1.4,.01);
  for(const x of [-.3,0,.3]){ const m=bx(.03,.03,.9,acc,x*.35,.945,1.15,.01); m.rotation.x=.12; }
  if(st&&st.night) for(let i=-1.5;i<2;i++){ const m=K.mesh(new T.CylinderGeometry(.12,.1,.1,18),[K.mat('#15161a'),new T.MeshStandardMaterial({color:'#fff',emissive:'#fffbe8',emissiveIntensity:3}),K.mat('#15161a')],i*.28,.86,2.08,b); m.rotation.x=PI/2; }
  const wheels=[]; const tg=new T.CylinderGeometry(R,R,.24,30), tnorm=K.normTex(128,(u,v)=>((u*24%1)<.3?0:1)*((v*4%1)<.12?0:1),1); tnorm.repeat.set(3,1); const tire=K.mat('#16171a',{roughness:.95,normalMap:tnorm}), rim=K.mat(def.a==='#ffffff'?'#e8eaee':'#e8c04a',{metalness:.85,roughness:.28});
  const rimG=K.merge([[new T.TorusGeometry(.215,.03,8,28),'#fff',{r:[0,PI/2,0]}],...[0,1,2,3,4,5,6].map(i=>[new T.BoxGeometry(.035,.21,.06),'#fff',{p:[0,Math.cos(i*PI*2/7)*.11,Math.sin(i*PI*2/7)*.11],r:[i*PI*2/7,0,0]}]),[new T.CylinderGeometry(.045,.045,.05,12),'#fff',{r:[0,0,PI/2]}]]);
  for(const z of wz) for(const s of [-1,1]){ const w=new T.Group(), q=new T.Group(); w.add(q); const t=K.mesh(tg,tire,0,0,0,q); t.rotation.z=PI/2; const m=K.mesh(rimG,rim,s*.105,0,0,q); const d=K.mesh(new T.CylinderGeometry(.17,.17,.02,20),K.mat('#777',{metalness:.9,roughness:.4}),s*.05,0,0,w); d.rotation.z=PI/2; const bk=K.mesh(new T.CylinderGeometry(.21,.21,.2,20),dark,-s*.02,0,0,q); bk.rotation.z=PI/2; const fl=K.mesh(new T.BoxGeometry(.03,.26,.02),K.mat(def.c),s*.02,-.02,-.42,w); w.position.set(s*.8,R,z); g.add(w); wheels.push({g:w,q,z,s}); }
  const beam=[]; if(!isGhost){ const sp=new T.SpotLight('#fff0d0',st&&st.night?2600:0,140,.55,.6,1.6); sp.position.set(0,.95,2.75); sp.target.position.set(0,-1.2,22); b.add(sp,sp.target); beam.push(sp); }
  if(isGhost) g.traverse(o=>{ if(o.isMesh){ o.castShadow=o.receiveShadow=false; o.material=new T.MeshBasicMaterial({color:'#8fd0ff',transparent:true,opacity:.16,depthWrite:false}); } });
  S.add(g); return {g,b,wheels};
}
/* ---------- fyzika ---------- */
const dust=K.particles(900), sparks=K.particles(160,{add:true});
const skidN=1400, skid=(()=>{ const g=new T.BufferGeometry(),p=new Float32Array(skidN*12),ix=[]; for(let i=0;i<skidN;i++){ const q=i*4; ix.push(q,q+1,q+2,q+2,q+1,q+3); } g.setAttribute('position',new T.BufferAttribute(p,3)); g.setIndex(ix); const m=new T.Mesh(g,new T.MeshBasicMaterial({color:'#000',transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4})); m.frustumCulled=false; S.add(m); return {k:0,p,g,m,add(a,b,c,d){ const o=this.k*12; [a,b,c,d].forEach((v,i)=>{ p[o+i*3]=v.x;p[o+i*3+1]=v.y;p[o+i*3+2]=v.z; }); this.k=(this.k+1)%skidN; g.attributes.position.needsUpdate=true; },clear(){ p.fill(0); g.attributes.position.needsUpdate=true; }}; })();
function reset(i=world.i0){ const p=world.P[i]; C={x:p.x,z:p.z,y:p.y,vy:0,a:p.a,w:0,vx:0,vz:0,steer:0,idx:i,rpm:1000,gear:1,spin:0,pitch:0,roll:0,air:false,wheel:[null,null,null,null],off:0,nx:0,note:C?C.note:0,pen:C?C.pen:0,drift:0}; }
const GEARS=[0,11,18,26,35,46,62];
function drive(dt,ax){
  const fx=Math.sin(C.a),fz=Math.cos(C.a),rx=Math.cos(C.a),rz=-Math.sin(C.a);
  let vf=C.vx*fx+C.vz*fz, vs=C.vx*rx+C.vz*rz; const sp=Math.hypot(vf,vs);
  let n=world.near(C.x,C.z); if(!n) n={i:C.idx,d:99}; const l=world.lat(C.x,C.z,n); C.off=l.off; if(Math.abs(n.i-C.idx)<60) C.idx=n.i;
  const offroad=Math.abs(l.off)>world.W+.4||n.d>world.W+3; const grip=st.surf*(offroad?.62:1);
  const hb=ax.hand, gas=ax.gas, br=ax.brake;
  C.steer=damp(C.steer,ax.steer*lerp(.62,.2,clamp(sp/42)),9,dt);
  let ground=world.H(C.x,C.z,n);
  if(!C.air){
    let F=0; const pw=lerp(12.5,3.2,clamp(vf/54)); if(gas) F+=pw*gas*(.62+.38*st.surf); if(br){ if(vf>.8) F-=15*br*(.35+.65*grip); else F-=5.5*br*(vf>-9?1:0); }
    if(hb) F-=vf>0?5.5*grip:0; F-=vf*.055+Math.sign(vf)*vf*vf*.0009+(offroad?vf*.22:0);
    // sklon
    const e=1.2, sf=(world.H(C.x+fx*e,C.z+fz*e)-world.H(C.x-fx*e,C.z-fz*e))/(2*e), ss=(world.H(C.x+rx*e,C.z+rz*e)-world.H(C.x-rx*e,C.z-rz*e))/(2*e); F-=9.8*sf*.8; vs-=9.8*ss*.35*dt; C.pitch=damp(C.pitch,-Math.atan(sf),14,dt); C.roll=damp(C.roll,Math.atan(ss),14,dt);
    vf+=F*dt;
    const want=vf*Math.tan(C.steer)/2.6, lim=11.5*(.5+grip*.75)/Math.max(6,Math.abs(vf)); let tw=clamp(want,-lim*1.3,lim*1.3);
    if(hb&&sp>5) tw+=Math.sign(C.steer||vs)*1.15*Math.min(1,Math.abs(C.steer)*6); if(gas>.5&&grip<.9) tw*=1.12;
    C.w=damp(C.w,tw,hb?4.5:6.5,dt);
    const lg=(hb?1.5:lerp(3.1,7.2,grip))*(gas>.5&&Math.abs(vs)>3?.72:1), dec=vs*(1-Math.exp(-lg*dt)); vs-=dec; vf+=Math.abs(dec)*.32*Math.sign(vf)*(gas?1:0); // smyk částečně převádí rychlost dopředu
  }
  C.a+=C.w*dt; const fx2=Math.sin(C.a),fz2=Math.cos(C.a); const mx=fx*vf+rx*vs,mz=fz*vf+rz*vs; C.vx=mx; C.vz=mz; C.x+=mx*dt; C.z+=mz*dt;
  n=world.near(C.x,C.z)||n; ground=world.H(C.x,C.z,n);
  C.vy-=13*dt; let ny=C.y+C.vy*dt; const gv=(ground-C.y)/dt;
  if(ny<=ground+.02||(!C.air&&ground-C.y>-.09-sp*.0016)){ if(C.air&&C.vy<-4){ K.hiss(.25,300,.35,90,.7); shake=Math.min(.5,-C.vy*.04); puff(14,1.6); } C.vy=clamp(gv,-12,7); C.y=ground; C.air=false; } else { C.y=ny; C.air=true; C.pitch+=dt*.12; }
  // překážky
  const X=Math.floor(C.x/8),Z=Math.floor(C.z/8); for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){ const L=world.solids.get((X+i)+','+(Z+j)); if(L) for(const [ox,oz,R] of L){ const dx=C.x-ox,dz=C.z-oz,d=Math.hypot(dx,dz),m=R+1.05; if(d<m&&d>.001){ const nx=dx/d,nz=dz/d,vn=C.vx*nx+C.vz*nz; C.x=ox+nx*m; C.z=oz+nz*m; if(vn<0){ C.vx-=nx*vn*1.35; C.vz-=nz*vn*1.35; C.vx*=.75; C.vz*=.75; C.w+=(Math.random()-.5)*2; if(vn<-3){ shake=Math.min(.7,-vn*.05); K.hiss(.3,900,.5,200,.8); K.tone(90,.25,'square',.2,0,45); for(let q=0;q<16;q++) sparks.emit(C.x-nx,C.y+.6,C.z-nz,nx*4+(Math.random()-.5)*7,Math.random()*5,nz*4+(Math.random()-.5)*7,.6,.09,'#ffb65a',1,0,9); } } } } }
  C.vf=vf; C.vs=vs; C.sp=sp; C.offroad=offroad; C.gas=gas; C.br=br; C.hb=hb;
  const ab=Math.abs(vf); let gr=1; while(gr<6&&ab>GEARS[gr]*.96) gr++; if(gr!==C.gear){ if(gr>C.gear&&mode==='race') K.hiss(.09,2400,.12,700,.8); C.gear=gr; } C.rpm=damp(C.rpm,clamp((ab-(GEARS[gr-1]||0)*.55)/(GEARS[gr]-(GEARS[gr-1]||0)*.55))*6000+1300+(C.air&&gas?1200:0),10,dt); C.spin+=vf/.33*dt;
  C.drift=damp(C.drift,clamp((Math.abs(vs)-1.4)/5)*(C.air?0:1),10,dt);
}
function puff(n,s=1){ for(let i=0;i<n;i++) dust.emit(C.x+(Math.random()-.5)*2,C.y+.2,C.z+(Math.random()-.5)*2,(Math.random()-.5)*3*s,Math.random()*1.6*s,(Math.random()-.5)*3*s,1+Math.random(),.7,st.dust,.4,1.6,0,1); }
const wv=new V(), prev=[0,1,2,3].map(()=>null);
function pose(o,d,dt){ o.g.position.set(d.x,d.y,d.z); o.g.rotation.set(0,0,0); o.g.rotation.order='YXZ'; o.g.rotation.y=d.a; o.g.rotation.x=d.pitch; o.g.rotation.z=d.roll; }
function fx(dt){
  pose(car,C,dt); const ba=car.b; const acc=(C.gas?-.018:0)+(C.br&&C.vf>1?.04:0); ba.rotation.x=damp(ba.rotation.x,acc,6,dt)+(C.offroad&&C.sp>5?(Math.random()-.5)*.012:0); ba.rotation.z=damp(ba.rotation.z,clamp(-C.w*C.vf*.0032,-.07,.07),6,dt); ba.position.y=damp(ba.position.y,C.air?.09:Math.sin(K.time*31)*.003*Math.min(1,C.sp/9),9,dt);
  if(car.g.userData.tail) car.g.userData.tail.emissiveIntensity=C.br?4:.8;
  car.wheels.forEach((w,i)=>{ w.q.rotation.x=C.spin; w.g.rotation.y=w.z>0?C.steer:0; w.g.position.y=damp(w.g.position.y,.33-(C.air?.12:0)+(C.offroad?(Math.random()-.5)*.05*Math.min(1,C.sp/10):0),16,dt);
    if(!C.air){ wv.set(w.s*.8,.03,w.z).applyMatrix4(car.g.matrixWorld); const sl=C.drift+(C.hb&&w.z<0&&C.sp>4?.6:0); 
      const rate=(st.night?.12:.5)*clamp(C.sp/22)+sl*(st.night?.9:1.3)+(C.offroad?.4*clamp(C.sp/9):0); if(w.z<0&&Math.random()<rate*dt*75) dust.emit(wv.x,wv.y+.12,wv.z,-C.vx*.08+(Math.random()-.5)*1.6,.5+Math.random()*1.1,-C.vz*.08+(Math.random()-.5)*1.6,1.1+Math.random()*1.2,.45,st.dust,st.night?.13:.3,2.1,-.15,.9);
      if(w.z<0&&C.sp>16&&Math.random()<dt*18*st.surf) dust.emit(wv.x,wv.y+.1,wv.z,-C.vx*.2+(Math.random()-.5)*3,2+Math.random()*2.6,-C.vz*.2+(Math.random()-.5)*3,.6,.09,st.id==='snih'?'#fff':'#5b4a38',.9,0,9);
      if(sl>.22||(!st.night&&C.sp>3&&!C.offroad&&st.id!=='poust')){ const c=Math.cos(C.a)*.11,s=-Math.sin(C.a)*.11,a=new V(wv.x-c,wv.y+.015,wv.z-s),b=new V(wv.x+c,wv.y+.015,wv.z+s),q=prev[i]; if(q&&q.a.distanceTo(a)>.45){ if(q.a.distanceTo(a)<3) skid.add(q.a,q.b,a,b); prev[i]={a,b}; } else if(!q) prev[i]={a,b}; } else prev[i]=null; } else prev[i]=null; });
  dust.update(dt); sparks.update(dt); world.sun.follow(car.g.position);
}
function camera(dt,snap){
  const sp=C.sp||0; if(camMode===1){ const f=new V(0,1.24,.85).applyMatrix4(car.b.matrixWorld),l=new V(0,.7,14).applyMatrix4(car.b.matrixWorld); cam.position.copy(f); cam.up.set(0,1,0).transformDirection(car.b.matrixWorld); cam.lookAt(l); cam.up.set(0,1,0); cam.fov=72; }
  else { const va=sp>3?Math.atan2(C.vx,C.vz):C.a, a=C.a+clamp(K.dAng(C.a,va),-.6,.6)*.55*(C.vf>0?1:0); const d=camMode===2?9.5:5.9,h=camMode===2?4.2:2.05; const w=new V(C.x-Math.sin(a)*d,C.y+h,C.z-Math.cos(a)*d); w.y=Math.max(w.y,world.H(w.x,w.z)+.8); if(snap) camP.copy(w); camP.lerp(w,1-Math.exp(-(8+sp*.12)*dt)); const L=new V(C.x+Math.sin(C.a)*4,C.y+1.05,C.z+Math.cos(C.a)*4); if(snap) camL.copy(L); camL.lerp(L,1-Math.exp(-14*dt)); cam.position.copy(camP); cam.lookAt(camL); cam.fov=60+clamp(sp/50)*17; }
  shake=damp(shake,0,5,dt); if(shake>.01||sp>30){ const q=shake+(sp>30?(sp-30)*.0006:0); cam.position.x+=(Math.random()-.5)*q; cam.position.y+=(Math.random()-.5)*q; } cam.updateProjectionMatrix(); }
/* ---------- zvuk motoru ---------- */
let eng=null; function engine(){ const A=K.audio(); if(!A||eng) return; const g=A.createGain(),f=A.createBiquadFilter(); f.type='lowpass'; g.gain.value=0; const o=[1,.5,1.505].map((m,i)=>{ const q=A.createOscillator(); q.type=i===1?'square':'sawtooth'; const v=A.createGain(); v.gain.value=[.5,.35,.2][i]; q.connect(v).connect(f); q.start(); return [q,m]; }); f.connect(g).connect(K.master()); const s=A.createBufferSource(),sf=A.createBiquadFilter(),sg=A.createGain(); s.buffer=K.noiseBuf(); s.loop=true; sf.type='bandpass'; sf.frequency.value=700; sg.gain.value=0; s.connect(sf).connect(sg).connect(K.master()); s.start(); eng={A,g,f,o,sg,sf}; }
function engUpd(){ if(!eng) return; const t=eng.A.currentTime,on=(mode==='race'||mode==='count')&&!K.inMenu(); const f=C.rpm/60; eng.o.forEach(([q,m])=>q.frequency.setTargetAtTime(f*m*1.0+20,t,.03)); eng.f.frequency.setTargetAtTime(260+C.rpm*.28+(C.gas?700:0),t,.05); eng.g.gain.setTargetAtTime(on?.085+(C.gas?.05:0):0,t,.05); eng.sf.frequency.setTargetAtTime(st.night?1500:600+C.sp*12,t,.1); eng.sg.gain.setTargetAtTime(on&&!C.air?clamp(C.sp/40)*.11+C.drift*.2:0,t,.06); }
/* ---------- HUD ---------- */
const css=K.el(`<style>.r-t{left:12px;top:12px;font:700 30px/1 "Baloo 2",sans-serif}.r-t small{display:block;font:600 13px Nunito,sans-serif;color:#b9c5e4;margin-top:3px}.r-n{left:50%;top:12px;transform:translateX(-50%);display:flex;gap:10px;align-items:center;font-size:18px;min-height:56px}.r-n svg{width:40px;height:40px}.r-s{right:14px;bottom:14px;background:none;padding:0}.r-bar{left:22%;right:22%;top:80px;height:6px;padding:0;background:rgba(255,255,255,.25);border-radius:4px}.r-bar i{position:absolute;top:-4px;width:14px;height:14px;border-radius:50%;background:#ffc531;margin-left:-7px}.r-bar i.g{background:#8fd0ff}.r-b{position:absolute;right:12px;top:12px;display:flex;gap:8px}.r-cd{position:absolute;left:0;right:0;top:30%;text-align:center;font:700 110px/1 "Baloo 2",sans-serif;text-shadow:0 6px 24px #000}</style>`); document.head.append(css);
const hud=K.add('<div hidden><div class="hud r-t"><span>0:00,0</span><small></small></div><div class="hud r-n"></div><div class="hud r-bar"><i class="g"></i><i></i></div><div class="hud r-s"><canvas width="360" height="360" style="width:min(150px,24vh)"></canvas></div><div class="r-b"><button class="ib" data-a="cam" aria-label="Kamera">🎥</button><button class="ib" data-a="rst" aria-label="Zpět na trať">↺</button><button class="ib" data-a="esc" aria-label="Pauza">❚❚</button></div><div class="r-cd"></div></div>');
const $=q=>hud.querySelector(q), gc=$('canvas').getContext('2d'); const fmt=t=>{ const m=Math.floor(t/60),s=t-m*60; return m+':'+(s<10?'0':'')+s.toFixed(1).replace('.',','); };
hud.querySelectorAll('.ib').forEach(b=>b.onclick=()=>key({cam:'KeyC',rst:'KeyR',esc:'Escape'}[b.dataset.a]));
K.padBtn('◀','ArrowLeft','left:14px;bottom:20px;width:88px;height:88px'); K.padBtn('▶','ArrowRight','left:112px;bottom:20px;width:88px;height:88px'); const gp=K.padBtn('Plyn','ArrowUp','right:16px;bottom:112px;width:96px;height:96px;font-size:20px;background:rgba(30,150,90,.55)'); K.padBtn('Brzda','ArrowDown','right:122px;bottom:98px;font-size:15px;background:rgba(190,40,50,.55)'); K.padBtn('Ruční','Space','right:122px;bottom:186px;font-size:14px');
function gauge(){ const c=gc; c.clearRect(0,0,360,360); c.save(); c.translate(180,180); c.fillStyle='rgba(8,12,26,.78)'; c.beginPath(); c.arc(0,0,172,0,7); c.fill(); const a0=.75*PI,a1=2.25*PI,f=clamp(C.rpm/7600); c.lineWidth=18; c.strokeStyle='#2c3655'; c.beginPath(); c.arc(0,0,146,a0,a1); c.stroke(); c.strokeStyle='#e8333a'; c.beginPath(); c.arc(0,0,146,lerp(a0,a1,.86),a1); c.stroke(); c.strokeStyle=f>.86?'#ff5a4d':'#ffc531'; c.beginPath(); c.arc(0,0,146,a0,lerp(a0,a1,f)); c.stroke(); c.fillStyle='#fff'; c.textAlign='center'; c.font='700 104px "Baloo 2",Arial'; c.fillText(Math.round(Math.abs(C.vf||0)*3.6),0,30); c.font='600 26px Nunito,Arial'; c.fillStyle='#b9c5e4'; c.fillText('km/h',0,64); c.fillStyle='#ffc531'; c.font='700 50px "Baloo 2",Arial'; c.fillText(C.vf<-.5?'R':C.gear,0,126); c.restore(); }
const arrow=n=>`<svg viewBox="0 0 40 40" fill="none" stroke="${n.R<38?'#ff6a5c':n.R<76?'#ffc531':'#7fe0a0'}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" style="transform:scaleX(${n.d})"><path d="${n.lv==='vracečka'?'M10 36V16a9 9 0 0 1 18 0v14M20 23l8 8 8-8':n.lv==='ostrá'?'M12 36V16h20M24 8l8 8-8 8':n.lv==='střední'?'M12 36V24L30 10M18 9l12 1-1 12':'M14 36c0-12 3-18 11-26M14 12l11-3 4 11'}"/></svg>`;
/* ---------- průběh ---------- */
function load(i,c){ st=STAGES[i]; buildWorld(st); if(car) S.remove(car.g); if(ghost){ S.remove(ghost.o.g); ghost=null; } skid.clear(); car=makeCar(CARS[c]); C=null; reset(); prev.fill(null); }
function begin(){ K.closeMenu(); load(pickS,pickC); C.pen=0; C.note=0; time=0; rec=[]; const gh=K.store.get('rlGhost_'+st.id,null); if(gh) ghost={d:gh,o:makeCar(CARS[pickC],true)}; mode='count'; cd=3.6; hud.hidden=false; K.touch(true); camMode=0; engine(); drive(.016,{steer:0,gas:0,brake:0,hand:0}); fx(.016); camera(.016,true); lastC=4; noteUI(); }
let lastC=4;
function noteUI(){ const nt=world.notes.filter(n=>n.s>C.idx*2-6&&n.s<world.i1*2).slice(0,2); $('.r-n').innerHTML=nt.length?nt.map((n,i)=>`<span style="display:flex;align-items:center;gap:6px;${i?'opacity:.55;zoom:.75':''}">${arrow(n)}<b>${n.txt}</b><small>${Math.max(0,Math.round((n.s-C.idx*2)/10)*10)} m</small></span>`).join(''):'<b>Rovně do cíle!</b>'; }
let nT=0, stuck=0;
function finish(){ mode='done'; K.touch(false); hud.hidden=true; const t=time,best=K.store.get('rlBest_'+st.id,null),n=t<=st.med[0]?3:t<=st.med[1]?2:t<=st.med[2]?1:0,rb=!best||t<best; if(rb){ K.store.set('rlBest_'+st.id,t); K.store.set('rlGhost_'+st.id,rec); } const sv=K.store.get('rlStar',{}); if((sv[st.id]||0)<n){ sv[st.id]=n; K.store.set('rlStar',sv); } K.stars(Math.max(1,n)); K.sfx.win();
  setTimeout(()=>mode==='done'&&K.menu({title:rb?'Nový rekord!':'Jsi v cíli!',html:`${K.starRow(n)}<p style="font-size:22px">Tvůj čas: <b>${fmt(t)}</b>${best?` · dosavadní rekord ${fmt(best)}`:''}</p><p>Tři hvězdy jsou za ${fmt(st.med[0])}, dvě za ${fmt(st.med[1])}, jedna za ${fmt(st.med[2])}.</p>`,items:[{t:'Jet znovu',c:'go',fn:begin},{t:'Další zkouška',fn:()=>{ pickS=(pickS+1)%STAGES.length; begin(); }},{t:'Výběr tratí',fn:menu}]}),900); }
function menu(){ mode='menu'; hud.hidden=true; load(pickS,pickC); const sv=K.store.get('rlStar',{}); const m=K.menu({cls:'clear',title:'Rally šampionát',grid:true,html:'<p>Projeď zkoušku co nejrychleji. Spolujezdec hlásí zatáčky, modrý duch ukazuje tvůj nejlepší čas.</p>',items:STAGES.map((s,i)=>{ const b=K.store.get('rlBest_'+s.id,null); return {t:s.n,s:`${s.s}<br>${'★'.repeat(sv[s.id]||0)||'bez hvězd'}${b?' · '+fmt(b):''}`,c:i===pickS?'sel':'',fn:()=>{ pickS=i; menu(); }}; })});
  const row=K.add('<div class="items" style="margin-top:12px"></div>',m.querySelector('.box')); CARS.forEach((c,i)=>{ const b=K.add(`<button class="mb ${i===pickC?'sel':''}" style="padding:9px 14px;font-size:15px"><span style="display:inline-block;width:18px;height:18px;border-radius:5px;background:${c.c};box-shadow:inset -7px 0 ${c.a};vertical-align:-3px;margin-right:7px"></span>${c.n}</button>`,row); b.onclick=()=>{ pickC=i; K.store.set('rlCar',i); menu(); }; });
  K.add('<button class="mb go" style="margin-left:auto">Na start!</button>',row).onclick=()=>{ K.audio(); begin(); }; if(!K.isTouch) K.add('<p style="margin:12px 0 0;font-size:14px">Šipky nebo WASD řízení · mezerník ruční brzda · C kamera · R zpět na trať · Esc pauza</p>',m.querySelector('.box')); }
function key(k){ if(mode!=='race') return; if(k==='KeyC'){ camMode=(camMode+1)%3; camera(.016,true); } if(k==='KeyR'){ const nt=C.note; reset(clamp(C.idx-3,world.i0,world.N-3)); C.note=nt; time+=3; K.toast('Zpět na trati, +3 sekundy'); camera(.016,true); prev.fill(null); } if(k==='Escape'){ mode='pause'; K.menu({title:'Pauza',items:[{t:'Pokračovat',c:'go',fn:()=>{ K.closeMenu(); mode='race'; K.touch(true); }},{t:'Od začátku',fn:begin},{t:'Výběr tratí',fn:menu}]}); } }
K.onKey=key;
let auto=false;
function pilot(){ const p=world.P[Math.min(world.N-1,C.idx+5+Math.floor((C.sp||0)*.42))]; const want=Math.atan2(p.x-C.x,p.z-C.z); let mk=0; for(let i=0;i<34;i++) mk=Math.max(mk,Math.abs(world.P[Math.min(world.N-1,C.idx+i)].k)/(1+i*.012)); const vm=Math.min(44,Math.sqrt(9.2*(.42+st.surf*.62)/Math.max(mk,.002))); return {steer:clamp(K.dAng(C.a,want)*2.6,-1,1),gas:C.sp<vm?1:0,brake:C.sp>vm+3?1:0,hand:0}; }
K.loop((dt,t)=>{
  if(!world) return;
  if(mode==='menu'){ const a=t*.22+2.4; C.sp=C.vf=C.vs=0; C.w=0; fx(dt); const q=innerWidth<innerHeight?1.5:1; cam.position.set(C.x+Math.sin(C.a+a)*6.2*q,C.y+1.7,C.z+Math.cos(C.a+a)*6.2*q); cam.position.y=Math.max(cam.position.y,world.H(cam.position.x,cam.position.z)+.6); cam.lookAt(C.x,C.y-.55,C.z); cam.fov=48; cam.updateProjectionMatrix(); engUpd(); return; }
  if(mode==='count'){ cd-=dt; const n=Math.ceil(cd-.6); if(n!==lastC){ lastC=n; $('.r-cd').textContent=n>0?n:'JEĎ!'; K.tone(n>0?440:880,.3,'square',.12); } C.rpm=damp(C.rpm,K.down('ArrowUp','KeyW')?5200+Math.sin(t*30)*400:1200,5,dt); C.gas=K.down('ArrowUp','KeyW'); fx(dt); camera(dt); gauge(); engUpd(); if(cd<=.6){ mode='race'; setTimeout(()=>$('.r-cd').textContent='',700); } return; }
  if(mode==='race'||mode==='done'){
    const a=K.axis(); let ax=auto?pilot():{steer:-a.x,gas:Math.max(0,a.y),brake:Math.max(0,-a.y),hand:K.down('Space')}; if(mode==='done') ax={steer:0,gas:0,brake:C.vf>1?.7:0,hand:0};
    const n=Math.max(1,Math.ceil(dt/.012)); for(let i=0;i<n;i++) drive(dt/n,ax);
    if(mode==='race'){ time+=dt; const k=Math.floor(time*10); if(rec.length<=k) rec.push([+C.x.toFixed(1),+C.y.toFixed(1),+C.z.toFixed(1),+C.a.toFixed(2)]);
      const nt=world.notes[C.note]; if(nt&&C.idx*2>nt.s-Math.max(42,C.sp*2.6)){ if(nt.R<140) K.say(nt.txt); C.note++; }
      $('.r-t span').textContent=fmt(time); nT-=dt; if(nT<0){ nT=.2; noteUI(); $('.r-t small').textContent=(C.offroad?'mimo trať · ':'')+Math.max(0,(world.i1-C.idx)*2)+' m do cíle'; const f=(C.idx-world.i0)/(world.i1-world.i0); $('.r-bar i:last-child').style.left=clamp(f)*100+'%'; }
      const nr=world.near(C.x,C.z); if(!nr||nr.d>38){ key('KeyR'); } stuck=C.sp<1&&ax.gas?stuck+dt:0; if(stuck>2.5){ stuck=0; key('KeyR'); }
      if(C.idx>=world.i1) finish(); }
    if(ghost){ const q=time*10,i=Math.floor(q),A=ghost.d[i],B=ghost.d[i+1]; if(A&&B){ const f=q-i; ghost.o.g.visible=mode==='race'&&Math.hypot(A[0]-C.x,A[2]-C.z)>3; ghost.o.g.position.set(lerp(A[0],B[0],f),lerp(A[1],B[1],f),lerp(A[2],B[2],f)); ghost.o.g.rotation.y=A[3]+K.dAng(A[3],B[3])*f; const nn=world.near(A[0],A[2]); if(nn) $('.r-bar i.g').style.left=clamp((nn.i-world.i0)/(world.i1-world.i0))*100+'%'; } else ghost.o.g.visible=false; }
    fx(dt); camera(dt); gauge(); engUpd(); }
});
menu();
window.__G={C:()=>C,world:()=>world,auto:v=>{auto=v;},begin:(i,c)=>{ if(i!=null) pickS=i; if(c!=null) pickC=c; begin(); },st:()=>({mode,time,idx:C.idx,end:world.i1,sp:C.sp,off:C.offroad}),cam:v=>camMode=v};
