// The signaling server grants this public id to one publisher at a time.
// Local testing uses a different room so it cannot interrupt a live session.
export const room=location.hostname==="ihavethebestusername.github.io"
  ?"bonebound-ihavethebestusername-live-v1":"bonebound-development-"+location.port;
export const $=s=>document.querySelector(s);
export const clean=(value,limit)=>typeof value==="string"
  ?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").trim().slice(0,limit):"";

export function chat(host,send){
  $("#chat").innerHTML=`
    <div class="top"><h2 class="space">Live chat</h2>
      ${host?'<button id="hide" aria-label="Hide chat">Hide</button>':""}</div>
    <p class="state"></p>
    ${host?`<div class="intro">
      <p>Every stream gets a new code. Share your invite privately so people can watch the game, hear its audio and chat.</p>
      <p>Only the game is shared. Your microphone, camera and desktop stay private.</p>
      <p>One player can stream at a time. Keep this tab visible while live.</p>
      <button id="start" class="primary">Go live</button>
    </div>
    <div id="invite" hidden><label>Viewer code · expires when you stop</label>
      <code id="code"></code>
      <div class="actions"><button id="copy">Copy invite</button><button id="stop">Stop stream</button></div>
    </div>`:""}
    <div id="feed" role="log" aria-live="polite"></div>
    <form hidden>
      ${host?"":'<label>Display name <input id="name" maxlength="24" autocomplete="off" placeholder="Viewer"></label>'}
      <div><input id="comment" maxlength="280" aria-label="Comment" placeholder="Write a comment…" autocomplete="off" required>
      <button class="primary">Send</button></div>
      <p>${host?"Esc returns to the game. ":""}Invite only · No history after the stream</p>
    </form>`;
  const feed=$("#feed"),form=$("#chat form"),state=$("#chat .state");
  let last=-1000;
  form.onsubmit=e=>{
    e.preventDefault();
    const text=clean($("#comment").value,280);
    if(!text||form.hidden||performance.now()-last<600)return;
    if(send({text,name:clean($("#name")?.value,24)})){
      $("#comment").value="";
      last=performance.now();
    }
    $("#comment").focus();
  };
  return {
    status(label,live=false){
      state.textContent=label;
      state.classList.toggle("live",live);
      form.hidden=!live;
    },
    reset(){feed.replaceChildren();$("#comment").value="";},
    display({name,text,player}){
      const row=document.createElement("div"), author=document.createElement("b");
      row.className="entry";
      author.textContent=player?"Player":clean(name,24).toLowerCase()==="viewer"?"Viewer":clean(name,24)+" · Viewer";
      if(player)author.className="host";
      row.append(author,document.createTextNode(clean(text,280)));
      const atEnd=feed.scrollHeight-feed.scrollTop-feed.clientHeight<60;
      feed.append(row);
      if(feed.childElementCount>80) feed.firstChild.remove();
      if(atEnd)feed.scrollTop=feed.scrollHeight;
    }
  };
}
