import {room,$,chat,clean} from "./room.js";

export function broadcast(canvas,shareAudio){
  const toggle=$("#broadcast"), panel=$("#chat");
  let peer,media,audio,opening,nextGuest=0,unread=0;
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
    if(!viewers.delete(guest.data.peer))return;
    guest.call?.close();
    guest.data.close();
    if(media)status();
  }
  function accept(data,owner){
    if(data.label!=="watch"||!media||viewers.has(data.peer)){data.close();return;}
    const guest={data,number:++nextGuest,last:-1000};
    data.on("open",()=>{
      if(peer!==owner||viewers.has(data.peer)||!media){data.close();return;}
      viewers.set(data.peer,guest);
      guest.call=peer.call(data.peer,media);
      if(!guest.call){remove(guest);return;}
      guest.call.on("close",()=>remove(guest));
      guest.call.on("error",()=>remove(guest));
      status();
    });
    data.on("data",msg=>{
      if(viewers.get(data.peer)!==guest)return;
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
    $(".intro").hidden=false;$(".actions").hidden=true;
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
          media=canvas.captureStream(30);
          audio=shareAudio();
          media.addTrack(audio.track);
          media.getVideoTracks()[0].onended=()=>{
            if(peer===owner)lost("Game capture stopped.");
          };
        } catch(e){
          console.error(e);lost("This browser could not capture the game.");return;
        }
        $(".intro").hidden=true;$(".actions").hidden=false;
        status();canvas.focus();
      });
      owner.on("connection",data=>accept(data,owner));
      owner.on("call",call=>call.close());
      owner.on("error",e=>{
        if(owner!==peer)return;
        if(e.type==="unavailable-id"){
          lost("Someone is already live. Watch now or try again later.");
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
    const link=new URL("watch.html",location.href).href;
    try{
      await navigator.clipboard.writeText(link);
      $("#copy").textContent="Copied";
      setTimeout(()=>$("#copy").textContent="Copy watch link",1600);
    }catch{prompt("Copy the watch link",link);}
  };
  for(const event of ["pagehide","game-error"])addEventListener(event,()=>end("Offline"));
  ui.status("Ready to stream");
}
