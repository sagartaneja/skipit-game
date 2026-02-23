import { useState, useEffect, useRef, useCallback } from "react";

const W = 700, H = 270;
const GND = 192;
const PX  = 130;
const GRAVITY  = 0.68;
const JUMP_VEL = -13;
const SPD_FWD  = 4.2;
const SPD_BACK = 2.8;
const SAVE_MS  = 3000;
const DAY_PHASE = 600;

const WEATHER_EVENTS = [
  { at:0,    type:"clear" },
  { at:300,  type:"rain"  },
  { at:600,  type:"clear" },
  { at:900,  type:"snow"  },
  { at:1200, type:"clear" },
];
const WEATHER_CYCLE = 1200;

// ── Life obstacles ─────────────────────────────────────────────────────────────
const OBSTACLES = [
  { id:"loans",    label:"Student Loans",  emoji:"💸", w:52, h:52, color:"#7c3aed" },
  { id:"rent",     label:"Rent",           emoji:"🏠", w:46, h:48, color:"#dc2626" },
  { id:"anxiety",  label:"Anxiety",        emoji:"😰", w:58, h:44, color:"#374151" },
  { id:"taxes",    label:"Taxes",          emoji:"🧾", w:40, h:50, color:"#b45309" },
  { id:"car",      label:"Car Payment",    emoji:"🚗", w:54, h:36, color:"#0369a1" },
  { id:"inflation",label:"Inflation",      emoji:"📈", w:46, h:46, color:"#b91c1c" },
  { id:"mondays",  label:"Mondays",        emoji:"⏰", w:42, h:48, color:"#1e3a5f" },
  { id:"medical",  label:"Medical Bills",  emoji:"💊", w:38, h:52, color:"#065f46" },
  { id:"situationship", label:"Situationship", emoji:"💔", w:44, h:46, color:"#be185d" },
  { id:"doom",     label:"Doomscrolling",  emoji:"📱", w:36, h:54, color:"#1f2937" },
  { id:"burnout",  label:"Burnout",        emoji:"🔥", w:46, h:50, color:"#c2410c" },
  { id:"fomo",     label:"FOMO",           emoji:"🎉", w:48, h:44, color:"#7e22ce" },
];

const HIT_QUIPS  = ["oof.","same tbh 😬","it got you!","relatable 😭","we all do","yikes","🫂","big mood","been there","rip bestie"];
const SKIP_WORDS = ["SKIPPED!","DODGED!","NOPE 🙅","NOT TODAY","BYE 👋","FREE!","YASSS","SLAY 💅","ESCAPED!"];

function lerp(a,b,t){ return a+(b-a)*Math.max(0,Math.min(1,t)); }
function lerpColor(c1,c2,t){
  const h=s=>parseInt(s,16);
  return `rgb(${Math.round(lerp(h(c1.slice(1,3)),h(c2.slice(1,3)),t))},${Math.round(lerp(h(c1.slice(3,5)),h(c2.slice(3,5)),t))},${Math.round(lerp(h(c1.slice(5,7)),h(c2.slice(5,7)),t))})`;
}
function randBetween(a,b){ return Math.random()*(b-a)+a; }
function randItem(arr){ return arr[Math.floor(Math.random()*arr.length)]; }

const PALETTES = {
  day:   { skyTop:"#5ba3d9",skyBot:"#c2e8ff",ground1:"#7ec850",ground2:"#6ab040",road:"#7a7a8a",hillA:"#a8d89a",hillB:"#8ecc7e",treeTop:"#5fbb5a",treeMid:"#4aab44",treeDark:"#3d9638",trunk:"#a0785a",stars:0,moonAlpha:0 },
  dusk:  { skyTop:"#d4531a",skyBot:"#f7a85a",ground1:"#6da040",ground2:"#588530",road:"#5a5a6a",hillA:"#8ab870",hillB:"#72a85a",treeTop:"#3a9030",treeMid:"#2e7828",treeDark:"#245e20",trunk:"#7a5838",stars:0.3,moonAlpha:0.2 },
  night: { skyTop:"#060d1a",skyBot:"#0d1f38",ground1:"#2e5020",ground2:"#243e18",road:"#3a3a46",hillA:"#3a5830",hillB:"#2e4828",treeTop:"#1e4018",treeMid:"#182e12",treeDark:"#10200c",trunk:"#4a3020",stars:1,moonAlpha:0.85 },
  dawn:  { skyTop:"#8b3da8",skyBot:"#f4a060",ground1:"#58882a",ground2:"#466820",road:"#5e5e70",hillA:"#6ea858",hillB:"#5a9048",treeTop:"#427828",treeMid:"#365e20",treeDark:"#284818",trunk:"#7a5030",stars:0.5,moonAlpha:0.4 },
};

function blendPalette(d){
  const c=d%(DAY_PHASE*4);
  const phases=[["day","dusk"],["dusk","night"],["night","dawn"],["dawn","day"]];
  const [a,b]=phases[Math.floor(c/DAY_PHASE)];
  const t=(c%DAY_PHASE)/DAY_PHASE;
  const pa=PALETTES[a],pb=PALETTES[b],out={};
  for(const k of Object.keys(pa)) out[k]=typeof pa[k]==="string"?lerpColor(pa[k],pb[k],t):lerp(pa[k],pb[k],t);
  return out;
}
function getWeather(raw){
  const d=raw%WEATHER_CYCLE;
  let cur=WEATHER_EVENTS[0];
  for(const ev of WEATHER_EVENTS){ if(d>=ev.at) cur=ev; else break; }
  return cur.type;
}

// ── Obstacle drawing ──────────────────────────────────────────────────────────
function drawObstacleShape(ctx, obs){
  const {x,y,w,h,def,tilt}=obs;
  const cx=x+w/2, cy=y+h/2;
  ctx.save();
  if(tilt){ ctx.translate(cx,y+h); ctx.rotate(tilt); ctx.translate(-cx,-(y+h)); }

  ctx.shadowColor="rgba(0,0,0,0.22)";
  ctx.shadowBlur=8; ctx.shadowOffsetY=4;

  switch(def.id){
    case "loans":{
      // Stack of dollar bills
      ctx.fillStyle="#7c3aed";
      for(let i=2;i>=0;i--){
        ctx.fillStyle=i===0?"#6d28d9":i===1?"#7c3aed":"#8b5cf6";
        ctx.beginPath();ctx.roundRect(x+i*3,y+i*3,w-i*6,h*0.35,3);ctx.fill();
        ctx.fillStyle="rgba(255,255,255,0.5)";ctx.font="bold 9px monospace";ctx.textAlign="center";
        if(i===0) ctx.fillText("$$$",cx,y+h*0.26);
      }
      // chain
      ctx.strokeStyle="#a78bfa";ctx.lineWidth=2;
      for(let i=0;i<3;i++){
        ctx.beginPath();ctx.arc(cx-8+i*8,y+h*0.5,5,0,Math.PI*2);ctx.stroke();
      }
      ctx.fillStyle="#7c3aed";ctx.beginPath();ctx.roundRect(x+4,y+h*0.58,w-8,h*0.38,4);ctx.fill();
      ctx.fillStyle="rgba(255,255,255,0.8)";ctx.font="bold 8px sans-serif";ctx.textAlign="center";
      ctx.fillText(def.label,cx,y+h*0.82);
      break;
    }
    case "rent":{
      // Brick wall
      const brickColors=["#dc2626","#b91c1c","#ef4444"];
      for(let row=0;row<4;row++){
        const bh=h/4, offset=(row%2)*14;
        for(let col=-1;col<3;col++){
          ctx.fillStyle=brickColors[(row+col)%3];
          ctx.beginPath();ctx.roundRect(x+col*26-offset+1,y+row*bh+1,24,bh-2,2);ctx.fill();
        }
      }
      ctx.fillStyle="rgba(0,0,0,0.6)";ctx.beginPath();ctx.roundRect(x+4,y+h*0.35,w-8,h*0.3,3);ctx.fill();
      ctx.fillStyle="#fbbf24";ctx.font="bold 9px sans-serif";ctx.textAlign="center";
      ctx.fillText("RENT DUE",cx,y+h*0.56);
      break;
    }
    case "anxiety":{
      // Storm cloud
      ctx.fillStyle="#374151";
      ctx.beginPath();
      ctx.arc(cx-10,y+18,16,0,Math.PI*2);ctx.arc(cx+8,y+12,20,0,Math.PI*2);
      ctx.arc(cx-24,y+28,12,0,Math.PI*2);ctx.arc(cx+22,y+26,14,0,Math.PI*2);
      ctx.arc(cx,y+32,18,0,Math.PI*2);ctx.fill();
      // lightning
      ctx.fillStyle="#fbbf24";
      ctx.beginPath();ctx.moveTo(cx+2,y+28);ctx.lineTo(cx-6,y+42);ctx.lineTo(cx,y+42);ctx.lineTo(cx-4,y+h);ctx.lineTo(cx+10,y+38);ctx.lineTo(cx+4,y+38);ctx.closePath();ctx.fill();
      ctx.fillStyle="rgba(255,255,255,0.85)";ctx.font="bold 8px sans-serif";ctx.textAlign="center";
      break;
    }
    case "taxes":{
      // IRS envelope / form
      ctx.fillStyle="#92400e";ctx.beginPath();ctx.roundRect(x,y,w,h,4);ctx.fill();
      ctx.fillStyle="#fef3c7";ctx.beginPath();ctx.roundRect(x+3,y+3,w-6,h-6,3);ctx.fill();
      ctx.fillStyle="#b45309";ctx.font="bold 8px monospace";ctx.textAlign="center";
      ctx.fillText("IRS",cx,y+16);
      ctx.fillStyle="#374151";ctx.font="6px monospace";
      for(let i=0;i<4;i++){
        ctx.fillRect(x+8,y+20+i*8,w-16,2);
      }
      ctx.fillStyle="#dc2626";ctx.font="bold 9px sans-serif";
      ctx.fillText("TAXES",cx,y+h-8);
      break;
    }
    case "car":{
      // Broken down car
      ctx.fillStyle="#0369a1";
      ctx.beginPath();ctx.roundRect(x+4,y+h*0.45,w-8,h*0.4,5);ctx.fill();
      ctx.beginPath();ctx.roundRect(x+10,y+h*0.18,w-22,h*0.35,6);ctx.fill();
      ctx.fillStyle="rgba(147,210,255,0.7)";ctx.beginPath();ctx.roundRect(x+13,y+h*0.22,w-28,h*0.24,4);ctx.fill();
      // wheels (flat!)
      [[x+14,y+h*0.85],[x+w-14,y+h*0.85]].forEach(([wx,wy])=>{
        ctx.fillStyle="#1f2937";ctx.beginPath();ctx.ellipse(wx,wy,10,7,0,0,Math.PI*2);ctx.fill();
        ctx.fillStyle="#6b7280";ctx.beginPath();ctx.arc(wx,wy,4,0,Math.PI*2);ctx.fill();
      });
      // smoke
      ctx.fillStyle="rgba(156,163,175,0.6)";
      ctx.beginPath();ctx.arc(x+w-4,y+h*0.3,6,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.arc(x+w+2,y+h*0.18,9,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="rgba(255,255,255,0.85)";ctx.font="bold 7px sans-serif";ctx.textAlign="center";
      break;
    }
    case "inflation":{
      // Price tag with rocket arrow
      ctx.fillStyle="#dc2626";ctx.beginPath();ctx.roundRect(x,y+8,w,h-8,6);ctx.fill();
      ctx.fillStyle="#fef2f2";ctx.beginPath();ctx.roundRect(x+3,y+11,w-6,h-14,4);ctx.fill();
      ctx.fillStyle="#b91c1c";ctx.font="bold 10px monospace";ctx.textAlign="center";
      ctx.fillText("$$$",cx,y+h*0.48);
      // arrow up
      ctx.strokeStyle="#dc2626";ctx.lineWidth=2.5;
      ctx.beginPath();ctx.moveTo(cx,y+h*0.6);ctx.lineTo(cx,y+h*0.88);ctx.stroke();
      ctx.beginPath();ctx.moveTo(cx-6,y+h*0.7);ctx.lineTo(cx,y+h*0.55);ctx.lineTo(cx+6,y+h*0.7);ctx.stroke();
      ctx.fillStyle="rgba(0,0,0,0.7)";ctx.font="bold 8px sans-serif";
      // hole at top of tag
      ctx.fillStyle="#dc2626";ctx.beginPath();ctx.arc(cx,y+10,4,0,Math.PI*2);ctx.fill();
      break;
    }
    case "mondays":{
      // Alarm clock
      ctx.fillStyle="#1e3a5f";ctx.beginPath();ctx.arc(cx,cy,h/2-2,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#dbeafe";ctx.beginPath();ctx.arc(cx,cy,h/2-6,0,Math.PI*2);ctx.fill();
      // bells
      ctx.fillStyle="#1e3a5f";
      ctx.beginPath();ctx.arc(x+5,y+8,8,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.arc(x+w-5,y+8,8,0,Math.PI*2);ctx.fill();
      // clock hands - pointing at Monday morning (6:59 AM)
      ctx.strokeStyle="#1e3a5f";ctx.lineWidth=2.5;ctx.lineCap="round";
      ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx-2,cy-h*0.24);ctx.stroke(); // hour
      ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+h*0.22,cy+2);ctx.stroke(); // min
      ctx.fillStyle="#dc2626";ctx.font="bold 7px sans-serif";ctx.textAlign="center";
      ctx.fillText("MON",cx,cy+4);
      ctx.fillStyle="rgba(0,0,0,0.7)";ctx.font="bold 8px sans-serif";
      break;
    }
    case "medical":{
      // Pill bottle
      ctx.fillStyle="#065f46";ctx.beginPath();ctx.roundRect(x+8,y,w-16,h*0.25,3);ctx.fill();
      ctx.fillStyle="#d1fae5";ctx.beginPath();ctx.roundRect(x+4,y+h*0.22,w-8,h*0.72,4);ctx.fill();
      ctx.fillStyle="#065f46";ctx.beginPath();ctx.roundRect(x+8,y+h*0.32,w-16,h*0.18,2);ctx.fill();
      ctx.fillStyle="#ffffff";ctx.font="bold 7px monospace";ctx.textAlign="center";
      ctx.fillText("Rx",cx,y+h*0.46);
      // pills inside
      ["#f87171","#60a5fa","#34d399"].forEach((c,i)=>{
        ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(cx-8+i*8,y+h*0.72,5,3,0.3,0,Math.PI*2);ctx.fill();
      });
      ctx.fillStyle="rgba(0,0,0,0.7)";ctx.font="bold 7px sans-serif";
      break;
    }
    case "situationship":{
      // Broken heart
      ctx.fillStyle="#be185d";
      ctx.beginPath();
      ctx.moveTo(cx,y+h-4);
      ctx.bezierCurveTo(cx-w*0.5,y+h*0.55,x,y+4,cx-4,y+14);
      ctx.bezierCurveTo(cx-14,y+4,x,y+4,x,y+20);
      ctx.bezierCurveTo(x,y+8,cx-8,y+4,cx-4,y+14);ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx,y+h-4);
      ctx.bezierCurveTo(cx+w*0.5,y+h*0.55,x+w,y+4,cx+4,y+14);
      ctx.bezierCurveTo(cx+14,y+4,x+w,y+4,x+w,y+20);
      ctx.bezierCurveTo(x+w,y+8,cx+8,y+4,cx+4,y+14);ctx.fill();
      // crack down the middle
      ctx.strokeStyle="#fce7f3";ctx.lineWidth=2.5;
      ctx.beginPath();ctx.moveTo(cx,y+8);ctx.lineTo(cx-4,y+h*0.45);ctx.lineTo(cx+3,y+h*0.6);ctx.lineTo(cx-2,y+h-4);ctx.stroke();
      ctx.fillStyle="rgba(0,0,0,0.7)";ctx.font="bold 7px sans-serif";ctx.textAlign="center";
      break;
    }
    case "doom":{
      // Phone with doom spiral
      ctx.fillStyle="#111827";ctx.beginPath();ctx.roundRect(x+6,y,w-12,h,6);ctx.fill();
      ctx.fillStyle="#1f2937";ctx.beginPath();ctx.roundRect(x+9,y+6,w-18,h-16,4);ctx.fill();
      // doom spiral on screen
      ctx.strokeStyle="#6366f1";ctx.lineWidth=1.5;
      for(let r=4;r<18;r+=5){
        ctx.beginPath();ctx.arc(cx,cy-3,r,0,Math.PI*2);ctx.globalAlpha=0.6;ctx.stroke();
      }
      ctx.globalAlpha=1;
      ctx.fillStyle="#f87171";ctx.font="8px sans-serif";ctx.textAlign="center";
      ctx.fillText("📱",cx,cy+2);
      // home button
      ctx.fillStyle="#374151";ctx.beginPath();ctx.arc(cx,y+h-5,3,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="rgba(255,255,255,0.8)";ctx.font="bold 7px sans-serif";
      break;
    }
    case "burnout":{
      // Fire
      ctx.fillStyle="#c2410c";
      ctx.beginPath();ctx.moveTo(cx,y);ctx.bezierCurveTo(cx+w*0.4,y+h*0.2,cx+w*0.5,y+h*0.5,cx,y+h);
      ctx.bezierCurveTo(cx-w*0.5,y+h*0.5,cx-w*0.4,y+h*0.2,cx,y);ctx.fill();
      ctx.fillStyle="#f97316";
      ctx.beginPath();ctx.moveTo(cx,y+h*0.15);ctx.bezierCurveTo(cx+w*0.28,y+h*0.32,cx+w*0.32,y+h*0.6,cx,y+h);
      ctx.bezierCurveTo(cx-w*0.32,y+h*0.6,cx-w*0.28,y+h*0.32,cx,y+h*0.15);ctx.fill();
      ctx.fillStyle="#fbbf24";
      ctx.beginPath();ctx.moveTo(cx,y+h*0.35);ctx.bezierCurveTo(cx+w*0.15,y+h*0.5,cx+w*0.16,y+h*0.72,cx,y+h);
      ctx.bezierCurveTo(cx-w*0.16,y+h*0.72,cx-w*0.15,y+h*0.5,cx,y+h*0.35);ctx.fill();
      // tired face in fire
      ctx.fillStyle="rgba(0,0,0,0.5)";ctx.font="12px sans-serif";ctx.textAlign="center";
      ctx.fillText("😮‍💨",cx,cy+6);
      ctx.fillStyle="rgba(255,255,255,0.85)";ctx.font="bold 8px sans-serif";
      break;
    }
    case "fomo":{
      // Party you're not at
      ctx.fillStyle="#7e22ce";ctx.beginPath();ctx.roundRect(x,y+h*0.3,w,h*0.65,6);ctx.fill();
      ctx.fillStyle="#a855f7";ctx.beginPath();ctx.roundRect(x+3,y+h*0.33,w-6,h*0.58,4);ctx.fill();
      // confetti
      [["#f87171",cx-12,y+h*0.2],["#60a5fa",cx+8,y+h*0.15],["#fbbf24",cx-4,y+h*0.08],["#34d399",cx+16,y+h*0.25]].forEach(([c,ex,ey])=>{
        ctx.fillStyle=c;ctx.fillRect(ex-3,ey-3,6,6);
      });
      // party hat
      ctx.fillStyle="#f59e0b";
      ctx.beginPath();ctx.moveTo(cx,y+h*0.1);ctx.lineTo(cx-10,y+h*0.36);ctx.lineTo(cx+10,y+h*0.36);ctx.closePath();ctx.fill();
      ctx.fillStyle="rgba(255,255,255,0.9)";ctx.font="bold 9px sans-serif";ctx.textAlign="center";
      ctx.fillText("(you're not\ninvited)",cx,y+h*0.62);
      ctx.font="bold 8px sans-serif";ctx.fillStyle="rgba(255,255,255,0.85)";
      break;
    }
  }
  ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  ctx.textAlign="left";
  ctx.restore();
}

// ── Background drawing ────────────────────────────────────────────────────────
function drawStars(ctx,pal,frame){
  if(pal.stars<=0.05)return;
  ctx.save();
  const rng=n=>{let x=n*374761393%2147483647;x=(x^(x>>13))*1274126177%2147483647;return(x^(x>>16))/2147483647;};
  for(let i=0;i<80;i++){
    ctx.globalAlpha=pal.stars*(0.5+0.5*Math.sin(frame*0.04+i*1.37))*0.9;
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(rng(i*3+1)*W,rng(i*3+2)*(GND*0.75),rng(i*3+3)*1.5+0.5,0,Math.PI*2);ctx.fill();
  }ctx.restore();
}
function drawMoon(ctx,pal){
  if(pal.moonAlpha<=0.05)return;
  ctx.save();ctx.globalAlpha=pal.moonAlpha;
  ctx.fillStyle="#f0e8c8";ctx.beginPath();ctx.arc(W-80,45,22,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=lerpColor(PALETTES.night.skyBot,"#f0e8c8",0.15);ctx.beginPath();ctx.arc(W-72,38,18,0,Math.PI*2);ctx.fill();
  ctx.restore();
}
function drawSun(ctx,pal){
  const a=Math.max(0,1-pal.moonAlpha*3);if(a<=0.02)return;
  ctx.save();ctx.globalAlpha=a;
  const sg=ctx.createRadialGradient(80,46,4,80,46,38);
  sg.addColorStop(0,"#ffe066");sg.addColorStop(0.5,"#ffcc00");sg.addColorStop(1,"rgba(255,200,0,0)");
  ctx.fillStyle=sg;ctx.beginPath();ctx.arc(80,46,38,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#ffe066";ctx.beginPath();ctx.arc(80,46,20,0,Math.PI*2);ctx.fill();
  ctx.restore();
}
function drawCloud(ctx,x,y,s,style){
  const col=style==="rain"?"#7a8a9a":style==="snow"?"#c8d8e8":"#fff";
  ctx.save();ctx.globalAlpha=style==="rain"?0.85:0.75;ctx.fillStyle=col;
  ctx.beginPath();ctx.arc(x,y,22*s,0,Math.PI*2);ctx.arc(x+28*s,y-6*s,18*s,0,Math.PI*2);
  ctx.arc(x+52*s,y,22*s,0,Math.PI*2);ctx.arc(x+24*s,y+12*s,28*s,0,Math.PI*2);
  ctx.fill();ctx.restore();
}
function drawTree(ctx,x,pal){
  ctx.fillStyle=pal.trunk;ctx.fillRect(x-5,GND-60,10,32);
  [pal.treeTop,pal.treeMid,pal.treeDark].forEach((c,i)=>{
    ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(x,GND-120+i*14);ctx.lineTo(x+28-i*4,GND-60+i*6);ctx.lineTo(x-28+i*4,GND-60+i*6);ctx.closePath();ctx.fill();
  });
}
function drawSkater(ctx,px,py,frame,dir,ducking,stumble){
  const bob=dir!==0&&!ducking?Math.sin(frame*0.22)*1.8:0;
  const shk=stumble>0?Math.sin(frame*1.8)*2.5*(stumble/20):0;
  const bx=px+shk,by=py+bob;
  ctx.save();
  if(dir<0){ctx.translate(bx*2,0);ctx.scale(-1,1);}

  if(ducking){
    const grad=ctx.createLinearGradient(bx-24,0,bx+24,0);
    grad.addColorStop(0,"#ff6b6b");grad.addColorStop(0.5,"#ffd93d");grad.addColorStop(1,"#6bcb77");
    ctx.fillStyle=grad;ctx.beginPath();ctx.roundRect(bx-24,by+28,48,8,4);ctx.fill();
    ctx.fillStyle="rgba(255,255,255,0.35)";ctx.beginPath();ctx.roundRect(bx-20,by+29,40,3,2);ctx.fill();
    [[bx-14,by+40],[bx+14,by+40]].forEach(([wx,wy])=>{
      ctx.fillStyle="#555";ctx.beginPath();ctx.arc(wx,wy,6,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#aaa";ctx.beginPath();ctx.arc(wx,wy,2.5,0,Math.PI*2);ctx.fill();
    });
    ctx.strokeStyle="#4a3728";ctx.lineWidth=5;ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(bx-4,by+24);ctx.lineTo(bx-14,by+32);ctx.moveTo(bx+4,by+24);ctx.lineTo(bx+14,by+32);ctx.stroke();
    ctx.strokeStyle="#3a5bcd";ctx.lineWidth=6;
    ctx.beginPath();ctx.moveTo(bx-4,by+16);ctx.lineTo(bx-14,by+26);ctx.moveTo(bx+4,by+16);ctx.lineTo(bx+14,by+26);ctx.stroke();
    ctx.fillStyle="#ff6b6b";ctx.beginPath();ctx.roundRect(bx-9,by+10,18,14,4);ctx.fill();
    ctx.fillStyle="#ffd93d";ctx.fillRect(bx-9,by+15,18,4);
    ctx.strokeStyle="#ff6b6b";ctx.lineWidth=5;
    ctx.beginPath();ctx.moveTo(bx+6,by+14);ctx.lineTo(bx+22,by+12);ctx.moveTo(bx-6,by+14);ctx.lineTo(bx-22,by+12);ctx.stroke();
    ctx.fillStyle="#f4c4a1";ctx.beginPath();ctx.arc(bx+22,by+12,4,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(bx-22,by+12,4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#f4c4a1";ctx.beginPath();ctx.arc(bx,by+6,10,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#6bcb77";ctx.beginPath();ctx.arc(bx,by+4,10,Math.PI,0);ctx.fill();
    ctx.fillStyle="#4aab44";ctx.fillRect(bx-10,by+4,20,5);
    ctx.strokeStyle="#2d2d2d";ctx.lineWidth=1.8;
    ctx.beginPath();ctx.moveTo(bx+1,by+5);ctx.lineTo(bx+7,by+5);ctx.stroke();
    ctx.beginPath();ctx.moveTo(bx-1,by+5);ctx.lineTo(bx-7,by+5);ctx.stroke();
  } else {
    const grad=ctx.createLinearGradient(bx-24,0,bx+24,0);
    grad.addColorStop(0,"#ff6b6b");grad.addColorStop(0.5,"#ffd93d");grad.addColorStop(1,"#6bcb77");
    ctx.fillStyle=grad;ctx.beginPath();ctx.roundRect(bx-24,by+28,48,8,4);ctx.fill();
    ctx.fillStyle="rgba(255,255,255,0.35)";ctx.beginPath();ctx.roundRect(bx-20,by+29,40,3,2);ctx.fill();
    [[bx-14,by+40],[bx+14,by+40]].forEach(([wx,wy])=>{
      ctx.fillStyle="#555";ctx.beginPath();ctx.arc(wx,wy,6,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#aaa";ctx.beginPath();ctx.arc(wx,wy,2.5,0,Math.PI*2);ctx.fill();
    });
    ctx.strokeStyle="#4a3728";ctx.lineWidth=5;ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(bx-4,by+24);ctx.lineTo(bx-10,by+36);ctx.moveTo(bx+4,by+24);ctx.lineTo(bx+10,by+36);ctx.stroke();
    ctx.strokeStyle="#3a5bcd";ctx.lineWidth=6;
    ctx.beginPath();ctx.moveTo(bx-4,by+14);ctx.lineTo(bx-10,by+26);ctx.moveTo(bx+4,by+14);ctx.lineTo(bx+10,by+26);ctx.stroke();
    ctx.fillStyle="#ff6b6b";ctx.beginPath();ctx.roundRect(bx-9,by+2,18,18,4);ctx.fill();
    ctx.fillStyle="#ffd93d";ctx.fillRect(bx-9,by+9,18,4);
    const sw=dir!==0?Math.sin(frame*0.22)*8:6;
    ctx.strokeStyle="#ff6b6b";ctx.lineWidth=5;
    ctx.beginPath();ctx.moveTo(bx-8,by+5);ctx.lineTo(bx-18,by+14+sw);ctx.moveTo(bx+8,by+5);ctx.lineTo(bx+18,by+14-sw);ctx.stroke();
    ctx.fillStyle="#f4c4a1";
    [[bx-18,by+14+sw],[bx+18,by+14-sw]].forEach(([hx,hy])=>{ctx.beginPath();ctx.arc(hx,hy,4,0,Math.PI*2);ctx.fill();});
    ctx.fillStyle="#f4c4a1";ctx.beginPath();ctx.arc(bx,by-5,11,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#6bcb77";ctx.beginPath();ctx.arc(bx,by-7,11,Math.PI,0);ctx.fill();
    ctx.fillStyle="#4aab44";ctx.fillRect(bx-11,by-7,22,5);
    if(stumble>12){
      ctx.strokeStyle="#2d2d2d";ctx.lineWidth=1.8;
      ctx.beginPath();ctx.moveTo(bx+2,by-6);ctx.lineTo(bx+6,by-2);ctx.stroke();
      ctx.beginPath();ctx.moveTo(bx+6,by-6);ctx.lineTo(bx+2,by-2);ctx.stroke();
    } else {
      ctx.fillStyle="#2d2d2d";ctx.beginPath();ctx.arc(bx+4,by-4,2,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(bx+5,by-5,0.8,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle="#2d2d2d";ctx.lineWidth=1.5;
      ctx.beginPath();ctx.arc(bx+1,by-1,4,0.1,Math.PI-0.1);ctx.stroke();
    }
  }
  ctx.restore();
}
function drawRain(ctx,drops){
  ctx.save();ctx.strokeStyle="rgba(174,214,241,0.7)";ctx.lineWidth=1.5;
  drops.forEach(d=>{ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x-1,d.y+d.len);ctx.stroke();});ctx.restore();
}
function drawSnow(ctx,flakes){
  ctx.save();
  flakes.forEach(f=>{ctx.globalAlpha=f.alpha;ctx.fillStyle="#e8f4ff";ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill();});
  ctx.restore();
}

function drawScene(ctx,g){
  const {pal,weather,worldX,frame}=g;
  const sky=ctx.createLinearGradient(0,0,0,GND);
  sky.addColorStop(0,pal.skyTop);sky.addColorStop(1,pal.skyBot);
  ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  drawStars(ctx,pal,frame);drawMoon(ctx,pal);drawSun(ctx,pal);

  const cStyle=weather==="rain"?"rain":weather==="snow"?"snow":"normal";
  const co=(worldX*0.08)%(W+260);
  [{x:420,y:40,s:0.85},{x:160,y:52,s:0.65},{x:720,y:38,s:0.78},{x:980,y:44,s:0.7}]
    .forEach(c=>drawCloud(ctx,c.x-co,c.y,c.s,cStyle));

  const ho=(worldX*0.12)%(W+260);
  ctx.fillStyle=pal.hillA;
  for(let hx=-ho-200;hx<W+200;hx+=260){ctx.beginPath();ctx.ellipse(hx+120,GND,140,44,0,Math.PI,0,true);ctx.fill();}
  ctx.fillStyle=pal.hillB;
  for(let hx=-ho+100;hx<W+200;hx+=320){ctx.beginPath();ctx.ellipse(hx+60,GND,90,32,0,Math.PI,0,true);ctx.fill();}

  const to=(worldX*0.28)%(W+120);
  for(let tx=-to;tx<W+120;tx+=220) drawTree(ctx,tx+160,pal);

  if(weather==="snow"){ctx.fillStyle="rgba(230,240,255,0.55)";ctx.fillRect(0,GND-3,W,8);}

  const ground=ctx.createLinearGradient(0,GND,0,H);
  ground.addColorStop(0,pal.ground1);ground.addColorStop(0.15,pal.ground2);
  ground.addColorStop(0.16,weather==="snow"?"#c8d8e8":"#c8a96e");ground.addColorStop(1,weather==="snow"?"#a8c0d0":"#b8925e");
  ctx.fillStyle=ground;ctx.fillRect(0,GND,W,H-GND);

  ctx.fillStyle=pal.road;ctx.fillRect(0,GND+8,W,38);
  ctx.fillStyle=pal.moonAlpha>0.4?"#a0a010":"#f0d060";
  ctx.fillRect(0,GND+8,W,3);ctx.fillRect(0,GND+43,W,3);
  const dash=(worldX*1.0)%80;
  ctx.fillStyle="rgba(255,255,255,0.7)";
  for(let x=-dash;x<W;x+=80) ctx.fillRect(x,GND+24,44,3);

  if(weather==="rain"){ctx.fillStyle="rgba(80,100,120,0.18)";ctx.fillRect(0,0,W,H);}
  if(weather==="snow"){ctx.fillStyle="rgba(200,220,240,0.12)";ctx.fillRect(0,0,W,H);}

  // Draw obstacles
  g.obstacles.forEach(obs=>{
    obs.y=GND-obs.def.h;
    drawObstacleShape(ctx,obs);
    // emoji float above
    ctx.font="20px sans-serif";ctx.textAlign="center";
    ctx.fillText(obs.def.emoji,obs.x+obs.def.w/2,obs.y-10);
    // label with strong outline
    ctx.font="bold 13px 'Arial Rounded MT Bold',Arial,sans-serif";
    ctx.textAlign="center";
    ctx.strokeStyle="rgba(255,255,255,0.95)";ctx.lineWidth=4;ctx.lineJoin="round";
    ctx.strokeText(obs.def.label,obs.x+obs.def.w/2,obs.y-26);
    ctx.fillStyle="#1f2937";
    ctx.fillText(obs.def.label,obs.x+obs.def.w/2,obs.y-26);
    ctx.textAlign="left";
  });

  drawSkater(ctx,g.player.x,g.player.y,frame,g.dir,g.ducking,g.stumble);

  // Sparkle particles
  ctx.save();
  g.particles.forEach(p=>{ctx.globalAlpha=p.life;ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();});
  ctx.restore();

  // Floating texts (SKIPPED! / quips)
  ctx.save();
  g.floatTexts.forEach(ft=>{
    ctx.globalAlpha=ft.life;
    ctx.font=`bold ${ft.size}px 'Arial Rounded MT Bold',Arial,sans-serif`;
    ctx.textAlign="center";
    ctx.fillStyle=ft.color;
    ctx.strokeStyle="rgba(255,255,255,0.8)";ctx.lineWidth=3;
    ctx.strokeText(ft.text,ft.x,ft.y);
    ctx.fillText(ft.text,ft.x,ft.y);
  });
  ctx.restore();

  if(weather==="rain") drawRain(ctx,g.weatherParticles);
  if(weather==="snow") drawSnow(ctx,g.weatherParticles);

  // ── HUD ──
  const nightMode=pal.moonAlpha>0.4;
  // Skipped counter (big, left)
  ctx.fillStyle=nightMode?"rgba(255,255,255,0.12)":"rgba(255,255,255,0.88)";
  ctx.beginPath();ctx.roundRect(12,10,150,58,12);ctx.fill();
  ctx.fillStyle="#6bcb77";ctx.font="bold 22px 'Arial Rounded MT Bold',Arial,sans-serif";
  ctx.textAlign="left";ctx.fillText(`${g.skipped}`,22,38);
  ctx.fillStyle=nightMode?"rgba(255,255,255,0.6)":"#888";
  ctx.font="10px Arial,sans-serif";ctx.fillText("responsibilities",22,52);ctx.fillText("skipped 🛹",22,64);

  // Distance (right)
  ctx.fillStyle=nightMode?"rgba(255,255,255,0.12)":"rgba(255,255,255,0.88)";
  ctx.beginPath();ctx.roundRect(W-150,10,138,58,12);ctx.fill();
  ctx.fillStyle=nightMode?"#fff":"#ff6b6b";
  ctx.font="bold 20px 'Arial Rounded MT Bold',Arial,sans-serif";
  ctx.textAlign="right";ctx.fillText(`${Math.abs(Math.round(g.position)).toLocaleString()}m`,W-14,36);
  ctx.fillStyle=nightMode?"rgba(255,255,255,0.5)":"#aaa";
  ctx.font="10px Arial,sans-serif";
  ctx.fillText("from start",W-14,52);
  ctx.fillText(`${g.dir>0?"forward →":g.dir<0?"← back":g.ducking?"ducking":"still"}`,W-14,65);
  ctx.textAlign="left";

  if(Math.abs(g.position)<30&&g.dir===0&&g.frame<260){
    ctx.fillStyle="rgba(0,0,0,0.3)";ctx.font="12px Arial,sans-serif";ctx.textAlign="center";
    ctx.fillText("→ skate forward to face life's challenges",W/2,H-10);ctx.textAlign="left";
  }
}

function drawPauseOverlay(ctx){
  ctx.fillStyle="rgba(0,0,0,0.45)";ctx.fillRect(0,0,W,H);
  ctx.fillStyle="rgba(255,255,255,0.95)";ctx.beginPath();ctx.roundRect(W/2-120,H/2-42,240,84,18);ctx.fill();
  ctx.fillStyle="#555";ctx.font="bold 22px 'Arial Rounded MT Bold',Arial,sans-serif";
  ctx.textAlign="center";ctx.fillText("⏸  Paused",W/2,H/2+4);
  ctx.fillStyle="#aaa";ctx.font="12px Arial,sans-serif";
  ctx.fillText("press ← → or tap to resume",W/2,H/2+26);ctx.textAlign="left";
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function SkipIt(){
  const canvasRef   = useRef(null);
  const rafRef      = useRef(null);
  const gameRef     = useRef(null);
  const keysRef     = useRef({left:false,right:false,down:false});
  const pausedRef   = useRef(false);
  const lastSaveRef = useRef(Date.now());

  const [ready,   setReady]   = useState(false);
  const [started, setStarted] = useState(false);
  const [paused,  setPaused]  = useState(false);

  useEffect(()=>{
    (async()=>{
      let pos=0,wx=0,skipped=0;
      try{const r=await window.storage.get("skipit_v1");if(r){const d=JSON.parse(r.value);pos=d.position||0;wx=d.worldX||0;skipped=d.skipped||0;}}catch(e){}
      gameRef.current={
        player:{x:PX,y:GND-50,vy:0,onGround:true,jumps:0},
        obstacles:[],particles:[],weatherParticles:[],floatTexts:[],
        position:pos,worldX:wx,skipped,
        dir:0,ducking:false,frame:0,stumble:0,
        nextObs:1400,
        pal:blendPalette(Math.abs(pos)),
        weather:getWeather(Math.abs(pos)),
      };
      setReady(true);
    })();
  },[]);

  const saveState=useCallback(()=>{
    const g=gameRef.current;if(!g)return;
    (async()=>{try{await window.storage.set("skipit_v1",JSON.stringify({position:g.position,worldX:g.worldX,skipped:g.skipped}));}catch(e){}})();
  },[]);

  const pause  = useCallback(()=>{if(pausedRef.current)return;pausedRef.current=true;setPaused(true);saveState();},[saveState]);
  const resume = useCallback(()=>{if(!pausedRef.current)return;pausedRef.current=false;setPaused(false);},[]);

  useEffect(()=>{
    if(!started)return;
    const onHide=()=>{if(document.hidden)pause();};
    const onBlur=()=>pause();
    document.addEventListener("visibilitychange",onHide);
    window.addEventListener("blur",onBlur);
    return()=>{document.removeEventListener("visibilitychange",onHide);window.removeEventListener("blur",onBlur);};
  },[started,pause]);

  const jumpAction=useCallback(()=>{
    const g=gameRef.current;if(!g||g.ducking)return;
    if(g.player.jumps<1){
      g.player.vy=JUMP_VEL;g.player.onGround=false;g.player.jumps++;
      const cols=["#ff6b6b","#ffd93d","#6bcb77","#4d79ff","#ff9f43"];
      for(let i=0;i<6;i++) g.particles.push({x:g.player.x+randBetween(-16,16),y:GND+4,r:randBetween(2,5),vx:randBetween(-2,2),vy:randBetween(-2.5,-0.8),life:1,color:randItem(cols)});
    }
  },[]);

  useEffect(()=>{
    const dn=e=>{
      if(e.code==="ArrowRight"){e.preventDefault();if(!started)setStarted(true);if(pausedRef.current)resume();keysRef.current.right=true;}
      if(e.code==="ArrowLeft") {e.preventDefault();if(!started)setStarted(true);if(pausedRef.current)resume();keysRef.current.left=true;}
      if(e.code==="ArrowDown") {e.preventDefault();keysRef.current.down=true;}
      if(e.code==="Space"||e.code==="ArrowUp"){e.preventDefault();jumpAction();}
    };
    const up=e=>{
      if(e.code==="ArrowRight")keysRef.current.right=false;
      if(e.code==="ArrowLeft") keysRef.current.left=false;
      if(e.code==="ArrowDown") keysRef.current.down=false;
    };
    window.addEventListener("keydown",dn);window.addEventListener("keyup",up);
    return()=>{window.removeEventListener("keydown",dn);window.removeEventListener("keyup",up);};
  },[started,resume,jumpAction]);

  const startFwd  = useCallback(()=>{if(!started)setStarted(true);if(pausedRef.current){resume();return;}keysRef.current.right=true;},[started,resume]);
  const startBack = useCallback(()=>{if(!started)setStarted(true);if(pausedRef.current){resume();return;}keysRef.current.left=true;},[started,resume]);
  const startDuck = useCallback(()=>{keysRef.current.down=true;},[]);
  const stopMove  = useCallback(()=>{keysRef.current.right=false;keysRef.current.left=false;},[]);
  const stopDuck  = useCallback(()=>{keysRef.current.down=false;},[]);

  function spawnWeather(weather,arr){
    if(weather==="rain"){while(arr.length<120)arr.push({x:randBetween(0,W),y:randBetween(-H,0),len:randBetween(8,14),spd:randBetween(3,6)});}
    else if(weather==="snow"){while(arr.length<80)arr.push({x:randBetween(0,W),y:randBetween(-H,H),r:randBetween(2,5),spd:randBetween(0.6,2),dx:randBetween(-0.3,0.3),alpha:randBetween(0.5,1)});}
    else arr.length=0;
  }
  function tickWeather(weather,arr){
    if(weather==="rain")arr.forEach(d=>{d.y+=d.spd;d.x-=0.5;if(d.y>H+10){d.y=randBetween(-40,0);d.x=randBetween(0,W);}});
    else if(weather==="snow")arr.forEach(f=>{f.y+=f.spd;f.x+=f.dx+Math.sin(f.y*0.04)*0.3;if(f.y>H+10){f.y=-8;f.x=randBetween(0,W);}});
  }

  const runLoop=useCallback(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const ctx=canvas.getContext("2d");
    const g=gameRef.current;if(!g)return;

    if(!pausedRef.current&&started){
      g.frame++;
      const keys=keysRef.current;
      g.dir=keys.right&&!keys.left?1:keys.left&&!keys.right?-1:0;
      g.ducking=keys.down&&g.player.onGround;

      const spd=g.dir===1?SPD_FWD:g.dir===-1?SPD_BACK:0;
      const actualSpd=g.ducking?spd*0.5:spd;
      g.position+=(actualSpd*g.dir)/60;
      g.worldX+=(actualSpd*g.dir);

      g.pal=blendPalette(Math.abs(g.position));
      g.weather=getWeather(Math.abs(g.position));

      // Physics
      const p=g.player;
      if(!g.ducking){p.vy+=GRAVITY;p.y+=p.vy;if(p.y>=GND-50){p.y=GND-50;p.vy=0;p.onGround=true;p.jumps=0;}}
      else{p.y=GND-34;p.vy=0;p.onGround=true;p.jumps=0;}

      if(g.stumble>0) g.stumble=Math.max(0,g.stumble-1);

      // Particles
      g.particles=g.particles.map(pt=>({...pt,x:pt.x+pt.vx,y:pt.y+pt.vy,vy:pt.vy+0.18,r:pt.r*0.88,life:pt.life-0.04})).filter(pt=>pt.life>0.05);

      // Float texts
      g.floatTexts=g.floatTexts.map(ft=>({...ft,y:ft.y-1.2,life:ft.life-0.025})).filter(ft=>ft.life>0.05);

      // Obstacles: spawn & move when going forward
      if(g.dir===1){
        g.nextObs-=actualSpd;
        if(g.nextObs<=0){
          const def=randItem(OBSTACLES);
          g.obstacles.push({x:W+20,y:GND-def.h,w:def.w,h:def.h,def,tilt:0,cleared:false,hit:false});
          g.nextObs=randBetween(1400,1900);
        }
        g.obstacles.forEach(o=>{o.x-=actualSpd;});
      } else if(g.dir===-1){
        g.obstacles.forEach(o=>{o.x+=SPD_BACK;});
      }
      g.obstacles=g.obstacles.filter(o=>o.x+o.w>-60&&o.x<W+100);

      // Collision & clear detection (only when moving forward)
      if(g.dir===1){
        const hb={x:p.x-8,y:p.y+6,w:16,h:36};
        for(const obs of g.obstacles){
          if(obs.hit) continue;
          // Clear: obstacle passed player fully without hit
          if(!obs.cleared&&obs.x+obs.w<PX-30){
            obs.cleared=true;
            g.skipped++;
            // Big SKIPPED text
            const word=randItem(SKIP_WORDS);
            g.floatTexts.push({text:word,x:PX+20,y:GND-70,life:1,size:18,color:"#6bcb77"});
            // Burst
            const cols=["#6bcb77","#ffd93d","#ff6b6b","#fff","#4d79ff"];
            for(let i=0;i<16;i++) g.particles.push({x:PX,y:GND-30,r:randBetween(3,8),vx:randBetween(-5,5),vy:randBetween(-6,-1),life:1,color:randItem(cols)});
          }
          // Hit
          if(!obs.cleared&&hb.x<obs.x+obs.w-5&&hb.x+hb.w>obs.x+5&&hb.y<obs.y+obs.h-4&&hb.y+hb.h>obs.y+4){
            obs.hit=true;obs.cleared=true;
            g.stumble=22;
            if(p.onGround){p.vy=-4;p.onGround=false;}
            obs.tilt=0.4;
            const quip=randItem(HIT_QUIPS);
            g.floatTexts.push({text:quip,x:PX,y:GND-60,life:1,size:15,color:"#ef4444"});
            // scatter
            const cols=["#ef4444","#fbbf24","#fff"];
            for(let i=0;i<10;i++) g.particles.push({x:obs.x+obs.w/2,y:obs.y+obs.h/2,r:randBetween(3,7),vx:randBetween(-4,4),vy:randBetween(-5,-1),life:1,color:randItem(cols)});
          }
        }
      }

      spawnWeather(g.weather,g.weatherParticles);
      tickWeather(g.weather,g.weatherParticles);
      if(Date.now()-lastSaveRef.current>SAVE_MS){lastSaveRef.current=Date.now();saveState();}
    }

    drawScene(ctx,g);
    if(pausedRef.current)drawPauseOverlay(ctx);
    rafRef.current=requestAnimationFrame(runLoop);
  },[started,saveState,jumpAction]);

  useEffect(()=>{
    if(!ready)return;
    rafRef.current=requestAnimationFrame(runLoop);
    return()=>{cancelAnimationFrame(rafRef.current);saveState();};
  },[ready,runLoop,saveState]);

  const savedPos=gameRef.current?.position||0;
  const savedSkipped=gameRef.current?.skipped||0;

  return (
    <div style={S.shell}>
      <div style={{position:"relative"}}>
        <canvas ref={canvasRef} width={W} height={H} style={S.canvas}/>
        {!started&&ready&&(
          <div style={S.overlay}>
            <div style={S.card}>
              <h1 style={S.title}>SkipIt<span style={{fontSize:28,marginLeft:8}}>🛹</span></h1>
              <p style={S.tagline}>Life's coming at you. Keep skating.</p>
              <div style={S.obstaclePreview}>
                {OBSTACLES.slice(0,6).map(o=>(
                  <span key={o.id} style={S.obTag}>
                    <span>{o.emoji}</span> {o.label}
                  </span>
                ))}
                <span style={{...S.obTag,opacity:0.5}}>+ more...</span>
              </div>
              {(Math.abs(savedPos)>10||savedSkipped>0)&&(
                <div style={S.statRow}>
                  <div style={S.statBox}>
                    <span style={{...S.statNum,color:"#6bcb77"}}>{savedSkipped}</span>
                    <span style={S.statLabel}>skipped 🙅</span>
                  </div>
                  <div style={S.statBox}>
                    <span style={{...S.statNum,color:"#ff6b6b"}}>{Math.abs(Math.round(savedPos))}m</span>
                    <span style={S.statLabel}>distance 🛹</span>
                  </div>
                </div>
              )}
              <button style={S.btn} onClick={()=>setStarted(true)}>Start skating →</button>
              <p style={S.hint}>→ forward &nbsp;·&nbsp; ← back &nbsp;·&nbsp; ↑/space jump &nbsp;·&nbsp; ↓ duck</p>
            </div>
          </div>
        )}
      </div>

      <div style={S.controls}>
        <button style={S.ctrlBtn} onMouseDown={startBack} onMouseUp={stopMove} onMouseLeave={stopMove}
          onTouchStart={e=>{e.preventDefault();startBack();}} onTouchEnd={e=>{e.preventDefault();stopMove();}}>
          ← Back
        </button>
        <button style={{...S.ctrlBtn,...S.ctrlDuck}} onMouseDown={startDuck} onMouseUp={stopDuck} onMouseLeave={stopDuck}
          onTouchStart={e=>{e.preventDefault();startDuck();}} onTouchEnd={e=>{e.preventDefault();stopDuck();}}>
          ↓ Duck
        </button>
        <button style={{...S.ctrlBtn,...S.ctrlJump}} onMouseDown={jumpAction}
          onTouchStart={e=>{e.preventDefault();jumpAction();}}>
          ↑ Jump
        </button>
        <button style={S.ctrlBtn} onMouseDown={startFwd} onMouseUp={stopMove} onMouseLeave={stopMove}
          onTouchStart={e=>{e.preventDefault();startFwd();}} onTouchEnd={e=>{e.preventDefault();stopMove();}}>
          Forward →
        </button>
      </div>

      {started&&(
        <button style={S.pauseBtn} onClick={()=>{if(pausedRef.current)resume();else pause();}}>
          {paused?"▶ Resume":"⏸ Pause"}
        </button>
      )}
      <p style={S.hint}>auto-pauses when you switch away &nbsp;·&nbsp; skips & distance saved automatically</p>
    </div>
  );
}

const S={
  shell:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",minHeight:"100vh",
    background:"linear-gradient(135deg,#e0f4ff 0%,#f0ffe8 100%)",
    fontFamily:"'Arial Rounded MT Bold','Helvetica Neue',Arial,sans-serif",padding:16,gap:12},
  canvas:{borderRadius:20,maxWidth:"100%",boxShadow:"0 8px 40px rgba(0,0,0,0.15)",display:"block"},
  overlay:{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",
    background:"rgba(224,244,255,0.95)",borderRadius:20,zIndex:10},
  card:{display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center",maxWidth:420,padding:24},
  title:{fontSize:40,fontWeight:800,color:"#1f2937",margin:"0 0 4px",letterSpacing:"-1px"},
  tagline:{color:"#6b7280",fontSize:15,fontStyle:"italic",margin:"0 0 18px"},
  obstaclePreview:{display:"flex",flexWrap:"wrap",gap:6,justifyContent:"center",marginBottom:18,maxWidth:380},
  obTag:{background:"rgba(255,255,255,0.8)",border:"1px solid #e5e7eb",borderRadius:20,
    padding:"4px 10px",fontSize:11,color:"#374151",fontWeight:700,whiteSpace:"nowrap"},
  statRow:{display:"flex",gap:14,marginBottom:18},
  statBox:{background:"#fff",borderRadius:14,padding:"10px 22px",display:"flex",flexDirection:"column",
    alignItems:"center",gap:3,boxShadow:"0 4px 12px rgba(0,0,0,0.07)"},
  statNum:{fontSize:26,fontWeight:800,lineHeight:1},
  statLabel:{fontSize:10,color:"#aaa",textTransform:"uppercase",letterSpacing:"0.06em"},
  btn:{background:"linear-gradient(135deg,#6bcb77,#4aab44)",color:"#fff",border:"none",padding:"13px 42px",
    borderRadius:50,fontSize:16,cursor:"pointer",fontWeight:800,marginBottom:8,
    boxShadow:"0 4px 16px rgba(74,171,68,0.35)",fontFamily:"inherit"},
  controls:{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",justifyContent:"center"},
  ctrlBtn:{background:"rgba(255,255,255,0.88)",border:"1.5px solid #dde8f0",color:"#555",
    padding:"10px 18px",borderRadius:50,fontSize:13,cursor:"pointer",fontWeight:800,
    fontFamily:"inherit",userSelect:"none",WebkitUserSelect:"none",
    boxShadow:"0 2px 10px rgba(0,0,0,0.08)",touchAction:"none"},
  ctrlJump:{background:"linear-gradient(135deg,#6bcb77,#4aab44)",color:"#fff",border:"none",boxShadow:"0 2px 10px rgba(74,171,68,0.3)"},
  ctrlDuck:{background:"linear-gradient(135deg,#4d79ff,#3a5bcd)",color:"#fff",border:"none",boxShadow:"0 2px 10px rgba(77,121,255,0.3)"},
  pauseBtn:{background:"rgba(255,255,255,0.75)",border:"1.5px solid #ddd",color:"#888",
    padding:"6px 20px",borderRadius:50,fontSize:12,cursor:"pointer",fontFamily:"inherit",fontWeight:700},
  hint:{color:"#bbb",fontSize:11,letterSpacing:"0.03em",textAlign:"center"},
};
