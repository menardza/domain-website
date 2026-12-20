(function(){
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const $=id=>document.getElementById(id);
  const stars=n=>n?`<span class="stars" aria-label="${n} of 5">${'★'.repeat(n)}${'☆'.repeat(5-n)}</span>`:'';
  const month=d=>{if(!d)return'';const [y,m]=d.split('-').map(Number);return new Date(y,m-1,1).toLocaleDateString(undefined,{month:'short',year:'numeric'})};
  const cover=b=>`<div class="cover${b.cover?' has':''}">${b.cover?`<img src="${esc(b.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.remove('has');this.remove()">`:''}<span>${esc(b.title)}</span></div>`;
  const tile=(b,extra)=>`<li><a href="${esc(b.link)}" class="tilelink">${cover(b)}<span class="t">${esc(b.title)}</span></a><span class="a">${esc(b.author)}</span>${extra?`<span class="d">${extra}</span>`:''}</li>`;
  const notice=t=>{const n=$('gr-notice');n.hidden=false;n.textContent=t};

  fetch('/api/goodreads').then(async r=>{
    const d=await r.json().catch(()=>({}));
    if(d.error==='not-configured')return notice('Goodreads isn\'t connected yet. Add her Goodreads user id to wrangler.jsonc.');
    if(d.error==='goodreads-private')return notice('Goodreads isn\'t sharing her shelves. Her Goodreads profile needs to be public.');
    if(!r.ok)return notice('Goodreads didn\'t answer just now. Try again in a bit.'+(d.detail?' ('+d.detail+')':''));
    if(d.profile)$('gr-profile').href=d.profile;
    const {currently=[],read=[],want=[]}=d;

    // stats
    const yr=String(new Date().getFullYear());
    const thisYear=read.filter(b=>(b.readAt||'').startsWith(yr)).length;
    const rated=read.filter(b=>b.rating);
    const avg=rated.length?(rated.reduce((s,b)=>s+b.rating,0)/rated.length).toFixed(1):'–';
    $('gr-stats').innerHTML=[[thisYear,'read in '+yr],[read.length,'read all time'],[avg,'avg stars she gives'],[want.length,'on the list']]
      .map(([v,k])=>`<div class="stat"><b>${esc(v)}</b><small>${esc(k)}</small></div>`).join('');

    // reading now
    if(currently.length)$('gr-now').innerHTML=currently.map(b=>`<article class="book">${cover(b)}<div class="bi"><h3><a href="${esc(b.link)}">${esc(b.title)}</a></h3><div class="by">${esc(b.author)}</div>${b.addedAt?`<div class="meet">started ${esc(month(b.addedAt))}</div>`:''}</div></article>`).join('');
    else $('gr-now-blk').hidden=true;

    // finished, filterable by year
    const years=[...new Set(read.map(b=>(b.readAt||'').slice(0,4)).filter(Boolean))].sort().reverse();
    const fl=$('gr-years');
    fl.innerHTML=['All',...years].map((y,i)=>`<button class="chip${i?'':' on'}" data-y="${y}">${y}</button>`).join('');
    const draw=y=>{const list=y==='All'?read:read.filter(b=>(b.readAt||'').startsWith(y));
      $('gr-read').innerHTML=list.length?list.map(b=>tile(b,`${esc(month(b.readAt))}${stars(b.rating)}`)).join(''):'<p class="dim mono">Nothing here yet.</p>';
      $('gr-read-count').textContent=list.length+(list.length===1?' book':' books')};
    fl.addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;fl.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===b));draw(b.dataset.y)});
    draw('All');

    $('gr-want').innerHTML=want.length?want.map(b=>tile(b)).join(''):'<p class="dim mono">Nothing on the list.</p>';
    $('gr-want-count').textContent=want.length?want.length+' books':'';
  }).catch(()=>notice('Couldn\'t load her Goodreads shelves.'));
})();
