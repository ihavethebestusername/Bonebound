// A fresh 100-bit invite for every broadcast. The secret stays off the
// signaling server. Only a proof for this connection goes over WebRTC.
const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const bytes=new TextEncoder();
export function randomCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(20)),x=>alphabet[x&31]).join("");
}
export function normalize(input){
  const code=input.trim().toUpperCase().replace(/[\s-]/g,"");
  return code.length===20 && [...code].every(c=>alphabet.includes(c))?code:null;
}
export function keyFor(code){
  return crypto.subtle.importKey("raw",bytes.encode(code),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
}
function payload(role,data,first,second){
  return bytes.encode(JSON.stringify(["Bonebound-1",role,data.connectionId,first,second]));
}
export async function sign(key,role,data,first,second){
  const signature=await crypto.subtle.sign("HMAC",await key,payload(role,data,first,second));
  return Array.from(new Uint8Array(signature));
}
export async function verify(key,role,data,first,second,signature){
  if(!Array.isArray(signature)||signature.length!==32)return false;
  return crypto.subtle.verify("HMAC",await key,new Uint8Array(signature),payload(role,data,first,second));
}
