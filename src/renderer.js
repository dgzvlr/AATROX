// ═══════════════════════════════════════════════════════════
//  AATROX — Renderer (UI + Sphere + Agent orchestration)
// ═══════════════════════════════════════════════════════════
import { Agent }       from '../core/agent.js';
import { VoiceEngine } from '../core/voice.js';

// ── Window controls ───────────────────────────────────────
document.getElementById('btnMin').onclick   = () => window.aatrox.minimize();
document.getElementById('btnHide').onclick  = () => window.aatrox.close();
document.getElementById('btnClose').onclick = () => window.aatrox.quit();

// ── Canvas ────────────────────────────────────────────────
const canvas = document.getElementById('sphere');
const ctx    = canvas.getContext('2d');
let W, H, CX, CY, R;
function resize() {
  W = canvas.width  = window.innerWidth;
  H = canvas.height = window.innerHeight;
  CX = W/2; CY = H/2;
  R  = Math.min(W, H) * 0.33;
}
resize();
window.addEventListener('resize', resize);

// ── Colour theme ──────────────────────────────────────────
const H0 = 174; // teal
let curH  = H0; // changes per state
const col = (h, a=1) => `hsla(${h},100%,62%,${a})`;
const teal = a => col(H0, a);

// ── State ─────────────────────────────────────────────────
// idle | listening | thinking | tool | speaking | error
let SPHERE_STATE = 'idle';

function setState(s) {
  SPHERE_STATE = s;
  curH = s==='listening' ? H0 :
         s==='thinking'  ? 45  :  // gold
         s==='tool'      ? 30  :  // orange
         s==='speaking'  ? 150 :  // green
         s==='error'     ? 350 :  // red
         H0;
  document.getElementById('statusDot').textContent =
    s==='idle'      ? '● ONLINE'      :
    s==='listening' ? '◉ OUVINDO'     :
    s==='thinking'  ? '◌ PENSANDO'    :
    s==='tool'      ? '⚙ EXECUTANDO'  :
    s==='speaking'  ? '▶ FALANDO'     : '● ONLINE';

  // Mic button class
  const mic = document.getElementById('micBtn');
  mic.className = s==='listening' ? 'listening' :
                  (s==='thinking'||s==='tool') ? 'thinking' :
                  s==='speaking' ? 'speaking' :
                  s==='error'    ? 'error'    : '';
}

// ── Noise ─────────────────────────────────────────────────
let t=0, rotY=0, rotX=.3, rotZ=0, vRotY=.004, vRotX=0, vRotZ=0;
let mouseX=0, mouseY=0, targetRotX=.3, targetRotY=0;

const N1 = (x,s=0) =>
  Math.sin(x*1.1+s)*.5+Math.sin(x*2.3+s*1.7)*.25+
  Math.sin(x*4.7+s*.9)*.125+Math.sin(x*9.1+s*2.3)*.063;
const N2 = (x,y,s=0)=>N1(x+N1(y,s+3),s+7);

function updateRot() {
  const e = SPHERE_STATE==='idle' ? 1 : SPHERE_STATE==='thinking'||SPHERE_STATE==='tool' ? 3 : 1.8;
  vRotY+=N1(t*.11,0)*.0008*e-vRotY*.015;
  vRotX+=N1(t*.09,5)*.0005*e-vRotX*.02;
  vRotZ+=N1(t*.07,11)*.0003*e-vRotZ*.025;
  vRotY=Math.max(-.025,Math.min(.025,vRotY));
  vRotX=Math.max(-.012,Math.min(.012,vRotX));
  vRotZ=Math.max(-.010,Math.min(.010,vRotZ));
  targetRotX=.25+((mouseY-CY)/H)*.4;
  targetRotY+=vRotY+((mouseX-CX)/W)*.002;
  rotX+=(targetRotX-rotX)*.025;
  rotZ+=vRotZ; rotY=targetRotY;
}

function project(px,py,pz) {
  const cZ=Math.cos(rotZ),sZ=Math.sin(rotZ);
  const x0=px*cZ-py*sZ,y0=px*sZ+py*cZ;
  const cY=Math.cos(rotY),sY=Math.sin(rotY);
  const x1=x0*cY-pz*sY,z1=x0*sY+pz*cY;
  const cX=Math.cos(rotX),sX=Math.sin(rotX);
  const y2=y0*cX-z1*sX,z2=y0*sX+z1*cX;
  const sc=420/(420+z2);
  return {x:CX+x1*sc,y:CY+y2*sc,z:z2,scale:sc,depth:(z2+R)/(2*R)};
}

// ── Sphere geometry ───────────────────────────────────────
const DOTS=Array.from({length:340},(_,i)=>{
  const phi=Math.acos(1-2*(i+.5)/340),theta=Math.PI*(1+Math.sqrt(5))*i;
  return {bP:phi,bT:theta,sA:Math.random()*100,sB:Math.random()*100,sC:Math.random()*100,
          pulse:Math.random()*Math.PI*2,pS:.018+Math.random()*.025};
});
const MESH =Array.from({length:220},(_,i)=>({a:(i/220)*Math.PI*2,sA:Math.random()*50,sB:Math.random()*50,sC:Math.random()*50}));
const MESH2=Array.from({length:170},(_,i)=>({a:(i/170)*Math.PI*2,sA:Math.random()*50+10,sB:Math.random()*50+10,sC:Math.random()*50+10}));
const FILAMENTS=Array.from({length:10},()=>({lat:(Math.random()-.5)*Math.PI,lon:Math.random()*Math.PI*2,vLat:(Math.random()-.5)*.006,vLon:(Math.random()-.5)*.009+.004,span:.5+Math.random()*1.4,phase:Math.random()*Math.PI*2,width:.5+Math.random()*1.2,life:Math.random(),decay:.003+Math.random()*.004,cs:Math.random()*30}));
const PARTS=Array.from({length:90},()=>({theta:Math.random()*Math.PI*2,phi:Math.random()*Math.PI,orbit:R*(1.12+Math.random()*.55),vT:(Math.random()-.5)*.006,vP:(Math.random()-.5)*.004,aT:0,aP:0,sA:Math.random()*40,sB:Math.random()*40,size:.6+Math.random()*2.2,alpha:Math.random(),alphaD:Math.random()>.5?1:-1}));

function dotPos(d,eb=0) {
  const na=.18+.12*Math.sin(t*.3+d.sA);
  const br=1+.055*Math.sin(t*.6+d.sA*.3)+.025*Math.sin(t*1.4+d.sB*.5)+.015*N1(t*.4,d.sC)+eb;
  const phi=d.bP+N1(t*.25+d.sA,d.sB)*na,theta=d.bT+N1(t*.20+d.sB,d.sC)*na*1.5,r=R*br;
  return {x:r*Math.sin(phi)*Math.cos(theta),y:r*Math.cos(phi),z:r*Math.sin(phi)*Math.sin(theta)};
}

function gpPt(lat,lon,br,warp) {
  const r=R*br*(1+warp*N2(lon*1.5+t*.15,lat*2+t*.10,3));
  return {x:r*Math.cos(lat)*Math.cos(lon),y:r*Math.sin(lat),z:r*Math.cos(lat)*Math.sin(lon)};
}

function line3d(pts,base,h=curH) {
  const p=pts.map(pt=>project(pt.x,pt.y,pt.z));
  ctx.beginPath(); let go=false;
  for(let i=0;i<p.length;i++){if(i>0&&Math.abs(p[i].z-p[i-1].z)>R*.5)go=false;go?ctx.lineTo(p[i].x,p[i].y):(ctx.moveTo(p[i].x,p[i].y),go=true);}
  ctx.strokeStyle=col(h,base+p.reduce((s,pt)=>s+pt.depth,0)/p.length*.15);ctx.lineWidth=.6;ctx.stroke();
}

function drawMesh(mesh,bR,ts,ty,alpha,lw) {
  const h=curH,tilt=ty+.06*Math.sin(t*.18+1.2),tx2=.05*Math.sin(t*.13+2.1);
  ctx.beginPath();
  mesh.forEach((v,i)=>{const r=bR*(1+.12*N1(t*ts+v.sA,v.sB)+.07*N1(t*ts*1.7+v.sB,v.sC)+.04*Math.sin(v.a*7+t*.4)+.03*Math.cos(v.a*13+t*.3+v.sA));const ax=r*Math.cos(v.a),ay=r*Math.sin(v.a)*(1-tilt)+r*Math.cos(v.a)*tx2;i===0?ctx.moveTo(CX+ax,CY+ay):ctx.lineTo(CX+ax,CY+ay);});
  ctx.closePath();
  const g=ctx.createLinearGradient(CX-bR,CY,CX+bR,CY);
  g.addColorStop(0,col(h,alpha*.2));g.addColorStop(.25,col(h,alpha));g.addColorStop(.5,col(h,alpha*.55));g.addColorStop(.75,col(h,alpha));g.addColorStop(1,col(h,alpha*.2));
  ctx.strokeStyle=g;ctx.lineWidth=lw;ctx.shadowColor=col(h,.45);ctx.shadowBlur=10;ctx.stroke();ctx.shadowBlur=0;
  ctx.beginPath();mesh.forEach((v,i)=>{const r=bR*.93*(1+.12*N1(t*ts*.8+v.sA,v.sB));const ax=r*Math.cos(v.a),ay=r*Math.sin(v.a)*(1-tilt*1.1)+r*Math.cos(v.a)*tx2*1.1;i===0?ctx.moveTo(CX+ax,CY+ay):ctx.lineTo(CX+ax,CY+ay);});
  ctx.closePath();ctx.strokeStyle=col(h,alpha*.3);ctx.lineWidth=lw*.4;ctx.stroke();
}

// ── Draw all base sphere layers ───────────────────────────
function drawSphere() {
  const h=curH;
  const isActive=SPHERE_STATE!=='idle';
  const eb=SPHERE_STATE==='listening'?.08*Math.sin(t*8):isActive?.04*Math.sin(t*4):0;

  // BG glow
  const ambR=R*(1.6+.2*Math.sin(t*.4));
  const g1=ctx.createRadialGradient(CX,CY,R*.1,CX,CY,ambR);
  g1.addColorStop(0,`hsla(${h},80%,0%,0)`);
  g1.addColorStop(.45,`hsla(${h},80%,6%,${.55+.15*Math.sin(t*.5)})`);
  g1.addColorStop(.7,`hsla(${h},60%,3%,.8)`);g1.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g1;ctx.fillRect(0,0,W,H);
  const g2=ctx.createRadialGradient(CX,CY,0,CX,CY,R*.7);
  g2.addColorStop(0,`hsla(${h},100%,15%,${.18+.08*Math.sin(t*.7)})`);g2.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g2;ctx.fillRect(0,0,W,H);

  // Core pulse
  const breath=.55+.25*Math.sin(t*.9)+.12*Math.sin(t*2.3+1.1)+.06*Math.sin(t*4.7+2.3);
  const cr=R*.28*breath*(isActive?1.2:1);
  for(let i=5;i>=0;i--){const r=cr*(1+i*.55),a=(.07-i*.01)*breath;const g=ctx.createRadialGradient(CX,CY,0,CX,CY,r);g.addColorStop(0,col(h,a*1.5));g.addColorStop(1,col(h,0));ctx.fillStyle=g;ctx.beginPath();ctx.arc(CX,CY,r,0,Math.PI*2);ctx.fill();}

  // Globe lines
  const br=1+.04*Math.sin(t*.5)+.02*Math.sin(t*1.3),warp=.06+.04*Math.abs(Math.sin(t*.22));
  [-60,-30,0,30,60].forEach((deg,li)=>{const lat=(deg*Math.PI)/180,pts=[];for(let i=0;i<=120;i++)pts.push(gpPt(lat,(i/120)*Math.PI*2,br,warp));line3d(pts,.04+li*.02,h);});
  [0,30,60,90,120,150].forEach((deg,li)=>{const lon=(deg*Math.PI)/180,pts=[];for(let i=0;i<=120;i++){const lat=((i/120)*2-1)*Math.PI/2;pts.push(gpPt(lat,lon,br,warp));}line3d(pts,.03+li*.015,h);});

  // Dots
  DOTS.forEach(d=>{d.pulse+=d.pS;const pos=dotPos(d,eb);const p=project(pos.x,pos.y,pos.z);if(p.depth<.08)return;const pulse=.5+.5*Math.sin(d.pulse),a=p.depth*pulse*.85,r=1.1*p.scale+pulse*.5;const dg=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r*3.5);dg.addColorStop(0,col(h,a));dg.addColorStop(1,col(h,0));ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=dg;ctx.fill();});

  // Filaments
  FILAMENTS.forEach(f=>{f.lat+=f.vLat+N1(t*.08,f.cs)*.003;f.lon+=f.vLon+N1(t*.07,f.cs+5)*.004;f.life+=f.decay;if(f.life>1){f.life=0;f.lat=(Math.random()-.5)*Math.PI;f.lon=Math.random()*Math.PI*2;f.span=.5+Math.random()*1.4;f.decay=.003+Math.random()*.004;}const pts=[];for(let i=0;i<=70;i++){const fr=i/70,lon=f.lon+fr*f.span,lat=f.lat+.3*Math.sin(fr*Math.PI)*N1(fr*4+f.cs,f.phase),lift=1+.06*Math.sin(fr*Math.PI)*f.life,r=R*lift;pts.push(project(r*Math.cos(lat)*Math.cos(lon),r*Math.sin(lat),r*Math.cos(lat)*Math.sin(lon)));}const pulse=Math.sin(f.life*Math.PI);ctx.beginPath();pts.forEach((p,i)=>i===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y));const avg=pts.reduce((s,p)=>s+p.depth,0)/pts.length;ctx.strokeStyle=col(h,avg*pulse*.75);ctx.lineWidth=f.width*pulse;ctx.shadowColor=col(h,.5);ctx.shadowBlur=5*pulse;ctx.stroke();ctx.shadowBlur=0;});

  // Particles
  PARTS.forEach(p=>{p.aT=N1(t*.12+p.sA,p.sB)*.00015;p.aP=N1(t*.10+p.sB,p.sA+3)*.00012;p.vT=Math.max(-.012,Math.min(.012,p.vT+p.aT));p.vP=Math.max(-.008,Math.min(.008,p.vP+p.aP));p.theta+=p.vT;p.phi+=p.vP;p.alpha+=p.alphaD*.004;if(p.alpha>1||p.alpha<0)p.alphaD*=-1;const orb=p.orbit*(1+.08*N1(t*.08+p.sA,p.sB));const pr=project(orb*Math.sin(p.phi)*Math.cos(p.theta),orb*Math.cos(p.phi),orb*Math.sin(p.phi)*Math.sin(p.theta));const a=p.alpha*pr.depth*.75;ctx.beginPath();ctx.arc(pr.x,pr.y,p.size*pr.scale,0,Math.PI*2);ctx.fillStyle=col(h,a);ctx.shadowColor=col(h,a*.5);ctx.shadowBlur=4;ctx.fill();ctx.shadowBlur=0;});

  // Outer mesh
  const mts=isActive?.32:.18;
  drawMesh(MESH, R*1.10,mts,.17,isActive?.65:.50,1.2);
  drawMesh(MESH2,R*1.22,mts*.75,.14,isActive?.42:.30,.7);

  // Listening rings
  if(SPHERE_STATE==='listening'){
    listenTimer+=.016;
    if(listenTimer>.35){listenTimer=0;listenRings.push({r:R*.15,alpha:.8});}
    listenRings.forEach((ring,idx)=>{ring.r+=2;ring.alpha-=.016;if(ring.alpha<=0){listenRings.splice(idx,1);return;}ctx.beginPath();ctx.arc(CX,CY,ring.r,0,Math.PI*2);ctx.strokeStyle=col(h,ring.alpha*.55);ctx.lineWidth=1.5;ctx.shadowColor=col(h,.4);ctx.shadowBlur=8;ctx.stroke();ctx.shadowBlur=0;});
  }

  // Thinking orbit ring
  if(SPHERE_STATE==='thinking'||SPHERE_STATE==='tool'){
    thinkAngle+=.04;
    ctx.beginPath();ctx.arc(CX,CY,R*1.05,thinkAngle,thinkAngle+Math.PI*.6);
    ctx.strokeStyle=col(h,.7);ctx.lineWidth=2;ctx.shadowColor=col(h,.5);ctx.shadowBlur=10;ctx.stroke();ctx.shadowBlur=0;
    ctx.beginPath();ctx.arc(CX,CY,R*1.05,thinkAngle+Math.PI,thinkAngle+Math.PI*1.6);
    ctx.strokeStyle=col(h,.4);ctx.lineWidth=1.5;ctx.stroke();
  }

  // Scan ring
  const latR=.4*Math.sin(t*.35+.4*Math.sin(t*.18));
  const cL=Math.cos(latR),sL=Math.sin(latR);
  const sp=[];for(let i=0;i<=80;i++){const a=(i/80)*Math.PI*2;sp.push(project(R*cL*Math.cos(a),R*sL,R*cL*Math.sin(a)));}
  ctx.beginPath();sp.forEach((p,i)=>i===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y));
  ctx.strokeStyle=col(h,.07+.05*Math.sin(t*1.5));ctx.lineWidth=.8;ctx.stroke();

  // Border
  const bp=.65+.35*Math.sin(t*1.0);
  ctx.beginPath();ctx.arc(CX,CY,R,0,Math.PI*2);ctx.strokeStyle=col(h,.22*bp);ctx.lineWidth=1.2;ctx.shadowColor=col(h,.5);ctx.shadowBlur=14;ctx.stroke();ctx.shadowBlur=0;

  // AATROX text
  const tp=.6+.4*(.5+.4*Math.sin(t*1.8)+.1*Math.sin(t*5.3));
  const tx=1.5*N1(t*.4,77),ty=N1(t*.35,91),sc=1+.018*Math.sin(t*.8)+.007*Math.sin(t*2.1);
  ctx.save();ctx.translate(CX+tx,CY+ty);ctx.scale(sc,sc);
  const fs=Math.round(R*.24);ctx.font=`900 ${fs}px 'Orbitron',sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=6;i>=0;i--){ctx.fillStyle=`hsla(${h},100%,40%,${(.08-i*.012)*tp})`;ctx.fillText('AATROX',i*.5,i*.5);}
  ctx.shadowColor=col(h,.9);ctx.shadowBlur=32*tp;ctx.fillStyle=col(h,.14*tp);ctx.fillText('AATROX',0,0);
  ctx.shadowBlur=16*tp;ctx.fillStyle=col(h,.40*tp);ctx.fillText('AATROX',0,0);
  ctx.shadowBlur=6;ctx.fillStyle=col(h,.85*tp);ctx.fillText('AATROX',0,0);
  ctx.shadowBlur=0;ctx.fillStyle=`hsla(${h+10},100%,90%,${.50*tp})`;ctx.fillText('AATROX',0,0);
  ctx.restore();

  // Lens glare
  const gx=CX-R*(.3+.08*Math.sin(t*.3)),gy=CY-R*(.38+.06*Math.cos(t*.25));
  const gr=R*(.12+.04*Math.sin(t*.5)),pl=.5+.5*Math.sin(t*.65);
  const gl=ctx.createRadialGradient(gx,gy,0,gx,gy,gr);
  gl.addColorStop(0,col(h,.22*pl));gl.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=gl;ctx.fillRect(0,0,W,H);
}

let listenRings=[], listenTimer=0, thinkAngle=0;

// ── Main render loop ──────────────────────────────────────
function frame() {
  t+=.016; updateRot();
  ctx.clearRect(0,0,W,H);
  drawSphere();
  requestAnimationFrame(frame);
}

// ═══════════════════════════════════════════════════════════
//  AGENT + VOICE setup
// ═══════════════════════════════════════════════════════════
let cfg, agent, voice;

async function init() {
  cfg   = await window.aatrox.getConfig();
  agent = new Agent(cfg);
  voice = new VoiceEngine(cfg);

  // Agent callbacks
  agent.onLog   = (type, msg) => log(msg, type);
  agent.onState = s => {
    if (s==='thinking'||s==='tool') setState(s);
    else if (s==='done')            setState('idle');
    else if (s==='error')           setState('error');
  };
  agent.onPartialResponse = chunk => {
    const el = document.getElementById('responseText');
    el.textContent += chunk;
    el.scrollTop = el.scrollHeight;
  };

  // Voice callbacks
  voice.init();
  voice.onStart  = ()   => { setState('listening'); showWave('voice'); document.getElementById('interimText').textContent='OUVINDO...'; };
  voice.onInterim= text => { document.getElementById('interimText').textContent = `"${text}"`; };
  voice.onResult = text => {
    hideWave('voice');
    document.getElementById('interimText').textContent = `"${text}"`;
    runCommand(text);
  };
  voice.onEnd    = ()   => { if(SPHERE_STATE==='listening') setState('idle'); hideWave('voice'); };
  voice.onError  = err  => { setState('error'); log(`Voz: ${err}`, 'err'); setTimeout(()=>setState('idle'),2000); };
  voice.onSpeakStart = () => { setState('speaking'); showWave('tts'); };
  voice.onSpeakEnd   = () => { setState('idle');     hideWave('tts'); };

  await agent.init();
  updateSidePanel();

  document.getElementById('svUser').textContent  = (await window.aatrox.tools.getEnvInfo()).username || 'USER';
  document.getElementById('svModel').textContent = cfg.ollama.model;

  log('AATROX online. Ctrl+Space para ativar.', 'ok');
  frame();
}

// ── Run a command through the agent ──────────────────────
async function runCommand(text) {
  if (!text.trim()) return;
  setState('thinking');
  document.getElementById('responseText').textContent = '';
  document.getElementById('interimText').textContent  = '';

  const response = await agent.run(text);

  document.getElementById('responseText').textContent = response;
  document.getElementById('svCtx').textContent = agent.memory.getSummary();

  if (response && cfg.voice.tts_enabled) {
    voice.speak(response);
  } else {
    setState('idle');
  }
}

// ── UI helpers ────────────────────────────────────────────
function showWave(which) {
  document.getElementById(which==='voice'?'voiceWave':'ttsWave').classList.remove('hidden');
}
function hideWave(which) {
  document.getElementById(which==='voice'?'voiceWave':'ttsWave').classList.add('hidden');
}

const termEl = document.getElementById('terminal');
function log(msg, cls='') {
  const d = document.createElement('div');
  d.className = 'tl'+(cls?' '+cls:'');
  d.textContent = msg;
  termEl.appendChild(d);
  while(termEl.children.length > 3) termEl.removeChild(termEl.firstChild);
}

function updateSidePanel() {
  document.getElementById('sPwr').style.width=(75+Math.random()*20)+'%';
  document.getElementById('sNet').style.width=(85+Math.random()*15)+'%';
  document.getElementById('sMem').style.width=(50+Math.random()*30)+'%';
  document.getElementById('sCpu').style.width=(20+Math.random()*60)+'%';
  document.getElementById('svTemp').textContent=(35+Math.random()*3).toFixed(1)+'°';
}
setInterval(updateSidePanel, 4000);

// ── Clock ─────────────────────────────────────────────────
setInterval(()=>{
  const n=new Date();
  document.getElementById('clockEl').textContent=`${String(n.getHours()).padStart(2,'0')}:${String(n.getMinutes()).padStart(2,'0')}:${String(n.getSeconds()).padStart(2,'0')}`;
},1000);

// ── Mic button ────────────────────────────────────────────
document.getElementById('micBtn').addEventListener('click', () => {
  if (SPHERE_STATE==='thinking'||SPHERE_STATE==='tool') return;
  if (SPHERE_STATE==='speaking') { voice.stopSpeaking(); setState('idle'); return; }
  voice.startListening();
});

// ── Text input ─────────────────────────────────────────────
const inputEl = document.getElementById('textInput');
document.getElementById('sendBtn').addEventListener('click', () => {
  const v = inputEl.value.trim();
  if (v) { runCommand(v); inputEl.value=''; }
});
inputEl.addEventListener('keydown', e => {
  if (e.key==='Enter') { const v=inputEl.value.trim(); if(v){ runCommand(v); inputEl.value=''; } }
});
document.getElementById('clearBtn').addEventListener('click', () => {
  agent.memory.clear();
  document.getElementById('responseText').textContent='';
  document.getElementById('interimText').textContent='';
  document.getElementById('svCtx').textContent='0 msg';
  log('Histórico limpo.','ok');
});

// ── Mouse tracking ─────────────────────────────────────────
window.addEventListener('mousemove', e=>{ mouseX=e.clientX; mouseY=e.clientY; });

// ── Boot ──────────────────────────────────────────────────
init().catch(e => { console.error(e); log('Erro de inicialização: '+e.message,'err'); frame(); });
