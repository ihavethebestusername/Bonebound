import {graphics} from "./graphics.js";
import {audio} from "./audio.js?live=1";
import {broadcast} from "./broadcast.js?invite=1";
import {controller} from "./controller.js";
const query=new URLSearchParams(location.search);
const agent=query.get("ai")==="1";

const canvas=document.querySelector("canvas"), panel=document.querySelector("aside");
const info=document.querySelector("#info"), meter=document.querySelector("progress");
const storage=agent?"bonebound.playtest.slot.":"bonebound.slot.";
if(agent){
  document.body.classList.add("agent");
  document.title="Playtest · Bonebound";
  const link=document.querySelector("#playtest");
  link.textContent="Regular game";link.href="./";
}
function fail(error){
  dispatchEvent(new Event("game-error"));
  console.error(error);
  panel.hidden=false;meter.hidden=true;
  info.textContent=String(error).slice(0,400);
}
async function install(fs,pack,textOnly){
  const size=new DataView(pack).getUint32(0,true);
  const entries=JSON.parse(new TextDecoder().decode(new Uint8Array(pack,4,size)));
  let offset=4+size,count=0;
  const jobs=entries.map(([name,n])=>{
    const bytes=new Uint8Array(pack,offset,n); offset+=n;
    const path="/"+name;
    fs.mkdirTree(path.slice(0,path.lastIndexOf("/")));
    return async()=>{
      if(textOnly && !path.endsWith(".json"))return;
      let data=bytes;
      if(path.endsWith(".png")) data=await bone.load(path,bytes);
      if(path.endsWith(".wav")){
        await bone.decode(name.split("/").pop().slice(0,-4),bytes);
        data=new Uint8Array();
      }
      fs.writeFile(path,data);
      meter.value=++count/entries.length;
    };
  });
  await Promise.all(Array.from({length:10},async()=>{while(jobs.length)await jobs.pop()();}));
}
async function launch(){
  const textOnly=agent&&(query.has("text")||!canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false}));
  globalThis.bone={...(textOnly?{}:{...graphics(canvas),...audio()}),
    read:i=>localStorage.getItem(storage+i),
    save:(i,data)=>{
      try{localStorage.setItem(storage+i,data);localStorage.setItem(storage+(i+3),String(Date.now()));return true;}
      catch(e){console.error(e);return false;}
    }
  };
  const [runtime,pack]=await Promise.all([
    import("./_framework/dotnet.js").then(({dotnet})=>dotnet.create()),
    fetch("./game.bin").then(r=>{if(!r.ok)throw Error("Game download failed");return r.arrayBuffer();})
  ]);
  info.textContent="Preparing the ossuary…";
  await install(runtime.Module.FS,pack,textOnly);
  const api=await runtime.getAssemblyExports("Bonebound");
  const game=api.Metroidvania.Host;
  game.Start(textOnly);
  const held=new Set(),queued=new Set();
  let buttons=0, last=0, elapsed=0;
  function fullscreen(){
    if(document.fullscreenElement) document.exitFullscreen();
    else canvas.requestFullscreen();
    canvas.focus();
  }
  document.querySelector("#fullscreen").onclick=fullscreen;
  if(!textOnly)broadcast(canvas,bone.shareAudio);
  if(agent){
    controller(game,textOnly);
    panel.hidden=true;
    return;
  }
  const code=e=>e.code==="ShiftLeft"?160:e.code==="ShiftRight"?161:e.keyCode;
  addEventListener("keydown",e=>{
    if(e.target.closest("input,button,a,#chat")){
      if(e.key==="Escape"){e.preventDefault();canvas.focus();}
      return;
    }
    if(e.ctrlKey||e.metaKey||e.altKey||e.key==="F12")return;
    e.preventDefault();
    if(e.repeat)return;
    if(e.code==="KeyF")return fullscreen();
    held.add(code(e));queued.add(code(e));
  });
  addEventListener("keyup",e=>held.delete(code(e)));
  canvas.addEventListener("blur",()=>{held.clear();queued.clear();buttons=0;});
  addEventListener("blur",()=>{held.clear();queued.clear();buttons=0;last=0;});
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{canvas.focus();buttons|=e.button===2?2:1;};
  function frame(time){
    try{
      elapsed+=last?Math.min(100,time-last):17; last=time;
      const ticks=Math.floor(elapsed*0.06);
      if(ticks){
        elapsed-=ticks*1000/60;
        game.Frame([...new Set([...held,...queued])],buttons,ticks);
        queued.clear();buttons=0;
      }
      requestAnimationFrame(frame);
    }catch(e){fail(e);}
  }
  panel.hidden=true;canvas.focus();requestAnimationFrame(frame);
}
launch().catch(fail);
