(() => {
  'use strict';
  const {activities,file,session,sound,enableSound}=window.StudioLab;
  const catalog={
    game:['抓拍小游戏','平安夜摄影师','camera','5 张底片，3 次错位摄影。给小狗拍出鹿角，再发起同题挑战。','01'],
    diagnose:['趣味测试','超能力拍卖会','profile','12 枚筹码抢 5 张超能力卡。测出你的隐藏偏好，让同桌猜你花了多少。','02'],
    space:['互动拆礼','来信，十二月','letter','一人留在店里，一人扫码当邮差。隔窗传暗号，解开礼盒里的信。','03']
  };
  const modal=document.createElement('dialog');
  modal.className='lab-stage';modal.setAttribute('aria-label','拾光照相馆 · 互动作品');
  document.body.append(modal);
  let current;
  let audioOn=false;
  const find=sel=>modal.querySelector(sel);
  const soundIcon=()=>audioOn?'音效开':'音效关';
  function stop(){
    current?.close();
    current=null;
  }
  function stage(key){
    stop();
    modal.dataset.project=key;
    const data=catalog[key];
    modal.innerHTML=`<header class="lab-header">
      ${data?'<button type="button" class="lab-shelf" title="查看全部示例">‹　全部示例</button>':'<strong>拾光照相馆</strong>'}
      <span>${data?'NO. '+data[4]+'　/　'+data[0]:'冬季作品展'}</span>
      ${data?`<button class="lab-sound" type="button" aria-pressed="${audioOn}">${soundIcon()}</button>`:''}
      <button class="lab-close" aria-label="关闭示例" type="button">×</button></header><div class="lab-screen"></div>`;
    find('.lab-close').onclick=()=>modal.close();
    if(data){
      find('.lab-shelf').onclick=gallery;
      find('.lab-sound').onclick=e=>{
        audioOn=!audioOn;enableSound(audioOn);
        e.currentTarget.setAttribute('aria-pressed',audioOn);
        e.currentTarget.textContent=soundIcon();sound([660,990]);
      };
    }
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
    return find('.lab-screen');
  }
  modal.onclose=()=>{if(!modal.open){stop();modal.replaceChildren();audioOn=false;enableSound(false);}};
  function mount(target){
    target.innerHTML=`<div class="lab-heading"><strong>一家照相馆，三种玩法</strong><span>课堂试玩 · 不计入比赛</span></div>
      <div class="lab-exhibit">${Object.entries(catalog).map(([id,[type,title,img,lead,no]])=>{
        const ideas=window.HACKATHON_DATA?.formats.find(x=>x.id===id)?.examples;
        return `<article class="lab-exhibit-card">
           <button data-demo="${id}" type="button" aria-label="立即体验 · ${type}">
             <div class="lab-cover"><img src="${file(img)}" alt=""><b>${no}　/　${type}</b></div>
             <div class="lab-exhibit-copy"><h3>${title}</h3><p>${lead}</p>
             <span>立即体验 <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12H21M13 4L21 12L13 20"/></svg></span></div></button>
           ${ideas?`<details><summary>换个行业怎么做</summary><p>${ideas}</p></details>`:''}</article>`;
      }).join('')}</div>`;
    target.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>play(b.dataset.demo));
  }
  function gallery(){mount(stage('gallery'))}
  function play(key){
    if(!Object.hasOwn(activities,key))return gallery();
    const screen=stage(key);
    current=session(screen);
    activities[key](current);
  }
  window.StudioDemos={mount,gallery,play};
  const standalone=document.getElementById('example-hall');
  if(standalone){
    mount(standalone);
    const id=new URLSearchParams(location.search).get('demo');
    if(Object.hasOwn(catalog,id))play(id);
    if(Object.hasOwn(catalog,id))window.addEventListener('hashchange',()=>play(id));
  }
})();
