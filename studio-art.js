// The examples have no connection to the classroom or to a camera roll.
(() => {
  'use strict';
  const cache = new Map();
  const file = key => 'media/studio/' + key + '.webp';
  function photo(key) {
    if (!cache.has(key)) {
      const image = new Image();
      image.src = file(key);
      cache.set(key, image.decode().then(()=>image).catch(err=>{cache.delete(key);throw err;}));
    }
    return cache.get(key);
  }
  const el = (parent,selector)=>parent.querySelector(selector);
  const canvas = (w,h)=>{
    const node=document.createElement('canvas');
    node.width=w; node.height=h;
    return node;
  };
  function cover(ctx,img,x,y,w,h,anchorX=.5,anchorY=.5) {
    const iw=img.naturalWidth || img.width, ih=img.naturalHeight || img.height;
    const ratio = Math.max(w/iw,h/ih);
    ctx.drawImage(img, (iw-w/ratio)*anchorX,(ih-h/ratio)*anchorY,w/ratio,h/ratio,x,y,w,h);
  }
  function write(ctx, text, x, y, size, opts={}) {
    ctx.fillStyle = opts.color || '#2b261e';
    ctx.font = `${opts.weight||500} ${size}px ${opts.font||'"PingFang SC","Microsoft YaHei",sans-serif'}`;
    ctx.textAlign = opts.align || 'left';
    ctx.textBaseline = 'middle';
    if (opts.max) ctx.fillText(text,x,y,opts.max);
    else ctx.fillText(text,x,y);
  }
  function rule(ctx, x, y, w, color) {
    ctx.fillStyle=color;ctx.fillRect(x,y,w,1.5);
  }
  const serif='Georgia,"Songti SC",STSong,"SimSun",serif';
  const mono='"Menlo",monospace';
  const pad=x=>String(x).padStart(2,'0');
  function exportPicture(canvas,name,button) {
    // Expose the actual PNG for native long-press saving in in-app browsers.
    const url=canvas.toDataURL('image/png');
    const popup=document.createElement('dialog');
    popup.className='lab-proof';
    popup.innerHTML=`<div><img alt="成片预览"><p>手机可长按图片保存</p>
       <footer><button type="button">返回</button><a download="">下载原图</a></footer></div>`;
    el(popup,'img').src=url;
    el(popup,'a').href=url;
    el(popup,'a').download=name+'.png';
    el(popup,'button').onclick=()=>popup.close();
    popup.onclick=e=>{if(e.target===popup)popup.close()};
    popup.onclose=()=>{popup.remove();button?.focus({preventScroll:true})};
    document.body.append(popup);
    popup.showModal();
  }
  let audio, withSound=false;
  function enableSound(on){
    withSound=on;
    const A=window.AudioContext || window.webkitAudioContext;
    if(!A)return;
    try{
      if(on){audio ||= new A();audio.resume().catch(()=>{});}
      else audio?.suspend().catch(()=>{});
    }catch{}
  }
  function sound(type) {
    if (!withSound || !audio) return;
    const now=audio.currentTime;
    if(type==='click'||type==='shutter'){
      const seconds=type==='click'?.035:.13;
      const n=Math.floor(audio.sampleRate*seconds);
      const b=audio.createBuffer(1,n,audio.sampleRate), wave=b.getChannelData(0);
      for(let i=0;i<n;i++){
        const t=i/n;
        const envelope=Math.exp(-t*18)+(type==='shutter'&&t>.43?.67*Math.exp(-30*(t-.43)):0);
        wave[i]=(Math.random()-.5)*envelope*.63;
      }
      const src=audio.createBufferSource(),f=audio.createBiquadFilter();
      f.type='bandpass';f.frequency.value=type==='shutter'?1800:3500;
      src.buffer=b;src.connect(f).connect(audio.destination);src.start();
    }else{
      const notes=Array.isArray(type)?type: [659.25,830.61,987.77,1318.51];
      notes.forEach((freq,i)=>{
        const osc=audio.createOscillator(), v=audio.createGain(), t=now+i*.128;
        osc.frequency.value=freq;v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.052,t+.011);
        v.gain.exponentialRampToValueAtTime(.0001,t+.9);
        osc.connect(v).connect(audio.destination);osc.start(t);osc.stop(t+.92);
      });
    }
  }
  // Scope transient handlers and animation loops to a single visit.
  function session(screen) {
    const ctrl=new AbortController(), {signal}=ctrl;
    const on=(target,type,fn,opts)=>target.addEventListener(type,fn,{...opts,signal});
    const reset=html=>{
      screen.innerHTML=html;
      screen.scrollTop=0;
      const focus=el(screen,'h2');
      if(focus){focus.tabIndex=-1;focus.focus({preventScroll:true});}
    };
    const q=sel=>el(screen,sel);
    const failed=()=>{if(!signal.aborted)reset('<p class="lab-fallback">照片暂时无法载入，请检查网络，返回后再打开。</p>');};
    return {signal,on,reset,q,failed,close:()=>ctrl.abort()};
  }
  // Invitations are self-contained. No classroom ID, auth data or analytics.
  function random(seed){
    let n=(seed>>>0)||1;
    return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)/4294967296;};
  }
  function shuffle(list,r=Math.random) {
    const deck=list.slice();
    for(let i=deck.length-1;i>0;i--){
      const j=Math.floor(r()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  function invite(key,hash,title,tip,alternative,action){
    const address=new URL('examples.html?demo='+key,location.href);
    address.hash=hash;
    const popup=document.createElement('dialog');
    popup.className='lab-proof lab-invite';
    popup.innerHTML=`<h3></h3><canvas width="480" height="480" aria-label="邀请二维码"></canvas>
      <p></p><input aria-label="邀请链接" hidden readonly>
      <button class="invite-copy">复制邀请链接</button>
      <footer><button class="invite-close">返回</button>${action?'<button class="invite-together"></button>':''}</footer>`;
    const find=sel=>el(popup,sel);
    find('h3').textContent=title;find('p').textContent=tip;
    const copy=find('.invite-copy'),qr=find('canvas');
    if(address.protocol==='file:'){
      qr.hidden=copy.hidden=true;
      find('p').textContent='跨设备扫码请使用线上版。';
    }else{
      try{window.SimpleQR.renderToCanvas(qr,address.href,{bg:'#fff',fg:'#191714',quietZone:4});}
      catch{qr.hidden=true;}
      copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(address.href);copy.textContent='已复制邀请链接';}
        catch{
          const input=find('input');
          input.value=address.href;input.hidden=false;input.select();copy.textContent='请复制上方链接';
        }
      };
    }
    find('.invite-close').onclick=()=>popup.close();
    if(action){
      const btn=find('.invite-together');btn.textContent=alternative;
      btn.onclick=()=>{popup.close();action()};
    }
    popup.onclose=()=>popup.remove();
    document.body.append(popup);popup.showModal();
  }
  window.StudioLab={random,shuffle,invite,photo,file,canvas,cover,write,rule,serif,mono,pad,exportPicture,sound,enableSound,session,activities:{}};
})();
