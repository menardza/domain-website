(function(){
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const $=id=>document.getElementById(id);
  const fmtDate=d=>{if(!d)return'';const [y,m,dd]=d.split('-').map(Number);
    return new Date(y,(m||1)-1,dd||1).toLocaleDateString(undefined,dd?{month:'short',day:'numeric',year:'numeric'}:{month:'short',year:'numeric'})};
  const stars=n=>n?`<span class="stars" aria-label="${n} of 5">${'★'.repeat(n)}${'☆'.repeat(5-n)}</span>`:'';
  const cover=b=>`<div class="cover">${b.isbn?`<img src="https://covers.openlibrary.org/b/isbn/${esc(b.isbn)}-M.jpg?default=false" alt="" loading="lazy" onerror="this.remove()">`:''}<span>${esc(b.title)}</span></div>`;
  const book=(b,extra)=>`<article class="book">${cover(b)}<div class="bi"><h3>${esc(b.title)}</h3><div class="by">${esc(b.author)}</div>${extra||''}${b.notes?`<p>${esc(b.notes)}</p>`:''}</div></article>`;
  const empty=t=>`<p class="dim mono empty">${t}</p>`;

  fetch('data/books.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{
    const cur=d.current||[],tbr=d.tbr||[],read=d.read||[];
    $('bk-current').innerHTML=cur.length?cur.map(b=>book(b,b.meeting?`<div class="meet">meets ${esc(fmtDate(b.meeting))}</div>`:'')).join(''):empty('No pick yet. Spin the wheel.');
    $('bk-tbr').innerHTML=tbr.length?tbr.map(b=>book(b)).join(''):empty('The pile is empty.');
    $('bk-count').textContent=tbr.length?tbr.length+(tbr.length===1?' book':' books'):'';
    // Finished books: compact list, most recent first. `finished` is free text like "May 2023".
    $('bk-read').innerHTML=read.length?read.slice().reverse().map(b=>`<li><span class="t">${esc(b.title)}</span><span class="a">${esc(b.author)}</span><span class="d">${esc(b.finished||'')}${stars(b.rating)}</span></li>`).join(''):empty('Nothing finished yet.');
    $('bk-readcount').textContent=read.length?read.length+' read together':'';

    const wheel=new SpinWheel($('wheel'));
    wheel.set(tbr.map(b=>b.title));
    const btn=$('spin'),win=$('winner');
    if(!tbr.length)btn.disabled=true;
    btn.addEventListener('click',async()=>{
      btn.disabled=true;win.classList.remove('on');win.textContent='Spinning…';
      const i=await wheel.spin();
      btn.disabled=false;btn.textContent='Spin again';
      if(i<0)return;
      const b=tbr[i];
      win.innerHTML=`<small>the wheel says</small><b>${esc(b.title)}</b><span>${esc(b.author)}</span>`;
      win.classList.add('on');
    });
  }).catch(()=>{const n=$('bk-notice');n.hidden=false;n.textContent='Could not load books.json'});
})();
