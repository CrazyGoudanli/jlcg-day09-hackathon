(() => {
  'use strict';
  const {activities,photo,file,canvas,cover,write,rule,pad,mono,serif,exportPicture,sound}=window.StudioLab;
  // Each diptych is one photographic comparison. Each bit selects a different shoot.
  const spreads=[
    ['hours','光线','推开门，|你想去哪儿？','坐进夕阳里','等街灯亮起','窗边的暖光','街头的蓝调'],
    ['pulse','节奏','音乐响了，|你会？','闭眼听完','跟着转一圈','安静的一刻','动起来的瞬间'],
    ['company','主角','最后一张，|留给谁？','独处的自己','身边那个人','一个人的独照','两个人的合照']
  ];
  const negatives=['honey','flare','azure','electric'];
  // Title, personal reading, location, wardrobe, first direction, editorial palette.
  const editions=[
    ['翻页时的光','最上镜的那一秒，可能是你翻到喜欢的那一页，忘了有人在拍你。','下午四点，带纱帘的窗边','燕麦色毛衣，带一本翻旧的书','先读两行，听到我敲桌子，抬眼看窗外。','#792b20 #d89556 #ebd7b5'],
    ['贴耳的暖光','你最想留住的，是别人听不见、却能让你们同时笑出来的那句话。','下午四点，靠窗的小圆桌','酒红配驼色，围一条绒毯','靠近一点，悄悄说个只有你们懂的外号。','#5e201d #a26542 #eed7bb'],
    ['追风的金光','别人忙着整理头发，你最舍不得删的，偏偏是风把头发吹乱的那张。','日落前半小时，开阔的水边','驼色大衣，配一条长红围巾','背对我走三步，风来的时候回头。','#9d3221 #ea9951 #ffe4b1'],
    ['笑出声的光','你们正经合影的成功率大概很低。好在那些笑场的底片，过十年还想翻。','傍晚，阳光穿过树梢的老街','深蓝搭焦糖色，露出一点白衬衫','搭着肩往前走，谁先笑谁请晚饭。','#243040 #b97736 #f4c471'],
    ['雨后的蓝光','车窗外有人间烟火，玻璃里有另一个你。你会想把这两层都留下。','刚入夜，临街的玻璃窗旁','藏蓝大衣，立起衣领','找窗外最远的那盏灯，等它亮起来。','#14263a #517e98 #d1a377'],
    ['两人的月光','你想拍下两个人待在一起，谁也不用费劲找话说的那几秒。','日落后十分钟，沿江的灯影里','深色外套，共用一条米白围巾','先看江对面，再看彼此，别急着说话。','#13243e #486599 #e1dfdf'],
    ['回身的霓虹','你不爱在原地等快门。对你来说，最好看的出场，往往是要走的那一刻。','天刚黑，老电影院门口','墨绿大衣，点一件银色首饰','从灯牌前走过，听到自己的名字再回头。','#102c33 #b72d3c #718cc1'],
    ['同路的星光','你们的默契，藏在那把一直往对方那边歪的伞里。','夜幕下，挂满小灯的步行街','红色和浅灰，带一把透明伞','挤进同一把伞，比赛谁能踩到对方的影子。','#193e64 #aa2837 #edca9e']
  ];
  const finish=['原彩','雾面','黑白'];
  const limit=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const pair=(key,side)=>`<span class="folio-img"><img draggable="false" src="${file(key)}" alt="" style="left:${side?'-101%':'0'}"></span>`;
  function single(img,side){
    const w=img.naturalWidth/2,h=img.naturalHeight;
    const print=canvas(Math.floor(w)-12,h);
    print.getContext('2d').drawImage(img,side*w+6,0,w-12,h,0,0,print.width,h);
    return print;
  }
  function grade(source,style){
    if(!style)return source;
    const {width:w,height:h}=source, result=canvas(w,h);
    const c=result.getContext('2d');c.drawImage(source,0,0);
    const px=c.getImageData(0,0,w,h),d=px.data;
    for(let i=0;i<d.length;i+=4){
      const y=d[i]*.28+d[i+1]*.59+d[i+2]*.13;
      if(style===2){
        const g=(y-118)*1.12+119;d[i]=g+3;d[i+1]=g+2;d[i+2]=g;
      }else{
        d[i]=.71*d[i]+.13*y+31;d[i+1]=.72*d[i+1]+.11*y+25;d[i+2]=.66*d[i+2]+.13*y+35;
      }
    }
    c.putImageData(px,0,0);return result;
  }
  function folio(id,portrait,mood,signature,caption,cue){
    const [title,,place,outfit,,palette]=editions[id];
    const sheet=canvas(1200,1700),c=sheet.getContext('2d'),ink='#592023';
    c.fillStyle='#f4eee2';c.fillRect(0,0,1200,1700);
    write(c,'拾 光 照 相 馆     /     冬 季 写 真',65,77,28,{color:ink,font:serif,weight:700});
    write(c,'PORTRAIT     '+pad(id+1)+'   /   08',1135,77,26,{font:mono,align:'right'});
    rule(c,65,125,1070,ink);
    c.drawImage(portrait,64,168,720,960);
    const colors=palette.split(' ');
    mood.forEach((img,i)=>{
      cover(c,img,816,168+i*299,320,275,.5,.38);
      c.fillStyle=colors[i];c.fillRect(817+111*i,1075,97,53);
    });
    write(c,title,65,1228,85,{color:ink,font:serif,weight:700});
    write(c,signature?signature+' 的写真提案':'我的写真提案',1136,1215,35,{font:serif,align:'right',max:486});
    write(c,caption,1136,1271,26,{align:'right',color:ink});
    rule(c,65,1320,1070,ink);
    [place,outfit,cue].forEach((v,i)=>{
      const yy=1397+95*i;
      write(c,['场  景','穿  搭','开  拍'][i],65,yy,31,{color:ink,weight:700});
      write(c,v,238,yy,37,{max:895,font:serif});
    });
    return sheet;
  }

  // A deck always has an odd number of stars. Both bids are paid, even on a tie.
  // Price schedules are sealed before the first player sees the opening card.
  const wishes=[
    ['全员睁眼','一张全家福，十六个人都睁眼，连狗都在看镜头。','snow','合影救星','你说「随便拍一张」，结果逐个放大，确认每个人都好看。','在快门前一起闭眼，数到三再睁开。'],
    ['甲方翻译器','把「高级一点，再大气一点」翻译成三条能照着改的要求。','camera','人间翻译官','你愿意花钱买到的，是一句终于能听懂的「我想要」。','开拍前请给我两张反差最大的样片，我来选。'],
    ['让时间请假','相册里任选一张照片，回到那天，原地多待十分钟。','alley','回忆收藏家','你想留住的那一刻，往往在大家以为拍完了以后。','正式拍完先别收相机，多等十秒。'],
    ['废片撤回权','从所有人的手机里，撤回一张被做成表情包的照片。','pup','表情包监制','你可以自己发丑照。别人抢先发，那叫侵犯首映权。','先让我挑一张最不像摆拍的，再决定发哪张。'],
    ['强制下班键','按下快门，所有工作群安静到明天早上九点。','harbour','准点失踪家','你对摄影最大的期待，可能是有一段时间，双手都不用拿手机。','把手机放包里，我们只拍一首歌的时间。'],
    ['自动出片体质','路人随手帮你拍一张，都像杂志封面。代价是从此只许拍一张。','profile','一条过导演','你想要那种云淡风轻的漂亮。最好连「再来一张」都省掉。','通过取景框示范一下构图，我想一遍拍好。'],
    ['妈妈也在画里','让家里那个总在掌镜的人，回到每一张缺席的合照里。','snow','合照补全师','你看照片先找人。谁没有入镜，你比谁都清楚。','换人拿相机，给平时忙着拍照的人留一张。'],
    ['修掉尴尬','摆不出动作时，摄影师能让你真心笑出来，连「茄子」都省了。','pup','笑场策划人','你对镜头有点慢热。只要身边有人先破功，你比谁都自在。','别倒数，问我朋友一件关于我的糗事。'],
    ['一秒穿越','把拍照地点换成任何地方。机票省了，同行的人一个也不能换。','alley','取景魔术师','换个地方，你能立刻想象出另一个版本的自己。','给我一个能走动的场景，把街景也留进来。'],
    ['选片免纠结','从两千张差不多的照片里，三秒挑出那张所有人都满意的。','profile','选择终结者','你做决定很快。真正的难题是让同一桌人都点头。','最后只给我看三张各有特色的照片。']
  ];
  const sum=a=>a.reduce((n,x)=>n+x,0);
  function deal(seed){
    const {shuffle,random}=window.StudioLab;
    const r=random(seed);
    const deck=shuffle(wishes,r).slice(0,5);
    const stars=shuffle([1,2,2,3,3],r);
    // Secret rival strategy. Values shift its priorities, not the player's input.
    const priority=stars.map((v,i)=>({i,weight:v+r()*3.6})).sort((a,b)=>a.weight-b.weight);
    const plan=[];
    const pool=[[0,1,2,4,5],[1,1,2,3,5],[0,2,2,4,4],[1,2,2,3,4]][Math.floor(r()*4)];
    priority.forEach(({i},j)=>plan[i]=pool[j]);
    return {deck,stars,plan};
  }
  const wins=(mine,theirs,first)=>mine>theirs||(mine===theirs&&first);
  // Given the revealed bids, each round needs only two candidates. Any bid
  // above the cheapest winning bid has the same effect on next round's ties.
  function bestBids(theirs,stars){
    let best={points:-1};
    function explore(i,first,points,cost,bids){
      if(i===stars.length){
        if(points>best.points||(points===best.points&&cost<best.cost))best={points,cost,bids};
        return;
      }
      const minimum=theirs[i]+(first?0:1);
      if(minimum>0)explore(i+1,true,points,cost,bids.concat(0));
      if(minimum<=5&&cost+minimum<=12)explore(i+1,false,points+stars[i],cost+minimum,bids.concat(minimum));
    }
    explore(0,true,0,0,[]);
    return best;
  }
  function rematch({reset,q},deck,stars,me,theirs,original,report){
    const best=bestBids(theirs,stars);
    let draft=me.slice();
    reset(`<section class="folio bid-rematch"><div class="bid-pad">
      <div class="bid-caption"><div class="folio-index">拍卖复盘　/　原局 ${original} ∶ ${11-original}</div><button data-exit>回到战报　→</button></div>
      <h2>挪一枚，能多赢几颗星？</h2>
      <p>对方出价不变。先减掉一枚，再加到别处。同价时，上一轮输的人优先，首轮你优先。</p>
      <div class="bid-caption bid-now" aria-live="polite"><b></b><span></span></div>
      <div class="bid-plan"><div class="bid-line"><small>拍品</small><small>对方</small><small>我的出价</small><small>拿星</small></div>
       ${deck.map(([name],i)=>`<div class="bid-line" data-trial="${i}">
         <div><strong>${name}</strong><small>${'★'.repeat(stars[i])}</small></div>
         <span>${theirs[i]}</span>
         <div class="bid-step"><button aria-label="${name}减一枚">−</button><b></b><button aria-label="${name}加一枚">＋</button></div>
         <em></em></div>`).join('')}
      </div>
      <p class="bid-verdict" role="status"></p>
      <div class="folio-links"><button data-restore>恢复原局</button><button data-optimum>看看最省筹码的高分解法　→</button></div>
    </div></section>`);
    const rows=deck.map((_,i)=>q('[data-trial="'+i+'"]'));
    function paint(){
      let points=0,first=true;
      const left=12-sum(draft);
      rows.forEach((row,i)=>{
        const mine=wins(draft[i],theirs[i],first);
        if(mine)points+=stars[i];
        row.classList.toggle('mine',mine);
        row.querySelector('em').textContent=(draft[i]===theirs[i]?'同价·':'')+(mine?'我':'对方');
        row.querySelector('b').textContent=draft[i];
        row.querySelector('button').disabled=!draft[i];
        row.querySelector('button:last-child').disabled=!left||draft[i]===5;
        first=!mine;
      });
      q('.bid-now b').textContent='现在 '+points+' ∶ '+(11-points);
      q('.bid-now span').textContent='还可用 '+left+' 枚';
      const title=points===best.points?(12-left===best.cost?'满分解法！':'星数到顶了！'):
        original<6&&points>=6?'翻盘了！':points>original?'多赢了 '+(points-original)+' 星。':points<original?'少了 '+(original-points)+' 星。':'';
      q('.bid-verdict').textContent=title+'这局最多能拿 '+best.points+' 星，最少用 '+best.cost+' 枚就能做到。';
    }
    rows.forEach((row,i)=>row.querySelectorAll('button').forEach((b,j)=>{
      b.onclick=()=>{draft[i]+=j?1:-1;sound('click');paint()};
    }));
    q('[data-restore]').onclick=()=>{draft=me.slice();paint()};
    q('[data-optimum]').onclick=()=>{draft=best.bids.slice();paint();sound('win')};
    q('[data-exit]').onclick=report;
    paint();
  }
  function auction({q,reset},startPortrait){
    const {invite}=window.StudioLab;
    // Pack five base-six values into a short challenge number (not private).
    const fragment=location.hash.match(/^#bid=([a-z0-9]{1,9})$/);
    const serial=fragment?parseInt(fragment[1],36):-1;
    const answers=(serial%7776).toString(6).padStart(5,'0').split('').map(Number);
    const ticket=serial>=0&&serial<7776*100000000&&sum(answers)<=12;
    function start(seed,friend,back){
      const {deck,stars,plan}=deal(seed);
      const theirs=friend||plan,me=[],results=[];
      let priority=true,peek=false,currentGuess,selection,previous='';
      const opponent=friend?'朋友':'电脑对手';
      const coins=a=>12-sum(a);
      const score=()=>sum(results.map((v,i)=>v?stars[i]:0));
      const points=()=>sum(stars.slice(0,results.length))-score();
      const who=()=>priority?'你':opponent;
      const token=(value,label)=>`<button class="bid-coin" data-value="${value}" aria-label="${label}${value} 枚">${value}</button>`;
      const stamp=(i,resolved)=>`<div class="bid-strip">${stars.map((v,n)=>`<span class="${n===i&&!resolved?'current':n<=i?(results[n]?'won':'lost'):''}"><b>${n===i&&!resolved?'本轮':n<=i?(results[n]?'你':'对方'):'第 '+(n+1)+' 张'}</b><i>${'★'.repeat(v)}</i></span>`).join('')}</div>`;
      function round(){
        const i=me.length,card=deck[i],balance=coins(me),max=Math.min(balance,5),price=theirs[i];

        const secret=`${opponent}出了 ${price} 枚，${price===5&&!priority?'留点筹码给下一张吧。':price===0?'这是一次捡漏的机会。':'你可以重新选价。'}`;
        selection=null;currentGuess=null;
        reset(`<section class="folio bid-table">
         <div class="bid-panel">
           <div class="folio-index">${friend?'朋友的暗标':'超能力拍卖会'}　/　${pad(i+1)}　·　05</div>
           <div class="bid-score"><b>你　${score()} ★</b><span>6 星就赢</span><b>${opponent}　${points()} ★</b></div>
           ${stamp(i,false)}
         </div>
         <div class="bid-collectible">
           <img src="${file(card[2])}" alt="">
           <span class="bid-worth">${'★'.repeat(stars[i])}</span>
           <h2>${card[0]}</h2><p>${card[1]}</p>
         </div>
         <div class="bid-controls">
           <div class="bid-bal"><b>剩 ${balance} 枚</b><span>对方剩 ${coins(theirs.slice(0,i))} 枚</span></div>
           <p class="bid-rule">双方都扣筹码，出价高的拿星。同价归${who()}。</p>
           <div class="bid-hidden" role="status"></div>
           <div class="bid-row">${Array.from({length:6},(_,n)=>token(n,'选')).join('')}</div>
           <button class="folio-go" data-hammer disabled></button>
           <div class="folio-links"><button data-eye>看对手底牌 × 1</button><button data-rules>怎么玩？</button></div>
           <div class="bid-manual" hidden></div>
           ${!friend&&i===0?'<button class="bid-direct">直接选片测风格　→</button>':''}
         </div>
        </section>`);
        if(q('.bid-direct'))q('.bid-direct').onclick=()=>startPortrait({back:round});
        const eye=q('[data-eye]'),main=q('[data-hammer]'),info=q('.bid-hidden'),row=q('.bid-row');
        let guessing=!!friend;
        const buttons=[...row.children];
        function choose(n){
          if(guessing)currentGuess=n;else selection=n;
          buttons.forEach((b,j)=>{
            b.disabled=j>(guessing?coins(theirs.slice(0,i)):max);
            b.setAttribute('aria-pressed',j===n);
          });
          main.disabled=n===null;
          main.textContent=guessing?(n===null?'先猜朋友会出几枚':'猜 '+n+' 枚，轮到我出价'):(n===null?'选筹码，秘密出价':`出 ${n} 枚，揭晓底牌`);
        }
        info.textContent=guessing?'预测朋友的出价，再决定抢不抢。':(i===0?'共 12 枚，分 5 轮用。对手已提前出价。':previous);
        eye.hidden=!!friend;eye.disabled=peek;
        if(peek)eye.textContent='偷看机会已用';
        eye.onclick=()=>{
          peek=true;eye.disabled=true;eye.textContent='偷看机会已用';info.textContent=secret;sound('click');
        };
        q('[data-rules]').onclick=()=>{
          const help=q('.bid-manual');
          help.hidden=!help.hidden;
          help.textContent='每轮出 0 到 5 枚。两人各有 12 枚，花完只能出 0。首轮同价你赢，之后同价让上一轮输的人赢。5 轮共 11 星。'+(friend?'猜价另算默契，不影响抢星。':'有一次先看对手底牌的机会。');
          if(!help.hidden)help.scrollIntoView({block:'nearest'});
        };
        buttons.forEach((b,j)=>b.onclick=()=>{choose(j);sound('click')});
        choose(null);
        main.onclick=()=>{
          if(guessing){
            guessing=false;
            info.textContent='你猜朋友出 '+currentGuess+' 枚。现在选自己的出价。';
            choose(null);return;
          }
          if(selection===null)return;
          const won=wins(selection,price,priority);
          me.push(selection);results.push(won);
          if(friend)guesses.push(currentGuess);
          priority=!won;
          previous=`你还剩 ${balance-selection} 枚，${4-i} 轮待拍。`;
          sound(won?[440,659,880]:[392,330]);
          q('.bid-strip').outerHTML=stamp(i,true);
          q('.bid-score b:first-child').textContent='你　'+score()+' ★';
          q('.bid-score b:last-child').textContent=opponent+'　'+points()+' ★';
          const tag=document.createElement('strong');tag.className='bid-seal';tag.textContent=won?'到手':'错过';q('.bid-collectible').append(tag);
          const msg=friend?(currentGuess===price?'猜中了！':'你猜了 '+currentGuess+' 枚，差 '+Math.abs(currentGuess-price)+' 枚。'):
            selection-price>=3?'多花了几枚，下一轮得精打细算。':
            !won&&selection===0?'你保住了筹码。':won&&selection===0?'一枚没花，捡到了！':!won&&price>selection?'就差 '+(price-selection)+' 枚追平。':'';
          q('.bid-controls').innerHTML=`<div class="bid-reveal" role="status">
            <div class="bid-raised">你出 <b>${selection}</b> 对方出 <b>${price}</b></div>
            <h3>${won?'你拿下':'对方拿下'} ${stars[i]} 颗星</h3>
            <p>${price===selection?'同价，优先权生效。':''}${msg}你剩 ${coins(me)} 枚。</p>
            </div><button class="folio-go" data-next-bid>${i===4?'揭晓最终结果':'下一张　·　'+deck[i+1][0]}　→</button>`;
          q('[data-next-bid]').onclick=()=>i===4?report():round();
          q('[data-next-bid]').focus({preventScroll:true});
        };
      }
      const guesses=[];
      function report(){
        const high=Math.max(...me),index=me.indexOf(high);
        const [item,,pic,persona,insight,guide]=deck[index];
        const badge=high?persona:'不动如山';
        const exact=guesses.filter((v,i)=>v===theirs[i]).length;
        const reaction=high?insight:'你在等一张更想要的牌。下次遇上三星牌，也可以试试主动出击。';
        const won=score()>=6;
        const hash='bid='+(seed*7776+parseInt(me.join(''),6)).toString(36);
        const steal=results.findIndex((yes,i)=>yes&&me[i]===0);
        const moment=steal>=0?`没花一枚就抢到了「${deck[steal][0]}」。`:
          high===0?'五轮下来，口袋里的筹码一枚没少。':
          `${high} 枚押在「${item}」上，${results[index]?'值了。':'还是被截胡了。'}`;
        async function poster(button){
          const image=await photo(pic).catch(()=>null);
          if(!button.isConnected)return;
          if(!image){button.textContent='图片没加载，点此重试';return}
          const paper=canvas(1200,1680),c=paper.getContext('2d');
          const wine='#77222c',ink='#311d14';
          c.fillStyle='#f6efdf';c.fillRect(0,0,paper.width,paper.height);
          write(c,'拾 光 照 相 馆    /    超 能 力 拍 卖 会',65,83,30,{font:serif,color:wine,weight:700});
          write(c,'Nº  '+String(seed).padStart(8,'0'),1135,83,28,{font:mono,align:'right',color:wine});
          rule(c,65,137,1070,wine);
          cover(c,image,65,175,1070,665);
          c.fillStyle=wine;c.fillRect(65,738,340,102);
          write(c,(won?'胜出':'惜败')+'   '+score()+' ∶ '+points(),235,790,49,{font:serif,color:'#ffe1b1',weight:700,align:'center'});
          write(c,badge,65,958,104,{font:serif,weight:700,color:wine});
          const split=reaction.length>22?Math.max(1,reaction.slice(0,22).search(/[，。！？]/)+1):reaction.length;
          const mid=split<reaction.length-22?19:split;
          [reaction.slice(0,mid),reaction.slice(mid)].forEach((v,i)=>write(c,v,67,1093+i*70,47,{font:serif,max:1066,color:ink}));
          rule(c,65,1246,1070,'#ab8c6a');
          write(c,steal>=0?'最划算的一轮，我一枚筹码也没花。':high===0?'有些牌，看别人抢更有意思。':results[index]?'最想要的那张牌，拿下了。':'最想要的那张牌，竟被截胡了。',65,1343,38,{font:serif,weight:700,max:735,color:wine});
          write(c,friend?'这次猜中朋友 '+exact+' 轮':'拿下 '+results.filter(Boolean).length+' 张卡，花掉 '+sum(me)+' 枚筹码。',65,1423,34,{color:ink});
          const url=new URL('examples.html?demo=diagnose',location.href);url.hash=hash;
          const qr=canvas(288,288);
          if(url.protocol!=='file:'&&url.href.length<220&&window.SimpleQR){
            window.SimpleQR.renderToCanvas(qr,url.href,{fg:ink,bg:'#fffefa',quietZone:4});
            c.drawImage(qr,850,1308);
            write(c,'扫码挑战，猜猜我每轮出了几枚　→',65,1559,40,{color:wine,weight:700,font:serif});
          }
          exportPicture(paper,'我的超能力-'+badge,button);
        }
        reset(`<section class="folio bid-report">
          <div class="bid-collectible"><img src="${file(pic)}" alt=""><span class="bid-worth">${score()} ∶ ${points()}</span>
           <h2>${badge}</h2><p>${reaction}</p></div>
          <div class="folio-text">
           <div class="folio-index">${friend?'猜中朋友 '+exact+' 次 / 5 次':'超能力拍卖会　/　结算'}</div>
           <div class="bid-caption"><h2>${won?'你赢了':'对方胜出'}　${score()} ∶ ${points()}</h2><button data-recap>挪筹码复盘 ↗</button></div>
           <p>${moment}</p>
           <div class="bid-ledger"><span>超能力</span><span>我出</span><span>对方</span><span>${friend?'我猜':'得星'}</span>
           ${deck.map(([title],i)=>`<b>${title}</b><span>${me[i]}</span><span>${theirs[i]}</span><span>${friend?guesses[i]+(guesses[i]===theirs[i]?' ✓':' ×'):results[i]?'+'+stars[i]:'—'}</span>`).join('')}</div>
           <button class="folio-go" data-dare>谁最懂我？请朋友猜价</button>
           <button class="folio-copy" data-style>按我的偏好定制写真　→</button>
           <div class="folio-links"><button data-poster>保存带挑战码的战报</button>${back?'<button data-owner>回到出题人</button>':'<button data-again-market>换一组牌</button>'}<button data-rebid>同题再战</button></div>
          </div></section>`);
        q('[data-recap]').onclick=()=>rematch({reset,q},deck,stars,me,theirs,score(),report);
        q('[data-poster]').onclick=e=>poster(e.currentTarget);
        q('[data-style]').onclick=()=>startPortrait({badge,guide:high?guide:null,back:report});
        q('[data-rebid]').onclick=()=>start(seed,friend,back);
        if(back)q('[data-owner]').onclick=back;
        else q('[data-again-market]').onclick=fresh;
        q('[data-dare]').onclick=()=>invite('diagnose',hash,'谁最懂我？',
          '扫码猜我每轮出了几枚，再用自己的 12 枚来抢星。每个人都能挑战，拿到链接的人可揭晓我的底牌。',
          '同机交给朋友',()=>start(seed,me,back||report));
      }
      round();
    }
    function fresh(){start(Math.floor(Math.random()*99999999),null)}
    if(ticket)start(Math.floor(serial/7776),answers);else fresh();
  }

  activities.diagnose=session=>{
    const {q,reset,signal,failed,on}=session;
    let resume;

    const picks=[],images=spreads.map(([key])=>photo(key).catch(()=>null));
    const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
    let partner=null,active=0,locked=false,name='',look=0,zoom=0,x=.5,y=.35;
    const ticket=()=>picks.reduce((code,n)=>code*2+n,0);
    // Second player chooses without seeing previous picks. Keep the first print intact.
    function compare(second){
      const first=second.picks;
      const ids=[first,picks].map(v=>v.reduce((a,n)=>2*a+n,0));
      const sum=picks.map((v,i)=>v+first[i]);
      const count=sum.filter(v=>v!==1).length;
      const title=['反差拍档','一拍即合','默契搭档','同一卷底片'][count];
      const places=['找一扇有斜阳的窗户','选日落到亮灯的十分钟，暖光和蓝调各拍一张','找一盏能照到脸的街灯'];
      const actions=['安静地看同一个方向','一个人站定，另一个人从镜头前穿过','并肩向前走，忽然交换位置'];
      const setup=['互当摄影师，再把两张独照拼在一起','先互相拍一张，再把相机架好拍合影','用十秒倒计时，把两个人都留在照片里'];
      const shoot=[places[sum[0]],actions[sum[1]],setup[sum[2]]];
      const rows=[first,picks].map((row,r)=>`<div class="folio-partner">
        ${pair(negatives[ids[r]>>1],ids[r]%2)}
        <b>${r?'同桌':'我'} · ${editions[ids[r]][0]}</b>
        ${row.map((v,i)=>`<span class="${sum[i]!==1?'alike':''}">${spreads[i][3+v]}${sum[i]!==1?'　✓':''}</span>`).join('')}
        </div>`).join('');
      reset(`<section class="folio folio-desk folio-both">
        <div class="folio-diptych">${rows}</div>
        <div class="folio-text"><div class="folio-index">同桌默契　/　选中同一张 ${count} 次</div>
          <h2>${title}</h2>
          <p>给你们的双人拍摄任务</p>
          <ol>${shoot.map(line=>`<li>${line}</li>`).join('')}</ol>
          <button class="folio-go" data-save-duo disabled>保存双人任务卡</button>
          <div class="folio-links"><button data-mine>←　回到我的提案</button><button data-more>换个人再试</button></div>
        </div></section>`);
      const save=q('[data-save-duo]');
      q('[data-mine]').onclick=cancelSecond;
      q('[data-more]').onclick=()=>{picks.length=0;study(0)};
      sound([523,659,784,1046]);
      Promise.all(ids.map(n=>photo(negatives[n>>1]))).then(images=>{
        if(!save.isConnected)return;
        save.disabled=false;
        save.onclick=()=>{
          const page=canvas(1200,1690),ctx=page.getContext('2d');
          ctx.fillStyle='#f7efdf';ctx.fillRect(0,0,1200,1690);
          write(ctx,'拾光照相馆   /   同桌默契',64,85,35,{font:serif});
          write(ctx,'MATCH     '+count+' / 3',1135,85,29,{font:mono,align:'right'});
          rule(ctx,64,140,1072,'#612b22');
          images.forEach((img,i)=>{
            cover(ctx,single(img,ids[i]%2),64+550*i,186,522,696);
            write(ctx,editions[ids[i]][0],64+550*i,945,38,{font:serif});
          });
          write(ctx,title,64,1105,96,{font:serif,weight:700,color:'#702226'});
          rule(ctx,64,1210,1072,'#612b22');
          shoot.forEach((v,i)=>{
            write(ctx,pad(i+1),64,1315+i*113,31,{font:mono});
            write(ctx,v,166,1315+i*113,42,{font:serif,max:960});
          });
          exportPicture(page,'双人写真任务卡',save);
        };
      }).catch(()=>{if(save.isConnected)save.textContent='图片加载失败，请重试'});
    }
    function cancelSecond(){
      const {picks:first,back}=partner;
      picks.splice(0,picks.length,...first);partner=null;active=3;locked=false;back();
    }

    function study(n){
      active=n;locked=false;
      const [key,label,title,a,b]=spreads[n];
      reset(`<section class="folio folio-choice">
       <div class="folio-text">
        <div class="folio-index">${partner?'请同桌选片':'你是哪一种光？'}　/　${label}</div>
        <div class="folio-count">${pad(n+1)}<small> / 03</small></div>
        <h2>${title.split('|').map(t=>'<span>'+t+'</span>').join('')}</h2>
        <p>凭第一眼的感觉，选一张照片。</p>
        <div class="folio-pins">${spreads.map(([img,topic],i)=>`<button data-page="${i}" ${i>=n?'disabled':''} aria-label="${i<n?'重新选':''}${topic}">${i<n?pair(img,picks[i]):pad(i+1)}<span>${topic}</span></button>`).join('')}</div>
       </div>
       <div class="folio-pair">${[a,b].map((s,i)=>`<button data-side="${i}">${pair(key,i)}<span><i>${i?'B':'A'}</i>${s}</span></button>`).join('')}</div>
       <button class="folio-prev" ${n||partner||resume?.back?'':'hidden'}>←　${!n?(partner?'回到我的提案':'回到拍卖会'):'上一张'}</button>
      </section>`);
      q('.folio-prev').onclick=()=>{
        if(n)study(n-1);
        else if(partner)cancelSecond();
        else{active=3;resume?.back?.();}
      };
      q('.folio-pins').onclick=e=>{const b=e.target.closest('button:enabled');if(b)study(+b.dataset.page)};
      q('.folio-pair').onclick=async e=>{
        const card=e.target.closest('button');if(!card||locked)return;
        locked=true;sound('click');
        picks[n]=+card.dataset.side;
        picks.length=n+1;
        q('.folio-prev').disabled=true;
        [...q('.folio-pins').children].forEach(b=>b.disabled=true);
        card.classList.add('picked');
        if(n===2)photo(negatives[ticket()>>1]).catch(()=>null);
        if(!reduced)await new Promise(done=>setTimeout(done,350));
        if(signal.aborted)return;
        if(n===2&&partner){
          active=3;
          const second=await photo(negatives[ticket()>>1]).catch(()=>null);
          if(!signal.aborted){if(second)compare(partner);else failed();}
          return;
        }
        if(n===2){look=zoom=0;x=.5;y=.35;edit();}
        else study(n+1);
      };
    }
    on(document,'keydown',e=>{
      if(locked||active>2||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
      const side={ArrowLeft:0,ArrowRight:1,a:0,b:1}[e.key];
      if(side===0||side===1){e.preventDefault();q(`[data-side="${side}"]`)?.click();}
    });

    async function edit(){
      active=3;
      const id=ticket(),[title,reading,place,outfit,originalCue]=editions[id];
      const cue=resume?.guide||originalCue;
      reset('<section class="folio folio-wait">正在显影，等照片浮出来…</section>');
      try{
        const [original,...moods]=await Promise.all([photo(negatives[id>>1]),...images]);
        if(signal.aborted)return;
        const source=single(original,id%2),stills=moods.map((img,i)=>single(img,picks[i]));
        const grades=[source],preview=canvas(756,1008),ctx=preview.getContext('2d');
        const labels=spreads.map((s,i)=>s[5+picks[i]]);
        function paint(raw=false){
          let scale=raw?1:1+zoom/100,w=source.width/scale,h=Math.min(source.height,w*4/3);
          grades[look] ||= grade(source,look);
          ctx.drawImage(raw?source:grades[look],(source.width-w)*x,(source.height-h)*y,w,h,0,0,756,1008);
        }
        const distance=()=>zoom<9?'保留环境':zoom<24?'半身构图':'特写';
        const caption=()=>(resume?.badge?resume.badge+'　/　':'')+finish[look]+'　/　'+distance();
        function worktable(){
          reset(`<section class="folio folio-desk">
            <div class="folio-print"><div></div><footer>拾光照相馆 <button class="folio-compare">按住看原片</button></footer></div>
            <div class="folio-text">
              <div class="folio-index">${resume?.badge||'你的光'}　·　${pad(id+1)}　/　08</div>
              <h2>${title}</h2><p>${reading}</p>
              <div class="folio-reason">${labels.join('　·　')}</div>
              <div class="folio-looks">${finish.map((s,i)=>`<button data-look="${i}"><span></span>${s}</button>`).join('')}</div>
              <label class="folio-range">取景 <input type="range" aria-label="拉近画面" min="0" max="36" value="${zoom}"><output></output></label>
              <p class="folio-tip">拉近后，可拖动照片调整位置。</p>
              <button class="folio-go">查看我的拍摄提案　→</button>
              <div class="folio-links"><button data-return>←　改选照片</button><button data-clear>恢复原片</button></div>
            </div></section>`);
          q('.folio-print>div').append(preview);
          preview.setAttribute('aria-label','样片，放大后可拖动或使用方向键移动');preview.tabIndex=0;
          const slider=q('.folio-range input');
          function update(){
            q('.folio-range output').textContent=distance();
            [...q('.folio-looks').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===look));
            preview.style.cursor=zoom?'grab':'default';
            paint();
          }
          [...q('.folio-looks').children].forEach((b,i)=>{
            const mini=canvas(144,68);
            grades[i] ||= grade(source,i);
            cover(mini.getContext('2d'),grades[i],0,0,144,68,.5,id===5?.48:.32);
            b.firstChild.append(mini);
            b.onclick=()=>{look=i;sound('click');update()};
          });
          slider.oninput=()=>{zoom=+slider.value;update()};
          let start;
          preview.onpointerdown=e=>{
            if(!zoom)return;
            preview.setPointerCapture(e.pointerId);preview.style.cursor='grabbing';
            start={x,y,clientX:e.clientX,clientY:e.clientY};
          };
          preview.onpointermove=e=>{
            if(!start||!zoom)return;
            x=limit(start.x-(e.clientX-start.clientX)*100/(preview.offsetWidth*zoom),0,1);
            y=limit(start.y-(e.clientY-start.clientY)*100/(preview.offsetHeight*zoom),0,1);paint();
          };
          preview.onlostpointercapture=()=>{start=null;preview.style.cursor=zoom?'grab':'default'};
          preview.onkeydown=e=>{
            if(!e.key.startsWith('Arrow'))return;
            e.preventDefault();x=limit(x+(e.key==='ArrowLeft'?.1:e.key==='ArrowRight'?-.1:0),0,1);
            y=limit(y+(e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0),0,1);paint();
          };
          const compare=q('.folio-compare');
          compare.onpointerdown=e=>{compare.setPointerCapture(e.pointerId);paint(true)};
          compare.onlostpointercapture=compare.onblur=compare.onkeyup=()=>paint();
          compare.onkeydown=e=>{if(e.key===' '||e.key==='Enter')paint(true)};
          q('[data-return]').onclick=()=>study(2);
          q('[data-clear]').onclick=()=>{zoom=look=0;x=.5;y=.35;slider.value=0;update()};
          q('.folio-go').onclick=()=>{sound([440,659,880]);paint();plan()};
          update();
        }
        function plan(){
          reset(`<section class="folio folio-desk folio-report">
            <div class="folio-mat"></div>
            <div class="folio-text">
              <div class="folio-index">写真提案　/　${caption()}</div>
              <h2>${title}</h2>
              <dl>${[place,outfit,cue].map((line,i)=>`<div><dt>${['去哪拍','穿什么','怎么拍'][i]}</dt><dd>${line}</dd></div>`).join('')}</dl>
              <input class="folio-name" placeholder="写上你的名字或昵称（选填）" aria-label="署名" maxlength="10">
              <button class="folio-go" data-save>保存写真提案</button>
              <button class="folio-copy">复制给摄影师的话</button>
              <textarea class="folio-manual" hidden readonly aria-label="长按复制给摄影师的话"></textarea>
              <div class="folio-links"><button data-edit>←　继续修片</button><button data-duo>测测同桌默契</button><button data-again>重新测试</button></div>
            </div></section>`);
          const input=q('.folio-name');input.value=name;
          let sheet;
          function render(){
            sheet=folio(id,preview,stills,name,caption(),cue);q('.folio-mat').replaceChildren(sheet);
          }
          input.oninput=()=>{name=input.value.trim();render();q('.folio-manual').hidden=true;q('.folio-copy').textContent='复制给摄影师的话'};
          q('[data-save]').onclick=e=>exportPicture(sheet,'写真提案-'+title,e.currentTarget);
          q('[data-edit]').onclick=worktable;
          q('[data-duo]').onclick=()=>{partner={picks:[...picks],back:plan};picks.length=0;study(0)};
          q('[data-again]').onclick=()=>{name='';picks.length=0;study(0)};
          q('.folio-copy').onclick=async e=>{
            const b=e.currentTarget;
            const text=`你好，${name?'我是'+name+'，':''}我想试试「${title}」这组写真。\n我喜欢${labels.join('、')}，想试一下${caption()}。\n场景：${place}。\n穿搭：${outfit}。\n拍摄时能不能这样提示我？「${cue}」`;
            try{await navigator.clipboard.writeText(text);b.textContent='已复制，粘贴给摄影师就好';}
            catch{
              if(!b.isConnected)return;
              const area=q('.folio-manual');area.value=text;area.hidden=false;area.focus();area.select();b.textContent='请复制下方文字';
            }
          };
          render();
        }
        sound('win');worktable();
      }catch{failed()}
    }
    auction(session,profile=>{resume=profile;picks.length=0;partner=null;name='';study(0)});
  };
})();
