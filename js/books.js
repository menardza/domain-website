(function(){
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const $=id=>document.getElementById(id);
  const fmtDate=d=>{if(!d)return'';const [y,m,dd]=d.split('-').map(Number);
    return new Date(y,(m||1)-1,dd||1).toLocaleDateString(undefined,dd?{month:'short',day:'numeric',year:'numeric'}:{month:'short',year:'numeric'})};
  const stars=n=>n?`<span class="stars" aria-label="${n} of 5">${'★'.repeat(n)}${'☆'.repeat(5-n)}</span>`:'';
  // A cover comes from `cover` (an image URL), `isbn`, or else an Open Library title search.
  const coverSrc=b=>b.cover||(b.isbn?`https://covers.openlibrary.org/b/isbn/${encodeURIComponent(b.isbn)}-M.jpg?default=false`:'');
  const cover=b=>{const src=coverSrc(b);
    return `<div class="cover"${src?'':` data-t="${esc(b.title)}" data-a="${esc(b.author)}"`}>${src?`<img src="${esc(src)}" alt="" loading="lazy" onload="this.parentNode.classList.add('has')" onerror="this.remove()">`:''}<span>${esc(b.title)}</span></div>`};
  const book=(b,extra)=>`<article class="book">${cover(b)}<div class="bi"><h3>${esc(b.title)}</h3><div class="by">${esc(b.author)}</div>${extra||''}${b.notes?`<p>${esc(b.notes)}</p>`:''}</div></article>`;
  const empty=t=>`<p class="dim mono empty">${t}</p>`;

  fetch('data/books.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{
    const cur=d.current||[],tbr=d.tbr||[],read=d.read||[];
    $('bk-current').innerHTML=cur.length?cur.map(b=>book(b,b.meeting?`<div class="meet">meets ${esc(fmtDate(b.meeting))}</div>`:'')).join(''):empty('No pick yet. Spin the wheel.');
    $('bk-tbr').innerHTML=tbr.length?tbr.map(b=>book(b)).join(''):empty('The pile is empty.');
    $('bk-count').textContent=tbr.length?tbr.length+(tbr.length===1?' book':' books'):'';
    // Finished books: a cover wall, most recent first. `finished` is free text like "May 2023".
    $('bk-read').innerHTML=read.length?read.slice().reverse().map(b=>`<li>${cover(b)}<span class="t">${esc(b.title)}</span><span class="a">${esc(b.author)}</span><span class="d">${esc(b.finished||'')}${stars(b.rating)}</span></li>`).join(''):empty('Nothing finished yet.');
    $('bk-readcount').textContent=read.length?read.length+' read together':'';

    findCovers();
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

  // Look up covers on Open Library for books without one. Results (hits and misses)
  // are remembered in localStorage so each book is only searched once per browser.
  function findCovers(){
    const els=[...document.querySelectorAll('.cover[data-t]')];
    const KEY='olcover:',WEEK=7*864e5;
    const get=k=>{try{return JSON.parse(localStorage.getItem(KEY+k))}catch{return null}};
    const put=(k,v)=>{try{localStorage.setItem(KEY+k,JSON.stringify(v))}catch{}};
    const show=(el,id)=>{const img=new Image();img.alt='';img.loading='lazy';
      img.onload=()=>el.classList.add('has');img.onerror=()=>img.remove();
      img.src=`https://covers.openlibrary.org/b/id/${id}-M.jpg`;el.prepend(img)};
    const queue=[];
    for(const el of els){
      const k=(el.dataset.t+'|'+el.dataset.a).toLowerCase(),c=get(k);
      if(c&&c.id)show(el,c.id);
      else if(!c||Date.now()-c.at>WEEK)queue.push([el,k]);
    }
    const one=async()=>{
      for(let job;(job=queue.shift());){
        const [el,k]=job;
        const q=new URLSearchParams({title:el.dataset.t,author:el.dataset.a,limit:'5',fields:'cover_i'});
        try{
          const r=await fetch('https://openlibrary.org/search.json?'+q);if(!r.ok)continue;
          const doc=((await r.json()).docs||[]).find(x=>x.cover_i);
          put(k,{id:doc?doc.cover_i:0,at:Date.now()});
          if(doc)show(el,doc.cover_i);
        }catch{}
      }
    };
    for(let i=0;i<4;i++)one();
  }
})();
