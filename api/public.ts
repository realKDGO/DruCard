import {kget,kset,session} from "./_lib.js";
export default async function handler(req:any,res:any){
 try{
  if(req.method==="POST"){ // anonymous, PII-free usage counters
   const b=req.body&&typeof req.body==="object"?req.body:{},ty=String(b.type);
   if(!["visit","turn"].includes(ty))return res.status(204).end();
   const day=new Date().toISOString().slice(0,10),st:any=await kget("stats",{days:{}});st.days=st.days||{};
   const d=(st.days[day]=st.days[day]||{visit:0,turn:0,level:{},condition:{}});d[ty]=(d[ty]||0)+1;
   if(ty==="turn")for(const k of["level","condition"]){const v=String(b[k]||"").slice(0,40);if(v){d[k]=d[k]||{};d[k][v]=(d[k][v]||0)+1}}
   Object.keys(st.days).sort().slice(0,-60).forEach(k=>delete st.days[k]);await kset("stats",st);return res.status(204).end()}
  res.setHeader("Cache-Control","private, max-age=10");
  let m:any=null;try{if(process.env.EDGE_CONFIG){const{get}=await import("@vercel/edge-config");m=await get("maintenance")}}catch{}
  const kvm=await kget("maintenance",{});m={...(m||kvm),logo:kvm.logo||""};
  const now=Date.now(),t=(x:string)=>x?Date.parse(x):NaN;
  const active=!!m.on||(t(m.scheduleStart)<=now&&now<(t(m.scheduleEnd)||Infinity));
  const[config,ann,branding,questions,s]=await Promise.all([kget("config"),kget("announcements"),kget("branding"),kget("questions"),session(req)]);
  const live=(a:any)=>a.published&&!(t(a.publishAt)>now)&&!(t(a.expiresAt)<=now);
  return res.json({maintenance:{...m,active},bypass:!!s,config,branding,announcements:(ann.items||[]).filter(live),questions:questions.items||[]});
 }catch{return res.status(200).json({})}
}
