import {room,$,chat} from "./room.js";

const video=$("video"), sound=$("#sound"), fullscreen=$("#fullscreen");
let peer,channel,call,retry,timeout,monitor;
const ui=chat(false,msg=>{
  if(!channel?.open)return false;
  channel.send(msg);
  return true;
});

function clear(){
  const old=peer;
  peer=channel=call=null;
  clearTimeout(timeout);clearTimeout(retry);clearInterval(monitor);
  old?.destroy();
  video.srcObject=null;
  ui.reset();
  $("#waiting").hidden=false;
  sound.disabled=fullscreen.disabled=true;
}
function wait(label,detail,delay=5000){
  clear();
  $("#status").textContent="Offline";
  $("#waiting h1").textContent=label;
  $("#notice").textContent=detail;
  ui.status("Chat opens when the stream starts");
  retry=setTimeout(connect,delay);
}
function connect(){
  if(peer)return;
  const unavailable=()=>wait("Waiting for a player","Keep this page open. The next playtest will appear here automatically.");
  const interrupted=()=>wait("Reconnecting…","The connection was interrupted. Trying again.");
  const slow=()=>wait("No video yet","Checking again. Some networks block peer-to-peer video.",7000);
  if(!window.Peer||!window.RTCPeerConnection){
    $("#waiting h1").textContent="WebRTC unavailable";
    $("#notice").textContent="Open this page in a browser that supports WebRTC.";
    return;
  }
  const current=peer=new Peer();
  timeout=setTimeout(slow,21000);
  current.on("open",()=>{
    if(peer!==current)return;
    const data=channel=current.connect(room,{label:"watch",reliable:true,serialization:"json"});
    data.on("open",()=>{
      if(peer!==current)return;
      $("#waiting h1").textContent="Joining the playtest…";
      $("#notice").textContent="Waiting for the first frame.";
      ui.status("Connecting to player");
    });
    data.on("data",msg=>{
      if(peer===current&&msg?.comment?.text)ui.display(msg.comment);
    });
    data.on("close",()=>{if(peer===current)unavailable();});
    data.on("error",()=>{if(peer===current)interrupted();});
  });
  current.on("call",incoming=>{
    if(current!==peer||incoming.peer!==room||call){incoming.close();return;}
    call=incoming;
    call.on("stream",stream=>{
      if(current!==peer||video.srcObject===stream)return;
      video.srcObject=stream;
      video.play().catch(()=>{
        video.muted=true;sound.textContent="Enable sound";video.play();
      });
    });
    call.on("close",()=>{if(peer===current)unavailable();});
    call.on("error",()=>{if(peer===current)interrupted();});
    // Receive only. The viewer shares no camera or microphone tracks.
    call.answer();
  });
  current.on("error",err=>{
    if(current!==peer)return;
    if(err.type==="peer-unavailable")unavailable();
    else interrupted();
  });
  current.on("disconnected",()=>{if(peer===current)interrupted();});
}
video.onplaying=()=>{
  if(!peer||!video.srcObject)return;
  clearTimeout(timeout);
  $("#waiting").hidden=true;
  $("#status").textContent="● Live";
  sound.disabled=fullscreen.disabled=false;
  ui.status("Live · Public room",true);
  clearInterval(monitor);
  monitor=setInterval(()=>{
    if(!channel?.open || !video.srcObject?.active)wait("Stream ended","Waiting for the next player.");
  },4000);
};
sound.onclick=()=>{
  video.muted=!video.muted;
  sound.textContent=video.muted?"Enable sound":"Mute sound";
};
fullscreen.onclick=()=>video.requestFullscreen();
addEventListener("pagehide",clear);
addEventListener("pageshow",e=>{if(e.persisted)connect();});
ui.status("Waiting for the player");
connect();
