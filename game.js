(() => {
"use strict";

const canvas=document.getElementById("arena"),ctx=canvas.getContext("2d",{alpha:true});
const screens=["menuScreen","shopScreen","settingsScreen","gameScreen","resultScreen"].map(id=>document.getElementById(id));
const $=id=>document.getElementById(id);
const SAVE_KEY="bba_save_v3",LEGACY_SAVE_KEY="bba_save_v2",AVATAR_DB="bba_assets_v3";
const CONFIG={ballRadius:16,startLives:3,minSpeed:75,maxSpeed:175,collisionDamageCooldown:650,shrinkFullSeconds:190,duelShrinkSeconds:42,minArenaScale:.56,avatarLimit:8*1024*1024};
const ballItems=[
 {id:"classic",name:"Classic",color:"#36c5f0",price:0,desc:"Bənövşəyi və mavi mərmər naxışı",image:"https://images.unsplash.com/photo-1779260243139-900109d1dd5b?w=384&h=384&fit=crop&auto=format&q=80"},
 {id:"ruby",name:"Ruby",color:"#ff5c72",price:2500,desc:"Parlaq rəngli boya dalğaları",image:"https://images.unsplash.com/photo-1791784549480-2cf4275a82ea?w=384&h=384&fit=crop&auto=format&q=80"},
 {id:"violet",name:"Nebula",color:"#a78bfa",price:5000,desc:"Mavi, yaşıl və narıncı burulğan",image:"https://images.unsplash.com/photo-1735527170436-396de605896d?w=384&h=384&fit=crop&auto=format&q=80"},
 {id:"gold",name:"Golden",color:"#fbbf24",price:7500,desc:"İsti sarı və narıncı boya",image:"https://images.unsplash.com/photo-1772984711070-5c7e0d54026b?w=384&h=384&fit=crop&auto=format&q=80"},
 {id:"toxic",name:"Toxic",color:"#4ade80",price:10000,desc:"Müxtəlif rəngli yumşaq formalar",image:"https://images.unsplash.com/photo-1776126508437-1dddcf62c7a9?w=384&h=384&fit=crop&auto=format&q=80"},
 {id:"sunset",name:"Sunset",color:"#fb923c",price:12500,desc:"Qırmızı, çəhrayı və mavi tekstura",image:"https://images.unsplash.com/photo-1790448412232-8c6ca1ebdfb2?w=384&h=384&fit=crop&auto=format&q=80"}
];
const arenaItems=[
 {id:"neon",name:"Neon Grid",color:"#36c5f0",price:0,desc:"Klassik mavi arena"},
 {id:"ember",name:"Ember Ring",color:"#fb7185",price:3000,desc:"İsti qırmızı parıltı"},
 {id:"forest",name:"Forest Core",color:"#4ade80",price:6000,desc:"Yaşıl enerji"},
 {id:"royal",name:"Royal Space",color:"#a78bfa",price:9000,desc:"Bənövşəyi kosmos"},
 {id:"solar",name:"Solar Flare",color:"#fbbf24",price:12000,desc:"Qızılı arena"}
];
const defaults={coins:0,ownedBalls:["classic"],ownedArenas:["neon"],ball:"classic",arena:"neon",playerName:"Oyunçu",customImageMode:"skin",customImageUrl:"",musicOn:true,sfxOn:true,musicVolume:30,sfxVolume:55,lowSpec:false};
function loadSave(){
 try{
  let raw=localStorage.getItem(SAVE_KEY);
  if(!raw)raw=localStorage.getItem(LEGACY_SAVE_KEY);
  const data=raw?JSON.parse(raw):{};
  const result={...defaults,...data};
  result.coins=Number.isFinite(Number(result.coins))?Math.max(0,Number(result.coins)):0;
  result.ownedBalls=Array.isArray(result.ownedBalls)?result.ownedBalls.filter(id=>ballItems.some(item=>item.id===id)):defaults.ownedBalls.slice();
  result.ownedArenas=Array.isArray(result.ownedArenas)?result.ownedArenas.filter(id=>arenaItems.some(item=>item.id===id)):defaults.ownedArenas.slice();
  if(!result.ownedBalls.includes("classic"))result.ownedBalls.unshift("classic");
  if(!result.ownedArenas.includes("neon"))result.ownedArenas.unshift("neon");
  if(!ballItems.some(item=>item.id===result.ball)||!result.ownedBalls.includes(result.ball))result.ball="classic";
  if(!arenaItems.some(item=>item.id===result.arena)||!result.ownedArenas.includes(result.arena))result.arena="neon";
  result.playerName=String(result.playerName||"Oyunçu").trim().slice(0,16)||"Oyunçu";
  result.customImageMode=["skin","local","url","session"].includes(result.customImageMode)?result.customImageMode:"skin";
  if(result.customImageMode==="session")result.customImageMode="skin";
  result.customImageUrl=String(result.customImageUrl||"").slice(0,2048);
  result.musicVolume=clamp(Number(result.musicVolume)||0,0,100);result.sfxVolume=clamp(Number(result.sfxVolume)||0,0,100);
  result.musicOn=result.musicOn!==false;result.sfxOn=result.sfxOn!==false;result.lowSpec=result.lowSpec===true;
  return result;
 }catch{return {...defaults,ownedBalls:["classic"],ownedArenas:["neon"]};}
}
let save=loadSave(),chosenColor=itemById(ballItems,save.ball).color;
const palette=["#36c5f0","#ff5c72","#a78bfa","#fbbf24","#4ade80","#fb923c"];
let balls=[],running=false,animationId=0,lastFrame=0,elapsed=0,arenaRadius=0,center={x:0,y:0},dpr=1,duelStartedAt=null,shopTab="balls",backgroundCanvas=null,playerImage=null,playerImageObjectUrl="",audioContext=null,musicGain=null,sfxGain=null,musicTimer=0,musicNote=0,lastImpactAt=0;
const imageCache=new Map();

function clamp(value,min,max){return Math.max(min,Math.min(max,value));}
function itemById(list,id){return list.find(x=>x.id===id)||list[0];}
function persist(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(save));}catch{setProfileStatus("Brauzer yaddaşı doludur. Bəzi seçimlər saxlanmaya bilər.",true);}updateCoins();}
function updateCoins(){$("coinBalance").textContent=save.coins.toLocaleString("en-US");$("shopCoinBalance").textContent=save.coins.toLocaleString("en-US");}
function setProfileStatus(message,isError=false){const node=$("profileStatus");node.textContent=message;node.classList.toggle("error",isError);}
function showScreen(target){screens.forEach(screen=>screen.classList.add("hidden"));$(target).classList.remove("hidden");}
function safeHttps(value){try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password?url.href:null;}catch{return null;}}
function cssUrl(value){const url=safeHttps(value)||(/^blob:/.test(value)?value:null);return url?`url("${url.replace(/["\\]/g,"\\$&")}")`:"none";}

function loadRemoteImage(src,onChange){
 if(!src)return null;
 let image=imageCache.get(src);
 if(!image){image=new Image();image.decoding="async";image.onload=()=>{if(onChange)onChange(true);updateMenuPreview();if(!$("shopScreen").classList.contains("hidden"))renderShop();if(running)draw();};image.onerror=()=>{image.dataset.failed="true";if(onChange)onChange(false);};imageCache.set(src,image);image.src=src;}
 return image.complete&&image.naturalWidth>0?image:null;
}
function playerImageSource(){
 if(save.customImageMode==="url")return safeHttps(save.customImageUrl);
 if(save.customImageMode==="local"||save.customImageMode==="session")return playerImageObjectUrl||null;
 return null;
}
function selectedBallImage(){return playerImageSource()||itemById(ballItems,save.ball).image;}
function updateMenuPreview(){
 const ball=itemById(ballItems,save.ball),arena=itemById(arenaItems,save.arena),preview=$("menuBallPreview"),src=selectedBallImage();
 preview.style.backgroundImage=`radial-gradient(circle at 30% 25%,#ffffff99,transparent 42%,#0008),${cssUrl(src)},radial-gradient(circle at 30% 25%,#fff,${ball.color} 42%,${shadeColor(ball.color,-65)})`;
 preview.style.boxShadow=`0 0 14px ${ball.color}88`;
 $("equippedBallName").textContent=save.customImageMode==="url"||save.customImageMode==="local"||save.customImageMode==="session"?"Mənim şəklim":ball.name;
 $("equippedArenaName").textContent=arena.name;$("menuPlayerName").textContent=save.playerName;
 $("menuArenaPreview").style.borderColor=arena.color;$("menuArenaPreview").style.boxShadow=`0 0 12px ${arena.color}88`;
 updateCoins();
}
function showMenu(){stopGame();updateMenuPreview();showScreen("menuScreen");}
function stopGame(){running=false;if(animationId)cancelAnimationFrame(animationId);animationId=0;}
function buildStaticBackground(width,height){
 backgroundCanvas=document.createElement("canvas");backgroundCanvas.width=Math.max(1,Math.ceil(width));backgroundCanvas.height=Math.max(1,Math.ceil(height));
 const bg=backgroundCanvas.getContext("2d");bg.fillStyle="#ffffff12";
 const stride=save.lowSpec?36:28;
 for(let x=16;x<width;x+=stride)for(let y=16;y<height;y+=stride){bg.beginPath();bg.arc(x,y,save.lowSpec?.55:.7,0,Math.PI*2);bg.fill();}
}
function resizeCanvas(){
 if($("gameScreen").classList.contains("hidden"))return;
 const rect=canvas.getBoundingClientRect();dpr=Math.min(window.devicePixelRatio||1,save.lowSpec?1:1.5);
 const width=Math.max(1,Math.round(rect.width*dpr)),height=Math.max(1,Math.round(rect.height*dpr));
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 ctx.setTransform(dpr,0,0,dpr,0,0);center={x:rect.width/2,y:rect.height/2};arenaRadius=Math.min(rect.width,rect.height)*.435;buildStaticBackground(rect.width,rect.height);draw();
}
function randomDirection(){const angle=Math.random()*Math.PI*2;return{x:Math.cos(angle),y:Math.sin(angle)};}
function makeBall(index,x,y){
 const direction=randomDirection(),speed=CONFIG.minSpeed+Math.random()*(CONFIG.maxSpeed-CONFIG.minSpeed),color=index===0?chosenColor:palette[(index+(chosenColor===palette[index]?1:0))%palette.length];
 return{id:index,name:index===0?save.playerName:`BOT ${index}`,color,x,y,vx:direction.x*speed,vy:direction.y*speed,hp:CONFIG.startLives,alive:true,radius:CONFIG.ballRadius,hitFlash:0,lastHit:new Map()};
}
function startGame(){
 stopGame();showScreen("gameScreen");elapsed=0;duelStartedAt=null;balls=[];resizeCanvas();
 const positions=[[-.48,-.42],[.42,-.46],[.48,.36],[-.40,.43],[.02,-.04],[-.03,.55]],spread=arenaRadius*.64;
 positions.forEach((position,index)=>balls.push(makeBall(index,center.x+position[0]*spread,center.y+position[1]*spread)));
 updateHud();running=true;lastFrame=performance.now();unlockAudio();animationId=requestAnimationFrame(loop);
}
function speedOf(ball){return Math.hypot(ball.vx,ball.vy);}
function currentArenaRadius(){
 const baseProgress=Math.min(elapsed/CONFIG.shrinkFullSeconds,1);let scale=1-.20*baseProgress;
 if(duelStartedAt!==null){const duelProgress=Math.min((elapsed-duelStartedAt)/CONFIG.duelShrinkSeconds,1);scale-=.24*duelProgress;}
 return arenaRadius*Math.max(CONFIG.minArenaScale,scale);
}
function loop(now){
 if(!running)return;if(document.hidden){animationId=0;return;}
 const targetMs=save.lowSpec?1000/30:1000/55;
 if(now-lastFrame<targetMs){animationId=requestAnimationFrame(loop);return;}
 const dt=Math.min((now-lastFrame)/1000,save.lowSpec?.055:.033);lastFrame=now;elapsed+=dt;update(dt);draw();
 let aliveCount=0,lastAlive=null;for(const ball of balls)if(ball.alive){aliveCount++;lastAlive=ball;}
 if(aliveCount<=1){finishGame(lastAlive);return;}
 animationId=requestAnimationFrame(loop);
}
function update(dt){
 const safeRadius=currentArenaRadius();let active=0;
 for(const ball of balls){if(!ball.alive)continue;active++;ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.hitFlash=Math.max(0,ball.hitFlash-dt);
  const dx=ball.x-center.x,dy=ball.y-center.y,dist=Math.hypot(dx,dy),limit=safeRadius-ball.radius;
  if(dist>limit){const nx=dx/dist,ny=dy/dist;ball.x=center.x+nx*limit;ball.y=center.y+ny*limit;const dot=ball.vx*nx+ball.vy*ny;if(dot>0){ball.vx-=2*dot*nx;ball.vy-=2*dot*ny;addSmallVariation(ball);}}
 }
 if(active<=2&&duelStartedAt===null)duelStartedAt=elapsed;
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
 if(now-last>=CONFIG.collisionDamageCooldown){const difference=speedA-speedB;if(Math.abs(difference)>8){if(difference>0)damageBall(b);else damageBall(a);a.lastHit.set(b.id,now);b.lastHit.set(a.id,now);}}
}
function addSmallVariation(ball){
 const angle=(Math.random()-.5)*.10,cos=Math.cos(angle),sin=Math.sin(angle),vx=ball.vx*cos-ball.vy*sin,vy=ball.vx*sin+ball.vy*cos;ball.vx=vx;ball.vy=vy;
 const speed=speedOf(ball),cap=Math.max(45,Math.min(235,speed));if(speed>0){ball.vx=ball.vx/speed*cap;ball.vy=ball.vy/speed*cap;}
}
function damageBall(target){if(!target.alive||target.hp<=0)return;target.hp--;target.hitFlash=.22;playEffect("impact");if(target.hp<=0){target.hp=0;target.alive=false;}updateHud();}
function updateHud(){
 let aliveCount=0;const legend=$("legend");legend.replaceChildren();
 for(const ball of balls){if(ball.alive)aliveCount++;const item=document.createElement("div"),dot=document.createElement("span"),name=document.createElement("span"),hp=document.createElement("b");
  item.className=`legend-item${ball.alive?"":" eliminated"}`;dot.className="legend-dot";dot.style.background=ball.color;name.textContent=ball.name;hp.textContent=`${ball.hp} HP`;item.append(dot,name,hp);legend.append(item);
 }
 $("remainingCount").textContent=`${aliveCount} / 6`;
}
function draw(){
 const rect=canvas.getBoundingClientRect(),width=rect.width,height=rect.height;if(!width||!height)return;ctx.clearRect(0,0,width,height);
 if(backgroundCanvas)ctx.drawImage(backgroundCanvas,0,0,width,height);
 const radius=currentArenaRadius(),arena=itemById(arenaItems,save.arena);
 ctx.save();ctx.beginPath();ctx.arc(center.x,center.y,radius,0,Math.PI*2);ctx.fillStyle="#0b1729";ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=arena.color+"cc";
 if(!save.lowSpec){ctx.shadowColor=arena.color;ctx.shadowBlur=20;}ctx.stroke();ctx.shadowBlur=0;
 ctx.setLineDash([4,10]);ctx.lineWidth=1;ctx.strokeStyle=arena.color+"55";ctx.beginPath();ctx.arc(center.x,center.y,radius-13,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.restore();
 for(const ball of balls)drawBall(ball);
 ctx.save();ctx.fillStyle="#8da4c255";ctx.font="700 9px Inter,sans-serif";ctx.textAlign="center";ctx.fillText(duelStartedAt===null?"ARENA TƏDRİCƏN KİÇİLİR":"SON İKİ TOP • ARENA SÜRƏTLƏ KİÇİLİR",center.x,center.y+radius+22);ctx.restore();
}
function drawBall(ball){
 if(!ball.alive)return;const radius=ball.radius;ctx.save();ctx.translate(Math.round(ball.x),Math.round(ball.y));
 if(ball.hitFlash>0){ctx.beginPath();ctx.arc(0,0,radius+8,0,Math.PI*2);ctx.fillStyle=`rgba(255,255,255,${ball.hitFlash*1.5})`;ctx.fill();}
 if(!save.lowSpec){ctx.shadowColor=ball.color;ctx.shadowBlur=14;}
 const gradient=ctx.createRadialGradient(-radius*.35,-radius*.4,2,0,0,radius*1.25);gradient.addColorStop(0,"#ffffff");gradient.addColorStop(.18,ball.color);gradient.addColorStop(1,shadeColor(ball.color,-65));
 ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fillStyle=gradient;ctx.fill();ctx.shadowBlur=0;
 const source=ball.id===0?selectedBallImage():null,image=source?(source===playerImageObjectUrl?playerImage:loadRemoteImage(source)):null;
 if(image&&image.complete&&image.naturalWidth){ctx.save();ctx.beginPath();ctx.arc(0,0,radius-1,0,Math.PI*2);ctx.clip();ctx.drawImage(image,-radius,-radius,radius*2,radius*2);const overlay=ctx.createRadialGradient(-radius*.38,-radius*.42,1,0,0,radius*1.25);overlay.addColorStop(0,"#ffffff66");overlay.addColorStop(.55,"#ffffff00");overlay.addColorStop(1,"#0009");ctx.fillStyle=overlay;ctx.fillRect(-radius,-radius,radius*2,radius*2);ctx.restore();}
 else{ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.fillStyle=gradient;ctx.fill();}
 ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.lineWidth=1.5;ctx.strokeStyle="#ffffffaa";ctx.stroke();
 for(let i=0;i<3;i++){ctx.beginPath();ctx.arc((i-1)*8,-radius-9,2.2,0,Math.PI*2);ctx.fillStyle=i<ball.hp?"#ffffff":"#ffffff35";ctx.fill();}
 ctx.fillStyle="#eaf5ff";ctx.font="700 8px Inter,sans-serif";ctx.textAlign="center";ctx.fillText(ball.id===0?shortName(save.playerName):`B${ball.id}`,0,radius+12);ctx.restore();
}
function shortName(value){return value.length>8?`${value.slice(0,7)}…`:value;}
function shadeColor(hex,amount){const value=hex.replace("#",""),num=parseInt(value,16);let red=(num>>16)+amount,green=((num>>8)&255)+amount,blue=(num&255)+amount;red=clamp(red,0,255);green=clamp(green,0,255);blue=clamp(blue,0,255);return`rgb(${red},${green},${blue})`;}
function finishGame(lastBall){
 stopGame();save.coins+=2500;persist();playEffect("win");
 const orb=$("winnerOrb"),title=$("resultTitle"),text=$("resultText"),winnerColor=lastBall?lastBall.color:"#aab6ca";
 orb.style.setProperty("--winner",winnerColor);title.style.setProperty("--winner",winnerColor);
 if(lastBall){title.textContent=lastBall.id===0?"SƏN QALİB GƏLDİN!":"BOT QALİB GƏLDİ";text.textContent=`${lastBall.name} arenada ${lastBall.hp} canla sağ qaldı.`;if(lastBall.id===0){orb.style.backgroundImage=`${cssUrl(selectedBallImage())},linear-gradient(135deg,${winnerColor},#182742)`;}else orb.style.backgroundImage="none";}
 else{title.textContent="HEÇ-HEÇƏ";text.textContent="Bu raundda sağ qalan top olmadı.";orb.style.backgroundImage="none";}
 showScreen("resultScreen");
}

function renderShop(){
 const list=shopTab==="balls"?ballItems:arenaItems,owned=shopTab==="balls"?save.ownedBalls:save.ownedArenas,equipped=shopTab==="balls"?save.ball:save.arena,container=$("shopItems");container.replaceChildren();
 for(const item of list){const isOwned=owned.includes(item.id),isEquipped=equipped===item.id,card=document.createElement("article"),art=document.createElement("div"),name=document.createElement("b"),description=document.createElement("small"),button=document.createElement("button");
  card.className="shop-card";art.className=`item-art${shopTab==="arenas"?" arena-art":""}`;art.style.setProperty("--glow",item.color);art.style.setProperty("--art-color",item.color);
  if(shopTab==="balls"){const fallback=`radial-gradient(circle at 30% 25%,#fff,${item.color} 40%,${shadeColor(item.color,-65)})`;art.style.backgroundImage=`${cssUrl(item.image)},${fallback}`;}
  name.textContent=item.name;description.textContent=item.desc;button.dataset.item=item.id;button.className=isEquipped?"equipped":"";button.disabled=!isOwned&&save.coins<item.price;button.textContent=isEquipped?"İSTİFADƏ OLUNUR":isOwned?"TƏCHİZ ET":`🪙 ${item.price.toLocaleString("en-US")}`;
  card.append(art,name,description,button);container.append(card);
 }
}
function openShop(tab="balls"){shopTab=tab;document.querySelectorAll(".shop-tab").forEach(button=>button.classList.toggle("active",button.dataset.tab===tab));renderShop();showScreen("shopScreen");}
$("shopItems").addEventListener("click",event=>{
 const button=event.target.closest("button[data-item]");if(!button)return;
 const list=shopTab==="balls"?ballItems:arenaItems,owned=shopTab==="balls"?save.ownedBalls:save.ownedArenas,item=list.find(value=>value.id===button.dataset.item);if(!item)return;
 if(!owned.includes(item.id)){if(save.coins<item.price)return;save.coins-=item.price;owned.push(item.id);}
 if(shopTab==="balls"){save.ball=item.id;chosenColor=item.color;if(save.customImageMode!=="skin")save.customImageMode="skin";loadStoredAvatar();}
 else save.arena=item.id;
 persist();updateMenuPreview();renderShop();playEffect("click");
});

function openAvatarDb(){
 return new Promise((resolve,reject)=>{
  if(!("indexedDB" in window)){reject(new Error("IndexedDB yoxdur"));return;}
  const request=indexedDB.open(AVATAR_DB,1);request.onupgradeneeded=()=>request.result.createObjectStore("images");request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error("Yaddaş açıla bilmədi"));
 });
}
async function saveAvatarBlob(blob){const db=await openAvatarDb();return new Promise((resolve,reject)=>{const transaction=db.transaction("images","readwrite");transaction.objectStore("images").put(blob,"player");transaction.oncomplete=()=>{db.close();resolve();};transaction.onerror=()=>{db.close();reject(transaction.error||new Error("Şəkil saxlanmadı"));};});}
async function deleteAvatarBlob(){try{const db=await openAvatarDb();await new Promise((resolve,reject)=>{const transaction=db.transaction("images","readwrite");transaction.objectStore("images").delete("player");transaction.oncomplete=resolve;transaction.onerror=()=>reject(transaction.error);});db.close();}catch{}}
async function readAvatarBlob(){const db=await openAvatarDb();return new Promise((resolve,reject)=>{const request=db.transaction("images","readonly").objectStore("images").get("player");request.onsuccess=()=>{const blob=request.result||null;db.close();resolve(blob);};request.onerror=()=>{db.close();reject(request.error||new Error("Şəkil oxunmadı"));};});}
async function makeSmallImage(file){
 let bitmap=null,source=file;
 try{if("createImageBitmap" in window){bitmap=await createImageBitmap(file);source=bitmap;}}
 catch{source=await imageFromFile(file);}
 const width=source.width||source.naturalWidth,height=source.height||source.naturalHeight;if(!width||!height)throw new Error("Şəkil açıla bilmədi");
 const scale=Math.min(1,256/Math.max(width,height)),targetWidth=Math.max(1,Math.round(width*scale)),targetHeight=Math.max(1,Math.round(height*scale)),small=document.createElement("canvas");small.width=targetWidth;small.height=targetHeight;small.getContext("2d").drawImage(source,0,0,targetWidth,targetHeight);if(bitmap)bitmap.close();
 const result=await new Promise(resolve=>small.toBlob(resolve,"image/webp",.82));return result||file;
}
function imageFromFile(file){return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),image=new Image();image.onload=()=>{URL.revokeObjectURL(url);resolve(image);};image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("Şəkil açıla bilmədi"));};image.src=url;});}
function setPlayerImageBlob(blob){if(playerImageObjectUrl)URL.revokeObjectURL(playerImageObjectUrl);playerImageObjectUrl=URL.createObjectURL(blob);playerImage=new Image();playerImage.onload=()=>{updateMenuPreview();if(running)draw();};playerImage.onerror=()=>{playerImage=null;setProfileStatus("Bu şəkli açmaq olmadı; ehtiyat naxış göstəriləcək.",true);};playerImage.src=playerImageObjectUrl;}
async function loadStoredAvatar(){
 if(save.customImageMode!=="local"){if(save.customImageMode!=="session"){playerImage=null;if(playerImageObjectUrl){URL.revokeObjectURL(playerImageObjectUrl);playerImageObjectUrl="";}}updateMenuPreview();return;}
 try{const blob=await readAvatarBlob();if(blob)setPlayerImageBlob(blob);else{save.customImageMode="skin";persist();setProfileStatus("Saxlanmış şəkil tapılmadı; skin istifadə olunur.",true);}}
 catch{save.customImageMode="skin";persist();setProfileStatus("Brauzer şəkil yaddaşını aça bilmədi; skin istifadə olunur.",true);}
 updateMenuPreview();
}
$("localImageInput").addEventListener("change",async event=>{
 const file=event.target.files&&event.target.files[0];if(!file)return;event.target.value="";
 if(!file.type.startsWith("image/")){setProfileStatus("PNG, JPG, WEBP və ya GIF şəkli seç.",true);return;}
 if(file.size>CONFIG.avatarLimit){setProfileStatus("Şəkil 8 MB-dan kiçik olmalıdır.",true);return;}
 setProfileStatus("Şəkil hazırlanır…");
 try{const blob=await makeSmallImage(file);await saveAvatarBlob(blob);save.customImageMode="local";save.customImageUrl="";persist();setPlayerImageBlob(blob);$("imageUrlInput").value="";setProfileStatus("Şəkil kiçildildi və bu brauzerdə saxlandı.");updateMenuPreview();}
 catch{save.customImageMode="session";const url=URL.createObjectURL(file);if(playerImageObjectUrl)URL.revokeObjectURL(playerImageObjectUrl);playerImageObjectUrl=url;playerImage=new Image();playerImage.onload=()=>{updateMenuPreview();if(running)draw();};playerImage.src=url;setProfileStatus("Şəkil bu dəfəlik açıldı; brauzer onu yadda saxlaya bilmədi.",true);updateMenuPreview();}
});
$("applyImageUrl").addEventListener("click",()=>{
 const value=$("imageUrlInput").value.trim(),url=safeHttps(value);if(!url){setProfileStatus("Şəkil linki https:// ilə başlamalıdır.",true);return;}
 save.customImageMode="url";save.customImageUrl=url;persist();playerImage=null;if(playerImageObjectUrl){URL.revokeObjectURL(playerImageObjectUrl);playerImageObjectUrl="";}
 setProfileStatus("Link seçildi. Şəkil gəlməsə ehtiyat skin göstəriləcək.");
 loadRemoteImage(url,loaded=>{if(loaded)setProfileStatus("İnternet şəkli yükləndi.");else setProfileStatus("Şəkil yüklənmədi; linki yoxla və ya skin seç.",true);});updateMenuPreview();playEffect("click");
});
$("clearImageButton").addEventListener("click",()=>{
 save.customImageMode="skin";save.customImageUrl="";persist();playerImage=null;if(playerImageObjectUrl){URL.revokeObjectURL(playerImageObjectUrl);playerImageObjectUrl="";}deleteAvatarBlob();$("imageUrlInput").value="";setProfileStatus("Mağazadan seçilmiş top skinindən istifadə olunur.");updateMenuPreview();playEffect("click");
});
$("saveProfileButton").addEventListener("click",()=>{
 save.playerName=$("playerName").value.trim().slice(0,16)||"Oyunçu";$("playerName").value=save.playerName;persist();updateMenuPreview();setProfileStatus("Oyunçu adı yadda saxlandı.");playEffect("click");
});
$("playerName").addEventListener("keydown",event=>{if(event.key==="Enter")$("saveProfileButton").click();});

function applyAudioSettings(){
 if(musicGain&&audioContext)musicGain.gain.setTargetAtTime(save.musicOn?save.musicVolume/100*.34:0,audioContext.currentTime,.08);
 if(sfxGain&&audioContext)sfxGain.gain.setTargetAtTime(save.sfxOn?save.sfxVolume/100*.7:0,audioContext.currentTime,.04);
 $("musicVolumeValue").textContent=`${save.musicVolume}%`;$("sfxVolumeValue").textContent=`${save.sfxVolume}%`;
 $("musicVolume").value=save.musicVolume;$("sfxVolume").value=save.sfxVolume;
 for(const [id,value] of [["musicToggle",save.musicOn],["sfxToggle",save.sfxOn]]){$(id).textContent=value?"AÇIQ":"SÖNÜB";$(id).classList.toggle("off",!value);$(id).setAttribute("aria-pressed",String(value));}
 if(save.musicOn)startMusic();else{if(musicTimer){clearInterval(musicTimer);musicTimer=0;}}
}
function unlockAudio(){
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;if(!AudioContextClass)return;
 try{if(!audioContext){audioContext=new AudioContextClass();musicGain=audioContext.createGain();sfxGain=audioContext.createGain();musicGain.connect(audioContext.destination);sfxGain.connect(audioContext.destination);applyAudioSettings();}
  if(audioContext.state==="suspended")audioContext.resume().catch(()=>{});if(save.musicOn)startMusic();
 }catch{}
}
function startMusic(){if(!audioContext||!save.musicOn||musicTimer)return;playMusicNote();musicTimer=window.setInterval(playMusicNote,920);}
function playMusicNote(){
 if(!audioContext||audioContext.state!=="running"||!musicGain||!save.musicOn||document.hidden)return;
 const scale=[146.83,174.61,220,293.66,220,196,164.81,220],frequency=scale[musicNote++%scale.length],oscillator=audioContext.createOscillator(),gain=audioContext.createGain(),now=audioContext.currentTime;
 oscillator.type="sine";oscillator.frequency.setValueAtTime(frequency,now);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.20,now+.12);gain.gain.exponentialRampToValueAtTime(.0001,now+.85);oscillator.connect(gain);gain.connect(musicGain);oscillator.start(now);oscillator.stop(now+.9);
}
function playEffect(kind){
 if(!save.sfxOn)return;unlockAudio();if(!audioContext||audioContext.state!=="running"||!sfxGain)return;
 if(kind==="impact"&&performance.now()-lastImpactAt<110)return;if(kind==="impact")lastImpactAt=performance.now();
 const oscillator=audioContext.createOscillator(),gain=audioContext.createGain(),now=audioContext.currentTime;
 oscillator.type=kind==="impact"?"triangle":"sine";const start=kind==="impact"?155:kind==="win"?540:660;oscillator.frequency.setValueAtTime(start,now);oscillator.frequency.exponentialRampToValueAtTime(kind==="impact"?72:start*1.28,now+.16);
 gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(kind==="impact"?.30:.16,now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+(kind==="win"?.36:.19));oscillator.connect(gain);gain.connect(sfxGain);oscillator.start(now);oscillator.stop(now+(kind==="win"?.38:.21));
}
$("musicToggle").addEventListener("click",()=>{save.musicOn=!save.musicOn;persist();unlockAudio();applyAudioSettings();playEffect("click");});
$("sfxToggle").addEventListener("click",()=>{save.sfxOn=!save.sfxOn;persist();unlockAudio();applyAudioSettings();playEffect("click");});
$("musicVolume").addEventListener("input",event=>{save.musicVolume=Number(event.target.value);applyAudioSettings();persist();});
$("sfxVolume").addEventListener("input",event=>{save.sfxVolume=Number(event.target.value);applyAudioSettings();persist();});
$("lowSpecToggle").addEventListener("change",event=>{save.lowSpec=event.target.checked;document.body.classList.toggle("low-spec",save.lowSpec);persist();if(!$("gameScreen").classList.contains("hidden"))resizeCanvas();});

document.querySelectorAll(".shop-tab").forEach(button=>button.addEventListener("click",()=>openShop(button.dataset.tab)));
$("startButton").addEventListener("click",startGame);$("restartButton").addEventListener("click",startGame);$("playAgainButton").addEventListener("click",startGame);
$("menuButton").addEventListener("click",showMenu);$("shopButton").addEventListener("click",()=>openShop("balls"));$("settingsButton").addEventListener("click",()=>{showScreen("settingsScreen");});
$("shopBackButton").addEventListener("click",showMenu);$("settingsBackButton").addEventListener("click",showMenu);$("resultShopButton").addEventListener("click",()=>openShop("balls"));
window.addEventListener("resize",resizeCanvas);
document.addEventListener("visibilitychange",()=>{if(document.hidden){if(audioContext&&audioContext.state==="running")audioContext.suspend().catch(()=>{});return;}if(audioContext&&audioContext.state==="suspended")audioContext.resume().catch(()=>{});if(running){lastFrame=performance.now();animationId=requestAnimationFrame(loop);}if(save.musicOn)startMusic();});
document.addEventListener("pointerdown",unlockAudio,{once:true});
$("playerName").value=save.playerName;$("lowSpecToggle").checked=save.lowSpec;document.body.classList.toggle("low-spec",save.lowSpec);if(save.customImageMode==="url")$("imageUrlInput").value=save.customImageUrl;
applyAudioSettings();updateMenuPreview();for(const item of ballItems)loadRemoteImage(item.image);loadStoredAvatar();
})();
