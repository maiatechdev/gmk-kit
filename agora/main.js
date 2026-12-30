import * as T from 'three';
const $=s=>document.querySelector(s);
// Servido pela Ágora local: modo ao vivo. Aberto como arquivo: demonstração simulada.
const REPLAY=new URLSearchParams(location.search).get('replay')||'';
const LIVE=location.protocol.startsWith('http')&&!location.search.includes('demo');
// Modo econômico (padrão): menos quadros e resolução um pouco menor. Desenha a 30/s com atividade e 4/s parado.
let eco=true;try{eco=localStorage.getItem('agora-eco')!=='nao'}catch{}
let raf=0,timer=0,lastR=0,quietN=0,ui=0,nR=0,fpsN=0,fps=0,fpsT=performance.now();
const R=new T.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,eco?1.25:1.5));$('#view').appendChild(R.domElement);
const scene=new T.Scene();scene.background=new T.Color('#0f1424');
const cam=new T.PerspectiveCamera(32,1,1,200);
scene.add(new T.HemisphereLight('#fff4dc','#39406a',2.1));const sun=new T.DirectionalLight('#ffe9bd',1.6);sun.position.set(12,20,10);scene.add(sun);
const M={},mat=c=>M[c]||=new T.MeshLambertMaterial({color:c});
function add(p,geo,c,x=0,y=0,z=0){const m=new T.Mesh(geo,typeof c==='string'?mat(c):c);m.position.set(x,y,z);p.add(m);return m}
const box=(p,w,h,d,c,x,y,z)=>add(p,new T.BoxGeometry(w,h,d),c,x,y,z);
const cyl=(p,a,b,h,c,x,y,z,s=12)=>add(p,new T.CylinderGeometry(a,b,h,s),c,x,y,z);
const ball=(p,r,c,x,y,z,d=1)=>add(p,new T.IcosahedronGeometry(r,d),c,x,y,z);
const grp=(p,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g};
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');draw(g);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}

// cenario
const floor=tex(1024,704,g=>{g.fillStyle='#d9cfb6';g.fillRect(0,0,1024,704);for(let y=0;y<11;y++)for(let x=0;x<16;x++){g.fillStyle=(x+y)%2?'#d2c7ab':'#ddd3bb';g.fillRect(x*64,y*64,63,63)}});
add(scene,new T.PlaneGeometry(36,25),new T.MeshLambertMaterial({map:floor})).rotation.x=-Math.PI/2;
box(scene,36.6,1,25.6,'#6b5a45',0,-.52,0);
const outer=new T.MeshLambertMaterial({color:'#2b3355'});box(scene,36.6,4,.4,outer,0,2,-12.6);box(scene,.4,1.2,25.6,outer,-18.2,.6,0);box(scene,.4,1.2,25.6,outer,18.2,.6,0);
function column(x,z){const g=grp(scene,x,0,z);box(g,1,.25,1,'#cfc4a8',0,.12,0);cyl(g,.33,.4,3.6,'#eee6d0',0,2,0,10);box(g,1,.3,1,'#e0b15a',0,3.95,0)}
for(const x of[-17,-7.6,-3,7.8,10.2,17])column(x,-12);
function sign(text,x,y,z,w=4){const t=tex(512,96,g=>{g.fillStyle='#141a2c';g.fillRect(0,0,512,96);g.strokeStyle='#e8d9a8';g.lineWidth=6;g.strokeRect(4,4,504,88);g.fillStyle='#e8d9a8';g.font='46px system-ui,Segoe UI,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,50)});add(scene,new T.PlaneGeometry(w,w*96/512),new T.MeshBasicMaterial({map:t}),x,y,z)}
function rug(x,z,w,d,c){box(scene,w,.04,d,c,x,.03,z)}
function wall(x,z,w,d){box(scene,w,1,d,'#8c7d62',x,.5,z);box(scene,w+.1,.12,d+.1,'#e0b15a',x,1.05,z)}
// sala de reuniao
rug(-11.7,-6.8,10,8.6,'#5d4a6e');wall(-6.4,-6.9,.25,9.4);wall(-15,-2.2,4.4,.25);wall(-8.4,-2.2,4.2,.25);sign('Simpósio · reuniões',-11.7,3.1,-12.35,5);
cyl(scene,2.6,2.6,.18,'#8a5a34',-11.7,1,-6.8,28);cyl(scene,.5,.8,1,'#6e4527',-11.7,.5,-6.8);cyl(scene,.7,.7,.06,'#e8d9a8',-11.7,1.12,-6.8,20);
// oficina
const DESK=[];for(let r=0;r<2;r++)for(let c=0;c<5;c++){const x=-3.6+c*3,z=-7.6+r*4.2;DESK.push([x,z+1]);const g=grp(scene,x,0,z);
 box(g,1.9,.12,1,'#8a5a34',0,.98,0);for(const s of[-.85,.85])box(g,.1,.95,.85,'#6e4527',s,.48,0);box(g,.9,.6,.07,'#141a2c',0,1.45,-.2);g.userData.screen=box(g,.8,.5,.02,new T.MeshBasicMaterial({color:'#27325a'}),0,1.45,-.15);box(g,.12,.2,.12,'#333a55',0,1.1,-.22);box(g,.6,.05,.25,'#d8d2c0',0,1.07,.22);cyl(scene,.32,.26,.55,'#39406a',x,.3,z+1);DESK[DESK.length-1].screen=g.userData.screen}
sign('Oficina',2.4,3.75,-12.2,2.8);
// revisao
rug(13.8,-6.8,7.4,8.6,'#2f5a58');wall(10,-6.9,.25,9.4);wall(11.3,-2.2,2.6,.25);wall(16.6,-2.2,2.8,.25);sign('Areópago · revisão',13.8,3.1,-12.35,4.6);
box(scene,3,1.1,.9,'#cfc4a8',13.8,.55,-8.2);box(scene,3.2,.15,1.1,'#e0b15a',13.8,1.15,-8.2);
{const g=grp(scene,16.2,0,-9.6);cyl(g,.08,.08,2.6,'#e0b15a',0,1.3,0);box(g,1.8,.08,.08,'#e0b15a',0,2.55,0);for(const s of[-.85,.85]){cyl(g,.01,.01,.6,'#e0b15a',s,2.25,0);cyl(g,.4,.2,.12,'#e0b15a',s,1.92,0)}}
// jardim
rug(-11.5,7,11,8.6,'#8fa36a');cyl(scene,1.8,2,.6,'#cfc4a8',-11.5,.3,7,20);cyl(scene,1.55,1.55,.1,'#6aa9cf',-11.5,.62,7,20);cyl(scene,.25,.35,1.4,'#eee6d0',-11.5,1,7);ball(scene,.35,'#9fd3e8',-11.5,1.9,7);
for(const[x,z]of[[-16,3.6],[-16,10.4],[-7,10.4]]){cyl(scene,.2,.3,1.4,'#7a5a3a',x,.7,z,7);ball(scene,.95,'#6f8a4e',x,1.9,z,0);ball(scene,.65,'#86a35f',x+.5,2.4,z+.2,0);cyl(scene,.6,.45,.5,'#b5683f',x,.25,z)}
// biblioteca
rug(1,7.6,9,7,'#6e4a3f');for(let i=0;i<3;i++){const g=grp(scene,-2+i*3,0,10.8);box(g,2.6,2,.6,'#6e4527',0,1,0);for(let y=0;y<3;y++)for(let k=0;k<9;k++)box(g,.2,.45,.1,['#cf7480','#6aa9cf','#e0b15a','#86c795','#8d92cc'][(k+y+i)%5],-1.05+k*.26,.45+y*.6,-.32)}
DESK.push([2.4,-10.9]);
// posto do orquestrador (Logos): atrás da oficina, de frente para o time
if(LIVE){box(scene,7.4,.04,3.4,'#c9a24a',2.4,.03,-10.5);box(scene,7,.04,3,'#6e2f3a',2.4,.045,-10.5);
 const g=grp(scene,2.4,0,-9.7);g.rotation.y=Math.PI;box(g,3.4,.14,1.1,'#8a5a34',0,1,0);for(const s of[-1.55,1.55])box(g,.12,.95,.95,'#6e4527',s,.5,0);
 const sc=[];for(const x of[-1,0,1]){box(g,.8,.52,.06,'#141a2c',x,1.5,-.2);sc.push(box(g,.7,.42,.02,new T.MeshBasicMaterial({color:'#27325a'}),x,1.5,-.15));box(g,.12,.2,.12,'#333a55',x,1.12,-.22)}
 DESK[10].screen={material:{color:{set(c){sc.forEach(m=>m.material.color.set(c))}}}};
 box(scene,.9,1.5,.5,'#6e2f3a',2.4,.75,-12.2);box(scene,.7,.12,.5,'#e0b15a',2.4,1.55,-12.2);box(scene,1,2.3,.15,'#6e2f3a',2.4,1.15,-12.45);
 for(const x of[-.9,5.7]){cyl(scene,.3,.4,1.1,'#cfc4a8',x,.55,-10.5);cyl(scene,.2,.28,.25,'#e0b15a',x,1.2,-10.5);ball(scene,.28,'#ff9a3c',x,1.55,-10.5)}
 sign('Logos · orquestração',2.4,2.9,-12.3,3.8)}
// porto
rug(12.5,7,9,8.6,'#3a4266');for(let i=0;i<3;i++){const x=10+i*2.3;box(scene,1.5,2.4,1,'#141a2c',x,1.2,10.4);for(let k=0;k<5;k++)box(scene,1.1,.07,.02,new T.MeshBasicMaterial({color:k%2?'#5fc4b8':'#e0b15a'}),x,.5+k*.4,9.89)}
for(const[x,z,s]of[[15.8,4,1.2],[16.4,5.5,.9],[15.6,4.2,.7]])box(scene,s,s,s,'#a87b48',x,s===.7?1.55:s/2,z);
box(scene,2.4,1,1,'#8a5a34',12.5,.5,6.4);box(scene,1,.6,.08,'#141a2c',12.5,1.35,6.2);
// quadro kanban na parede
const kc=document.createElement('canvas');kc.width=1024;kc.height=400;const kt=new T.CanvasTexture(kc);kt.colorSpace=T.SRGBColorSpace;
box(scene,7.9,3.2,.15,'#e0b15a',2.4,1.75,-12.32);add(scene,new T.PlaneGeometry(7.6,2.97),new T.MeshBasicMaterial({map:kt}),2.4,1.75,-12.23);

// filosofos
const A=[
 {id:'analista',n:'Sócrates',c:'#8d92cc',hair:'#cfcac0',top:'bald',beard:'round',prop:'scroll'},
 {id:'pm',n:'Platão',c:'#b181aa',hair:'#e6e2d8',top:'short',beard:'long',prop:'tablet'},
 {id:'po',n:'Aristóteles',c:'#cf7480',hair:'#6b4a32',top:'short',beard:'short',prop:'scroll'},
 {id:'sm',n:'Zenão',c:'#d98e5f',hair:'#3a2b22',top:'curly',beard:'long',prop:'hourglass'},
 {id:'arquiteto',n:'Pitágoras',c:'#e0b15a',hair:'#8a8378',top:'turban',beard:'long',prop:'triangle'},
 {id:'ux',n:'Epicuro',c:'#bcc77c',hair:'#4a3628',top:'laurel',beard:'round',prop:'brush'},
 {id:'dados',n:'Kepler',c:'#6aa9cf',hair:'#2e241d',top:'short',beard:'goatee',prop:'orbit',ruff:true},
 {id:'dev',n:'Arquimedes',c:'#e8d9a8',hair:'#f1eee6',top:'curly',beard:'round',prop:'compass'},
 {id:'qa',n:'Galileu',c:'#5fc4b8',hair:'#b8b2a6',top:'cap',beard:'long',prop:'telescope'},
 {id:'devops',n:'Heráclito',c:'#86c795',hair:'#5a5048',top:'hood',beard:'short',prop:'flame'}];
if(LIVE)A.push({id:'claude',n:'Logos',c:'#d97757',hair:'#7a3f2a',top:'short',beard:'short',prop:'tablet'});
const SKIN='#e2ac83';
function philosopher(a){const g=grp(scene),body=grp(g,0,.55,0);
 const legs=[-.2,.2].map(x=>{const p=grp(g,x,.6,0);cyl(p,.11,.1,.55,SKIN,0,-.27,0,8);box(p,.24,.1,.34,'#6e4527',0,-.56,.05);return p});
 cyl(body,.34,.55,.95,a.c,0,.52,0,10);cyl(body,.56,.57,.09,'#e8d9a8',0,.08,0,10);
 const sash=box(body,.17,1.05,.08,'#f3ecd8',0,.55,.42);sash.rotation.z=.6;sash.rotation.x=-.16;box(body,.3,.2,.6,'#f3ecd8',.24,.98,0);
 const arms=[-.45,.45].map(x=>{const p=grp(body,x,.88,0);cyl(p,.1,.09,.6,SKIN,0,-.3,0,8);cyl(p,.14,.12,.24,a.c,0,-.08,0,8);return p});
 const h=grp(body,0,1.45,0);ball(h,.42,SKIN,0,0,0,2);
 for(const x of[-.14,.14]){ball(h,.052,'#1b2036',x,.04,.39);box(h,.15,.04,.04,a.hair,x,.15,.39)}ball(h,.075,'#d59a72',0,-.05,.42);
 const H=a.hair;
 if(a.beard==='long'){const b=add(h,new T.ConeGeometry(.29,.66,9),H,0,-.48,.24);b.rotation.x=Math.PI-.18;ball(h,.2,H,0,-.24,.27)}
 if(a.beard==='round'){ball(h,.27,H,0,-.27,.2);for(const x of[-.24,.24])ball(h,.16,H,x,-.17,.22)}
 if(a.beard==='short'){const b=ball(h,.3,H,0,-.23,.14);b.scale.set(1.05,.7,1)}
 if(a.beard==='goatee'){const b=add(h,new T.ConeGeometry(.1,.3,8),H,0,-.4,.33);b.rotation.x=Math.PI}
 box(h,.28,.06,.07,H,0,-.13,.4);
 if(a.top==='bald')for(const x of[-.36,.36])ball(h,.17,H,x,.02,-.08);
 if(a.top==='short'){const s=ball(h,.44,H,0,.1,-.09,2);s.scale.set(1.02,.95,1)}
 if(a.top==='curly')for(let i=0;i<14;i++){const t=i/14*Math.PI*2;ball(h,.15,H,Math.cos(t)*.34,.24+(i%2)*.08,Math.sin(t)*.3-.07,0)}
 if(a.top==='curly')ball(h,.33,H,0,.22,-.08);
 if(a.top==='turban'){const t=ball(h,.45,'#f3ecd8',0,.24,-.05,1);t.scale.y=.65;ball(h,.09,a.c,0,.3,.38)}
 if(a.top==='laurel'){const s=ball(h,.43,H,0,.08,-.1);s.scale.y=.95;for(let i=0;i<16;i++){const t=i/16*Math.PI*2;const l=ball(h,.09,'#5f8a3e',Math.cos(t)*.4,.25,Math.sin(t)*.4-.05,0);l.scale.y=.5}}
 if(a.top==='cap'){const c=ball(h,.45,'#232740',0,.19,-.05);c.scale.y=.6}
 if(a.top==='hood'){const c=add(h,new T.SphereGeometry(.52,14,10,0,Math.PI*2,0,Math.PI*.62),'#4f7a62',0,0,-.08);c.rotation.x=-.55}
 if(a.ruff){const r=add(body,new T.TorusGeometry(.3,.11,6,18),'#fbf8ee',0,1.1,0);r.rotation.x=Math.PI/2}
 const p=grp(arms[1],.04,-.64,.1);
 if(a.prop==='scroll'){const s=cyl(p,.09,.09,.45,'#f3ecd8',0,0,0);s.rotation.z=Math.PI/2}
 if(a.prop==='tablet')box(p,.34,.44,.07,'#b5683f',0,0,0);
 if(a.prop==='hourglass'){cyl(p,.02,.13,.17,'#e0b15a',0,.09,0);cyl(p,.13,.02,.17,'#e0b15a',0,-.09,0)}
 if(a.prop==='triangle')add(p,new T.TorusGeometry(.22,.035,4,3),'#e0b15a');
 if(a.prop==='brush'){cyl(p,.025,.025,.45,'#8a5a34',0,0,0);ball(p,.07,'#cf7480',0,.25,0)}
 if(a.prop==='orbit'){ball(p,.08,'#e0b15a',0,0,0);const o=add(p,new T.TorusGeometry(.22,.018,4,24),'#eee6d0');o.rotation.x=1.1}
 if(a.prop==='compass')for(const s of[-1,1]){const l=cyl(p,.02,.02,.5,'#c9a25a',s*.08,-.05,0);l.rotation.z=s*.33}
 if(a.prop==='telescope'){const t=cyl(p,.09,.06,.62,'#8a5a34',0,0,.05);t.rotation.x=1.2}
 if(a.prop==='flame'){const f=add(p,new T.ConeGeometry(.12,.3,7),new T.MeshBasicMaterial({color:'#ffb347'}),0,.12,0);a.flame=f}
 const shadow=add(g,new T.CircleGeometry(.6,20),new T.MeshBasicMaterial({color:'#000',transparent:true,opacity:.18}),0,.07,0);shadow.rotation.x=-Math.PI/2;
 const ring=add(g,new T.RingGeometry(.68,.82,28),new T.MeshBasicMaterial({color:a.c}),0,.09,0);ring.rotation.x=-Math.PI/2;ring.visible=false;
 g.traverse(o=>o.userData.id=a.id);g.scale.setScalar(1.08);
 const tag=document.createElement('div');tag.className='tag';tag.innerHTML=`<i></i><b style="--c:${a.c}">${a.n}</b>`;tag.onclick=()=>pick(a.id);$('#tags').appendChild(tag);
 Object.assign(a,{g,body,legs,arms,ring,tag,path:[],task:null,say:0,sit:false,face:0,work:0,room:''})}
A.forEach(philosopher);
const by=id=>A.find(a=>a.id===id);

// caminhos
const DOOR={meet:[[-11.7,-3.2],[-11.7,-1]],court:[[13.8,-3.2],[13.8,-1]]};
const roomOf=(x,z)=>x<-6.4&&z<-2.2?'meet':x>10&&z<-2.2?'court':'';
function go(a,x,z,done,sit=false,face=Math.PI){wake();const p=a.g.position,from=roomOf(p.x,p.z),to=roomOf(x,z),path=[];
 if(from!==to){if(from)path.push(...DOOR[from]);else if(p.z<-2)path.push([p.x+1.5,p.z],[p.x+1.5,.3]);
  if(to)path.push(DOOR[to][1],DOOR[to][0]);else if(z<-2)path.push([x+1.5,.3],[x+1.5,z])}
 else if(!from&&(p.z<-2||z<-2)){if(p.z<-2)path.push([p.x+1.5,p.z],[p.x+1.5,.3]);if(z<-2)path.push([x+1.5,.3],[x+1.5,z])}
 path.push([x,z]);a.path=path;a.done=done;a.sit=false;a.wantSit=sit;a.wantFace=face}
const HOME=[[-14,5],[-9.5,4.4],[-14.5,8.6],[-8.4,8.4],[-11.5,10.4],[-1.6,8.4],[1,8.8],[3.8,8.2],[-2,5.2],[3.9,5.2],[2.4,-10.9]];
A.forEach((a,i)=>{a.i=i;a.g.position.set(HOME[i][0],0,HOME[i][1]);a.face=a.id==='claude'?0:(i%5-2)*.3;if(a.id==='claude')a.sit=true});
const rest=a=>go(a,...HOME[a.i],null,false,(a.i%5-2)*.3);

// tarefas, chat, reuniao
const COLS=['A fazer','Fazendo','Revisão','Sua aprovação','Feito'];
let light=false,cards=[],nid=1,paused=false,speed=1,meeting=null,sel='dev';
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function say(a,text,chat=true){wake();a.say=4.5;a.tag.querySelector('i').textContent=text.length>70?text.slice(0,68)+'…':text;if(chat)line(a.n,a.c,text)}
function fmt(s){return s.split(/(`[^`]+`)/).map((p,i)=>i%2?'<code>'+p.slice(1,-1)+'</code>':p.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g,'$1<em>$2</em>')).join('')}
function md(t){const L=esc(t).split('\n'),o=[];let i=0,para=[];const fl=()=>{if(para.length)o.push('<p>'+para.map(fmt).join('<br>')+'</p>');para=[]};
 const cells=r=>r.trim().replace(/^\||\|$/g,'').split('|').map(c=>fmt(c.trim()));
 while(i<L.length){const l=L[i];
  if(/^\s*```/.test(l)){fl();const b=[];i++;while(i<L.length&&!/^\s*```/.test(L[i]))b.push(L[i++]);i++;o.push('<pre><code>'+b.join('\n')+'</code></pre>');continue}
  const h=/^(#{1,4})\s+(.*)/.exec(l);if(h){fl();o.push('<h5>'+fmt(h[2])+'</h5>');i++;continue}
  if(/^\s*\|/.test(l)&&/^\s*\|?\s*:?-{2,}/.test(L[i+1]||'')){fl();const hd=cells(l);i+=2;const rows=[];while(i<L.length&&/^\s*\|/.test(L[i]))rows.push(cells(L[i++]));
   o.push('<table><thead><tr>'+hd.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>');continue}
  const li=/^\s*([-*]|\d+\.)\s+/.exec(l);if(li){fl();const ord=/\d/.test(li[1]),it=[];while(i<L.length&&/^\s*([-*]|\d+\.)\s+/.test(L[i]))it.push(L[i++].replace(/^\s*([-*]|\d+\.)\s+/,''));o.push((ord?'<ol>':'<ul>')+it.map(x=>'<li>'+fmt(x)+'</li>').join('')+(ord?'</ol>':'</ul>'));continue}
  if(!l.trim())fl();else para.push(l);i++}
 fl();return o.join('')}
function line(who,c,text,rich){const d=document.createElement('div');d.className='m';d.innerHTML=`<b style="color:color-mix(in srgb,${c} var(--mix,100%),#000)">${who}</b>`+(rich?`<div class="md">${md(text)}</div>`:`<span>${esc(text)}</span>`);$('#chat').appendChild(d);$('#chat').scrollTop=1e9}
const NOME=f=>({Read:'Lendo',Edit:'Editando',Write:'Editando',MultiEdit:'Editando',NotebookEdit:'Editando'})[f];
function humano(f,d){const v=NOME(f);if(v)return v+' '+d;if(/^(Grep|Glob|LS)$/.test(f))return 'Procurando no código';if(/^(Bash|PowerShell)$/.test(f))return 'Executando um comando';if(/^Web/.test(f))return 'Pesquisando na web';if(f==='Skill')return 'Usando uma skill';return 'Usando '+f}
function card(title,who='dev',col=0){const c={id:nid++,title,who,col,busy:false};cards.push(c);board();return c}
function board(){const g=kc.getContext('2d');g.fillStyle=light?'#fffdf7':'#141a2c';g.fillRect(0,0,1024,400);
 COLS.forEach((n,i)=>{const x=10+i*202;g.fillStyle=light?'#7a5a14':'#e8d9a8';g.font='24px system-ui,Segoe UI,sans-serif';g.fillText(i===3?'Aprovação':n,x+8,36);g.fillStyle=light?'#d9cfb6':'#2a3150';g.fillRect(x+194,12,2,376);
  cards.filter(c=>c.col===i).slice(-5).forEach((c,k)=>{g.fillStyle=by(c.who).c;g.fillRect(x+4,54+k*66,182,56);g.fillStyle='#141a2c';g.font='18px sans-serif';g.fillText(c.title.slice(0,19),x+12,78+k*66);g.fillText(by(c.who).n,x+12,100+k*66)})});kt.needsUpdate=true;
 $('#kanban .cols').innerHTML=COLS.map((n,i)=>`<div class="col" data-col="${i}"><h3>${n} <small>${cards.filter(c=>c.col===i).length}</small></h3>${cards.filter(c=>c.col===i).map(c=>`<div class="card" draggable="${!LIVE&&(i===0||i===4)}" data-id="${c.id}" style="--c:${by(c.who).c}">${esc(c.title)}<small>${by(c.who).n}</small></div>`).join('')}</div>`).join('');
 if(LIVE)return;const w=cards.find(c=>c.col===3);$('#ok').style.display=w?'block':'none';if(w)$('#oktext').textContent='Heráclito quer fazer git push de "'+w.title+'"'}
function dispatch(){if(meeting||LIVE)return;for(const c of cards){if(c.busy)continue;
 const a=c.col===0?by(c.who):c.col===2?by('qa'):c.col===3?by('devops'):null;if(!a||a.task)continue;c.busy=true;a.task=c;
 if(c.col===0){c.col=1;say(a,'Peguei: '+c.title);go(a,...DESK[a.i],()=>a.work=11,true)}
 else if(c.col===2){say(a,'Vou revisar: '+c.title);go(a,13.8,-6.8,()=>a.work=7)}
 else{go(a,12.5,7.5,()=>say(a,'Posso fazer o push de "'+c.title+'"?'))}
 board()}}
function finish(a){const c=a.task;a.task=null;c.busy=false;if(c.col===1){c.col=2;say(a,'Pronto para revisão: '+c.title)}else{c.col=3;say(a,'PASSOU: '+c.title)}rest(a);board()}
function approve(yes){const c=cards.find(c=>c.col===3);if(!c)return;const d=by('devops');
 if(d.task===c){d.task=null;rest(d)}c.busy=false;if(yes){c.col=4;say(d,'Push feito e PR aberto (simulado): '+c.title)}else{c.col=0;say(d,'Negado. O cartão volta para a fila.')}board()}
const TALK=[['sm','Reunião aberta. Cada um diz onde está em uma frase.'],['pm','A prioridade da semana é o primeiro acesso do usuário.'],['po','Critério de aceite: cadastro em menos de um minuto.'],['arquiteto','Proponho reaproveitar o serviço de autenticação.'],['ux','O formulário deve ter só três campos.'],['dados','Precisamos de um índice por e-mail na tabela.'],['dev','Consigo entregar a primeira versão hoje.'],['qa','Quero testes para e-mail repetido antes de aprovar.'],['devops','O deploy de prévia sai junto com o PR.'],['analista','E qual problema estamos resolvendo de fato?'],['sm','Fechado. Coloquei as tarefas no quadro.']];
function meet(){if(meeting)return;meeting={k:0,t:0,arrived:0};$('#meet').disabled=true;$('#meet').textContent='Em reunião';
 A.forEach((a,i)=>{if(a.task){const c=a.task;c.busy=false;if(c.col===1)c.col=0;a.task=null;a.work=0}const t=i/A.length*Math.PI*2;go(a,-11.7+Math.cos(t)*3.5,-6.8+Math.sin(t)*3.5,()=>meeting&&meeting.arrived++,false,Math.atan2(-Math.cos(t),-Math.sin(t)))});board();line('Sala','#8f96b8','Todos chamados para o Simpósio.')}
function endMeeting(){meeting=null;$('#meet').disabled=false;$('#meet').textContent='Chamar reunião';A.forEach(rest);card('Cadastro em 3 campos','ux');card('Índice por e-mail','dados')}
function send(){if(LIVE)return talk();const t=$('#msg').value.trim(),to=$('#to').value;if(!t)return;$('#msg').value='';line('Você','#e8d9a8',(to==='todos'?'@todos ':'@'+by(to).n+' ')+t);
 if(to==='todos'){['sm','dev','qa'].forEach((id,k)=>setTimeout(()=>say(by(id),['Anotado, vou organizar no quadro.','Se virar tarefa, eu pego.','Reviso assim que chegar.'][k]+' (simulado)'),500+k*900))}
 else{card(t,to);setTimeout(()=>say(by(to),'Entendido, virou um cartão. (simulado)'),400)}}

// conversa com o Claude (modo ao vivo)
async function talk(){const t=$('#msg').value.trim();if(!t||$('#send').disabled)return;$('#msg').value='';$('#msg').style.height='auto';
 const mm=/(^|\s)@(\p{L}+)/u.exec(t),ag=mm&&A.find(a=>a.id!=='claude'&&(norm(a.n)===norm(mm[2])||a.id===norm(mm[2])));
 const aviso=m=>line('Sala','#cf7480',m);
 try{const r=await fetch('/conversar',{method:'POST',headers:{'content-type':'application/json','x-gmk-token':window.GMK_TOKEN},body:JSON.stringify({texto:t,agente:ag?.id})});
  if(r.status===409)aviso('O Logos ainda está respondendo. Espere ou clique em Parar.');else if(!r.ok){aviso('Não consegui enviar ('+r.status+').');$('#msg').value=t}}
 catch{aviso('Sem conexão com a Ágora.');$('#msg').value=t}}
// modo de permissão do chat (como no Claude Code); o servidor guarda e aplica nas próximas mensagens
const MODO_AVISO={editar:'Aceitar edições: o Claude pode criar e alterar arquivos do projeto sem perguntar. Comandos continuam pedindo. Ativar?',automatico:'Automático: edições e comandos comuns passam sem perguntar. Comandos arriscados (apagar, git push, baixar da internet, segredos) ainda pedem sua decisão. Ativar?'};
const MODO_DICA={perguntar:'Pergunta antes de comandos. Edições de arquivo são negadas.',editar:'Edita arquivos sem perguntar; comandos pedem.',plano:'Só lê e propõe um plano, não altera nada.',automatico:'Edições e comandos comuns sem perguntar; os arriscados ainda pedem.'};
const MODO_NOME={perguntar:'Perguntar tudo',editar:'Aceitar edições',plano:'Plano (só lê)',automatico:'Automático'},MODO_COR={perguntar:'#8f96b8',editar:'#c9a24a',plano:'#6fa8dc',automatico:'#cf7480'};
function setModo(m){const s=$('#modo');if(!s)return;if([...s.options].some(o=>o.value===m))s.value=m;s.dataset.m=s.value;s.title='Modo de permissão do chat: '+MODO_DICA[s.value]}
// avisa quando alguém espera você: título da aba e um bipe curto (o bipe só vale depois do primeiro clique na página)
let tit0=document.title,nAnt=0,ac=null;document.addEventListener('pointerdown',()=>{if(!ac)try{ac=new AudioContext()}catch{}},{once:true});
function alerta(n){document.title=(n?'('+n+') Aguardando você · ':'')+tit0;if(n>nAnt&&ac){try{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=.05;o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+.18)}catch{}}nAnt=n}
const quando=t=>{const d=new Date(t),h=new Date(),p=n=>String(n).padStart(2,'0');return (d.toDateString()===h.toDateString()?'hoje':p(d.getDate())+'/'+p(d.getMonth()+1))+' '+p(d.getHours())+':'+p(d.getMinutes())};
async function acaoConv(acao,id){
 try{const r=await fetch('/conversas',{method:'POST',headers:{'content-type':'application/json','x-gmk-token':window.GMK_TOKEN},body:JSON.stringify({acao,id})});
  if(r.status===409){line('Sala','#cf7480','Espere o Claude terminar de responder para trocar de conversa.');return false}
  if(!r.ok)throw 0;return true}catch{line('Sala','#cf7480','Não consegui trocar de conversa.');return false}}
async function listaConvs(){
 const p=$('#convs');let r;try{r=await(await fetch('/conversas')).json()}catch{return}
 p.innerHTML='';const nova=document.createElement('button');nova.className='gold';nova.textContent='＋ Nova conversa';nova.disabled=r.ocupado;
 nova.onclick=async()=>{if(await acaoConv('nova')){p.classList.remove('open');tab(true)}};p.appendChild(nova);
 if(r.ocupado){const n=document.createElement('div');n.className='nota';n.textContent='O Claude está respondendo. Espere terminar para trocar.';p.appendChild(n)}
 if(!r.lista.length){const n=document.createElement('div');n.className='nota';n.textContent='Nenhuma conversa guardada ainda.';p.appendChild(n)}
 for(const c of r.lista){const d=document.createElement('div');d.className='cv'+(c.ativa?' on':'');
  d.innerHTML=`<div><div class="t">${esc(c.titulo)}</div><small>${quando(c.atualizada)} · ${c.total} mensagens${c.ativa?' · aberta':''}</small></div>`;
  const x=document.createElement('button');x.textContent='×';x.title='Apagar esta conversa';x.disabled=r.ocupado;
  x.onclick=async e=>{e.stopPropagation();if(!confirm('Apagar esta conversa do disco?'))return;if(await acaoConv('apagar',c.id))listaConvs()};
  d.appendChild(x);
  d.onclick=async()=>{if(c.ativa||r.ocupado){p.classList.remove('open');return}if(await acaoConv('abrir',c.id)){p.classList.remove('open');tab(true)}};
  p.appendChild(d)}}
$('#convsb').onclick=()=>{const p=$('#convs');p.classList.toggle('open');if(p.classList.contains('open'))listaConvs()};
const MODELO_NOME={sonnet:'Sonnet',haiku:'Haiku',opus:'Opus',padrao:'o padrão do Claude Code'},MODELO_DICA={sonnet:'Equilibrado. Os subagentes que o Logos chamar usam o mesmo modelo.',haiku:'O mais barato e rápido, para pedidos simples. Os subagentes usam o mesmo modelo.',opus:'O mais capaz, para pedidos difíceis. Os subagentes usam o mesmo modelo.',padrao:'Não escolhe modelo: vale o que o Claude Code usaria neste projeto.'};
function setModelo(m){const s=$('#modelo');if(!s)return;if([...s.options].some(o=>o.value===m))s.value=m;s.title='Modelo do chat: '+MODELO_DICA[s.value]}
async function iniciaModelo(){const s=$('#modelo');if(!s)return;try{const r=await(await fetch('/modelo')).json();[...s.options].forEach(o=>{o.hidden=o.disabled=!r.disponiveis.includes(o.value)});setModelo(r.modelo)}catch{s.style.display='none';return}
 s.onchange=async()=>{const m=s.value;try{const r=await fetch('/modelo',{method:'POST',headers:{'content-type':'application/json','x-gmk-token':window.GMK_TOKEN},body:JSON.stringify({modelo:m})});if(!r.ok)throw 0;setModelo(m)}catch{line('Sala','#cf7480','Não consegui trocar o modelo.');try{setModelo((await(await fetch('/modelo')).json()).modelo)}catch{}}}}
async function iniciaModo(){const s=$('#modo');if(!s)return;try{const r=await(await fetch('/modo')).json();[...s.options].forEach(o=>{o.hidden=o.disabled=!r.disponiveis.includes(o.value)});setModo(r.modo)}catch{s.style.display='none'}
 s.onchange=async()=>{const m=s.value;if(MODO_AVISO[m]&&!confirm(MODO_AVISO[m])){try{setModo((await(await fetch('/modo')).json()).modo)}catch{}return}
  try{const r=await fetch('/modo',{method:'POST',headers:{'content-type':'application/json','x-gmk-token':window.GMK_TOKEN},body:JSON.stringify({modo:m})});if(!r.ok)throw 0;setModo(m)}catch{line('Sala','#cf7480','Não consegui trocar o modo.');try{setModo((await(await fetch('/modo')).json()).modo)}catch{}}}}
// interface
function pick(id){wake();sel=id;$('#to').value=id;A.forEach(a=>a.ring.visible=a.id===id)}
function team(){$('#team').innerHTML=A.map(a=>`<div class="p ${a.id===sel?'on':''}" data-id="${a.id}" style="--c:${a.c}"><u></u><div><b>${a.n}</b><small>${a.id==='claude'?'orquestrador':a.id} · ${LIVE?esc(a.status||'livre'):meeting?'em reunião':a.task?(a.task.col===3?'aguardando você':['','trabalhando','revisando'][a.task.col]||'trabalhando'):'livre'}</small></div></div>`).join('')}
$('#team').onclick=e=>{const p=e.target.closest('.p');if(!p)return;pick(p.dataset.id);const a=by(p.dataset.id);if(LIVE&&a.id!=='claude'){$('#msg').value='@'+a.n+' '+$('#msg').value.replace(/^@\p{L}+\s*/u,'');$('#msg').focus();$('#msg').dispatchEvent(new Event('input'))}};
$('#to').innerHTML='<option value="todos">@todos</option>'+A.map(a=>`<option value="${a.id}">@${a.n}</option>`).join('');
$('#send').onclick=send;$('#stop').onclick=()=>fetch('/parar',{method:'POST',headers:{'content-type':'application/json','x-gmk-token':window.GMK_TOKEN},body:'{}'}).catch(()=>{});
$('#graph').onclick=()=>{$('#gframe').src='/grafo';$('#grafo').classList.add('open')};$('#cost').onclick=async()=>{$('#gastos').classList.add('open');const f=$('#cframe');f.removeAttribute('src');f.srcdoc='';let ok=false;try{ok=(await fetch('/gastos')).ok}catch{}
 if(ok){f.removeAttribute('srcdoc');f.src='/gastos?tema='+(light?'claro':'escuro')}else f.srcdoc='<body style="font:15px system-ui;padding:24px;color:#8f96b8;background:#0f1424">Esta tela precisa da versão nova do servidor da Ágora. Feche a Ágora (Ctrl+C no terminal) e rode o comando <b>agora</b> de novo; depois recarregue a página.</body>'};$('#closec').onclick=()=>{$('#gastos').classList.remove('open');$('#cframe').removeAttribute('src')};
async function novasLicoes(){try{const r=await fetch('/licoes.json');if(!r.ok)return;const{candidatas:n}=await r.json();$('#graph').textContent=n?`Grafo de práticas · ${n} ${n===1?'nova':'novas'}`:'Grafo de práticas'}catch{}}
$('#rep').onclick=async()=>{$('#replays').classList.add('open');const L=$('#rlist');L.textContent='Carregando…';let S=[];try{S=await (await fetch('/sessoes.json')).json()}catch{}
 const q=t=>new Date(t).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+' '+new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
 L.innerHTML=S.length?S.map(x=>`<a href="/?replay=${encodeURIComponent(x.sessao)}" target="_blank" rel="noopener"><b>${esc(x.pedido||'(sessão sem pedido registrado)')}</b><small>${q(x.t0)} · ${Math.max(1,Math.round((x.t1-x.t0)/6e4))} min · ${x.eventos} eventos${x.agentes.length?' · '+x.agentes.map(i=>esc(by(i)?.n||i)).join(', '):''}</small></a>`).join(''):'<p>Ainda não há sessões guardadas. Com a Ágora aberta, cada sessão do Claude Code fica gravada aqui para você rever depois.</p>'};
$('#closer').onclick=()=>$('#replays').classList.remove('open');
$('#closeg').onclick=()=>{$('#grafo').classList.remove('open');$('#gframe').removeAttribute('src');novasLicoes()};const msg=$('#msg'),men=$('#men');let hl=0,opts=[];
const norm=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const grow=()=>{msg.style.height='auto';msg.style.height=Math.min(msg.scrollHeight,200)+'px'};
const mstate=()=>{const p=msg.selectionStart,m=/(^|\s)@([\p{L}]*)$/u.exec(msg.value.slice(0,p));return m?{q:norm(m[2]),at:p-m[2].length-1,p}:null};
function mshow(){const st=LIVE&&mstate();if(!st){men.classList.remove('open');opts=[];return}
 opts=A.filter(a=>a.id!=='claude'&&(norm(a.n).startsWith(st.q)||a.id.startsWith(st.q)));hl=Math.min(hl,Math.max(0,opts.length-1));
 men.innerHTML=opts.map((a,i)=>`<div data-i="${i}" class="${i===hl?'on':''}" style="--c:${a.c}"><u></u><b>${a.n}</b><small>${a.id}</small></div>`).join('');men.classList.toggle('open',opts.length>0)}
function mpick(a){const st=mstate();if(!st)return;msg.value=msg.value.slice(0,st.at)+'@'+a.n+' '+msg.value.slice(st.p);const q=st.at+a.n.length+2;msg.setSelectionRange(q,q);men.classList.remove('open');grow();msg.focus()}
men.onmousedown=e=>{e.preventDefault();const d=e.target.closest('[data-i]');if(d)mpick(opts[+d.dataset.i])};
msg.oninput=()=>{grow();mshow()};msg.onclick=mshow;
msg.onkeydown=e=>{if(men.classList.contains('open')){if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();hl=(hl+(e.key==='ArrowDown'?1:opts.length-1))%opts.length;mshow();return}
  if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();mpick(opts[hl]);return}if(e.key==='Escape'){men.classList.remove('open');return}}
 if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}};
// painel: largura ajustável e abas
const setAw=w=>{document.body.style.setProperty('--aw',w+'px');try{size()}catch{}try{localStorage.setItem('agora-aw',String(w))}catch{}};
{let w;try{w=+localStorage.getItem('agora-aw')}catch{}if(!w&&LIVE)w=400;if(w)setAw(Math.min(Math.max(w,260),innerWidth*.7))}
$('#grip').onpointerdown=e=>{e.preventDefault();$('#grip').setPointerCapture(e.pointerId);$('#grip').onpointermove=m=>setAw(Math.round(Math.min(Math.max(innerWidth-m.clientX,260),Math.min(900,innerWidth*.7))));$('#grip').onpointerup=()=>{$('#grip').onpointermove=null}};
$('#wide').onclick=()=>{const w=$('aside').offsetWidth;setAw(w>560?400:Math.min(680,Math.round(innerWidth*.55)))};
const tab=c=>{$('#chat').style.display=c?'':'none';$('#act').style.display=c?'none':'flex';$('#tabc').classList.toggle('on',c);$('#taba').classList.toggle('on',!c)};
$('#tabc').onclick=()=>tab(true);$('#taba').onclick=()=>tab(false);
$('#yes').onclick=()=>approve(true);$('#no').onclick=()=>approve(false);$('#meet').onclick=meet;
$('#openk').onclick=()=>$('#kanban').classList.toggle('open');$('#closek').onclick=()=>$('#kanban').classList.remove('open');
$('#add').onsubmit=e=>{e.preventDefault();const t=$('#title').value.trim();if(t){card(t,$('#who').value);$('#title').value=''}};
$('#who').innerHTML=A.filter(a=>!['qa','devops'].includes(a.id)).map(a=>`<option value="${a.id}" ${a.id==='dev'?'selected':''}>${a.n}</option>`).join('');
let drag;$('#kanban').addEventListener('dragstart',e=>{drag=+e.target.dataset.id;e.dataTransfer.setData('text','')});
$('#kanban').addEventListener('dragover',e=>e.preventDefault());
$('#kanban').addEventListener('drop',e=>{e.preventDefault();const col=e.target.closest('.col'),c=cards.find(c=>c.id===drag);if(col&&c&&!c.busy&&['0','4'].includes(col.dataset.col)){c.col=+col.dataset.col;board()}});
$('#pause').onclick=e=>{paused=!paused;e.target.textContent=paused?'Continuar':'Pausar'};
$('#speed').onclick=e=>{speed=speed===1?2:speed===2?4:1;e.target.textContent=speed+'x'};
const views={all:[0,0,0,42],meet:[-11.7,0,-6,22],work:[2.4,0,-7,24],court:[13.8,0,-6,21]};
let target=new T.Vector3(),want=new T.Vector3(),dist=42,wd=42,yaw=0,pitch=.82;
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{const v=views[b.dataset.view];want.set(v[0],v[1],v[2]);wd=v[3];yaw=0});
const el=R.domElement;let down=null;
el.onpointerdown=e=>{down={x:e.clientX,y:e.clientY,m:0,pan:e.button===2||e.shiftKey};el.setPointerCapture(e.pointerId)};
el.onpointermove=e=>{if(!down)return;const dx=e.clientX-down.x,dy=e.clientY-down.y;down.x=e.clientX;down.y=e.clientY;down.m+=Math.abs(dx)+Math.abs(dy);
 if(down.pan){const k=dist/900;want.x-=(dx*Math.cos(yaw)+dy*Math.sin(yaw))*k;want.z-=(dy*Math.cos(yaw)-dx*Math.sin(yaw))*k}else{yaw-=dx*.005;pitch=Math.min(1.35,Math.max(.35,pitch+dy*.004))}};
const ray=new T.Raycaster();el.onpointerup=e=>{if(down&&down.m<6){const r=el.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:-(e.clientY-r.top)/r.height*2+1},cam);const h=ray.intersectObjects(A.map(a=>a.g),true)[0];if(h&&h.object.userData.id)pick(h.object.userData.id)}down=null};
el.oncontextmenu=e=>e.preventDefault();el.onwheel=e=>{e.preventDefault();wd=Math.min(70,Math.max(10,wd*(e.deltaY>0?1.1:.9)))};
function size(){wake();const v=$('#view');R.setSize(v.clientWidth,v.clientHeight,false);cam.aspect=v.clientWidth/v.clientHeight;cam.updateProjectionMatrix()}
addEventListener('resize',size);size();

const v=new T.Vector3();let last=performance.now(),clock=0;
function step(dt){clock+=dt;
 if(meeting){if(meeting.arrived>=A.length){meeting.t-=dt;if(meeting.t<=0){if(meeting.k<TALK.length){const[id,t]=TALK[meeting.k++];A.forEach(a=>a.say=0);say(by(id),t);meeting.t=2.4}else endMeeting()}}}
 dispatch();
 for(const a of A){const p=a.g.position;let moving=false;
  if(a.path.length){const[x,z]=a.path[0],dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),s=5*dt;moving=true;
   if(d<=s){p.x=x;p.z=z;a.path.shift();if(!a.path.length){a.sit=a.wantSit;a.face=a.wantFace;const f=a.done;a.done=null;f&&f()}}else{p.x+=dx/d*s;p.z+=dz/d*s;a.face=Math.atan2(dx,dz)}}
  let diff=a.face-a.g.rotation.y;diff=Math.atan2(Math.sin(diff),Math.cos(diff));a.g.rotation.y+=diff*Math.min(1,dt*10);
  const w=clock*9+a.i,busy=a.work>0&&!a.path.length;
  a.legs.forEach((l,k)=>l.rotation.x=moving?Math.sin(w+k*Math.PI)*.6:a.sit?-1.4:0);
  a.arms.forEach((l,k)=>l.rotation.x=moving?-Math.sin(w+k*Math.PI)*.5:busy?-1.2+Math.sin(w*1.6+k*2)*.18:a.say>0&&k===0?-.7+Math.sin(w*.7)*.3:0);
  a.body.position.y=.55+(moving?Math.abs(Math.sin(w))*.09:Math.sin(clock*2+a.i)*.015)+(a.sit?-.08:0);
  if(a.flame)a.flame.scale.y=1+Math.sin(clock*13)*.2;
  if(busy&&!LIVE){a.work-=dt;if(a.work<=0)finish(a)}
  DESK[a.i].screen.material.color.set(busy&&a.sit?(Math.sin(clock*8+a.i)>0?'#5fc4b8':'#4a9e96'):'#27325a');
  a.say-=dt;a.tag.classList.toggle('talk',a.say>0)}}
const quiet=()=>{if(down||meeting)return false;if(Math.abs(dist-wd)>.02||target.distanceToSquared(want)>1e-4)return false;for(const a of A)if(a.path.length||a.work>0||a.say>0)return false;return true};
function wake(){quietN=0;ui=0;if(timer){clearTimeout(timer);timer=0}if(!raf&&!document.hidden)raf=requestAnimationFrame(frame)}
const ecoBtn=$('#eco');
function ecoTip(){ecoBtn.classList.toggle('sel',eco);ecoBtn.title=(eco?'Modo econômico ligado: 30 quadros por segundo com atividade, 4 quando está tudo parado, e resolução um pouco menor. ':'Modo econômico desligado: desenha na velocidade máxima da tela. ')+'Agora: '+fps+' quadros por segundo. Clique para '+(eco?'desligar':'ligar')+'.'}
ecoBtn.onclick=()=>{eco=!eco;try{localStorage.setItem('agora-eco',eco?'sim':'nao')}catch{}R.setPixelRatio(Math.min(devicePixelRatio,eco?1.25:1.5));size();ecoTip()};
['pointerdown','keydown','wheel','click'].forEach(t=>addEventListener(t,wake,true));
document.addEventListener('visibilitychange',wake);
function frame(now){raf=0;if(document.hidden)return;
 if(eco&&now-lastR<(quietN>12?240:30)){raf=requestAnimationFrame(frame);return}
 const dt=Math.min(.05,(now-last)/1000);last=now;lastR=now;
 if(!paused)for(let k=0;k<speed;k++)step(dt);
 target.lerp(want,.1);dist+=(wd-dist)*.1;const d=dist*Math.max(1,1.65/cam.aspect);
 cam.position.set(target.x+Math.sin(yaw)*Math.cos(pitch)*d,Math.sin(pitch)*d,target.z+Math.cos(yaw)*Math.cos(pitch)*d);cam.lookAt(target);
 R.render(scene,cam);nR++;fpsN++;
 const W=el.clientWidth,H=el.clientHeight;for(const a of A){v.copy(a.g.position);v.y=3;v.project(cam);a.tag.style.transform=`translate(${(v.x+1)/2*W}px,${(1-v.y)/2*H}px) translate(-50%,-100%)`;a.tag.style.zIndex=a.say>0?3:1}
 if((ui-=dt)<0){ui=.3;team()}
 quietN=quiet()?quietN+1:0;
 if(now-fpsT>=1000){fps=Math.round(fpsN*1000/(now-fpsT));fpsN=0;fpsT=now;ecoTip()}
 if(eco&&quietN>12)timer=setTimeout(()=>{timer=0;raf=requestAnimationFrame(frame)},250);else raf=requestAnimationFrame(frame)}
if(LIVE){ligar();iniciaModo();iniciaModelo()}else{$('#modo').style.display='none';$('#modelo').style.display='none';card('Recuperar senha','dev');card('Modelo de tokens','dados');card('Tela de redefinição','ux');
line('Sala','#8f96b8','Atividade simulada. Envie uma mensagem ou crie um cartão.')}
function theme(on){wake();light=on;document.documentElement.classList.toggle('light',on);scene.background.set(on?'#cfe3f0':'#0f1424');outer.color.set(on?'#efe6cf':'#2b3355');$('#theme').textContent=on?'Modo escuro':'Modo claro';board();try{localStorage.setItem('agora-tema',on?'claro':'escuro')}catch{}}
$('#theme').onclick=()=>theme(!light);
let saved;try{saved=localStorage.getItem('agora-tema')}catch{}
theme(saved?saved==='claro':matchMedia('(prefers-color-scheme: light)').matches);
window.demo={step,meet,renders:()=>nR,fps:()=>fps,eco:()=>eco,quiet:()=>quietN>12};


// ---- orçamento: avisa aos 80% e aos 100% do limite do dia e da semana (limites definidos no painel Gastos) ----
const lerOrc=()=>{try{const o=JSON.parse(localStorage.getItem('agora-orc')||'null');return o&&(o.d>0||o.s>0)?o:null}catch{return null}};
const dinheiro=x=>{let f=0;try{f=parseFloat(localStorage.getItem('agora-fx'))||0}catch{}return(f?'R$ ':'US$ ')+(x*(f||1)).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})};
function avisa({nv,nome,gasto,lim}){
 const txt=nv>=100?`Orçamento ${nome} ultrapassado: ${dinheiro(gasto)} de ${dinheiro(lim)}.`:`Orçamento ${nome} em ${Math.round(gasto/lim*100)}%: ${dinheiro(gasto)} de ${dinheiro(lim)}.`;
 $('#altxt').textContent=txt;$('#alerta').className='on w'+nv;
 line('Sala',nv>=100?'#cf7480':'#e0b15a',txt);say(by('claude'),nv>=100?'Passamos do limite. Vale rever o ritmo.':'Estamos chegando no limite do orçamento.',false)}
// aviso de desperdício vindo do servidor (repetição, falha repetida, contexto grande); só se for recente
function avisaDesp(e){
 if(!(e.hora>Date.now()-60000))return;
 const nv=e.nivel>=2?100:80;$('#altxt').textContent=e.texto;$('#alerta').className='on w'+nv;
 line('Sala',nv>=100?'#cf7480':'#e0b15a',e.texto);
 const a=by(e.agente)||by('claude');say(a,e.tipo==='contexto'?'A conversa está pesada. Vale compactar.':e.tipo==='falha'?'Isso não está funcionando. Vou mudar de abordagem.':'Estou repetindo uma busca. Já deveria ter isso em mãos.',false)}
async function checaOrc(){
 const o=lerOrc();if(!o)return;
 let D;try{const r=await fetch('/uso.json?escopo='+(o.e==='tudo'?'tudo':'projeto'));if(!r.ok)return;D=await r.json()}catch{return}
 let vistos={};try{vistos=JSON.parse(localStorage.getItem('agora-alertas')||'{}')}catch{}
 let pior=null;
 for(const[k,nome,b,lim]of[['d','do dia',D.dias[D.dias.length-1],o.d],['s','da semana',D.semanas[D.semanas.length-1],o.s]]){
  if(!(lim>0))continue;const nv=b.total>=lim?100:b.total>=lim*.8?80:0;if(!nv)continue;
  const ant=(vistos[k]||'').split('|');if(ant[0]===b.k&&+ant[1]>=nv)continue;
  vistos[k]=b.k+'|'+nv;if(!pior||nv>pior.nv)pior={nv,nome,gasto:b.total,lim}}
 try{localStorage.setItem('agora-alertas',JSON.stringify(vistos))}catch{}
 if(pior)avisa(pior)}
let orcT=0;const checaSoon=()=>{if(REPLAY||!lerOrc())return;clearTimeout(orcT);orcT=setTimeout(checaOrc,3000)};
addEventListener('storage',e=>{if(e.key==='agora-orc')checaOrc()});
$('#altx').onclick=()=>{$('#alerta').className=''};$('#altver').onclick=()=>$('#cost').click();

// ---- ao vivo: eventos reais do Claude Code ----
function ligar(){
 document.body.classList.add('live');board();
 const pill=$('.pill'),chat=$('#chat');$('#msg').placeholder='Converse com o Logos. Digite @ para chamar um agente';
 let boot=0,last=0,fresh=true;const sessions=new Set(),waits=new Map();
 const mk=(who,title,col)=>{const c=card(title,who,col);if(cards.length>60)cards.shift();return c};
 const open=(who,sid,key)=>[...cards].reverse().find(c=>c.col<4&&c.who===who&&c.sid===sid&&(!key||c.key===key||!c.key));
 const done=c=>{if(c){c.col=4;board()}};
 const rest1=a=>{a.work=0;a.status='livre';if(a.id==='claude'){a.place='desk';return goTo(a,'desk')}if(a.place!=='home'){a.place='home';go(a,...HOME[a.i],null,a.id==='claude',a.id==='claude'?0:(a.i%5-2)*.3)}};
 const goTo=(a,place)=>{if(a.id==='claude'){if(a.place==='desk')return;a.place='desk';const p=a.g.position;if(Math.hypot(p.x-DESK[10][0],p.z-DESK[10][1])<.4){a.sit=true;a.face=0;return}return go(a,...DESK[10],null,true,0)}if(a.place===place)return;a.place=place;
  if(place==='porto')go(a,12.5,7.5);else if(place==='lib')go(a,-2.2+(a.i%6)*1.3,9.6,null,false,0);else if(place==='court')go(a,12.4+(a.i%3)*1.4,-6.8);else go(a,...DESK[a.i],null,true)};
 const work=a=>a.work=1e9;
 // Permissões pedidas à Ágora (modo --aprovar): botões reais, resposta pelo servidor com o token.
 const perms=new Map();let permT=0;
 const resp=d=>{const p=[...perms.values()][0];if(!p)return;perms.delete(p.id);fetch('/decidir',{method:'POST',headers:{'content-type':'application/json','x-gmk-token':window.GMK_TOKEN},body:JSON.stringify({id:p.id,decisao:d})}).catch(()=>{});
  line('Sala',d==='allow'?'#7bc6a0':d==='deny'?'#cf7480':'#8f96b8',d==='allow'?'Você aprovou: '+p.txt:d==='deny'?'Você negou: '+p.txt:'Decisão no terminal: '+p.txt);pending()};
 $('#yes').onclick=()=>resp('allow');$('#no').onclick=()=>resp('deny');$('#term').onclick=()=>resp('terminal');
 const pending=()=>{try{alerta([...perms.values()].filter(x=>x.ate>Date.now()).length||waits.size)}catch{}clearInterval(permT);const p=[...perms.values()].filter(x=>x.ate>Date.now())[0];const ok=$('#ok');
  if(p){ok.className='perm';ok.style.display='block';$('#oktext').textContent=p.nome+' pede permissão para usar '+p.ferramenta+(perms.size>1?' ('+perms.size+' pedidos na fila)':'');$('#okcode').textContent=p.detalhe;
   $('#yes').disabled=p.truncado;$('#term').style.display=p.origem==='chat'?'none':'inline-block';
   const t=()=>{const s=Math.max(0,Math.ceil((p.ate-Date.now())/1000));$('#okinfo').textContent=p.origem==='chat'?(p.truncado?'Pedido com '+p.tamanho+' caracteres, grande demais para conferir aqui (limite 20000): só dá para negar. ':'')+'Sem resposta em '+s+' s, o pedido é negado. Edições de arquivo só com --editar.':(p.truncado?'Comando com '+p.tamanho+' caracteres, grande demais para conferir aqui (limite 20000): decida no terminal. ':'')+'Sem resposta em '+s+' s, o terminal pergunta como sempre. Edições de arquivo sempre ficam no terminal.';if(!s){perms.delete(p.id);pending()}};t();permT=setInterval(t,1000);return}
  ok.className='';$('#term').style.display='';const w=[...waits.values()].pop();ok.style.display=w?'block':'none';if(w)$('#oktext').textContent=w;$('#okcode').textContent=''};
 const act=$('#act'),note=(a,t,bubble)=>{if(bubble)say(a,t,false);const d=document.createElement('div');d.innerHTML=`<b>${esc(a.n)}</b> ${esc(t)}`;act.appendChild(d);while(act.children.length>300)act.firstChild.remove();act.scrollTop=1e9};
 function on(e){
  wake();
  if(e.inicio!==boot){boot=e.inicio;last=0}if(e.n<=last)return;last=e.n;
  if(e.ev==='Alerta'){avisaDesp(e);return}
  if(e.ev==='Permissao'){
   if(e.estado==='automatica'){const a=by('claude');line('Sala','#7bc6a0','Automático aprovou: '+e.ferramenta+' '+String(e.detalhe).slice(0,90));note(a,'Aprovado no modo automático: '+humano(e.ferramenta,e.detalhe).toLowerCase());return}
   if(e.estado==='pendente'){if(e.ate>Date.now()){const a=by(e.agente)||by('claude');perms.set(e.id,{...e,nome:a.n,txt:e.ferramenta+' '+e.detalhe.slice(0,60)});wake();a.status='aguardando você';note(a,'Pede sua permissão na Ágora',true)}}
   else perms.delete(e.id);
   pending();return}
  if(e.ev==='Chat'){const c=by('claude');
   const ag=by(e.agente)||c;
   if(e.de==='modelo'){setModelo(e.modelo);line('Sala','#8f96b8','O chat agora usa '+(MODELO_NOME[e.modelo]||e.modelo)+'. '+(MODELO_DICA[e.modelo]||'')+' Vale a partir da próxima mensagem.');return}
   if(e.de==='modo'){setModo(e.modo);line('Sala',MODO_COR[e.modo]||'#8f96b8','Modo de permissão agora é '+(MODO_NOME[e.modo]||e.modo)+'. '+(MODO_DICA[e.modo]||'')+' Vale a partir da próxima mensagem.');return}
   if(e.de==='estado'){$('#send').disabled=e.ocupado;$('#stop').style.display=e.ocupado?'inline-block':'none';ag.status=e.ocupado?'pensando':'livre'}
   else if(e.de==='voce')line('Você'+(ag.id!=='claude'?' → '+ag.n:''),'#e8d9a8',e.texto);
   else if(e.de==='limpar'){$('#chat').innerHTML='';if($('#convs').classList.contains('open'))listaConvs()}
   else if(e.de==='restaurada')line('Sala','#8f96b8',e.texto);
   else if(e.de==='erro')line('Sala','#cf7480',e.texto);
   else{line(ag.n,ag.c,e.texto,true);if(!e.restaurado)say(ag,(e.texto.split('\n').find(l=>l.trim()&&!/^\s*([#|>`]|[-*]\s|\d+\.\s)/.test(l))||e.texto).replace(/[*`]/g,'').trim(),false)}
   return}
  const sid=e.sessao,a=by(e.agente)||by('claude'),k=sid+':'+a.id;sessions.add(sid);
  if(['PreToolUse','PostToolUse','PostToolUseFailure','Stop','UserPromptSubmit','SessionEnd'].includes(e.ev)){waits.delete(k)}
  if(e.ev==='SessionStart')note(by('claude'),'Sessão iniciada em '+e.projeto);
  if(e.ev==='UserPromptSubmit'&&/^<(agent-message|task-notification)/.test(e.pedido)){const c=by('claude');c.status='lendo o retorno';goTo(c,'desk');work(c);note(c,'Recebeu o retorno de um subagente')}
  else if(e.ev==='UserPromptSubmit'){const c=by('claude');done(open('claude',sid));const t=mk('claude',e.pedido||'pedido',1);t.sid=sid;c.status='pensando';goTo(c,'desk');work(c);note(c,'Recebeu: '+e.pedido,true)}
  if(e.ev==='PreToolUse'&&e.ferramenta==='SubagentHandback')note(a,'Entregou o resultado',true);
  else if(e.ev==='PreToolUse'){
   if(e.chamado!==undefined){const t=by(e.chamado)||by('claude'),nome=t.id==='claude'?e.chamadoTipo||'um subagente':t.n;
    const c=mk(t.id,e.detalhe||nome,t.id==='qa'?2:1);c.sid=sid;note(a,'Chama '+nome,true)}
   else{const f=e.ferramenta,pub=/\bgit\b.*\bpush\b|\bgh\s+(pr|release)\s+(create|merge)/.test(e.detalhe);
    const place=pub?'porto':/^(Read|Grep|Glob|LS|WebSearch|WebFetch)$/.test(f)?'lib':a.id==='qa'?'court':'desk';
    const h=humano(f,e.detalhe);a.status=h.slice(0,26);goTo(a,place);work(a);note(a,h,a.say<=0)}}
  if(e.ev==='PostToolUseFailure')note(a,'Falhou: '+humano(e.ferramenta,e.detalhe).toLowerCase(),true);
  if(e.ev==='PermissionRequest'){a.status='aguardando você';a.work=0;waits.set(k,a.n+' espera sua permissão no terminal: '+humano(e.ferramenta,e.detalhe).toLowerCase());note(a,'Precisa da sua permissão',true)}
  if(e.ev==='SubagentStart'){const c=open(a.id,sid,e.id)||mk(a.id,e.tipo||'subagente',a.id==='qa'?2:1);c.sid=sid;c.key=e.id;a.status='começando';goTo(a,a.id==='qa'?'court':'desk');work(a);note(a,'Começou'+(a.id==='claude'&&e.tipo?' ('+e.tipo+')':''),true)}
  if(e.ev==='SubagentStop'){done(open(a.id,sid,e.id));waits.delete(k);if(!cards.some(c=>c.col<4&&c.who===a.id&&c.key))rest1(a);note(a,'Terminou',true)}
  if(e.ev==='Stop'||e.ev==='SubagentStop')checaSoon();
  if(e.ev==='Stop'){done(open('claude',sid));rest1(by('claude'));note(by('claude'),'Respondeu',true)}
  if(e.ev==='SessionEnd'){cards.filter(c=>c.sid===sid&&c.col<4).forEach(c=>{c.col=4;rest1(by(c.who))});sessions.delete(sid);for(const x of waits.keys())if(x.startsWith(sid))waits.delete(x);rest1(by('claude'));note(by('claude'),'Sessão encerrada')}
  pending();pill.textContent='Ao vivo · '+sessions.size+(sessions.size===1?' sessão':' sessões')}
 if(REPLAY)return replay();
 pill.textContent='Conectando…';setTimeout(checaOrc,1500);novasLicoes();

 // Replay: refaz uma sessão guardada com os mesmos eventos, mais rápido. A conversa do chat não é guardada.
 async function replay(){
  const q=new URLSearchParams(location.search);document.body.classList.add('replay');
  $('#msg').disabled=true;$('#send').disabled=true;$('#msg').placeholder='Replay: sem conversa';
  let ev=[];try{ev=await (await fetch('/replay.json?sessao='+encodeURIComponent(REPLAY))).json()}catch{}
  pill.textContent='Replay · '+REPLAY;
  if(!ev.length){line('Sala','#cf7480','Não há eventos guardados para esta sessão.');return}
  let i=0,speed=[1,4,16].includes(+q.get('v'))?+q.get('v'):4,play=!q.get('pausa'),T=0;
  const bar=$('#rpr');bar.max=ev.length;
  const hora=t=>new Date(t).toLocaleTimeString('pt-BR');
  const ui=()=>{bar.value=i;$('#rpt').textContent=i+' de '+ev.length+(i&&i<=ev.length?' · '+hora(ev[i-1].hora):'');$('#rpp').textContent=play&&i<ev.length?'Pausar':i>=ev.length?'Fim':'Continuar';
   for(const b of document.querySelectorAll('#rp .v'))b.classList.toggle('on',+b.dataset.v===speed)};
  const um=()=>{const e=ev[i++];on({...e,n:i,inicio:1,hora:e.ev==='Alerta'?Date.now():e.hora});pill.textContent='Replay · '+REPLAY};
  const passo=()=>{clearTimeout(T);if(!play||i>=ev.length){ui();return}
   um();ui();if(i<ev.length)T=setTimeout(passo,Math.max(30,Math.min(ev[i].hora-ev[i-1].hora,1500)/speed))};
  // ir direto a um ponto: recarrega e aplica os eventos até lá sem esperar
  const ate=Math.min(+q.get('ate')||0,ev.length);for(let k=0;k<ate;k++)um();
  $('#rpp').onclick=()=>{if(i>=ev.length){q.set('ate','0');q.delete('pausa');location.search=q.toString();return}play=!play;passo()};
  for(const b of document.querySelectorAll('#rp .v'))b.onclick=()=>{speed=+b.dataset.v;ui()};
  bar.onchange=()=>{q.set('ate',bar.value);q.set('pausa','1');q.set('v',speed);location.search=q.toString()};
  ui();passo()}
 const es=new EventSource('/eventos');
 es.onopen=()=>{pill.textContent='Ao vivo · '+sessions.size+' sessões';if(fresh){fresh=false;line('Sala','#8f96b8','Aguardando o Claude Code. Abra uma sessão nova na pasta observada.')}};
 es.onerror=()=>pill.textContent='Desconectado';
 es.onmessage=m=>on(JSON.parse(m.data));
}wake();
