// A spin-the-wheel picker on a <canvas>. Usage:
//   const w = new SpinWheel(canvas); w.set(['A','B','C']); w.spin().then(i => ...)
(function(){
  const COLORS=['#4df0b4','#4dc3f0','#f0c14d','#f07a9a','#a88bf0','#7fe08a'];
  const TAU=Math.PI*2, POINTER=-Math.PI/2;
  const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand=()=>crypto.getRandomValues(new Uint32Array(1))[0]/2**32;

  class SpinWheel{
    constructor(canvas){
      this.c=canvas;this.x=canvas.getContext('2d');this.items=[];this.rot=0;this.busy=false;
      this.resize();
      new ResizeObserver(()=>this.resize()).observe(canvas);
    }
    resize(){
      const s=this.c.clientWidth||this.c.width, d=window.devicePixelRatio||1;
      if(this.c.width!==Math.round(s*d)){this.c.width=this.c.height=Math.round(s*d)}
      this.draw();
    }
    set(items){this.items=items.slice();this.draw()}
    // Which slice sits under the pointer for a given rotation.
    indexAt(rot){
      const n=this.items.length, seg=TAU/n;
      const local=(((POINTER-rot)%TAU)+TAU)%TAU;
      return Math.floor(local/seg)%n;
    }
    draw(){
      const {x,c}=this, W=c.width, r=W/2, n=this.items.length;
      x.clearRect(0,0,W,W);
      x.save();x.translate(r,r);
      if(!n){
        x.beginPath();x.arc(0,0,r-4,0,TAU);x.fillStyle='#10171b';x.fill();
        x.strokeStyle='#2a3a42';x.lineWidth=2;x.stroke();
        x.fillStyle='#4d5d64';x.font=`${W/26}px "JetBrains Mono",monospace`;x.textAlign='center';x.textBaseline='middle';
        x.fillText('add books to the pile',0,0);x.restore();return;
      }
      const seg=TAU/n;
      x.rotate(this.rot);
      for(let i=0;i<n;i++){
        const a0=i*seg,a1=a0+seg;
        x.beginPath();x.moveTo(0,0);x.arc(0,0,r-4,a0,a1);x.closePath();
        // avoid two neighbours sharing a colour when n % colours === 1
        let ci=i%COLORS.length; if(i===n-1&&n>1&&ci===0)ci=Math.min(2,COLORS.length-1);
        x.fillStyle=COLORS[ci];x.globalAlpha=.9;x.fill();x.globalAlpha=1;
        x.strokeStyle='#080b0d';x.lineWidth=Math.max(2,W/220);x.stroke();
        // label along the slice
        x.save();x.rotate(a0+seg/2);
        const fs=Math.max(10,Math.min(W/22,seg*r*.42));
        x.font=`600 ${fs}px Inter,system-ui,sans-serif`;x.fillStyle='#04120c';x.textAlign='right';x.textBaseline='middle';
        let t=String(this.items[i]);const max=r*.72;
        if(x.measureText(t).width>max){while(t.length>1&&x.measureText(t+'…').width>max)t=t.slice(0,-1);t+='…'}
        x.fillText(t,r-18,0);x.restore();
      }
      x.restore();
      // hub
      x.beginPath();x.arc(r,r,W/14,0,TAU);x.fillStyle='#080b0d';x.fill();
      x.strokeStyle='#4df0b4';x.lineWidth=Math.max(2,W/150);x.stroke();
    }
    // Spins to a random slice; resolves with its index.
    spin(){
      const n=this.items.length;
      if(!n||this.busy)return Promise.resolve(-1);
      this.busy=true;
      const seg=TAU/n, pick=Math.floor(rand()*n);
      const centre=(pick+.5)*seg+(rand()-.5)*seg*.7;
      const target=POINTER-centre;
      const turns=reduced()?1:5+Math.floor(rand()*3);
      const delta=((((target-this.rot)%TAU)+TAU)%TAU)+turns*TAU;
      const start=this.rot, dur=reduced()?600:4800+rand()*1200, t0=performance.now();
      const ease=t=>1-Math.pow(1-t,4);
      return new Promise(res=>{
        const step=now=>{
          const t=Math.min(1,(now-t0)/dur);
          this.rot=start+delta*ease(t);this.draw();
          if(t<1)requestAnimationFrame(step);
          else{this.rot%=TAU;this.busy=false;res(this.indexAt(this.rot))}
        };
        requestAnimationFrame(step);
      });
    }
  }
  window.SpinWheel=SpinWheel;
})();
