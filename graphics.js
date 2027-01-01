// Commands are emitted in SpriteBatch order. Combine adjacent sprites with
// the same texture, keeping translucent layers in their authored order.
export function graphics(canvas) {
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false});
  if (!gl) throw Error("WebGL 2 is required. Enable graphics acceleration.");
  const program=gl.createProgram();
  function shader(kind,src) {
    const s=gl.createShader(kind);
    gl.shaderSource(s,"#version 300 es\n"+src);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,`
    in vec2 point; in vec2 uv; in vec4 tint;
    out vec4 color; out vec2 coord;
    uniform vec2 scale;
    void main(){
      gl_Position=vec4((point*2.0/abs(scale)-1.0)*sign(scale),0,1);
      color=tint; coord=uv;
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    uniform sampler2D image;
    in vec4 color; in vec2 coord; out vec4 result;
    void main(){result=texture(image,coord)*color;}
  `);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const scale=gl.getUniformLocation(program,"scale");
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const vertices=new Float32Array(4096*6*8);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [name,count,offset] of [["point",2,0],["uv",2,8],["tint",4,16]]){
    const index=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index,count,gl.FLOAT,false,32,offset);
  }
  const textures=[{width:1280,height:720,fbo:null}], images=new Map();
  function texture(width,height,target) {
    const handle=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,handle);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,width,height);
    for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
    const t={handle,width,height};
    if(target){
      t.fbo=gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,handle,0);
    }
    return textures.push(t)-1;
  }
  function upload(id,data){
    const t=textures[id];
    gl.bindTexture(gl.TEXTURE_2D,t.handle);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,t.width,t.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
  }
  const scratch=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
  async function load(path,bytes){
    const bitmap=await createImageBitmap(new Blob([bytes],{type:"image/png"}));
    const {width,height}=bitmap;
    scratch.canvas.width=width; scratch.canvas.height=height;
    scratch.drawImage(bitmap,0,0); bitmap.close();
    const data=new Uint8Array(scratch.getImageData(0,0,width,height).data.buffer);
    const id=texture(width,height,false);
    textures[id].pixels=data;
    images.set(path.toLowerCase(),id);
    upload(id,data);
    return new Uint8Array(new Int32Array([width,height]).buffer);
  }
  function draw(view) {
    const a=new Float32Array(view.slice().buffer);
    let v=0, last=-1, start=0;
    const runs=[];
    for(let i=0;i<a.length;i+=18){
      const id=a[i];
      if(id!==last){runs.push([id,v/8]);last=id;}
      const t=textures[id],x=a[i+1],y=a[i+2],w=a[i+3],h=a[i+4];
      const sin=Math.sin(a[i+9]), cos=Math.cos(a[i+9]);
      const f=a[i+12];
      for(let j=0;j<6;j++){
        const u=(j===1||j===4||j===5)?1:0, b=(j===2||j===3||j===5)?1:0;
        const dx=(u-a[i+10])*w,dy=(b-a[i+11])*h;
        vertices[v++]=x+cos*dx-sin*dy; vertices[v++]=y+sin*dx+cos*dy;
        vertices[v++]=(a[i+5]+((f&1)?1-u:u)*a[i+7])/t.width;
        vertices[v++]=(a[i+6]+((f&2)?1-b:b)*a[i+8])/t.height;
        for(let c=13;c<17;c++) vertices[v++]=a[i+c]/255;
      }
    }
    gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,v),gl.STREAM_DRAW);
    for(let i=0;i<runs.length;i++){
      const [id,from]=runs[i];
      gl.bindTexture(gl.TEXTURE_2D,textures[id].handle);
      gl.drawArrays(gl.TRIANGLES,from,(runs[i+1]?.[1]??v/8)-from);
    }
  }
  return {load,texture,upload,draw,
    pixels:id=>textures[id].pixels,
    image:path=>{const id=images.get(path.toLowerCase());if(!id)throw Error(path);return id;},
    target:id=>{
      const t=textures[id];
      gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);
      gl.viewport(0,0,t.width,t.height);
      gl.uniform2f(scale,t.width,id?t.height:-t.height);
    },
    clear:a=>{gl.clearColor(0,0,0,a/255);gl.clear(gl.COLOR_BUFFER_BIT);},
    free:id=>{const t=textures[id];if(t.fbo)gl.deleteFramebuffer(t.fbo);gl.deleteTexture(t.handle);textures[id]=null;}
  };
}
