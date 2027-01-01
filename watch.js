import {room,$,chat} from "./room.js?invite=1";
import {normalize,keyFor,randomCode,sign,verify} from "./invite.js";

const video=$("video"), sound=$("#sound"), fullscreen=$("#fullscreen");
let peer,channel,call,retry,timeout,monitor,key;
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
function leave(label="Join a playtest",detail="Enter the current code from the player."){
  key=null;
  clear();
  $("#join").hidden=false;
  $("#leave").hidden=true;
  $("#status").textContent="Invite only";
  $("#waiting h1").textContent=label;
  $("#notice").textContent=detail;
  ui.status("Join to chat");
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
  if(peer||!key)return;
  const unavailable=()=>leave("Stream offline","Ask the player for their latest invite when they go live.");
  const denied=()=>leave("Invite not accepted","Check the code or ask the player for a new invite.");
  const first=randomCode();
  let verified=false;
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
      $("#notice").textContent="Checking the invite…";
      data.send({hello:first});
      ui.status("Connecting to player");
    });
    async function authenticate(msg){
      const nonce=typeof msg?.challenge==="string" && normalize(msg.challenge);
      if(!nonce || !await verify(key,"player",data,first,nonce,msg.proof)){
        if(current===peer)denied();
        return;
      }
      const proof=await sign(key,"watch",data,first,nonce);
      if(current!==peer||!data.open)return;
      verified=true;
      data.send({proof});
      $("#notice").textContent="Waiting for the first frame.";
    }
    data.on("data",msg=>{
      if(current!==peer)return;
      if(!verified) authenticate(msg).catch(()=>{if(current===peer)denied();});
      else if(msg?.comment?.text)ui.display(msg.comment);
    });
    data.on("close",()=>{if(peer===current)unavailable();});
    data.on("error",()=>{if(peer===current)interrupted();});
  });
  current.on("call",incoming=>{
    if(!verified||current!==peer||incoming.peer!==room||call){incoming.close();return;}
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
  ui.status("Live · Invite only",true);
  clearInterval(monitor);
  monitor=setInterval(()=>{
    if(!channel?.open || !video.srcObject?.active)leave("Stream ended","Ask the player for a fresh invite to rejoin.");
  },4000);
};
sound.onclick=()=>{
  video.muted=!video.muted;
  sound.textContent=video.muted?"Enable sound":"Mute sound";
};
fullscreen.onclick=()=>video.requestFullscreen();
function join(raw){
  const code=normalize(raw);
  if(!code){$("#notice").textContent="Enter all 20 letters and digits from the invite.";return;}
  $("#join input").value="";
  $("#join").hidden=true;
  $("#leave").hidden=false;
  $("#status").textContent="Connecting";
  $("#notice").textContent="Contacting the player…";
  key=keyFor(code);
  connect();
}
$("#join").onsubmit=e=>{e.preventDefault();join($("#join input").value);};
$("#leave").onclick=()=>leave();
addEventListener("pagehide",()=>leave());
ui.status("Join to chat");
if(location.hash){
  const raw=location.hash.slice(1);
  history.replaceState(null,"",location.pathname+location.search);
  join(raw);
}
