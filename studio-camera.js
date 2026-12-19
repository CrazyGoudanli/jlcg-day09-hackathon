(() => {
  'use strict';
  const {activities,photo,file,canvas,cover,write,rule,pad,mono,serif,exportPicture,sound}=window.StudioLab;
  const tasks=[
    ['snow','借一顶皇冠','市集 · 18:05'],
    ['pup','谁是小驯鹿','雪道 · 19:16'],
    ['harbour','心动那一秒','江边 · 20:30']
  ];
  const sets=[['鎏金','#ffc466','#fff0b1'],['玫瑰','#ff819e','#ffdbb1'],['极光','#63f2e6','#d9c1ff']];
  const clamp=n=>Math.max(0,Math.min(n,1));
  const tau=2*Math.PI;
  function disc(ctx,x,y,r,col) {
    ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  function halo(ctx,x,y,r,col,alpha) {
    ctx.save();ctx.globalAlpha=alpha;
    const light=ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,col);light.addColorStop(.28,col+'68');light.addColorStop(1,col+'00');
    ctx.fillStyle=light;ctx.fillRect(x-r,y-r,r*2,r*2);
    ctx.restore();
  }
  // At each time sample the shutter and preview use the very same particle paths.
  const sparks=Array.from({length:156},(_,i)=>{
    const a=tau*i/156+Math.random()*.03, v=(.42+Math.random()*.64);
    return {vx:v*Math.cos(a),vy:v*Math.sin(a),life:1.3+Math.random()*.93,b:Math.random()};
  });
  function firework(ctx,age,x,y,r,color){
    if(age<0){
      if(age<-.95)return;
      const cy=y+(620-y)*age*age;
      ctx.strokeStyle=color;ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(x,cy);ctx.lineTo(x,cy+23);ctx.stroke();
      halo(ctx,x,cy,26,color,.85);disc(ctx,x,cy,3,'#fff');
      return;
    }
    if(age>2.4)return;
    const travel=t=>r*(1-Math.exp(-3.35*t));
    const radius=travel(age);
    halo(ctx,x,y,r*1.6,color,.21*clamp(1-age/2)+.55*clamp(1-age*5));
    for(const p of sparks){
      if(age>p.life)continue;
      const t=Math.max(0,age-.125);
      const dx=x+p.vx*radius,dy=y+p.vy*radius+age*age*39;
      ctx.globalAlpha=clamp((p.life-age)*1.5)*(.54+.46*Math.sin(p.b*11+age*6)**2);
      ctx.beginPath();ctx.moveTo(x+p.vx*travel(t),y+p.vy*travel(t)+t*t*39);ctx.lineTo(dx,dy);
      ctx.lineWidth=1.1+p.b*1.4;ctx.strokeStyle=p.b>.85?'#fff9d6':color;ctx.stroke();
      if(p.b>.52)disc(ctx,dx,dy,1.8,'#fff6dc');
      if(p.b>.78)halo(ctx,dx,dy,10,color,.5);
    }
    ctx.globalAlpha=1;
  }
  const flakes=Array.from({length:120},()=>[Math.random()*1200,Math.random()*900,Math.random()*3+1]);
  function snowfall(ctx,t) {
    ctx.save();
    for(const [x,y,r] of flakes){
      const xx=(x+Math.sin(t*.72+y)*17+t*12)%1200,yy=(y+t*(29+r*16))%900-50;
      ctx.globalAlpha=.12+r*.09;
      disc(ctx,xx,yy,r,'#fff');
    }
    ctx.restore();
  }
  // Every round exports the same pixels that were in the viewfinder.
  const clients=[
    ['女儿',591,282,1,-.11],['爸爸',768,179,1.14,.14],['妈妈',414,252,1.08,-.13]
  ];
  function metal(ctx,top,bottom){
    const ink=ctx.createLinearGradient(0,top,0,bottom);
    ['#fff8cc','#ffc63a','#b6590c','#ffe593','#fffbd8','#a44d06'].forEach((col,i)=>ink.addColorStop(i/5,col));
    return ink;
  }
  function crown(ctx,x,y,size,angle,t){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size,size);
    halo(ctx,0,-42,137,'#ffc628',.54);
    ctx.shadowColor='#502306';ctx.shadowBlur=7;ctx.shadowOffsetY=6;
    ctx.fillStyle=metal(ctx,-108,18);ctx.strokeStyle='#ffdc75';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(-82,-79);ctx.lineTo(-43,-39);ctx.lineTo(-32,-91);
    ctx.lineTo(-18,-53);ctx.lineTo(0,-112);ctx.lineTo(21,-53);ctx.lineTo(36,-91);
    ctx.lineTo(43,-40);ctx.lineTo(83,-79);ctx.lineTo(66,4);ctx.quadraticCurveTo(0,23,-66,4);ctx.closePath();
    ctx.fill();ctx.stroke();ctx.shadowBlur=ctx.shadowOffsetY=0;
    for(const [u,v] of [[-82,-79],[-32,-91],[0,-112],[36,-91],[83,-79]]){
      disc(ctx,u,v,9,'#f6bd4c');disc(ctx,u-2,v-2,5,'#fffed0');
      halo(ctx,u,v,32,'#ffee81',.65+Math.sin(t*4+u)*.28);
    }
    ctx.strokeStyle='#804218';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-66,-10);ctx.quadraticCurveTo(0,9,66,-10);ctx.stroke();
    [-45,-23,0,23,45].forEach(u=>{disc(ctx,u,2-u*u*.002,5,'#fffbe6')});
    disc(ctx,0,-33,16,'#fff1a9');disc(ctx,0,-33,13,'#720d04');disc(ctx,0,-31,10,'#e52220');disc(ctx,-4,-37,4,'#fff5dc');
    ctx.restore();
  }
  function antlers(c){
    for(const side of [-1,1]){
      c.save();c.translate(590,0);c.scale(side,1);
      const shape=new Path2D('M104 148 Q140 76 94 29 M122 98 Q170 95 161 44 M117 73 Q85 78 73 54');
      c.lineCap='round';
      for(const [width,color] of [[30,'#512411'],[25,'#a85621'],[15,'#c98139'],[5,'#fbd58a']]){
        c.lineWidth=width;c.strokeStyle=color;c.stroke(shape);c.translate(-2,-2);
      }
      disc(c,130,139,17,'#163922');disc(c,148,145,13,'#238040');
      disc(c,136,150,10,'#ae151b');disc(c,132,147,4,'#ff9b7b');
      c.restore();
    }
  }
  function bauble(c,x,y,r){
    c.save();c.translate(x,y);c.scale(r,r);
    c.shadowColor='#2c020aaa';c.shadowBlur=15;c.shadowOffsetY=10;
    const g=c.createRadialGradient(-.28,-.45,.06,0,0,1);
    ['#ffb3a1','#f63f21','#df0a10','#9a050b','#51030a','#fb6753'].forEach((a,i)=>g.addColorStop(i/5,a));
    disc(c,0,0,1,g);c.shadowBlur=c.shadowOffsetY=0;
    c.fillStyle='#fff9dfcc';c.beginPath();c.ellipse(-.34,-.51,.25,.11,-.5,0,tau);c.fill();
    disc(c,-.58,-.31,.067,'white');c.restore();
  }
  function heart(ctx,age,x,y,r,col){
    if(age<=0){firework(ctx,age,x,y,r,col);return;}
    if(age>2.3)return;
    ctx.save();ctx.translate(x,y);
    halo(ctx,0,0,r*1.52,col,.24*clamp(1-age/2));
    for(let i=0;i<195;i++){
      const a=tau*i/195,k=.78+.22*sparks[i%156].b;
      const dx=Math.sin(a)**3*k,dy=(-13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a)-1)*k/16;
      const radius=u=>r*(1-Math.exp(-u*3.1)),old=Math.max(0,age-.16);
      ctx.globalAlpha=clamp((1.85-age)*1.3)*(.68+.32*Math.sin(i+age*3));
      ctx.strokeStyle=col;ctx.lineWidth=2;ctx.beginPath();
      ctx.moveTo(dx*radius(old),dy*radius(old)+22*old*old);
      const xx=dx*radius(age),yy=dy*radius(age)+22*age*age;
      ctx.lineTo(xx,yy);ctx.stroke();
      disc(ctx,xx,yy,2.1,'#fff3ca');
      if(!(i%3))halo(ctx,xx,yy,14,col,.85);
    }
    ctx.restore();
  }

  const missions=tasks.map(task=>task[1]);
  const trails=['鎏金','玫瑰心','极光'];
  const config=(seed)=>{
    const r=window.StudioLab.random(seed);
    return {who:Math.floor(r()*3),wave:r()*tau,wind:(r()>.5?1:-1)*(95+Math.floor(r()*85)),
      delays:window.StudioLab.shuffle([.55,1.25,1.95],r)};
  };
  function align(ctx,job,time,aim){
    const [name,tx,ty,scale,rotation]=clients[job.who],p=time*2.1+job.wave;
    const x=aim.x+Math.sin(p*1.4)*36,y=ty+31+Math.cos(p)*82;
    const angle=Math.sin(p)*.19+rotation;
    crown(ctx,x,y,scale,angle,time);
    const dx=x-tx,dy=y-ty;
    const score=Math.round(100*clamp(1-Math.max(0,Math.hypot(dx,dy)-15)/183));
    return {score,tip:score>=90?name+'说，这顶皇冠我戴走了！':Math.abs(dx)>Math.abs(dy)?'皇冠还要向'+(dx>0?'左':'右')+'移一点。':'皇冠偏'+(dy>0?'低':'高')+'了，看准它碰到发梢的瞬间。'};
  }
  // Accelerating wind changes the landing point. Red ball and dog nose are in image coordinates.
  function arc(aim,wind,u){
    return [600+(aim.x-600)*u+wind*u*u,735-(735-aim.y)*u*(2-u)];
  }
  function toss(ctx,job,time,aim){
    const u=aim.start===null?0:(time-aim.start)/1.23;
    const [x,y]=arc(aim,job.wind,u);
    const distance=Math.hypot(x-597,y-279);
    const score=Math.round(100*clamp(1-Math.max(0,distance-17)/192));
    if(distance<58)antlers(ctx);
    if(u<2.08)bauble(ctx,x,y,44+17*(u-1)**2);
    return {score,tip:distance<58?'鹿角长出来了！这张能当贺卡。':u>=1.9?'红球落地了。下次在球升到最高点前准备快门。':Math.abs(x-597)>Math.abs(y-279)?'球往'+(x>597?'右':'左')+'偏了。朝反方向多瞄一点，抵消风力。':y<279?'抛高了，下一次把瞄准点往下挪。':'红球还在鼻尖下面，试试让它飞得更高。'};
  }
  function showtime(ctx,job,t,launch){
    const heights=[[217,218,173],[600,169,191],[982,231,169]];
    let sum=0,opened=0;
    ctx.save();ctx.globalCompositeOperation='lighter';
    launch.forEach((start,i)=>{
      if(start===null)return;
      const age=t-start-job.delays[i];
      if(age<-.8)return;
      const [x,y,r]=heights[i],col=sets[i][1];
      (i===1?heart:firework)(ctx,age,x,y,r,col);
      sum+=clamp(1-Math.max(0,Math.abs(age-.59)-.2)*1.3);
      if(age>.14&&age<1.65)opened++;
      if(age>0)halo(ctx,x,410,460,col,.12*clamp(1-age*.68));
    });
    ctx.restore();
    const score=Math.round(sum*100/3);
    return {score,tip:score>=90?'三朵都在盛放，连心形都拍得清清楚楚。':`快门里有 ${opened} 朵盛开的烟花。先点引线最长的，相隔约 0.7 秒点下一枚。`};
  }
  const filters=['原片','暖金','银盐'];
  function develop(src,tone) {
    const dest=canvas(src.width,src.height);
    const c=dest.getContext('2d',{willReadFrequently:true});c.drawImage(src,0,0);
    const pixels=c.getImageData(0,0,src.width,src.height),d=pixels.data;
    for(let i=0;i<d.length;i+=4){
      const y=d[i]*.3+d[i+1]*.59+d[i+2]*.11;
      if(tone===1){
        d[i]=d[i]*1.04+11;d[i+1]=d[i+1]*.98+4;d[i+2]=d[i+2]*.81+7;
      }else{
        const gray=8+Math.max(0,y-7)*1.05;
        d[i]=gray*1.01;d[i+1]=gray;d[i+2]=gray*.98;
      }
    }
    c.putImageData(pixels,0,0);return dest;
  }
  function printRoll(pictures,tone,hero,byline){
    const print=canvas(1200,1660), c=print.getContext('2d');
    c.fillStyle='#f5efe1';c.fillRect(0,0,1200,1660);
    write(c,'冬夜三帧',64,98,64,{font:serif,weight:700});
    write(c,'24 DEC    /    NIGHT SHIFT',1138,80,25,{font:mono,align:'right'});
    write(c,'拾 光 照 相 馆',1138,124,25,{font:serif,align:'right'});
    rule(c,64,170,1072,'#a09580');
    cover(c,pictures[hero],64,206,1072,715);
    write(c,tasks[hero][1],64,981,38,{font:serif,weight:700});
    write(c,tasks[hero][2],1138,981,25,{align:'right',font:mono});
    const rest=[0,1,2].filter(i=>i!==hero);
    rest.forEach((i,n)=>{
      const x=64+n*550;
      cover(c,pictures[i],x,1046,522,348);
      write(c,tasks[i][1],x,1443,29,{font:serif});
      write(c,tasks[i][2].split(' · ')[1],x+522,1443,23,{font:mono,align:'right'});
    });
    rule(c,64,1510,1072,'#a09580');
    write(c,byline||'愿每一次相聚，都有人按下快门。',64,1583,32,{font:serif,max:785});
    write(c,filters[tone]+'   /   35 MM',1138,1583,26,{font:mono,align:'right'});
    return print;
  }

  activities.game=({q,reset,on,signal,failed})=>{
    const frames=[],lowMotion=matchMedia('(prefers-reduced-motion:reduce)').matches;
    const loaded=tasks.map(([key])=>photo(key).catch(()=>null));
    const ref=location.hash.match(/^#roll=(\d{1,8})-(\d{1,3})$/);
    let target=ref&&+ref[2]<=300?+ref[2]:null;
    let seed=target===null?Math.floor(Math.random()*99999999):+ref[1],job=config(seed);
    let frameId,level=0,tone=0,hero=0,byline='',active=false,spent=0,used=false,shootKey;
    let best=0;
    try{best=Number(localStorage.getItem('winter-studio.best.v2'))||0}catch{}
    function stop(){active=false;cancelAnimationFrame(frameId);shootKey=null}
    signal.addEventListener('abort',stop,{once:true});
    const budget=()=>spent<5-(2-level);
    const labels=['市集','雪道','江边'];
    function replay(newGame){
      if(newGame){target=null;seed=Math.floor(Math.random()*99999999);job=config(seed)}
      level=hero=tone=spent=0;used=false;byline='';frames.length=0;shoot();
    }
    async function shoot(shots=[]){
      const i=level,[key,,place]=tasks[i],left=job.wind<0;
      const briefs=[
        `左右拖动画面，让皇冠落在${clients[job.who][0]}头顶。它还会上下晃，找准那一刻！`,
        '拖动瞄准线，逆风抛球。球和鼻尖重叠时按快门，看看它会变成谁。',
        '引线越长越早点。依次点燃三枚，等它们一起开花时按快门。'
      ];
      let t=0,last=null,slowUntil=0,mark,preview,ready=false,deadline=Infinity;
      const aim={x:i?600:195,y:295,start:null},launch=[null,null,null];
      reset(`<section class="cam-grid cam-play">
       <div class="cam-body">
        <div class="cam-readout"><span><i></i> LIVE　·　${place}</span><b>底片　${5-spent} / 5</b></div>
        <div class="cam-finder">
          <img src="${file(key)}" alt="" class="cam-loading">
          <canvas width="1200" height="800" aria-label="${missions[i]}"></canvas>
          <div class="cam-corners"></div>
          <div class="cam-hint"></div>
        </div>
        <div class="cam-readout"><span>${i===1?(left?'← 左风':'右风 →')+'　'+(Math.abs(job.wind)>140?'强':'中'):i===2?'24 MM　/　F8.0':'50 MM　/　F2.0'}</span>
         <span class="cam-clock">${target===null?'本机最佳 '+best+' 分':'对手 '+target+' 分'}</span></div>
       </div>
       <div class="cam-console">
        <div class="cam-kicker">错位摄影　/　${pad(i+1)}　·　03</div>
        <h2>${missions[i]}</h2><p>${briefs[i]}</p>
        ${i===0?' <input type="range" class="focus-ring" aria-label="左右移动皇冠" min="100" max="1100" value="195"><div class="meter-ends"><span>← 左移</span><span>右移 →</span></div>':i===1?'<button class="cam-fling">抛出红球　↗</button>':
         `<div class="fire-sets">${trails.map((tag,n)=>`<button style="--swatch:${sets[n][1]}" data-fuse="${n}"><span>${tag}</span><b>${job.delays[n].toFixed(2)} s</b></button>`).join('')}</div>`}
        <button class="cam-trigger" disabled><i></i>按下快门</button>
        <div class="cam-tools"><button data-slow ${used?'disabled':''}>${used?'慢动作已用':'慢动作 × 1'}</button><span>${i===0?'5 张底片拍 3 个场景':i===1?'飞行中拍，落地可再抛':'试放不限次'}</span></div>
       </div>
      </section>`);
      const img=await loaded[i];if(signal.aborted)return;if(!img){failed();return;}
      const view=q('.cam-finder canvas'),ctx=view.getContext('2d',{alpha:false}),trigger=q('.cam-trigger'),hint=q('.cam-hint');
      const slow=q('[data-slow]'),slider=q('.focus-ring'),fling=q('.cam-fling'),clock=q('.cam-clock');
      const buttons=i===2?[...q('.fire-sets').children]:[];
      const clockLabel=clock.textContent;
      const live=q('.cam-finder');live.classList.toggle('aiming',i!==2);
      q('.cam-loading').remove();
      function setAim(x,y){
        if(aim.start!==null)return;
        aim.x=Math.min(1100,Math.max(100,x));aim.y=Math.min(600,Math.max(70,y));
        if(slider)slider.value=aim.x;
      }
      function point(e){
        const r=live.getBoundingClientRect();
        setAim((e.clientX-r.left)*1200/r.width,(e.clientY-r.top)*800/r.height);
      }
      if(i!==2){
        live.onpointerdown=e=>{live.setPointerCapture(e.pointerId);point(e)};
        live.onpointermove=e=>{if(live.hasPointerCapture(e.pointerId))point(e)};
      }
      if(slider)slider.oninput=()=>setAim(+slider.value,0);
      if(fling)fling.onclick=()=>{
        if(aim.start!==null)return;
        aim.start=t;deadline=t+2.51;
        fling.disabled=true;fling.textContent='红球飞行中';sound([330,494,659]);
      };
      function light(n){
        if(launch[n]!==null)return;
        launch[n]=t;buttons[n].disabled=true;deadline=Math.max(...launch.map((v,k)=>v===null?0:v+job.delays[k]+2.35));
        sound([330+n*130]);
      }
      buttons.forEach((b,n)=>b.onclick=()=>light(n));
      slow.onclick=()=>{
        used=true;slow.disabled=true;
        slowUntil=t+1.55;slow.textContent='慢动作中　× 0.4';sound([880,550]);
      };
      function video(now){
        if(!active)return;
        const dt=last===null?0:Math.min(.09,(now-last)/1000);
        if(dt<1/60.5&&last!==null){frameId=requestAnimationFrame(video);return}
        last=now;t+=dt*(t<slowUntil?.4:1);
        if(slowUntil&&t>=slowUntil){slowUntil=0;slow.textContent='慢动作已用'}
        if(t>deadline){
          aim.start=null;launch.fill(null);buttons.forEach(b=>b.disabled=false);
          if(fling){fling.disabled=false;fling.textContent='再抛一次　↗'}
          deadline=Infinity;
        }
        ctx.drawImage(img,0,0,1200,800);
        if(!lowMotion&&i<2)snowfall(ctx,t);
        if(i===0)preview=align(ctx,job,t,aim);
        if(i===1){
          preview=toss(ctx,job,t,aim);
          if(aim.start===null){
            ctx.save();ctx.lineWidth=6;ctx.strokeStyle='#ffda70';ctx.shadowBlur=5;ctx.shadowColor='#170e01';
            ctx.setLineDash([12,17]);ctx.beginPath();ctx.moveTo(600,735);
            for(let u=.03;u<=1.01;u+=.03)ctx.lineTo(...arc(aim,0,u));
            ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(aim.x,aim.y,41,0,tau);ctx.stroke();ctx.restore();
          }
        }
        if(i===2){
          preview=showtime(ctx,job,t,launch);
          buttons.forEach((b,k)=>{
            const delta=launch[k]===null?null:job.delays[k]+launch[k]-t;
            const label=delta===null?job.delays[k].toFixed(2)+' s':delta>0?delta.toFixed(1)+' s':delta> -1.6?'绽放':'已熄';
            if(b.lastChild.textContent!==label)b.lastChild.textContent=label;
          });
        }
        ready=!i||(i===1?aim.start!==null:launch.some(n=>n!==null));
        trigger.disabled=!ready;
        const help=[`客人 · ${clients[job.who][0]}`,ready?'':'虚线不含风力',ready?'':'点一枚烟花开始'][i];
        if(mark!==help){hint.textContent=mark=help;hint.hidden=!help}
        const time=deadline<Infinity?'剩 '+Math.max(0,deadline-t).toFixed(1)+' 秒':clockLabel;
        if(clock.textContent!==time)clock.textContent=time;
        frameId=requestAnimationFrame(video);
      }
      active=true;video(performance.now());
      trigger.onclick=()=>{
        if(!active||!ready)return;
        stop();spent++;sound('shutter');
        const copy=canvas(view.width,view.height);copy.getContext('2d').drawImage(view,0,0);
        shots.push({image:copy,...preview});
        if(!lowMotion)view.animate?.([{opacity:.25},{opacity:1}],200);
        trigger.disabled=slow.disabled=true;
        setTimeout(()=>{if(!signal.aborted)review(shots)},180);
      };
      shootKey=e=>{
        if(e.code==='Space'&&!e.target.closest('button:not(.cam-fling,[data-fuse],[data-slow])')){e.preventDefault();trigger.click()}
        else if(e.key==='s')slow.click();
        else if(i===1&&e.key==='Enter'&&!e.target.closest('button'))fling.click();
        else if(i===2&&/^[123]$/.test(e.key))light(+e.key-1);
        else if(i<2&&e.key.startsWith('Arrow')&&e.target!==slider){
          e.preventDefault();
          setAim(aim.x+(e.key==='ArrowLeft'?-18:e.key==='ArrowRight'?18:0),aim.y+(e.key==='ArrowUp'?-18:e.key==='ArrowDown'?18:0));
        }
      };
    }
    function review(shots){
      const i=level;
      let selected=shots.reduce((n,x,j)=>shots[n].score>x.score?n:j,0);
      reset(`<section class="cam-grid cam-review">
        <div class="cam-proof"><div></div><footer><span>${tasks[i][2]}</span><b>拾光照相馆</b></footer></div>
        <div class="cam-console">
          <div class="cam-kicker">回看底片　/　${missions[i]}</div>
          <h2 class="cam-grade"></h2><p class="cam-comment"></p>
          <div class="cam-select"></div>
          <button class="cam-primary" data-keep>${i===2?'留这张，去冲印':'留这张，下一幕'}　→</button>
          <button class="cam-retry" ${budget()?'':'disabled'}>${budget()?`再拍一次　·　还能补拍 ${5-spent-(2-i)} 次`:i<2?'剩下的底片要留给下一幕':'底片已用完'}</button>
        </div>
      </section>`);
      function select(n){
        selected=n;
        const {image,score,tip}=shots[n];
        q('.cam-proof>div').replaceChildren(image);
        q('.cam-grade').textContent=score+' 分';
        q('.cam-comment').textContent=tip;
        [...q('.cam-select').children].forEach((btn,j)=>btn.setAttribute('aria-pressed',n===j));
      }
      shots.forEach(({image,score},n)=>{
        const b=document.createElement('button'),thumb=canvas(225,150);
        thumb.getContext('2d').drawImage(image,0,0,225,150);
        b.append(thumb,`第 ${n+1} 张 · ${score} 分`);
        b.onclick=()=>select(n);q('.cam-select').append(b);
      });
      select(selected);
      q('.cam-retry').onclick=()=>shoot(shots);
      q('[data-keep]').onclick=()=>{
        frames[i]=shots[selected];
        if(frames.length===3){sound('win');lab();return;}
        level++;shoot();
      };
    }
    function lab(){
      const total=frames.reduce((s,x)=>s+x.score,0);
      const record=total>best;
      if(record){best=total;try{localStorage.setItem('winter-studio.best.v2',best)}catch{}}
      const verdict=target===null?(record?'本机新纪录':'本机最佳 '+best):total===target?'打成平手':total>target?'赢了 '+(total-target)+' 分':'还差 '+(target-total)+' 分';
      const headline=total>=270?'今晚的封面摄影师':total>=215?'错位高手':total>=145?'敢拍才有戏':'意外艺术家';
      reset(`<section class="cam-grid cam-lab">
        <div class="cam-finished"></div>
        <div class="cam-console"><div class="cam-kicker">${headline}　·　${verdict}</div>
        <h2>${total} <small> / 300 分</small></h2>
        <p>选封面和胶片色，冲印这卷照片。</p>
        <div class="cam-select"></div>
        <div class="film-tones">${filters.map(tag=>`<button>${tag}</button>`).join('')}</div>
        <input class="cam-sign" aria-label="照片寄语" placeholder="写一句寄语或署名（选填）" maxlength="22">
        <button class="cam-primary" data-print>保存我的三联照</button>
        <div class="cam-others"><button data-reshoot>同题再战</button><button data-invite>约人挑战</button><button data-restart>换组委托</button></div>
        </div></section>`);
      const tones=[...q('.film-tones').children];
      const sign=q('.cam-sign');sign.value=byline;
      let print,developed,lastTone;
      function developRoll(){
        if(tone!==lastTone){
          developed=frames.map(f=>tone?develop(f.image,tone):f.image);
          lastTone=tone;
        }
        print=printRoll(developed,tone,hero,byline);
        q('.cam-finished').replaceChildren(print);
        tones.forEach((b,i)=>b.setAttribute('aria-pressed',tone===i));
        [...q('.cam-select').children].forEach((b,i)=>b.setAttribute('aria-pressed',hero===i));
      }
      sign.oninput=()=>{byline=sign.value.trim();developRoll()};
      frames.forEach((f,i)=>{
        const b=document.createElement('button'), thumb=canvas(210,140);
        thumb.getContext('2d').drawImage(f.image,0,0,210,140);
        b.append(thumb,labels[i]+' '+f.score);
        b.onclick=()=>{hero=i;developRoll();sound('click')};
        q('.cam-select').append(b);
      });
      tones.forEach((b,i)=>b.onclick=()=>{tone=i;developRoll()});
      q('[data-print]').onclick=e=>exportPicture(print,'冬夜三帧',e.currentTarget);
      q('[data-invite]').onclick=()=>window.StudioLab.invite('game','roll='+seed+'-'+total,
        '挑战我的 '+total+' 分','扫码会得到同一位客人、相同风力和引线。各自拍完，比一比三张的总分。',
        '同机接力',()=>{target=total;replay(false)});
      q('[data-reshoot]').onclick=()=>replay(false);
      q('[data-restart]').onclick=()=>replay(true);
      developRoll();
    }
    on(document,'keydown',e=>{
      if(!active||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
      shootKey?.(e);
    });
    shoot();
  };
})();
