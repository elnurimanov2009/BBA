(() => {
"use strict";
const canvas=document.getElementById("arena"),ctx=canvas.getContext("2d");
const screens=["menuScreen","shopScreen","settingsScreen","gameScreen","resultScreen"].map(id=>document.getElementById(id));
const $=id=>document.getElementById(id);
const CONFIG={ballRadius:16,startLives:3,minSpeed:75,maxSpeed:175,collisionDamageCooldown:650,shrinkFullSeconds:190,duelShrinkSeconds:42,minArenaScale:.56};
const ballItems=[
{id:"classic",name:"Classic",color:"#36c5f0",price:0,desc:"Standart mavi top"},
{id:"ruby",name:"Ruby",color:"#ff5c72",price:2500,desc:"Parlaq qırmızı görünüş"},
{id:"violet",name:"Nebula",color:"#a78bfa",price:5000,desc:"Kosmik bənövşəyi"},
{id:"gold",name:"Golden",color:"#fbbf24",price:7500,desc:"Qızılı top"},
{id:"toxic",name:"Toxic",color:"#4ade80",price:10000,desc:"Neon yaşıl"},
{id:"sunset",name:"Sunset",color:"#fb923c",price:12500,desc:"Alov narıncısı"}
];
const arenaItems=[
{id:"neon",name:"Neon Grid",color:"#36c5f0",price:0,desc:"Klassik mavi arena"},
{id:"ember",name:"Ember Ring",color:"#fb7185",price:3000,desc:"İsti qırmızı parıltı"},
{id:"forest",name:"Forest Core",color:"#4ade80",price:6000,desc:"Yaşıl enerji"},
{id:"royal",name:"Royal Space",color:"#a78bfa",price:9000,desc:"Bənövşəyi kosmos"},
{id:"solar",name:"Solar Flare",color:"#fbbf24",price:12000,desc:"Qızılı arena"}
];
const defaults={coins:0,ownedBalls:["classic"],ownedArenas:["neon"],ball:"classic",arena:"neon"};
let save=loadSave(),chosenColor=ballItems.find(x=>x.id===save.ball).color;
const palette=["#36c5f0","#ff5c72","#a78bfa","#fbbf24","#4ade80","#fb923c"];
const names=["SƏN","BOT 1","BOT 2","BOT 3","BOT 4","BOT 5"];
let balls=[],running=false,animationId=0,lastFrame=0,elapsed=0,arenaRadius=0,center={x:0,y:0},dpr=1,duelStartedAt=null,shopTab="balls";
function loadSave(){try{const raw=JSON.parse(localStorage.getItem("bba_save_v2"));return {...defaults,...raw};}catch{return {...defaults};}}
function persist(){localStorage.setItem("bba_save_v2",JSON.stringify(save));updateCoins();}
function updateCoins(){$("coinBalance").textContent=save.coins.toLocaleString("en-US");$("shopCoinBalance").textContent=save.coins.toLocaleString("en-US");}
function itemById(list,id){return list.find(x=>x.id===id)||list[0];}
function showScreen(target){screens.forEach(s=>s.classList.add("hidden"));$(target).classList.remove("hidden");}
function updateMenuPreview(){
 const ball=itemById(ballItems,save.ball),arena=itemById(arenaItems,save.arena);
 $("menuBallPreview").style.background=`radial-gradient(circle at 30% 25%,#fff,${ball.color} 35%,${shadeColor(ball.color,-65)})`;
 $("menuBallPreview").style.boxShadow=`0 0 14px ${ball.color}88`;
 $("equippedBallName").textContent=ball.name;$("equippedArenaName").textContent=arena.name;
 $("menuArenaPreview").style.borderColor=arena.color;$("menuArenaPreview").style.boxShadow=`0 0 12px ${arena.color}88`;
 updateCoins();
}
function showMenu(){stopGame();updateMenuPreview();showScreen("menuScreen");}
function stopGame(){running=false;if(animationId)cancelAnimationFrame(animationId);animationId=0;}
function resizeCanvas(){
 if($("gameScreen").classList.contains("hidden"))return;
 const rect=canvas.getBoundingClientRect();dpr=Math.min(window.devicePixelRatio||1,2);
 canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
 center={x:rect.width/2,y:rect.height/2};arenaRadius=Math.min(rect.width,rect.height)*.435;draw();
}
function randomDirection(){const a=Math.random()*Math.PI*2;return{x:Math.cos(a),y:Math.sin(a)};}
function makeBall(index,x,y){
 const dir=randomDirection(),speed=CONFIG.minSpeed+Math.random()*(CONFIG.maxSpeed-CONFIG.minSpeed);
 return{id:index,name:names[index],color:index===0?chosenColor:palette[(index+(chosenColor===palette[index]?1:0))%palette.length],x,y,vx:dir.x*speed,vy:dir.y*speed,hp:3,alive:true,radius:CONFIG.ballRadius,hitFlash:0,lastHit:new Map()};
}
function startGame(){
 stopGame();showScreen("gameScreen");elapsed=0;duelStartedAt=null;balls=[];resizeCanvas();
 const positions=[[-.48,-.42],[.42,-.46],[.48,.36],[-.40,.43],[.02,-.04],[-.03,.55]],spread=arenaRadius*.64;
 positions.forEach((p,i)=>balls.push(makeBall(i,center.x+p[0]*spread,center.y+p[1]*spread)));
 updateHud();running=true;lastFrame=performance.now();animationId=requestAnimationFrame(loop);
}
function speedOf(b){return Math.hypot(b.vx,b.vy);}
function currentArenaRadius(){
 // Arena ilk saniyədən yavaş kiçilir; son iki top qalanda əlavə sürətlənir.
 const baseProgress=Math.min(elapsed/CONFIG.shrinkFullSeconds,1);
 let scale=1-.20*baseProgress;
 if(duelStartedAt!==null){const duelProgress=Math.min((elapsed-duelStartedAt)/CONFIG.duelShrinkSeconds,1);scale-=.24*duelProgress;}
 return arenaRadius*Math.max(CONFIG.minArenaScale,scale);
}
function loop(now){
 if(!running)return;const dt=Math.min((now-lastFrame)/1000,.033);lastFrame=now;elapsed+=dt;update(dt);draw();
 const alive=balls.filter(b=>b.alive);if(alive.length<=1){finishGame(alive[0]||null);return;}
 animationId=requestAnimationFrame(loop);
}
function update(dt){
 const safeRadius=currentArenaRadius();
 for(const ball of balls){if(!ball.alive)continue;ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.hitFlash=Math.max(0,ball.hitFlash-dt);
  const dx=ball.x-center.x,dy=ball.y-center.y,dist=Math.hypot(dx,dy),limit=safeRadius-ball.radius;
  if(dist>limit){const nx=dx/dist,ny=dy/dist;ball.x=center.x+nx*limit;ball.y=center.y+ny*limit;const dot=ball.vx*nx+ball.vy*ny;if(dot>0){ball.vx-=2*dot*nx;ball.vy-=2*dot*ny;addSmallVariation(ball);}}
 }
 if(balls.filter(b=>b.alive).length<=2&&duelStartedAt===null)duelStartedAt=elapsed;
 for(let i=0;i<balls.length;i++){const a=balls[i];if(!a.alive)continue;for(let j=i+1;j<balls.length;j++){const b=balls[j];if(b.alive)resolveCollision(a,b);}}
 if(Math.floor(elapsed)!==Math.floor(elapsed-dt))updateHud();
}
function resolveCollision(a,b){
 let dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy),min=a.radius+b.radius;if(dist>=min)return;
 if(dist===0){dx=(Math.random()-.5)||.01;dy=(Math.random()-.5)||.01;dist=Math.hypot(dx,dy);}
 const nx=dx/dist,ny=dy/dist,overlap=min-dist,speedA=speedOf(a),speedB=speedOf(b);
 a.x-=nx*overlap*.5;a.y-=ny*overlap*.5;b.x+=nx*overlap*.5;b.y+=ny*overlap*.5;
 const relative=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
 if(relative<0){const impulse=-relative*1.02;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;}
 addSmallVariation(a);addSmallVariation(b);
 const now=performance.now(),last=Math.max(a.lastHit.get(b.id)||0,b.lastHit.get(a.id)||0);
 if(now-last>=CONFIG.collisionDamageCooldown){const diff=speedA-speedB;if(Math.abs(diff)>8){if(diff>0)damageBall(b);else damageBall(a);a.lastHit.set(b.id,now);b.lastHit.set(a.id,now);}}
}
function addSmallVariation(ball){
 const angle=(Math.random()-.5)*.10,c=Math.cos(angle),s=Math.sin(angle),vx=ball.vx*c-ball.vy*s,vy=ball.vx*s+ball.vy*c;ball.vx=vx;ball.vy=vy;
 const speed=speedOf(ball),cap=Math.max(45,Math.min(235,speed));if(speed>0){ball.vx=ball.vx/speed*cap;ball.vy=ball.vy/speed*cap;}
}
function damageBall(target){if(!target.alive||target.hp<=0)return;target.hp--;target.hitFlash=.22;if(target.hp<=0){target.hp=0;target.alive=false;}updateHud();}
function updateHud(){
 const alive=balls.filter(b=>b.alive);$("remainingCount").textContent=`${alive.length} / 6`;
 $("legend").innerHTML=balls.map(b=>`<div class="legend-item ${b.alive?"":"eliminated"}"><span class="legend-dot" style="background:${b.color}"></span><span>${b.name}</span><b>${b.hp} HP</b></div>`).join("");
}
function draw(){
 const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height;if(!w||!h)return;ctx.clearRect(0,0,w,h);
 ctx.save();ctx.fillStyle="#ffffff12";for(let x=16;x<w;x+=28)for(let y=16;y<h;y+=28){ctx.beginPath();ctx.arc(x,y,.7,0,Math.PI*2);ctx.fill();}ctx.restore();
 const r=currentArenaRadius(),arena=itemById(arenaItems,save.arena);
 ctx.save();ctx.beginPath();ctx.arc(center.x,center.y,r,0,Math.PI*2);ctx.fillStyle="#0b1729";ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=arena.color+"cc";ctx.shadowColor=arena.color;ctx.shadowBlur=20;ctx.stroke();ctx.shadowBlur=0;
 ctx.setLineDash([4,10]);ctx.lineWidth=1;ctx.strokeStyle=arena.color+"55";ctx.beginPath();ctx.arc(center.x,center.y,r-13,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.restore();
 balls.forEach(drawBall);
 ctx.save();ctx.fillStyle="#8da4c255";ctx.font="700 9px Inter,sans-serif";ctx.textAlign="center";ctx.fillText(duelStartedAt===null?"ARENA TƏDQİCƏN KİÇİLİR":"SON İKİ TOP • ARENA SÜRƏTLƏ KİÇİLİR",center.x,center.y+r+22);ctx.restore();
}
function drawBall(ball){
 if(!ball.alive)return;const r=ball.radius;ctx.save();ctx.translate(ball.x,ball.y);
 if(ball.hitFlash>0){ctx.beginPath();ctx.arc(0,0,r+8,0,Math.PI*2);ctx.fillStyle=`rgba(255,255,255,${ball.hitFlash*1.5})`;ctx.fill();}
 ctx.shadowColor=ball.color;ctx.shadowBlur=16;const grad=ctx.createRadialGradient(-r*.35,-r*.4,2,0,0,r*1.25);grad.addColorStop(0,"#ffffff");grad.addColorStop(.18,ball.color);grad.addColorStop(1,shadeColor(ball.color,-65));
 ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle=grad;ctx.fill();ctx.shadowBlur=0;ctx.lineWidth=1.5;ctx.strokeStyle="#ffffffaa";ctx.stroke();
 for(let i=0;i<3;i++){ctx.beginPath();ctx.arc((i-1)*8,-r-9,2.2,0,Math.PI*2);ctx.fillStyle=i<ball.hp?"#ffffff":"#ffffff35";ctx.fill();}
 ctx.fillStyle="#eaf5ff";ctx.font="700 8px Inter,sans-serif";ctx.textAlign="center";ctx.fillText(ball.id===0?"SƏN":`B${ball.id}`,0,r+12);ctx.restore();
}
function shadeColor(hex,amount){const v=hex.replace("#",""),n=parseInt(v,16);let r=(n>>16)+amount,g=((n>>8)&255)+amount,b=(n&255)+amount;r=Math.max(0,Math.min(255,r));g=Math.max(0,Math.min(255,g));b=Math.max(0,Math.min(255,b));return`rgb(${r},${g},${b})`;}
function finishGame(lastBall){
 stopGame();save.coins+=2500;persist();
 const orb=$("winnerOrb"),title=$("resultTitle"),txt=$("resultText");
 if(lastBall){orb.style.setProperty("--winner",lastBall.color);title.style.setProperty("--winner",lastBall.color);title.textContent=lastBall.id===0?"SƏN QALİB GƏLDİN!":"BOT QALİB GƏLDİ";txt.textContent=`${lastBall.name} arenada ${lastBall.hp} canla sağ qaldı.`;}
 else{orb.style.setProperty("--winner","#aab6ca");title.textContent="HEÇ-HEÇƏ";txt.textContent="Bu raundda sağ qalan top olmadı.";}
 showScreen("resultScreen");
}
function renderShop(){
 const list=shopTab==="balls"?ballItems:arenaItems,owned=shopTab==="balls"?save.ownedBalls:save.ownedArenas,equipped=shopTab==="balls"?save.ball:save.arena;
 $("shopItems").innerHTML=list.map(item=>{
  const isOwned=owned.includes(item.id),isEquipped=equipped===item.id;
  const art=shopTab==="balls"?`<div class="item-art" style="--glow:${item.color};background:radial-gradient(circle at 30% 25%,#fff,${item.color} 38%,${shadeColor(item.color,-65)})"></div>`:`<div class="item-art arena-art" style="--art-color:${item.color}"></div>`;
  const label=isEquipped?"İSTİFADƏ OLUNUR":isOwned?"TƏCHİZ ET":`🪙 ${item.price.toLocaleString("en-US")}`;
  return `<article class="shop-card">${art}<b>${item.name}</b><small>${item.desc}</small><button data-item="${item.id}" ${isEquipped?"class='equipped'":""} ${!isOwned&&save.coins<item.price?"disabled":""}>${label}</button></article>`;
 }).join("");
}
function openShop(tab="balls"){shopTab=tab;document.querySelectorAll(".shop-tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));renderShop();showScreen("shopScreen");}
$("shopItems").addEventListener("click",e=>{
 const button=e.target.closest("button[data-item]");if(!button)return;
 const list=shopTab==="balls"?ballItems:arenaItems,owned=shopTab==="balls"?save.ownedBalls:save.ownedArenas,item=list.find(x=>x.id===button.dataset.item);if(!item)return;
 if(!owned.includes(item.id)){if(save.coins<item.price)return;save.coins-=item.price;owned.push(item.id);}
 if(shopTab==="balls"){save.ball=item.id;chosenColor=item.color;}else save.arena=item.id;
 persist();updateMenuPreview();renderShop();
});
document.querySelectorAll(".shop-tab").forEach(b=>b.addEventListener("click",()=>openShop(b.dataset.tab)));
$("startButton").addEventListener("click",startGame);$("restartButton").addEventListener("click",startGame);$("playAgainButton").addEventListener("click",startGame);
$("menuButton").addEventListener("click",showMenu);$("shopButton").addEventListener("click",()=>openShop("balls"));$("settingsButton").addEventListener("click",()=>showScreen("settingsScreen"));
$("shopBackButton").addEventListener("click",showMenu);$("settingsBackButton").addEventListener("click",showMenu);$("resultShopButton").addEventListener("click",()=>openShop("balls"));
window.addEventListener("resize",resizeCanvas);
updateMenuPreview();
})();