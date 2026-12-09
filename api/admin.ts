import {kget,kset,session,newSession,audit,hash,check,pushEdge,env,ip,W,ROLES,validate} from "./_lib.js";
const ck=(v:string,age:number)=>`dealt_admin=${v}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${age}`;
export default async function handler(req:any,res:any){
 res.setHeader("Cache-Control","no-store");
 try{
  // Custom header forces a CORS preflight, so other sites cannot call this API with the cookie.
  if(req.method!=="POST"||req.headers["x-admin"]!=="1")return res.status(400).json({error:"Bad request"});
  const b=req.body&&typeof req.body==="object"?req.body:{},a=b.a,bad=(c:number,m:string)=>res.status(c).json({error:m});
  if(a==="login"){
   const email=String(b.email||"").toLowerCase().trim(),pw=String(b.password||"");
   let admins:any[]=await kget("admins",[]);
   if(!admins.length&&env("ADMIN_BOOTSTRAP_EMAIL")&&env("ADMIN_BOOTSTRAP_PASSWORD")){admins=[{id:"a1",email:env("ADMIN_BOOTSTRAP_EMAIL").toLowerCase(),name:"Owner",role:"super",pw:hash(env("ADMIN_BOOTSTRAP_PASSWORD")),active:true}];await kset("admins",admins)}
   const logins:any[]=await kget("logins",[]);
   if(logins.filter(l=>l.email===email&&!l.ok&&Date.now()-l.t<9e5).length>=5)return bad(429,"Too many attempts. Try again in 15 minutes.");
   const u=admins.find(x=>x.email===email&&x.active),ok=u?check(pw,u.pw):(hash(pw),false);
   logins.unshift({t:Date.now(),email:email.slice(0,80),ok,ip:ip(req),ua:String(req.headers["user-agent"]||"").slice(0,120)});await kset("logins",logins.slice(0,300));
   if(!ok)return bad(401,"Invalid email or password");
   res.setHeader("Set-Cookie",ck(await newSession(u,req),28800));await audit(u,"login");return res.json({ok:true});
  }
  const s=await session(req);if(!s)return bad(401,"Not signed in");
  const me=s.admin,role=me.role,perm:any={};Object.keys(W).forEach(k=>perm[k]=W[k].includes(role));
  if(a==="me")return res.json({user:{id:me.id,email:me.email,name:me.name,role},perm});
  if(a==="logout"){const all:any=await kget("sessions",{});delete all[s.sid];await kset("sessions",all);res.setHeader("Set-Cookie",ck("",0));return res.json({ok:true})}
  if(a==="get"){if(!W[b.key])return bad(400,"Unknown key");return res.json({value:await kget(b.key,{})})}
  if(a==="put"){if(!W[b.key])return bad(400,"Unknown key");if(!W[b.key].includes(role))return bad(403,"Your role cannot change this");if(JSON.stringify(b.value||{}).length>900000)return bad(413,"Too large");const bv=validate(b.key,b.value);if(bv)return bad(400,bv);
   if(b.key==="maintenance"&&b.value?.logo&&!/^(data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+|https:\/\/\S+)$/.test(b.value.logo))return bad(400,"Logo must be a PNG or JPG upload");
   await kset(b.key,b.value);if(b.key==="maintenance")await pushEdge({...b.value,logo:""}).catch(()=>{});await audit(me,"update "+b.key);return res.json({ok:true})}
  if(a==="stats")return res.json({stats:await kget("stats",{days:{}})});
  if(a==="logs"){if(!["super","analyst"].includes(role))return bad(403,"Forbidden");return res.json({audit:await kget("audit",[]),logins:await kget("logins",[])})}
  if(a==="changepw"){const np=String(b.next||"");if(np.length<10)return bad(400,"Use at least 10 characters");const admins:any[]=await kget("admins",[]),u=admins.find(x=>x.id===me.id);
   if(!check(String(b.old||""),u.pw))return bad(403,"Current password is wrong");u.pw=hash(np);await kset("admins",admins);
   const all:any=await kget("sessions",{});for(const k in all)if(all[k].uid===me.id&&k!==s.sid)delete all[k];await kset("sessions",all);await audit(me,"password changed");return res.json({ok:true})}
  if(a==="sessions"){const all:any=await kget("sessions",{}),admins:any[]=await kget("admins",[]);
   if(b.revoke){const x=all[b.revoke];if(x&&(role==="super"||x.uid===me.id)){delete all[b.revoke];await kset("sessions",all);await audit(me,"session revoked")}}
   return res.json({sessions:Object.entries(all).filter(([,x]:any)=>role==="super"||x.uid===me.id).map(([id,x]:any)=>({id,current:id===s.sid,user:admins.find(u=>u.id===x.uid)?.email,t:x.t,exp:x.exp,ip:x.ip,ua:x.ua}))})}
  if(a==="users"){if(role!=="super")return bad(403,"Super Admin only");
   let admins:any[]=await kget("admins",[]);const op=b.op,sess:any=await kget("sessions",{});
   const kill=(id:string)=>{for(const k in sess)if(sess[k].uid===id)delete sess[k]};
   if(op==="create"){const email=String(b.email||"").toLowerCase().trim();if(!/^\S+@\S+\.\S+$/.test(email)||!ROLES.includes(b.role)||String(b.password||"").length<10||admins.some(x=>x.email===email))return bad(400,"Invalid or duplicate user (password 10+ chars)");
    admins.push({id:Math.random().toString(36).slice(2,10),email,name:String(b.name||email).slice(0,60),role:b.role,pw:hash(b.password),active:true})}
   else{const u=admins.find(x=>x.id===b.id);if(!u)return bad(404,"Not found");const lastSuper=u.role==="super"&&admins.filter(x=>x.role==="super"&&x.active).length<2;
    if(op==="delete"){if(u.id===me.id||lastSuper)return bad(400,"Cannot remove yourself or the last Super Admin");admins=admins.filter(x=>x.id!==u.id);kill(u.id)}
    else if(op==="role"){if(!ROLES.includes(b.role)||(lastSuper&&b.role!=="super"))return bad(400,"Invalid role");u.role=b.role}
    else if(op==="active"){if(u.id===me.id||lastSuper)return bad(400,"Not allowed");u.active=!!b.active;kill(u.id)}
    else if(op==="reset"){if(String(b.password||"").length<10)return bad(400,"10+ characters");u.pw=hash(b.password);kill(u.id)}}
   await kset("admins",admins);await kset("sessions",sess);if(op!=="list")await audit(me,"users "+op);
   return res.json({users:admins.map(({pw,...u})=>u)})}
  return bad(400,"Unknown action");
 } catch(e:any) {
  console.error("Admin API error:", e?.message || e);
  return res.status(500).json({error:"Server error"});
 }
}
