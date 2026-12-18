(async function(){
  const NS='http://www.w3.org/2000/svg';
  const [W,T]=await Promise.all([fetch('data/world.json').then(r=>r.json()),fetch('data/travel.json').then(r=>r.json())]);
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  // Natural Earth projection, same constants d3 used to build the outline
  const R=Math.PI/180;
  function proj(lon,lat){
    const l=lon*R,p=lat*R,p2=p*p,p4=p2*p2;
    const x=l*(0.8707-0.131979*p2+p4*(-0.013791+p4*(0.003971*p2-0.001529*p4)));
    const y=p*(1.007226+p2*(0.015085+p4*(-0.044475+0.028874*p2-0.005916*p4)));
    return [W.tx+W.scale*x, W.ty-W.scale*y];
  }

  const svg=document.getElementById('map');
  svg.setAttribute('viewBox',`0 0 ${W.w} ${W.h}`);
  const mk=(n,a,p)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);(p||svg).appendChild(e);return e};
  const g=mk('g',{id:'view'});
  mk('path',{d:W.sphere,class:'sph'},g);
  mk('path',{d:W.grat,class:'grat'},g);
  mk('path',{d:W.land,class:'land'},g);
  mk('path',{d:W.borders,class:'bord'},g);
  const pg=mk('g',{},g);

  const places=T.places;
  let sel=null;
  const pins=places.map((p,i)=>{
    const [x,y]=proj(p.lon,p.lat);
    const e=mk('g',{class:'pin '+p.status,transform:`translate(${x} ${y})`,tabindex:0,role:'button','aria-label':p.name},pg);
    const inner=mk('g',{class:'pi'},e);
    mk('circle',{class:'halo',r:5},inner);
    mk('circle',{class:'c',r:3.6},inner);
    e.addEventListener('click',ev=>{ev.stopPropagation();select(i)});
    e.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();select(i)}});
    return e;
  });

  // pan / zoom via viewBox-free transform on #view
  let k=1,tx=0,ty=0;
  const apply=()=>{
    k=Math.min(10,Math.max(1,k));
    tx=Math.min(0,Math.max(W.w*(1-k),tx));ty=Math.min(0,Math.max(W.h*(1-k),ty));
    g.setAttribute('transform',`translate(${tx} ${ty}) scale(${k})`);
    pg.querySelectorAll('.pi').forEach(e=>e.setAttribute('transform','scale('+(1/k)+')'));
  };
  const zoomAt=(f,cx,cy)=>{const nk=Math.min(10,Math.max(1,k*f));const r=nk/k;tx=cx-(cx-tx)*r;ty=cy-(cy-ty)*r;k=nk;apply()};
  const pt=ev=>{const b=svg.getBoundingClientRect();return [(ev.clientX-b.left)/b.width*W.w,(ev.clientY-b.top)/b.height*W.h]};
  svg.addEventListener('wheel',ev=>{ev.preventDefault();const [x,y]=pt(ev);zoomAt(ev.deltaY<0?1.25:.8,x,y)},{passive:false});
  let drag=null;
  svg.addEventListener('pointerdown',ev=>{drag={x:ev.clientX,y:ev.clientY,tx,ty};svg.setPointerCapture(ev.pointerId)});
  svg.addEventListener('pointermove',ev=>{if(!drag)return;const b=svg.getBoundingClientRect();
    tx=drag.tx+(ev.clientX-drag.x)/b.width*W.w;ty=drag.ty+(ev.clientY-drag.y)/b.height*W.h;apply()});
  svg.addEventListener('pointerup',()=>drag=null);
  document.getElementById('zin').onclick=()=>zoomAt(1.5,W.w/2,W.h/2);
  document.getElementById('zout').onclick=()=>zoomAt(1/1.5,W.w/2,W.h/2);
  document.getElementById('zreset').onclick=()=>{k=1;tx=0;ty=0;apply()};

  // detail + list + stats
  const det=document.getElementById('detail'),list=document.getElementById('list');
  const label={home:'Home',visited:'Visited',want:'Want to go'};
  function select(i){
    sel=i;const p=places[i];
    pins.forEach((e,j)=>e.classList.toggle('sel',j===i));
    list.querySelectorAll('button').forEach((b,j)=>b.classList.toggle('sel',j===i));
    det.innerHTML=`<h3>${esc(p.name)}</h3><div class="meta">${esc(p.country)} · ${label[p.status]}${p.date?' · '+esc(p.date):''}</div><p>${esc(p.note||'')}</p>`;
    const [x,y]=proj(p.lon,p.lat);
    if(k>1){tx=W.w/2-x*k;ty=W.h/2-y*k;apply()}
  }
  list.innerHTML=places.map((p,i)=>`<button data-i="${i}"><b>${esc(p.name)}</b><small>${label[p.status]}${p.date?' · '+esc(p.date):''}</small></button>`).join('');
  list.addEventListener('click',e=>{const b=e.target.closest('button');if(b)select(+b.dataset.i)});
  svg.addEventListener('click',()=>{});

  const v=places.filter(p=>p.status==='visited'),w=places.filter(p=>p.status==='want');
  const countries=new Set(v.map(p=>p.country));
  const vlons=v.map(p=>p.lon);
  const km=(a,b)=>{const dl=(b.lon-a.lon)*R,p1=a.lat*R,p2=b.lat*R,dp=p2-p1;
    const h=Math.sin(dp/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;return 12742*Math.asin(Math.sqrt(h))};
  const home=places.find(p=>p.status==='home');
  const far=home&&v.length?Math.round(Math.max(...v.map(p=>km(home,p)))):0;
  const stats=[[v.length,'places visited'],[countries.size,'countries'],[w.length,'on the list'],[far?far.toLocaleString()+' km':'-','farthest from home']];
  document.getElementById('stats').innerHTML=stats.map(s=>`<div class="stat"><b>${s[0]}</b><small>${s[1]}</small></div>`).join('');
  if(T.sample)document.getElementById('sample').hidden=false;
  apply();
})().catch(e=>{document.getElementById('detail').textContent='Could not load the map data.'});
