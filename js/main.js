(function(){
  const page=document.body.dataset.page||'';
  const links=[['index.html','home','~/home'],['projects.html','projects','projects'],['travel.html','travel','travel'],['log.html','log','log'],['kitchen.html','kitchen','kitchen'],['books.html','books','book club'],['reading.html','reading','reading']];
  const nav=document.createElement('header');nav.className='nav';
  nav.innerHTML='<div class="wrap"><a class="brand" href="index.html" style="text-decoration:none">zach<b>@</b>home<span class="cur"></span></a><nav>'+
    links.map(l=>`<a href="${l[0]}"${l[1]===page?' class="on"':''}>${l[2]}</a>`).join('')+'</nav></div>';
  document.body.prepend(nav);
  {const n=nav.querySelector('nav'),on=n.querySelector('.on');if(on&&on.offsetLeft+on.offsetWidth>n.clientWidth)n.scrollLeft=on.offsetLeft+on.offsetWidth-n.clientWidth+16}
  const f=document.createElement('footer');
  f.innerHTML='<div class="wrap"><span>&copy; '+new Date().getFullYear()+' Zach. Built by hand, hosted on Cloudflare.</span><span>last build: <span id="lb"></span></span></div>';
  document.body.append(f);
  const lb=document.getElementById('lb');if(lb)lb.textContent=document.lastModified?new Date(document.lastModified).toISOString().slice(0,10):'';

  const j=u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.json()});
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const card=p=>`<article class="card${p.feat?' feat':''}" data-cat="${esc(p.cat)}">
    <div class="top"><span>${esc(p.cat)}</span><span class="status s-${esc(p.status)}">${esc(p.status)}</span></div>
    <h3>${esc(p.title)}</h3><p>${esc(p.blurb)}</p>
    <div class="tags">${p.tags.map(t=>`<span>${esc(t)}</span>`).join('')}</div>
    ${p.links&&p.links.length?`<div class="links">${p.links.map(l=>`<a href="${esc(l.href)}">${esc(l.label)} &rarr;</a>`).join('')}</div>`:''}
  </article>`;

  const strip=document.getElementById('now');
  if(strip)j('data/now.json').then(d=>{strip.innerHTML=d.map((x,i)=>`<div><small>${esc(x.k)}</small><span>${i===0?'<i class="dot"></i>':''}${esc(x.v)}</span></div>`).join('')}).catch(()=>{});

  const feat=document.getElementById('featured');
  if(feat)j('data/projects.json').then(d=>{feat.innerHTML=d.filter(p=>p.feat||p.status==='building').slice(0,3).map(p=>card({...p,feat:false})).join('')}).catch(()=>{});

  const all=document.getElementById('all');
  if(all)j('data/projects.json').then(d=>{
    const cats=['All',...new Set(d.map(p=>p.cat))];
    const fl=document.getElementById('filters');
    fl.innerHTML=cats.map((c,i)=>`<button class="chip${i?'':' on'}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
    const draw=c=>{all.innerHTML=d.filter(p=>c==='All'||p.cat===c).map(card).join('')};
    draw('All');
    fl.addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;
      fl.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===b));draw(b.dataset.c)});
  }).catch(()=>{all.textContent='Could not load projects.json'});

  const log=document.getElementById('posts');
  if(log)j('data/log.json').then(d=>{
    log.innerHTML=d.sort((a,b)=>b.date.localeCompare(a.date)).map(p=>`<article class="post"><time>${esc(p.date)}</time><h2>${esc(p.title)}</h2>${p.body.map(x=>`<p>${x}</p>`).join('')}</article>`).join('');
  }).catch(()=>{log.textContent='Could not load log.json'});
})();
