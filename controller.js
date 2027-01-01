// Opt-in, local Playwright interface. Input is data, never evaluated as JS.
// A command advances exactly the same fixed updates as the keyboard host.
const special={ENTER:13,SPACE:32,ESC:27,ESCAPE:27,TAB:9,SHIFT:160,
  LEFT:37,UP:38,RIGHT:39,DOWN:40};
const opening="Enter, D 88, E, Enter, wait 1";
function parse(script){
  if(typeof script!=="string"||script.length>2000)throw Error("Enter a sequence of keys and tick counts.");
  let total=0;
  const actions=script.split(/[,;\n]/).map(item=>{
    const fields=item.trim().toUpperCase().split(/\s+/);
    const ticks=/^\d+$/.test(fields.at(-1))?Number(fields.pop()):1;
    if(ticks<1||!Number.isInteger(ticks)||(total+=ticks)>1800)throw Error("Use 1–1800 ticks per sequence.");
    const names=fields.join("+").split("+"), keys=[];
    let buttons=0;
    for(const name of names){
      if(name==="WAIT" && names.length===1)continue;
      if(name==="SLASH"||name==="CLICK")buttons|=1;
      else if(name==="CAST")buttons|=2;
      else if(Object.hasOwn(special,name))keys.push(special[name]);
      else if(/^[A-Z]$/.test(name))keys.push(name.charCodeAt(0));
      else throw Error("Unknown input: "+(name||"empty command"));
    }
    return {keys,buttons,ticks};
  });
  return actions;
}

export function controller(game,textOnly){
  const $=s=>document.querySelector(s);
  const panel=document.createElement("section");
  panel.id="controller";
  panel.setAttribute("aria-label","Playtest controller");
  $("main").append(panel);
  panel.innerHTML=`
    <div class="tools"><b>Playtest</b><span id="mode"></span><span class="space"></span>
    <button id="begin">Start adventure</button><button id="halt" hidden>Stop</button></div>
    <form id="sequence">
      <input id="commands" aria-label="Game commands" autocomplete="off" placeholder="D 20, D+Space 18, D 10, wait 12">
      <button id="play" class="primary">Play</button><button id="step">Step</button>
    </form>
    <p id="result" role="status"></p>
    <details><summary>Controls and Playwright</summary>
      <p>The game waits between commands. Play runs at 60 ticks per second. Step advances instantly.
      Keys release between requests. Within a sequence they stay held across adjacent actions.
      To tap twice use a gap, e.g. Space, wait 10, Space.</p>
      <p>Use A/D to move, Space to jump, D+Shift to dash, E to interact, R to draw,
      Slash or W+Slash to attack, Cast for right click, Q to heal, N for map, Tab for guide and Esc to pause.
      Use W/S and Enter in menus. Playtest saves are separate.</p>
      <p>Playwright can fill Game commands and press Play or Step. It can also call
      <code>window.bonebound.state()</code>, <code>bonebound.step("D 20")</code>, <code>await bonebound.play("D+Space 18")</code> or <code>bonebound.stop()</code>.
      Read the JSON below after each turn. Boxes use [x,y,width,height] in world pixels, y down.</p>
    </details>
    <details id="data"><summary>Game state</summary><pre id="state"></pre></details>`;
  if(textOnly){
    $(".stage").hidden=true;
    $("#fullscreen").hidden=$("#broadcast").hidden=true;
    $("#data").open=true;
    $("#controller b").textContent="Playtest · Text only";
  }
  $(".keys").textContent="60 Hz · Separate playtest saves";
  let busy=false,halt=false,frames=0;
  const observe=()=>({...JSON.parse(game.Observe()),frames,textOnly});
  function display(){
    const s=observe(),p=s.player;
    $("#state").textContent=JSON.stringify(s,null,2);
    $("#mode").textContent=[s.mode,s.name||s.room,p&&("HP "+p.hp+"/"+p.maxHp),
      p&&("x "+p.box[0]+"  y "+p.box[1]),frames+" ticks"].filter(Boolean).join(" · ");
    $("#result").textContent=s.dialogue?.text||s.message||s.hint||s.goal||s.menu?.page||"Ready";
    $("#begin").hidden=s.mode!=="title"||s.selection!==0;
    return s;
  }
  function lock(value){
    busy=value;
    for(const id of ["#play","#step","#begin","#commands"])$(id).disabled=busy;
    $("#halt").hidden=!busy;
    panel.setAttribute("aria-busy",String(busy));
  }
  function prepare(script){
    if(busy)throw Error("A sequence is running.");
    const sequence=parse(script);
    game.ReleaseInput();
    halt=false;
    lock(true);
    return sequence;
  }
  function tick(action,count){
    game.Frame(action.keys,action.buttons,count);
    action.buttons=0;
    frames+=count;
  }
  function step(script){
    const actions=prepare(script);
    try{
      for(const action of actions)tick(action,action.ticks);
      return display();
    }finally{lock(false);}
  }
  async function play(script){
    const actions=prepare(script);
    let then=performance.now(),budget=0;
    try{
      for(const action of actions){
        let left=action.ticks;
        while(left>0&&!halt){
          const now=await new Promise(requestAnimationFrame);
          budget+=Math.min(6,(now-then)*0.06);
          then=now;
          const count=Math.min(left,Math.floor(budget));
          if(count<1)continue;
          tick(action,count);
          left-=count;budget-=count;
        }
        if(halt)break;
      }
      return display();
    }finally{lock(false);}
  }
  function stop(){halt=true;}
  function report(e){$("#result").textContent=e.message;}
  $("#sequence").onsubmit=e=>{
    e.preventDefault();
    const input=$("#commands").value;
    try{
      if(e.submitter?.id==="step")step(input);
      else play(input).catch(report);
    }catch(error){report(error);}
  };
  $("#begin").onclick=()=>play(opening).catch(report);
  $("#halt").onclick=stop;
  const redraw=()=>game.Frame([],0,0);
  redraw();
  // A viewer joining while the agent is thinking still needs a video frame.
  if(!textOnly)setInterval(()=>{if(!busy&&$("#broadcast.live"))redraw();},500);
  display();
  window.bonebound=Object.freeze({state:observe,step,play,stop,get busy(){return busy;}});
  panel.dataset.ready="true";
}
