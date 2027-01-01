import {room,$,chat,clean} from "./room.js?invite=1";
import {randomCode,normalize,keyFor,sign,verify} from "./invite.js";

export function broadcast(canvas,shareAudio){
  const toggle=$("#broadcast"), panel=$("#chat");
  let peer,media,audio,opening,nextGuest=0,unread=0,code,key;
  const viewers=new Map();
  const ui=chat(true,({text})=>publish({player:true,text}));

  function status(){
    const count=viewers.size;
    ui.status("Live · "+count+(count===1?" viewer":" viewers"),true);
    toggle.textContent="Live · Chat"+(unread?" ("+unread+")":"");
    toggle.classList.add("live");
  }
  function publish(message){
    if(!media)return false;
    ui.display(message);
    for(const guest of viewers.values()){
      if(guest.data.open) guest.data.send({comment:message});
    }
    if(panel.hidden){unread++;status();}
    return true;
  }
  function remove(guest){
    clearTimeout(guest.timer);
    if(viewers.get(guest.data.peer)!==guest)return;
    viewers.delete(guest.data.peer);
    guest.call?.close();
    guest.data.close();
    if(media)status();
  }
  function accept(data,owner){
    if(data.label!=="watch"||!media||viewers.has(data.peer)){data.close();return;}
    const guest={data,last:-1000,timer:setTimeout(()=>data.close(),15000)};
    let first,second,stage="hello";
    async function authenticate(msg){
      if(stage==="hello" && typeof msg?.hello==="string" && normalize(msg.hello)===msg.hello){
        stage="signing";
        first=msg.hello;
        second=randomCode();
        const proof=await sign(key,"player",data,first,second);
        if(peer!==owner||!data.open)return;
        stage="response";
        data.send({challenge:second,proof});
        return;
      }
      if(stage!=="response"){data.close();return;}
      stage="checking";
      const valid=await verify(key,"watch",data,first,second,msg?.proof);
      if(!valid||peer!==owner||!data.open||viewers.has(data.peer)||!media){data.close();return;}
      clearTimeout(guest.timer);
      guest.number=++nextGuest;
      viewers.set(data.peer,guest);
      guest.call=peer.call(data.peer,media);
      if(!guest.call){remove(guest);return;}
      guest.call.on("close",()=>remove(guest));
      guest.call.on("error",()=>remove(guest));
      status();
    }
    data.on("data",msg=>{
      if(viewers.get(data.peer)!==guest){
        authenticate(msg).catch(()=>data.close());
        return;
      }
      const text=clean(msg?.text,280);
      if(!text||performance.now()-guest.last<600)return;
      guest.last=performance.now();
      publish({player:false,text,name:clean(msg.name,24)||"Guest "+guest.number});
    });
    data.on("close",()=>remove(guest));
    data.on("error",()=>remove(guest));
  }
  function end(message){
    const old=peer;
    peer=null;
    clearTimeout(opening);
    media?.getTracks().forEach(t=>t.stop());
    media=null;
    audio?.disconnect();audio=null;
    viewers.clear();old?.destroy();
    unread=0;nextGuest=0;
    ui.reset();ui.status(message);
    toggle.classList.remove("live");toggle.textContent="Stream";
    key=code=null;
    $("#code").textContent="";
    $(".intro").hidden=false;$("#invite").hidden=true;
    $("#start").disabled=false;
  }
  function lost(message){
    end(message);
    panel.hidden=false;
  }
  function start(){
    if(peer)return;
    $("#start").disabled=true;
    ui.status("Checking the live slot…");
    try{
      const owner=peer=new Peer(room);
      opening=setTimeout(()=>lost("Connection timed out. Try again."),15000);
      owner.on("open",()=>{
        if(peer!==owner)return;
        clearTimeout(opening);
        try{
          code=randomCode();
          key=keyFor(code);
          $("#code").textContent=code.match(/.{4}/g).join("-");
          media=canvas.captureStream(30);
          audio=shareAudio();
          media.addTrack(audio.track);
          media.getVideoTracks()[0].onended=()=>{
            if(peer===owner)lost("Game capture stopped.");
          };
        } catch(e){
          console.error(e);lost("This browser could not capture the game.");return;
        }
        $(".intro").hidden=true;$("#invite").hidden=false;
        status();canvas.focus();
      });
      owner.on("connection",data=>accept(data,owner));
      owner.on("call",call=>call.close());
      owner.on("error",e=>{
        if(owner!==peer)return;
        if(e.type==="unavailable-id"){
          lost("Someone is already live. Ask them for their code or try later.");
        }else if(e.type!=="peer-unavailable" && e.type!=="webrtc"){
          lost("Stream unavailable. Check your connection and try again.");
        }
      });
      // Never continue sending if the signaling server releases our slot.
      for(const event of ["disconnected","close"])owner.on(event,()=>{
        if(peer===owner)lost("Connection lost. Your stream has stopped.");
      });
    }catch(e){console.error(e);lost("Streaming requires WebRTC.");}
  }
  toggle.disabled=false;
  toggle.onclick=()=>{
    panel.hidden=!panel.hidden;
    unread=0;if(media)status();
    canvas.focus();
  };
  $("#hide").onclick=()=>{panel.hidden=true;canvas.focus();};
  $("#start").onclick=start;
  $("#stop").onclick=()=>{end("Stream ended");canvas.focus();};
  $("#copy").onclick=async()=>{
    if(!code)return;
    const link=new URL("watch.html",location.href).href+"#"+code;
    try{
      await navigator.clipboard.writeText(link);
      $("#copy").textContent="Copied";
      setTimeout(()=>$("#copy").textContent="Copy invite",1600);
    }catch{prompt("Copy the watch link",link);}
  };
  for(const event of ["pagehide","game-error"])addEventListener(event,()=>end("Offline"));
  ui.status("Ready to stream");
}
