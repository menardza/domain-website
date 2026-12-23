(function(){
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const $=id=>document.getElementById(id);
  const j=u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.json()});
  const link=r=>'recipe.html?r='+encodeURIComponent(r.slug);
  const times=r=>[r.prep&&'prep '+r.prep,r.cook&&'cook '+r.cook,r.serves&&'serves '+r.serves].filter(Boolean);

  // ---- adding up ingredients ----
  // "2 cups sugar" + "¼ cup sugar" -> "2¼ cups sugar". Lines it can't read are only merged when they match.
  const FR={'¼':.25,'½':.5,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875};
  const UNITS={cup:['v',48],cups:['v',48],c:['v',48],tbsp:['v',3],tablespoon:['v',3],tablespoons:['v',3],tsp:['v',1],teaspoon:['v',1],teaspoons:['v',1],
    oz:['w',1],ounce:['w',1],ounces:['w',1],lb:['w',16],lbs:['w',16],pound:['w',16],pounds:['w',16],
    g:['g',1],gram:['g',1],grams:['g',1],kg:['g',1000],ml:['m',1],l:['m',1000],liter:['m',1000],liters:['m',1000]};
  const COUNT=/^(cloves?|stalks?|cans?|packages?|sprigs?|bunch(?:es)?|heads?|sticks?|pinch(?:es)?|slices?|jars?|bags?|boxes|box)$/i;
  const ALIAS={'heavy whipping cream':'heavy cream','whipping cream':'heavy cream','egg':'large egg'};
  function num(t){t=t.trim();let m;
    if((m=t.match(/^(\d+)\s+(\d+)\/(\d+)$/)))return +m[1]+m[2]/m[3];
    if((m=t.match(/^(\d+)\/(\d+)$/)))return m[1]/m[2];
    if((m=t.match(/^(\d*)\s*([¼½¾⅓⅔⅛⅜⅝⅞])$/)))return (+m[1]||0)+FR[m[2]];
    return parseFloat(t)}
  const one=w=>w.replace(/ies$/,'y').replace(/(oes|ches|shes)$/,m=>m.slice(0,-2)).replace(/([^s])s$/,'$1');
  function parse(line){
    const m=line.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d*\s*[¼½¾⅓⅔⅛⅜⅝⅞]|\d+(?:\.\d+)?)(?![\d\/.-])\s*(.*)$/);
    let q=null,fam=null,mul=1,unit='',rest=line;
    if(m){q=num(m[1]);rest=m[2];
      const u=rest.match(/^([a-zA-Z]+)\.?\s+(.*)$/);
      if(u&&UNITS[u[1].toLowerCase()]){[fam,mul]=UNITS[u[1].toLowerCase()];unit=u[1];rest=u[2]}
      else if(u&&COUNT.test(u[1])){unit=one(u[1].toLowerCase());fam='n:'+unit;rest=u[2]}
      else fam='n:';
      rest=rest.replace(/^\([^)]*\)\s*/,'')}
    const name=rest.split(',')[0].replace(/\([^)]*\)/g,'').replace(/\s+/g,' ').trim();
    let key=name.toLowerCase().replace(/\b(large|medium|small|fresh)\b/g,'').trim().split(' ').map(one).join(' ');
    key=ALIAS[key]||key;
    return {q:q==null?null:q*mul,fam,unit,name,key:(q==null?'?':'')+key};
  }
  function frac(x){const w=Math.floor(x+1e-9),f=x-w;
    const k=Object.entries(FR).find(([,v])=>Math.abs(v-f)<.02);
    if(f<.02)return String(w);if(f>.98)return String(w+1);
    return k?(w||'')+k[0]:String(Math.round(x*100)/100)}
  function amount(fam,q,unit){
    if(fam==='v'){const c=q/48,tb=q/3;
      const nice=v=>Math.abs(v*24-Math.round(v*24))<.05;
      if(c>=.25&&(nice(c)||c>=1))return frac(c)+(c>1.02?' cups':' cup');
      if(tb>=1&&Math.abs(tb*2-Math.round(tb*2))<.05)return frac(tb)+' tbsp';
      if(tb>=1)return Math.floor(tb+1e-9)+' tbsp + '+frac(q-3*Math.floor(tb+1e-9))+' tsp';
      return frac(q)+' tsp'}
    if(fam==='w')return q>=16?frac(q/16)+' lb':frac(q)+' oz';
    if(fam==='g')return q>=1000?frac(q/1000)+' kg':Math.round(q)+' g';
    if(fam==='m')return q>=1000?frac(q/1000)+' l':Math.round(q)+' ml';
    const u=fam.slice(2);return frac(q)+(u?' '+(q>1.02?u.replace(/(ch|sh|x)$/,'$1e')+'s':u):'')}
  function combine(recipes){
    const map=new Map();
    recipes.forEach(r=>r.items.forEach(text=>{const p=parse(text);
      const e=map.get(p.key)||(map.set(p.key,{key:p.key,texts:[],name:p.name,sums:{},from:[]}),map.get(p.key));
      e.texts.push(text);if(!e.from.includes(r.title))e.from.push(r.title);
      if(p.q!=null)e.sums[p.fam]=(e.sums[p.fam]||0)+p.q}));
    return [...map.values()].map(e=>({key:e.key,from:e.from,
      text:e.texts.length===1?e.texts[0]:Object.keys(e.sums).length?Object.entries(e.sums).map(([f,q])=>amount(f,q)).join(' + ')+' '+e.name:e.texts[0]}));
  }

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
      week(R,bySlug);
    }).catch(()=>{const n=$('k-notice');n.hidden=false;n.textContent='Could not load the kitchen data.'});
  }

  // Status line + household-code prompt, shared by both pages.
  function syncBar(el){
    const P=KitchenPlan;
    const draw=()=>{const st=P.status();
      if(st.needCode){el.innerHTML=`<form class="codeform"><label>Household code to save changes <input name="c" autocomplete="off" autocapitalize="off" required></label><button class="btn" type="submit">Save</button></form>`;
        el.querySelector('form').onsubmit=e=>{e.preventDefault();P.setCode(e.target.c.value)};return}
      el.textContent=st.error||(st.mode==='shared'?(st.saving?'saving…':'shared with both phones'):'saved on this phone only');
      if(st.mode==='shared'&&!st.hasCode&&!st.error){el.insertAdjacentHTML('beforeend',' · <button class="linkbtn" type="button">enter household code</button>');
        el.querySelector('button').onclick=()=>P.askCode()}
      el.classList.toggle('warn',!!st.error)};
    P.on(()=>{if(!el.querySelector('form')||!P.status().needCode)draw()});draw();
  }

  function week(R,bySlug){
    const P=KitchenPlan,menu=$('k-menu'),groc=$('k-groc');
    syncBar($('k-sync'));
    const opts=R.map(r=>`<option value="${esc(r.slug)}">${esc(r.title)}</option>`).join('');
    let open=null;
    const drawMenu=s=>{
      const [y,m,d]=s.week.split('-').map(Number);
      $('k-weekof').textContent='week of '+new Date(y,m-1,d).toLocaleDateString(undefined,{month:'short',day:'numeric'});
      menu.innerHTML=P.DAYS.map(day=>`<div class="day"><b>${day}</b><div class="meals">${s.days[day].map((e,i)=>{
          const r=e.r&&bySlug[e.r];
          return `<span class="meal">${r?`<a href="${link(r)}">${esc(r.title)}</a>`:esc(e.t||e.r)}<button class="x" type="button" data-day="${day}" data-i="${i}" aria-label="Remove">&times;</button></span>`}).join('')}
        ${open===day?`<form class="addmeal" data-day="${day}"><select name="r"><option value="">pick a recipe…</option>${opts}</select><input name="t" placeholder="or type a meal" maxlength="80"><button class="btn" type="submit">Add</button></form>`
          :`<button class="linkbtn add" type="button" data-day="${day}">+ add</button>`}</div></div>`).join('');
      const f=menu.querySelector('.addmeal');if(f)(f.r.focus());
    };
    menu.addEventListener('click',e=>{
      const x=e.target.closest('.x');if(x){P.removeMeal(x.dataset.day,+x.dataset.i);return}
      const a=e.target.closest('.add');if(a){open=a.dataset.day;drawMenu(P.get())}
    });
    menu.addEventListener('submit',e=>{e.preventDefault();const f=e.target,r=f.r.value,t=f.t.value.trim();
      open=null;if(r)P.addMeal(f.dataset.day,{r});else if(t)P.addMeal(f.dataset.day,{t});else drawMenu(P.get())});

    // Grocery list: every recipe on the menu or added by hand, then other items by aisle.
    const drawGroc=s=>{
      const tick=(key,text,extra)=>`<label class="tick"><input type="checkbox" data-k="${esc(key)}"${s.checked.includes(key)?' checked':''}><span>${esc(text)}</span>${extra||''}</label>`;
      const slugs=[...new Set([...P.DAYS.flatMap(d=>s.days[d].filter(e=>e.r).map(e=>e.r)),...s.extra])].filter(x=>bySlug[x]);
      // One line per ingredient: the same thing from two recipes is added together.
      const lines=combine(slugs.map(slug=>({title:bySlug[slug].title,items:(bySlug[slug].ingredients||[]).flatMap(g=>typeof g==='string'?[g]:g.items)})));
      const head=slugs.map(slug=>{const days=P.planned(slug);
        return `${esc(bySlug[slug].title)} · ${days.length?esc(days.join(', ')):`added <button class="linkbtn rm" type="button" data-slug="${esc(slug)}">remove</button>`}`}).join('<br>');
      const recipeBlocks=slugs.length?`<div class="aisle"><small>${head}</small>${lines.map(l=>tick('g:'+l.key,l.text,l.from.length>1?`<em class="from">${esc(l.from.join(' + '))}</em>`:'')).join('')}</div>`:'';
      const byAisle={};s.items.forEach((it,i)=>{(byAisle[it.a||'Other']=byAisle[it.a||'Other']||[]).push([it,i])});
      const itemBlocks=Object.entries(byAisle).map(([a,list])=>`<div class="aisle"><small>${esc(a)}</small>${list.map(([it,i])=>tick('item:'+it.t,it.t,`<button class="x" type="button" data-item="${i}" aria-label="Remove">&times;</button>`)).join('')}</div>`).join('');
      groc.innerHTML=(recipeBlocks+itemBlocks||'<p class="dim mono empty-groc">Add recipes to the week or tap “add ingredients” on a recipe.</p>')+
        `<form class="additem"><input name="t" placeholder="add an item" maxlength="80" aria-label="Add a grocery item"><button class="btn" type="submit">Add</button></form>`;
    };
    groc.addEventListener('change',e=>{const k=e.target.dataset.k;if(k)P.toggleCheck(k)});
    groc.addEventListener('click',e=>{
      const x=e.target.closest('.x[data-item]');if(x){e.preventDefault();P.removeItem(+x.dataset.item);return}
      const rm=e.target.closest('.rm');if(rm)P.toggleExtra(rm.dataset.slug)});
    groc.addEventListener('submit',e=>{e.preventDefault();const t=e.target.t.value.trim();
      if(t&&!P.get().items.some(it=>it.t.toLowerCase()===t.toLowerCase()))P.addItem(t);else e.target.t.value=''});
    $('k-clear').addEventListener('click',()=>P.uncheckAll());

    // Hand everything still unticked to an Apple Shortcut that adds it to Reminders.
    if(/iPhone|iPad|Macintosh/.test(navigator.userAgent)){
      $('k-remind-box').hidden=false;
      $('k-remind').addEventListener('click',()=>{
        const lines=[...new Set([...groc.querySelectorAll('.tick input:not(:checked)')].map(c=>c.nextElementSibling.textContent.trim()).filter(Boolean))];
        const msg=$('k-remind-msg');
        if(!lines.length){msg.textContent='Nothing left to send.';return}
        msg.textContent=`Sending ${lines.length} item${lines.length===1?'':'s'}…`;
        location.href='shortcuts://run-shortcut?name='+encodeURIComponent('Add to Groceries')+'&input=text&text='+encodeURIComponent(lines.join('\n'));
        setTimeout(()=>{msg.textContent=''},4000);
      });
    }

    P.on(s=>{drawMenu(s);drawGroc(s)});
    P.load();
  }

  // ---- recipe.html ----
  function plannerFor(r){
    const P=KitchenPlan,box=$('planbox');
    box.innerHTML=`<div class="planrow"><span class="pl">Add to this week</span><div class="days">${P.DAYS.map(d=>`<button class="chip" type="button" data-day="${d}" aria-pressed="false">${d}</button>`).join('')}</div></div>
      <div class="planrow"><button class="btn" type="button" id="pl-groc"></button><span class="mono dim" id="pl-note"></span></div><div class="mono dim sync" id="pl-sync"></div>`;
    syncBar($('pl-sync'));
    box.addEventListener('click',e=>{const d=e.target.closest('[data-day]');if(d)P.toggleDay(r.slug,d.dataset.day);
      if(e.target.closest('#pl-groc'))P.toggleExtra(r.slug)});
    P.on(s=>{
      const days=P.planned(r.slug),extra=s.extra.includes(r.slug);
      box.querySelectorAll('[data-day]').forEach(b=>{const on=days.includes(b.dataset.day);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
      const g=$('pl-groc');
      g.textContent=extra?'✓ on the grocery list (remove)':'Add ingredients to grocery list';
      g.classList.toggle('pri',!extra&&!days.length);g.hidden=!!days.length&&!extra;
      $('pl-note').innerHTML=days.length?`On ${esc(days.join(', '))}'s menu, so the ingredients are on the <a href="kitchen.html#k-week">grocery list</a>.`:extra?'<a href="kitchen.html#k-week">see the list</a>':'';
    });
    P.load();
  }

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
        <div class="planbox" id="planbox"></div>
        <div class="rbody">
          <section><h2 class="rh">Ingredients</h2>${groups.map(g=>`${g.section?`<h3 class="rsub">${esc(g.section)}</h3>`:''}${g.items.map(i=>`<label class="tick"><input type="checkbox"><span>${esc(i)}</span></label>`).join('')}`).join('')}</section>
          <section><h2 class="rh">Method</h2><ol class="steps">${(r.steps||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ol>
          ${r.notes?`<div class="detail"><p>${esc(r.notes)}</p></div>`:''}
          ${r.source&&r.source.url?`<p class="rsource">Recipe from <a href="${esc(r.source.url)}" rel="noopener">${esc(r.source.label||r.source.url)} &#8599;</a></p>`:''}</section>
        </div>`;
      plannerFor(r);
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
