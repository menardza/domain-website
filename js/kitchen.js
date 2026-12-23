(function(){
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const $=id=>document.getElementById(id);
  const j=u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.json()});
  const link=r=>'recipe.html?r='+encodeURIComponent(r.slug);
  const times=r=>[r.prep&&'prep '+r.prep,r.cook&&'cook '+r.cook,r.serves&&'serves '+r.serves].filter(Boolean);
  const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};

  // ---- kitchen.html ----
  const grid=$('k-recipes');
  if(grid){
    j('data/recipes.json').then(R=>{
      const bySlug=Object.fromEntries(R.map(r=>[r.slug,r]));
      const cats=['All',...new Set(R.map(r=>r.category).filter(Boolean))];
      const fl=$('k-filters'),q=$('k-q');let cat='All';
      fl.innerHTML=cats.map((c,i)=>`<button class="chip${i?'':' on'}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
      const card=r=>`<a class="card rcard" href="${link(r)}">
        <div class="top"><span>${esc(r.category)}</span><span>${esc(r.cook||'')}</span></div>
        <h3>${esc(r.title)}</h3><p>${esc(r.blurb)}</p>
        ${r.tags&&r.tags.length?`<div class="tags">${r.tags.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:''}</a>`;
      const draw=()=>{
        const s=q.value.trim().toLowerCase();
        const list=R.filter(r=>(cat==='All'||r.category===cat)&&(!s||JSON.stringify([r.title,r.blurb,r.tags,r.ingredients]).toLowerCase().includes(s)));
        grid.innerHTML=list.length?list.map(card).join(''):'<p class="dim mono">No recipes match.</p>';
        $('k-count').textContent=R.length+(R.length===1?' recipe':' recipes');
      };
      fl.addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;cat=b.dataset.c;
        fl.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===b));draw()});
      q.addEventListener('input',draw);
      draw();
      return j('data/mealplan.json').then(P=>week(P,bySlug));
    }).catch(()=>{const n=$('k-notice');n.hidden=false;n.textContent='Could not load the kitchen data.'});
  }

  function week(P,bySlug){
    if(!P||!P.days||!P.days.length){$('k-week').hidden=true;return}
    if(P.week){const [y,m,d]=P.week.split('-').map(Number);
      $('k-weekof').textContent='week of '+new Date(y,m-1,d).toLocaleDateString(undefined,{month:'short',day:'numeric'})}
    $('k-menu').innerHTML=(P.note?`<p class="dim mono wnote">${esc(P.note)}</p>`:'')+P.days.map(d=>{
      const r=d.recipe&&bySlug[d.recipe];
      return `<div class="day"><b>${esc(d.day)}</b><span>${r?`<a href="${link(r)}">${esc(d.meal||r.title)}</a>`:esc(d.meal)}${d.note?`<small>${esc(d.note)}</small>`:''}</span></div>`;
    }).join('');
    // Checked items are remembered on this device, per week.
    const key='groc:'+(P.week||'');let got=new Set(store.get(key)||[]);
    const g=$('k-groc');
    g.innerHTML=(P.groceries||[]).map((a,ai)=>`<div class="aisle"><small>${esc(a.aisle)}</small>${a.items.map((it,ii)=>{
      const id=ai+'.'+ii;return `<label class="tick"><input type="checkbox" data-id="${id}"${got.has(id)?' checked':''}><span>${esc(it)}</span></label>`}).join('')}</div>`).join('');
    g.addEventListener('change',e=>{const c=e.target;if(!c.dataset.id)return;c.checked?got.add(c.dataset.id):got.delete(c.dataset.id);store.set(key,[...got])});
    $('k-clear').addEventListener('click',()=>{got=new Set();store.set(key,[]);g.querySelectorAll('input').forEach(c=>c.checked=false)});
  }

  // ---- recipe.html ----
  const el=$('r');
  if(el){
    const slug=new URLSearchParams(location.search).get('r');
    j('data/recipes.json').then(R=>{
      const r=R.find(x=>x.slug===slug);
      if(!r){el.innerHTML='<p class="dim mono">That recipe isn\'t here. <a href="kitchen.html">Back to the kitchen</a>.</p>';return}
      document.title=r.title+" | Natalie's kitchen";
      const groups=(r.ingredients||[]).map(g=>typeof g==='string'?{items:[g]}:g);
      el.innerHTML=`<div class="eyebrow">${esc(r.category)}</div><h1>${esc(r.title)}</h1>
        ${r.blurb?`<p class="lede">${esc(r.blurb)}</p>`:''}
        <div class="rmeta">${times(r).map(t=>`<span>${esc(t)}</span>`).join('')}${'wakeLock' in navigator?'<button class="chip" id="wake" type="button" aria-pressed="false">keep screen on</button>':''}</div>
        <div class="rbody">
          <section><h2 class="rh">Ingredients</h2>${groups.map(g=>`${g.section?`<h3 class="rsub">${esc(g.section)}</h3>`:''}${g.items.map(i=>`<label class="tick"><input type="checkbox"><span>${esc(i)}</span></label>`).join('')}`).join('')}</section>
          <section><h2 class="rh">Method</h2><ol class="steps">${(r.steps||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ol>
          ${r.notes?`<div class="detail"><p>${esc(r.notes)}</p></div>`:''}
          ${r.source&&r.source.url?`<p class="rsource">Recipe from <a href="${esc(r.source.url)}" rel="noopener">${esc(r.source.label||r.source.url)} &#8599;</a></p>`:''}</section>
        </div>`;
      // Tap a step to mark where you are.
      el.querySelector('.steps').addEventListener('click',e=>{const li=e.target.closest('li');if(li)li.classList.toggle('done')});
      const w=$('wake');let lock=null;
      if(w)w.addEventListener('click',async()=>{
        if(lock){await lock.release();return}
        try{lock=await navigator.wakeLock.request('screen');w.classList.add('on');w.setAttribute('aria-pressed','true');
          lock.addEventListener('release',()=>{lock=null;w.classList.remove('on');w.setAttribute('aria-pressed','false')})}catch{}
      });
    }).catch(()=>{el.innerHTML='<p class="dim mono">Could not load recipes.json</p>'});
  }
})();
