(() => {
  'use strict';
  const {activities,photo,file,canvas,cover,write,rule,pad,mono,serif,exportPicture,sound}=window.StudioLab;
  const notes=[
    ['星',523.25,'M20 2 25 14 38 15 28 24 31 37 20 30 9 37 12 24 2 15 15 14Z'],
    ['月',659.26,'M26 4A17 17 0 1 0 36 26A15 15 0 0 1 26 4Z'],
    ['日',783.99,'M20 11a9 9 0 1 0 .01 0M20 2v5M20 33v5M2 20h5M33 20h5M7 7l4 4M29 29l4 4M7 33l4-4M29 11l4-4'],
    ['雪',1046.5,'M20 2v36M16 6l4 4 4-4M16 34l4-4 4 4M4 11l32 18M4 29l32-18M6 17l6-1-2-6M30 30l-2-6 6-1M30 10l-2 6 6 1M6 23l6 1-2 6']
  ];
  const glyph=i=>`<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${notes[i][2]}"/></svg>`;
  const tunes=[[0,1,2,3,2,0],[2,1,0,1,3,2],[0,2,3,1,2,0],[3,2,0,1,2,3]];
  const stationery=[['alley','雪夜'],['letter','灯下'],['harbour','江畔']];
  const templates=[
    ['家人','家里人','翻了翻相册，才发现你总是拿相机的那个人。今年换我来拍，给你留一张笑得最开心的。'],
    ['朋友','老朋友','我们总说改天见。翻到上次的合影才发现，那个改天，已经等了好久。这回一起定个日子吧。'],
    ['自己','一年后的我','这张照片里的你，刚刚学会了一件从前觉得自己做不到的事。下次犹豫时，记得回来看看。']
  ];
  const initial=['来拆礼物的你','你替很多人拍过照吧。今晚，轮到你站进画面了。\n下一次合影，把相机交出去。别让这一年的相册里，少了最辛苦的那个人。','拾光照相馆',0];
  // Personal messages stay in the URL fragment. Never treat them as markup.
  function incoming(){
    if(!location.hash.startsWith('#winter=')||location.hash.length>2800)return;
    try{
      const value=JSON.parse(decodeURIComponent(location.hash.slice(8)));
      if(Array.isArray(value)&&(value.length===4||((value.length===5||(
          value.length===7&&Array.isArray(value[5])&&value[5].length===6&&value[5].every(n=>Number.isInteger(n)&&n>=0&&n<4)&&
          Number.isInteger(value[6])&&value[6]>0&&value[6]<100000000))&&Number.isInteger(value[4])&&value[4]>=0&&value[4]<tunes.length))&&[0,1,2].includes(value[3])&&
        [12,88,12].every((max,i)=>typeof value[i]==='string'&&value[i].length<=max&&value[i].trim()))return value;
    }catch{}
  }
  function compose([to,line,from,theme],image,index){
    const sheet=canvas(1200,1660),ctx=sheet.getContext('2d'),ink='#6d2621';
    ctx.fillStyle='#fff4df';ctx.fillRect(0,0,1200,1660);
    ctx.strokeStyle='#bc9861';ctx.lineWidth=2;ctx.strokeRect(32,32,1136,1596);
    cover(ctx,image,62,62,1076,715);
    write(ctx,'24     DEC      /      拾光照相馆',72,844,29,{font:mono,color:ink});
    write(ctx,'来信，十二月',1127,844,34,{font:serif,align:'right',color:ink});
    rule(ctx,72,901,1056,'#b99969');
    write(ctx,'致　'+to,74,985,50,{font:serif,weight:700,color:ink,max:1035});
    const lines=[];
    for(const para of line.split('\n')){
      let row='';
      ctx.font='500 42px '+serif;
      for(const char of para){
        if(ctx.measureText(row+char).width>982&&!/[。，、！？：”]/.test(char)){lines.push(row);row='';}
        row+=char;
      }
      lines.push(row);
    }
    const step=Math.min(74,338/lines.length);
    lines.forEach((row,i)=>write(ctx,row,75,1086+step*i,Math.min(42,step*.82),{font:serif,max:1040}));
    write(ctx,from,1122,1529,42,{font:serif,color:ink,weight:700,align:'right',max:530});
    write(ctx,'NO. 12–24  /  '+pad(index+1),76,1533,25,{color:ink,font:mono});
    // An ink postmark, deliberately kept outside the writer’s text area.
    ctx.save();ctx.translate(404,1524);ctx.rotate(-.19);ctx.globalAlpha=.74;
    ctx.strokeStyle=ink;ctx.lineWidth=2.25;
    for(const r of [68,60]){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()}
    for(let i=-1;i<=1;i++){
      ctx.beginPath();ctx.moveTo(52,i*15);ctx.bezierCurveTo(90,i*15-23,106,i*15+24,154,i*15);ctx.stroke();
    }
    write(ctx,'冬 夜',0,-25,22,{align:'center',font:serif,color:ink,weight:700});
    write(ctx,'12·24',0,12,29,{align:'center',font:mono,color:ink});
    rule(ctx,-33,34,66,ink);ctx.restore();
    return sheet;
  }
  // Store and street derive identical puzzles from a short public ticket. The
  // postal ticket deliberately omits the recipient, sender and letter text.
  const items=['窗户','八音盒','底片'];
  const landscapes=['灯笼老街','照相馆','江边'];
  const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
  function edition(seed){
    const {shuffle,random}=window.StudioLab;
    const r=random(seed),positions=[0,1,2,3,4,5,6,7,8];
    const stamps=shuffle([1,2,3,4,5,6,7,8,9],r).slice(0,3);
    const seal=Math.floor(r()*4);
    // Each route is a walk of five distinct, neighbouring panes of glass.
    const paths=shuffle([[0,1,4,7,8],[2,5,4,3,6],[7,6,3,4,1],[2,1,0,3,4],
      [3,6,7,4,5],[6,7,8,5,2],[5,4,1,0,3],[8,7,4,1,2]],r).slice(0,4);
    const orders=shuffle([[2,0,1],[0,2,1],[1,0,2],[1,2,0],[2,1,0],[0,1,2]],r).slice(0,3);
    const tiles=positions.slice(0,6);
    let pieces;
    do{pieces=shuffle(tiles,r)}while(pieces.some((v,i)=>v===i));
    return {stamps,seal,paths,orders,pieces};
  }
  const endings=[
    ['一直说改天的你','那年在巷口，我们说下次见面还来这儿。灯笼又挂起来了。\n今年把「改天」换成一个日期，好吗？','那个还记得约定的人',0],
    initial,
    ['走得很快的你','你说等忙完再去江边看一场烟花。今晚风很轻，我替你占了个位置。\n先把手机放进口袋，抬头。','等你一起看烟火的人',2]
  ];
  activities.space=({q,reset,signal,on,failed})=>{
    const received=incoming(),helper=location.hash.match(/^#post=(\d{1,8})-([0-3]{6})$/);
    const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
    const roll=()=>1+Math.floor(Math.random()*99999998);
    let pick=received?.[4]??Math.floor(Math.random()*tunes.length);
    let seed=helper?+helper[1]:received?.[6]||roll(),caseFile=edition(seed);
    let tune=helper?[...helper[2]].map(Number):received?.[5]||tunes[pick];
    let theme=received?.[3]??seed%3;
    const times=new Set();
    let view=0,draft,kind=0,messageTune=null;
    let solved,opened,heard,fogGone,path,swapCount,wheels,entry,prelude,visits;
    function fresh(){
      solved=[false,false,false];opened=false;heard=0;fogGone=false;path=[];swapCount=0;
      wheels=[0,0,0];entry=[];prelude=false;visits=[0,0,0,0];
    }
    fresh();
    const ticket=()=>String(seed).padStart(4,'0').slice(-4);
    const fmt=n=>notes[n][0];
    const spell=ns=>ns.map(fmt).join(' · ');
    const correct=()=>caseFile.orders[theme].map(i=>caseFile.stamps[i]);
    const done=()=>solved.every(Boolean);
    const count=()=>solved.filter(Boolean).length;
    const musicKeys=()=>`<div class="winter-box"><img src="${file('chimes')}" alt="八音盒">
        <div class="winter-keys">${notes.map(([s],i)=>`<button data-note="${i}" aria-label="${s}">${glyph(i)}<span>${s}</span></button>`).join('')}</div></div>`;
    function clear(){times.forEach(id=>clearTimeout(id));times.clear()}
    signal.addEventListener('abort',clear,{once:true});
    function later(fn,ms){const id=setTimeout(()=>{times.delete(id);if(!signal.aborted)fn()},ms);times.add(id)}
    function render(html){
      clear();view++;
      reset(`<section class="winter">${html}</section>`);
    }
    const layout=(stage,number,heading,instruction,actions)=>`
      <div class="winter-layout">
        <div class="winter-scene">${stage}</div>
        <div class="winter-story">
          <div class="winter-kicker">冬夜　${ticket()}　 /　${number}</div>
          <h2>${heading}</h2><p>${instruction}</p>
          ${actions}
        </div>
      </div>`;
    const back='<button class="winter-back">←　回到照相馆</button>';
    const stamps=()=>`<div class="post-stamps">${items.map((name,i)=>`<button data-clue="${i}" class="${solved[i]?'inked':''}">${name}<b>${solved[i]?caseFile.stamps[i]:'?'}</b></button>`).join('')}</div>`;
    const controls=(label='单人翻手册')=>`<div class="winter-actions">${back}<button data-book>${label}</button></div>`;
    function navigate(index,here){
      q('.winter-back').onclick=lodge;
      q('[data-book]').onclick=()=>manual(index,here);
    }
    function connect(){
      window.StudioLab.invite('space','post='+seed+'-'+tune.join(''),'请同伴扫码当邮差',
        '你留在店内操作。同伴在手机上查手册，用说话传递线索。两边编号都是 '+ticket()+'，进度以店内为准。','我自己翻手册',()=>manual(0,lodge));
    }
    function lodge(){
      const state=done()?'印章集齐了':'来信，十二月';
      const intro=done()?'把底片拍到的地方告诉邮差。请他查出开锁顺序。':
        (received?'有人把一封信锁在了盒里。':'打烊前，收到一只没有署名的礼盒。')+'点场景里的三样东西，各找一枚数字印章。';
      render(layout(`<div class="winter-room"><img src="${file('letter')}" alt="窗户、八音盒、照相机和礼物">
        ${['窗户','八音盒','礼盒','相机'].map((label,n)=>{
          const found=n===2?done():solved[n===3?2:n];
          return `<button data-room="${n}" aria-label="${label}" class="${n===2?(done()?'beacon':''):found?'past':'beacon'}"><i></i><b>${label}</b></button>`;
        }).join('')}</div>`,'店内 · '+count()+' / 3',state,intro,`
        ${stamps()}
        <button class="winter-next" data-start>${done()?'试开密码锁':count()?'找下一枚印章':'单人探店　→'}</button>
        <button class="winter-link" data-invite-post>双人合作 · 请同伴扫码</button>
        <div class="winter-actions"><button data-book>翻邮差手册</button><button data-direct>${received?'直接读信':'直接写信送人'}</button></div>
        <div class="winter-feedback" role="status"></div>`));
      function enter(i){if(solved[i])return award(i);[frost,music,negative][i]()}
      q('.winter-room').onclick=e=>{
        const b=e.target.closest('button');if(!b)return;
        const n=+b.dataset.room;
        if(n!==2)enter(n===3?2:n);
        else if(done())lock();
        else q('.winter-feedback').textContent=`盒子还锁着，要再找 ${3-count()} 枚印章。`;
      };
      q('.post-stamps').onclick=e=>{const b=e.target.closest('button');if(b)enter(+b.dataset.clue)};
      q('[data-start]').onclick=()=>done()?lock():enter(solved.indexOf(false));
      q('[data-invite-post]').onclick=connect;
      q('[data-book]').onclick=()=>manual(0,lodge);
      q('[data-direct]').onclick=received?read:desk;
      photo('mist').catch(()=>{});
    }
    function award(i){
      if(!solved[i])sound('win');
      solved[i]=true;
      const messages=['窗格一亮，玻璃里浮出一枚邮戳。','最后一个音落下，机芯吐出一枚铜章。',`照片背面盖着邮戳。记住，你拍到的是「${landscapes[theme]}」。`];
      render(layout(`<div class="post-finish"><img src="${file(['alley','chimes',stationery[theme][0]][i])}" alt=""><strong>${caseFile.stamps[i]}</strong></div>`,
        '集章 · '+count()+' / 3',items[i]+'印章',messages[i],`${stamps()}
        <button class="winter-next">${done()?'去开密码锁':'继续找线索'}　→</button>${back}`));
      q('.post-stamps').onclick=e=>{
        const b=e.target.closest('button');if(!b)return;
        const n=+b.dataset.clue;if(solved[n])award(n);else [frost,music,negative][n]();
      };
      q('.winter-next').onclick=done()?lock:lodge;q('.winter-back').onclick=lodge;
    }
    function routeMap(path){
      const xy=n=>[50+n%3*100,50+Math.floor(n/3)*100];
      return `<div class="post-grid post-map" aria-label="按编号顺序走">
       <svg viewBox="0 0 300 300"><polyline points="${path.map(n=>xy(n).join(',')).join(' ')}"/></svg>
       ${Array.from({length:9},(_,n)=>`<span data-pane="${n}" class="${path.includes(n)?'passed':''}">${path.includes(n)?path.indexOf(n)+1:'·'}</span>`).join('')}</div>`;
    }
    function manual(page=0,backTo){
      const nav=`<div class="post-tabs">${['窗格图','下半曲','开锁顺序'].map((v,i)=>`<button data-manual="${i}" aria-pressed="${i===page}">${v}</button>`).join('')}</div>`;
      const close=backTo?'<button class="winter-next" data-return-room>翻回店内　→</button>':'<p class="post-foot">你是邮差。请和店内的人确认编号相同，再用语音或当面传话。</p>';
      const drawings=page===0?`<div class="post-atlas"><img src="${file('alley')}" alt="">${routeMap(caseFile.paths[0])}</div>`:
        page===1?musicKeys():`<div class="post-scenes">${stationery.map(([key],i)=>`<button data-place="${i}"><img src="${file(key)}" alt="">${landscapes[i]}</button>`).join('')}</div>`;
      const action=[
       `<div class="post-seals">${notes.map(([s],i)=>`<button data-seal="${i}" aria-pressed="${i===0}">${glyph(i)}${s}</button>`).join('')}</div><div class="post-hint" role="status"></div>`,
       `<div class="winter-score post-listen"></div><div class="post-hint" role="status"></div><button class="post-mini" data-erase>重新输入</button>`,
       '<div class="post-order" role="status">选一张与店内吻合的底片。</div>'][page];
      render(layout(drawings,'窗外 · 邮差手册',['指一条路','接上暗号','寄出的先后'][page],
        ['问店里的人，窗上是什么图案？选对应的图案，按 1 到 5 报出格子的位置。','请店内报出开头三个音。在这里弹一次，找出后三个音，再告诉对方。','问店内的人冲洗出了哪个地方。找到匹配的照片，告诉对方是哪一枚印章排在最前和最后。'][page],
        nav+action+close));
      if(backTo)q('[data-return-room]').onclick=backTo;
      q('.post-tabs').onclick=e=>{const b=e.target.closest('button');if(b)manual(+b.dataset.manual,backTo)};
      if(page===0){
        function show(n){
          const path=caseFile.paths[n];
          q('.post-map').outerHTML=routeMap(path);
          [...q('.post-seals').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===n));
          q('.post-hint').textContent=path.map(v=>['左上','上中','右上','左中','正中','右中','左下','下中','右下'][v]).join(' → ');
        }
        q('.post-seals').onclick=e=>{const b=e.target.closest('button');if(b)show(+b.dataset.seal)};
        show(0);
      }else if(page===1){
        const paint=()=>{
          const ok=equal(entry,tune.slice(0,3));
          q('.post-listen').innerHTML=marks(ok?tune:entry,6);
          q('.post-hint').textContent=ok?'接唱 '+spell(tune.slice(3))+'，把这三个音传回店内。':entry.length===3?'前奏不对，再问一次。按键可重新输入。':'按序弹出收到的三个音。';
          return ok;
        };
        keyHandlers(n=>{
          if(entry.length===3)entry=[];
          entry.push(n);ping(n);
          if(paint())tune.slice(3).forEach((v,i)=>later(()=>ping(v),520*(i+1)));
        });
        q('[data-erase]').onclick=()=>{clear();entry=[];paint()};paint();
      }else{
        q('.post-scenes').onclick=e=>{
          const b=e.target.closest('button');if(!b)return;
          [...q('.post-scenes').children].forEach(btn=>btn.setAttribute('aria-pressed',b===btn));
          const [first,,last]=caseFile.orders[+b.dataset.place];
          q('.post-order').textContent=`${items[first]}最早寄出，${items[last]}最后寄出。请从早到晚开锁。`;
        };
      }
    }
    async function frost(){
      const solution=caseFile.paths[caseFile.seal],icon=fmt(caseFile.seal);
      render(layout(`<div class="winter-window">
         <img src="${file('alley')}" alt="雪夜街道">
         <div class="post-grid post-route" hidden>${Array.from({length:9},(_,n)=>`<button data-pane="${n}" aria-label="第 ${1+Math.floor(n/3)} 行第 ${n%3+1} 列"></button>`).join('')}</div>
         <canvas class="winter-glass" width="900" height="600" aria-label="擦开窗户"></canvas></div>`,
        '窗户','窗上的暗号','横着擦开玻璃中间的雾，看看邮差留下的图案。',`
         <div class="winter-rub"><i></i></div><div class="winter-found" role="status"></div>
         <button class="winter-next" disabled>帮我擦开窗雾</button>
         ${controls()}`));
      navigate(0,frost);
      const layer=q('.winter-glass'),grid=q('.post-route'),go=q('.winter-next'),feedback=q('.winter-found');
      const ctx=layer.getContext('2d');
      function draw(){
        [...grid.children].forEach((b,n)=>{
          const pos=path.indexOf(n);
          b.textContent=pos<0?'':String(pos+1);
          b.classList.toggle('passed',pos>=0);
        });
        feedback.textContent='已经连起 '+path.length+' 格，共 5 格。';
        go.disabled=!path.length;
      }
      function connectPane(n){
        if(path.includes(n)){
          path=path.slice(0,path.indexOf(n)+1);draw();return;
        }
        if(path.length===5)path=[];
        path.push(n);draw();sound([440+path.length*90]);
        if(path.length===5){
          if(equal(path,solution)){
            solved[0]=true;sound('win');grid.inert=true;go.disabled=true;
            later(()=>award(0),400);
          }else{
            visits[0]++;feedback.textContent='路线不通。重新点起点试试，留意手册里的图案。';
            if(visits[0]>=2)feedback.textContent='第一步在'+['左上','上中','右上','左中','正中','右中','左下','下中','右下'][solution[0]]+'，再按手册走。';
          }
        }
      }
      function show(){
        fogGone=true;layer.classList.add('clear');grid.hidden=false;
        q('.winter-rub').hidden=true;
        q('.winter-story h2').innerHTML=`窗上是「${icon}」${glyph(caseFile.seal)}`;
        q('.winter-story p').textContent='把图案告诉邮差，或翻手册查路线。按顺序点亮五格。';
        go.textContent='清除路线';go.onclick=()=>{path=[];draw()};
        grid.onclick=e=>{const b=e.target.closest('button');if(b)connectPane(+b.dataset.pane)};
        draw();
      }
      if(fogGone){show();return;}
      const img=await photo('mist').catch(()=>null);
      if(!layer.isConnected)return;if(!img){failed();return;}
      cover(ctx,img,0,0,900,600);go.disabled=false;go.onclick=show;
      ctx.globalCompositeOperation='destination-out';
      let last;
      const cols=Array(80).fill(false);
      function wipe(e){
        if(fogGone)return;
        const r=layer.getBoundingClientRect();
        const p=[900*(e.clientX-r.left)/r.width,600*(e.clientY-r.top)/r.height];
        const [lx,ly]=last||p;
        const count=Math.max(1,Math.ceil(Math.hypot(p[0]-lx,p[1]-ly)/20));
        for(let n=1;n<=count;n++){
          const x=lx+(p[0]-lx)*n/count,y=ly+(p[1]-ly)*n/count;
          const g=ctx.createRadialGradient(x,y,49,x,y,88);g.addColorStop(0,'black');g.addColorStop(1,'#0000');
          ctx.fillStyle=g;ctx.fillRect(x-88,y-88,176,176);
          cols.forEach((v,j)=>{if(!v&&Math.hypot(55+j*10-x,300-y)<92)cols[j]=true});
        }
        last=p;
        const amount=cols.filter(Boolean).length;
        q('.winter-rub i').style.width=Math.min(100,amount/60*100)+'%';
        if(amount>=60){sound('click');show()}
      }
      layer.onpointerdown=e=>{layer.setPointerCapture(e.pointerId);wipe(e)};
      layer.onpointermove=e=>{if(last)wipe(e)};
      layer.onlostpointercapture=()=>{last=null};
    }
    const marks=(ns,size)=>Array.from({length:size},(_,i)=>ns[i]===undefined?'<span>?</span>':
      `<span data-n="${ns[i]}" aria-label="${fmt(ns[i])}">${glyph(ns[i])}</span>`).join('');
    function keyHandlers(hit){
      [...q('.winter-keys').children].forEach((b,i)=>b.onclick=()=>hit(i));
    }
    function ping(i){
      sound([notes[i][1]]);
      const b=q(`[data-note="${i}"]`);
      b.classList.add('lit');later(()=>b.classList.remove('lit'),270);
    }
    on(document,'keydown',e=>{
      if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.target.matches('input,textarea'))return;
      if(/^[1-4]$/.test(e.key))q(`[data-note="${+e.key-1}"]`)?.click();
    });
    function music(){
      render(layout(musicKeys(),'八音盒','一人半首歌','播放前奏，报给邮差。把他的回音接在后面，在琴键上弹完整的六个音。',`
        <div class="winter-score"></div><div class="winter-playing" role="status"></div>
        <button class="winter-next">播放前奏</button>
        <div class="winter-actions"><button data-restart-tune>从头弹</button><button data-help>提示</button></div>${controls()}`));
      navigate(1,music);
      const score=q('.winter-score'),note=q('.winter-playing'),go=q('.winter-next');
      let playing=false;
      function paint(){
        score.innerHTML=marks(tune.slice(0,Math.max(heard,prelude?3:0)),6);
        [...score.children].forEach((b,i)=>b.classList.toggle('heard',i<heard));
        note.textContent=prelude?'前奏 '+spell(tune.slice(0,3))+'　·　已弹 '+heard+' / 6':'开声音或看亮起的键都行。';
        go.textContent=prelude?'再听一次前奏':'播放前奏';
      }
      function play(ns){
        playing=true;go.disabled=true;q('[data-help]').disabled=true;
        ns.forEach((n,i)=>later(()=>{
          ping(n);score.innerHTML=marks(ns.slice(0,i+1),6);
          score.children[i].classList.add('playing');
        },i*550));
        later(()=>{prelude=true;playing=false;go.disabled=false;q('[data-help]').disabled=false;paint()},ns.length*550+220);
      }
      keyHandlers(n=>{
        if(playing||heard===6)return;
        ping(n);
        if(!prelude){note.textContent='先听听八音盒自己记得的前三个音。';return}
        if(n!==tune[heard]){
          visits[1]++;
          note.textContent=visits[1]>1?'保留进度，下一拍是「'+fmt(tune[heard])+'」。':'这个音不对，已经弹对的音都还在。';return;
        }
        heard++;paint();
        if(heard===6){solved[1]=true;sound('win');note.textContent='两段旋律接上了！';later(()=>award(1),520)}
      });
      q('[data-help]').onclick=()=>{
        visits[1]++;
        if(visits[1]===1)note.textContent='翻到手册的「下半曲」，输入前奏。再把六个音连起来。';
        else{prelude=true;note.textContent='完整旋律　'+spell(tune);score.innerHTML=marks(tune,6);}
      };
      q('[data-restart-tune]').onclick=()=>{if(heard!==6){heard=0;music()}};
      go.onclick=()=>play(tune.slice(0,3));paint();
    }
    function negative(){
      const img=file(stationery[theme][0]),arr=caseFile.pieces;
      render(layout(`<div class="post-photo" style="--negative:url('${img}')">
        <div class="post-pieces">${arr.map((_,i)=>`<button aria-label="底片第 ${i+1} 块"></button>`).join('')}</div>
        <img hidden alt="完整的照片" src="${img}"></div>`,'相机','失散的底片',
        '点选两块底片互换位置，拼好照片。记住照片里的地点，开锁时用得上。',`
        <div class="winter-playing" role="status"></div>
        <button class="winter-next">看 3 秒原图</button>
        <button class="post-mini" data-tile-help>帮我拼一块</button>${controls('查开锁顺序')}`));
      navigate(2,negative);
      const holder=q('.post-pieces'),pieces=[...holder.children],eye=q('.winter-next'),assist=q('[data-tile-help]');
      let selected=-1;
      function renderPieces(){
        let right=0;
        pieces.forEach((b,i)=>{
          const tile=arr[i];
          b.style.backgroundPosition=(tile%3*50)+'% '+(Math.floor(tile/3)*100)+'%';
          b.setAttribute('aria-pressed',selected===i);b.classList.toggle('placed',i===tile);
          if(i===tile)right++;
        });
        q('.winter-playing').textContent=`已归位 ${right} / 6　·　交换 ${swapCount} 次`;
        if(right===6){
          solved[2]=true;holder.inert=true;assist.disabled=eye.disabled=true;
          sound('win');later(()=>award(2),750);
        }
      }
      function swap(i,j){
        [arr[i],arr[j]]=[arr[j],arr[i]];selected=-1;swapCount++;sound('click');
        if(!reduced)for(const k of [i,j])pieces[k].animate([{opacity:.36},{opacity:1}],270);
        renderPieces();
      }
      pieces.forEach((b,n)=>b.onclick=()=>{
        if(selected===n||selected<0){selected=selected===n?-1:n;renderPieces();}
        else swap(selected,n);
      });
      assist.onclick=()=>{
        const pos=arr.findIndex((v,i)=>v!==i);
        if(pos>=0)swap(pos,arr.indexOf(pos));
      };
      eye.onclick=()=>{
        const full=q('.post-photo img');full.hidden=false;holder.hidden=true;assist.disabled=eye.disabled=true;
        later(()=>{full.hidden=true;holder.hidden=false;assist.disabled=eye.disabled=false},3000);
      };
      renderPieces();
    }
    function lock(){
      if(opened){parcel();return;}
      const combo=correct();
      render(layout(`<div class="post-lock">
       <img src="${file('lid')}" alt="系着金色缎带的礼盒">
       <div class="post-wheels">${wheels.map((_,i)=>`<div>
        <button aria-label="第 ${i+1} 位加一" data-up>＋</button>
        <button class="post-value" aria-label="转动第 ${i+1} 位"></button>
        <button aria-label="第 ${i+1} 位减一" data-down>−</button></div>`).join('')}</div></div>`,
       '最后一道锁','哪枚先寄出？',`底片拍到的是「${landscapes[theme]}」。向邮差问出先后顺序，再按从早到晚拨入三枚印章的数字。`,`
       ${stamps()}<div class="winter-playing" role="status">点加减号或上下滑动数字</div>
       <button class="winter-next">试着开锁</button>${controls('翻手册查顺序')}`));
      navigate(2,lock);
      [...q('.post-stamps').children].forEach(b=>b.disabled=true);
      const feedback=q('.winter-playing'),drums=[...q('.post-wheels').children];
      function update(i,delta){
        wheels[i]=(wheels[i]+delta+10)%10;
        const b=drums[i].querySelector('.post-value');
        b.textContent=wheels[i];
        b.setAttribute('aria-label',`第 ${i+1} 位，当前 ${wheels[i]}，按下加一`);
        if(delta){
          sound('click');
          if(!reduced)b.animate([{backgroundPosition:'0 20%'},{backgroundPosition:'0 50%'}],165);
        }
      }
      drums.forEach((d,i)=>{
        d.querySelector('[data-up]').onclick=()=>update(i,1);
        d.querySelector('[data-down]').onclick=()=>update(i,-1);
        const drum=d.querySelector('.post-value');
        let grab=null,moved=false;
        drum.onpointerdown=e=>{grab=e.clientY;moved=false;drum.setPointerCapture(e.pointerId)};
        drum.onpointermove=e=>{
          if(grab===null)return;
          const change=Math.trunc((grab-e.clientY)/19);
          if(change){update(i,change%10);moved=true;grab-=change*19;}
        };
        drum.onlostpointercapture=()=>{grab=null};
        drum.onclick=e=>{if(!moved||!e.detail)update(i,1)};
        drum.onkeydown=e=>{
          if(/^\d$/.test(e.key)){update(i,+e.key-wheels[i]);drums[i+1]?.querySelector('.post-value').focus()}
          else if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();update(i,e.key==='ArrowUp'?1:-1)}
        };
        update(i,0);
      });
      q('.winter-next').onclick=()=>{
        if(equal(wheels,combo)){sound('win');parcel();return;}
        visits[3]++;
        feedback.textContent=visits[3]>=3?'邮差提示　'+caseFile.orders[theme].map(i=>items[i]).join(' → '):
          '没转开，位置正确的有 '+wheels.filter((v,i)=>v===combo[i]).length+' 位。';
        if(!reduced)q('.post-wheels').animate([{translate:'-5px'},{translate:'5px'},{translate:'0'}],{duration:150,iterations:2});
      };
    }
    function composeSong(){
      const recording=messageTune?[...messageTune]:[];
      render(layout(musicKeys(),'给收信人出题','把六个音藏进信里','点琴键录一段暗号。收信人能听到前三个音，邮差会帮忙接出后半段。',`
        <div class="winter-score"></div>
        <div class="winter-playing" role="status"></div>
        <button class="winter-next" disabled>放进礼盒</button>
        <div class="winter-actions"><button data-playback>试听</button><button data-undo>撤销一音</button><button data-clear-all>清空</button></div>
        <button class="winter-back">←　取消，返回写信</button>`));
      const save=q('.winter-next'),listen=q('[data-playback]'),undo=q('[data-undo]');
      let playing=false;
      function refresh(){
        q('.winter-score').innerHTML=marks(recording,6);
        q('.winter-playing').textContent=recording.length===6?'录好了，试听一下再装盒。':'已录 '+recording.length+' / 6';
        save.disabled=recording.length!==6;
        listen.disabled=undo.disabled=!recording.length;
      }
      keyHandlers(n=>{
        if(playing||recording.length>=6)return;
        ping(n);recording.push(n);refresh();
      });
      undo.onclick=()=>{if(!playing){recording.pop();refresh()}};
      q('[data-clear-all]').onclick=()=>{clear();playing=false;recording.length=0;refresh()};
      listen.onclick=()=>{
        playing=listen.disabled=undo.disabled=true;
        recording.forEach((n,i)=>later(()=>ping(n),i*460));
        later(()=>{playing=false;refresh()},460*recording.length);
      };
      save.onclick=()=>{messageTune=recording.slice();desk()};
      q('.winter-back').onclick=desk;refresh();
    }
    function scatter(host){
      if(reduced)return;
      for(let i=0;i<54;i++){
        const a=Math.random()*Math.PI*2,r=host.clientWidth*(.38+Math.random()*.47);
        const flake=document.createElement('i');
        flake.className='winter-glint';host.append(flake);
        const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
        const track=Array.from({length:14},(_,j)=>{
          const t=j/13,v=1-(1-t)**2;
          return {transform:`translate(${dx*v}px,${dy*v+170*t*t}px) rotate(${630*t}deg) scale(${1-t*t})`,opacity:1-t*t};
        });
        const anim=flake.animate(track,{duration:1100+Math.random()*900,delay:Math.random()*155,fill:'both'});
        anim.onfinish=()=>flake.remove();
      }
    }
    function parcel(){
      render(layout(`<div class="winter-parcel">
          <button class="winter-inside" aria-label="取出信封" disabled><img src="${file('mail')}" alt=""></button>
          <button class="winter-lid" aria-label="向上掀开盒盖"><img src="${file('lid')}" alt="" draggable="false"></button>
        </div>`,'第三幕','请你亲手拆开','按住金色蝴蝶结，向上提起盒盖。',`
         <button class="winter-next" disabled>轻点开盒</button>${back}`));
      const lid=q('.winter-lid'),box=q('.winter-parcel'),inside=q('.winter-inside'),go=q('.winter-next');
      q('.winter-back').onclick=lodge;
      let start=null,lift=0,busy=false;
      function open(){
        if(busy)return;
        busy=true;opened=true;
        go.disabled=true;lid.disabled=true;
        lid.classList.remove('lifting');lid.classList.add('open');
        if(lift)lid.style.removeProperty('transform');
        sound(tune.map(i=>notes[i][1]));
        later(()=>{
          lid.hidden=true;inside.disabled=false;
          q('.winter-story h2').textContent='原来，是一封信。';
          q('.winter-story p').textContent='信封上压了一枚雪花火漆。点它，看看里面写着什么。';
          go.disabled=false;go.textContent='拆开信封　→';go.onclick=inside.onclick=read;
          scatter(box);
        },reduced?0:710);
      }
      Promise.all([photo('mail'),photo('lid')]).then(()=>{
        if(!box.isConnected)return;
        go.disabled=false;go.onclick=open;
        if(opened){open();return;}
        lid.onpointerdown=e=>{
          if(busy)return;
          start=e.clientY;lift=0;
          lid.setPointerCapture(e.pointerId);lid.classList.add('lifting');
        };
        lid.onpointermove=e=>{
          if(start==null||busy)return;
          lift=Math.max(0,Math.min(1,(start-e.clientY)/(box.clientHeight*.55)));
          lid.style.transform=`translate3d(0,${-24*lift}%,${74*lift}px) rotateX(${56*lift}deg)`;
          if(lift>=.84)open();
        };
        lid.onlostpointercapture=()=>{
          start=null;if(busy)return;
          if(lift>.28){open();return;}
          lid.classList.remove('lifting');lid.style.removeProperty('transform');
        };
        lid.onclick=e=>{if(!e.detail||lift<.055)open()};
      }).catch(()=>{if(box.isConnected)failed()});
    }
    async function read(){
      sound([523,784,1046]);
      const note=received||endings[theme];
      const token=view;
      try{
        const img=await photo(stationery[note[3]][0]);
        if(signal.aborted||token!==view)return;
        render(layout('<div class="winter-paper"></div>','拆信','这封信，写给你','',`
          <article class="winter-words"><b></b><div></div><footer></footer></article>
          <button class="winter-next">我也写一封　→</button>
          <div class="winter-actions"><button data-note-save>保存这封信</button><button data-replay>重新拆礼</button></div>`));
        const card=compose(note,img,pick);
        q('.winter-paper').append(card);
        q('.winter-words b').textContent='致 '+note[0];
        q('.winter-words div').textContent=note[1];
        q('.winter-words footer').textContent='—— '+note[2];
        q('.winter-next').onclick=desk;
        q('[data-note-save]').onclick=e=>exportPicture(card,'来信，十二月',e.currentTarget);
        q('[data-replay]').onclick=()=>{seed=roll();caseFile=edition(seed);if(!received){theme=seed%3;pick=(pick+1)%tunes.length;tune=tunes[pick]}fresh();lodge()};
      }catch{failed()}
    }
    const variants=[];
    function desk(){
      draft ||= [templates[kind][1],templates[kind][2],'写信的人',0];
      render(layout('<div class="winter-paper"></div>','回信','给想念的人','',`
       <div class="winter-samples">${templates.map(([who])=>`<button>${who}</button>`).join('')}</div>
       <div class="winter-fields">
         <label>写给<input maxlength="12" aria-label="收信人" placeholder="收信人"></label>
         <label>落款<input maxlength="12" aria-label="写信人" placeholder="写信人"></label>
       </div>
       <textarea class="winter-line" aria-label="信的内容" maxlength="88" rows="4" placeholder="写一句一直想说的话"></textarea>
       <div class="winter-stock">信纸 ${stationery.map(([key,label])=>`<button><img src="${file(key)}" alt="">${label}</button>`).join('')}</div>
       <button class="post-mini post-compose" data-compose>${messageTune?'已装入六个音 · 重新录制':'给对方录一段旋律谜题（选填）'}</button>
       <button class="winter-next" disabled>保存明信片</button>
       <button class="winter-link" disabled>复制可拆的礼物链接</button>
       <small class="winter-privacy" role="status">链接含信件内容，拿到链接的人都能读到。</small>
       <textarea class="winter-url" aria-label="礼物链接" hidden readonly></textarea>
       <button class="winter-back">←　再读来信</button>`));
      const to=q('[aria-label="收信人"]'),from=q('[aria-label="写信人"]'),body=q('.winter-line');
      const stocks=[...q('.winter-stock').children],samples=[...q('.winter-samples').children];
      const link=q('.winter-link'),save=q('.winter-next'),message=q('.winter-privacy'),url=q('.winter-url');
      const paper=q('.winter-paper'),warning=message.textContent;
      let print,revision=0;

      function values(){to.value=draft[0];body.value=draft[1];from.value=draft[2]}
      const clean=()=>[to.value.trim()||'收信的人',body.value.trim()||'愿你平安。',from.value.trim()||'写信的人',draft[3]];
      async function draw(){
        const id=++revision;
        draft[0]=to.value;draft[1]=body.value;draft[2]=from.value;
        url.hidden=true;link.textContent='复制可拆的礼物链接';message.textContent=warning;
        samples.forEach((b,i)=>b.setAttribute('aria-pressed',i===kind));
        stocks.forEach((b,i)=>b.setAttribute('aria-pressed',i===draft[3]));
        const image=await photo(stationery[draft[3]][0]).catch(()=>null);
        if(!paper.isConnected||id!==revision)return;
        if(!image){save.disabled=link.disabled=true;message.textContent='信纸加载失败，换一张试试。';return;}
        print=compose(clean(),image,pick);paper.replaceChildren(print);
        save.disabled=link.disabled=!body.value.trim();
        if(save.disabled)message.textContent='先写一句想说的话。';
      }
      to.oninput=from.oninput=draw;
      body.oninput=e=>{
        let breaks=0;
        if(!e.isComposing)body.value=body.value.replace(/\n/g,()=>++breaks>3?' ':'\n');
        draw();
      };
      samples.forEach((b,i)=>b.onclick=()=>{
        variants[kind]=draft.slice(0,2);
        kind=i;
        [draft[0],draft[1]]=variants[i]||templates[i].slice(1);
        values();draw();
      });
      stocks.forEach((b,i)=>b.onclick=()=>{
        link.disabled=save.disabled=true;draft[3]=i;draw();
      });
      save.onclick=()=>exportPicture(print,'十二月的明信片',save);
      link.onclick=async()=>{
        const address=new URL('examples.html?demo=space',location.href);
        if(address.protocol==='file:'){
          message.textContent='本机预览请保存图片，线上版可以复制礼物链接。';return;
        }
        address.hash='winter='+encodeURIComponent(JSON.stringify([...clean(),pick,messageTune||tune,seed]));
        try{
          await navigator.clipboard.writeText(address.href);
          link.textContent='已复制，让对方亲手拆开';
        }catch{
          url.value=address.href;url.hidden=false;url.select();link.textContent='长按复制下方链接';
        }
      };
      q('[data-compose]').onclick=composeSong;
      q('.winter-back').textContent=received||opened?'←　再读来信':'←　回到照相馆';
      q('.winter-back').onclick=received||opened?read:lodge;
      values();draw();
    }
    if(helper)manual(0);else lodge();
  };
})();
