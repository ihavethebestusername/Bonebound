export function audio(){
  const ctx=new AudioContext(), master=ctx.createGain(), voices=new Map(), clips=new Map();
  master.connect(ctx.destination);
  let next=1;
  function resume(){if(ctx.state!=="running")ctx.resume();}
  for(const event of ["keydown","pointerdown"]) addEventListener(event,resume);
  document.addEventListener("visibilitychange",()=>document.hidden?ctx.suspend():resume());
  return {
    shareAudio(){
      const output=ctx.createMediaStreamDestination();
      master.connect(output);
      return {track:output.stream.getAudioTracks()[0],disconnect:()=>master.disconnect(output)};
    },
    decode:async(key,data)=>clips.set(key,await ctx.decodeAudioData(data.slice().buffer)),
    master:v=>master.gain.value=v,
    play(key,volume,pitch,pan,loop){
      if(!clips.has(key)) throw Error("Missing sound "+key);
      const id=next++,source=ctx.createBufferSource(), gain=ctx.createGain(), p=ctx.createStereoPanner();
      source.buffer=clips.get(key); source.loop=loop;source.playbackRate.value=2**pitch;
      gain.gain.value=volume;p.pan.value=pan;
      source.connect(gain).connect(p).connect(master);
      voices.set(id,{source,gain});
      source.onended=()=>voices.delete(id);
      source.start(); return id;
    },
    volume:(id,v)=>{if(voices.has(id))voices.get(id).gain.gain.value=v;},
    active:id=>voices.has(id),
    stop:id=>{voices.get(id)?.source.stop();voices.delete(id);}
  };
}
