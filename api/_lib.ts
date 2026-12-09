import {createHmac,randomBytes,scryptSync,timingSafeEqual} from "node:crypto";
export const env=(k:string)=>process.env[k]||"";
const H = () => ({
  apikey: env("SUPABASE_SERVICE_KEY"),
  "Content-Type": "application/json"
});

export const kget = async (key: string, def: any = {}) => {
  const r = await fetch(
    `${env("SUPABASE_URL")}/rest/v1/kv?key=eq.${encodeURIComponent(key)}&select=value`,
    { headers: H() }
  );

  if (!r.ok) {
    const detail = await r.text();
    console.error("Supabase read failed:", r.status, detail);
    throw new Error(`Supabase read failed (${r.status})`);
  }

  const j: any = await r.json();
  return Array.isArray(j) && j[0] ? j[0].value : def;
};

export const kset = async (key: string, value: any) => {
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/kv`, {
    method: "POST",
    headers: {
      ...H(),
      Prefer: "resolution=merge-duplicates"
    },
    body: JSON.stringify({ key, value })
  });

  if (!r.ok) {
    const detail = await r.text();
    console.error("Supabase write failed:", r.status, detail);
    throw new Error(`Supabase write failed (${r.status})`);
  }
};

// Who may WRITE each key. Everyone signed in may read these keys.
export const W:any={questions:["super","content"],announcements:["super","content","moderator"],config:["super"],maintenance:["super"],branding:["super"]};
const LEVELS=["unfiltered","exposed","no-filter"],CONDS=["solo","group","comparison","majority","wildcard"];
const txt=(v:any,min:number,max:number)=>typeof v==="string"&&v.trim().length>=min&&v.length<=max;
// Server-side content validation: the dashboard UI is never trusted on its own.
export const validate=(key:string,v:any):string|null=>{
 if(key==="questions"){
  const items=v?.items;if(!Array.isArray(items))return "Questions must be a list";if(items.length>3000)return "Too many questions";
  const ids=new Set<string>();
  for(const q of items){
   if(!q||typeof q!=="object")return "Invalid question";
   if(typeof q.id!=="string"||!/^[\w.-]{1,40}$/.test(q.id)||ids.has(q.id))return "Invalid or duplicate question id";ids.add(q.id);
   if(!txt(q.question,8,200))return "Question text must be 8-200 characters";
   if(!LEVELS.includes(q.level))return "Invalid level";if(!CONDS.includes(q.condition))return "Invalid condition";
   if(q.instruction!==undefined&&!txt(q.instruction,0,200))return "Instruction is too long";
   if(q.condition==="wildcard"&&q.enabled!==false&&!txt(q.instruction,1,200))return "Wildcard questions need a twist";
   if(q.options!==undefined&&(!Array.isArray(q.options)||q.options.length!==2||!q.options.every((o:any)=>txt(o,1,30))))return "Options must be two short labels";
   if(typeof q.enabled!=="boolean")return "enabled must be true or false";
  }
 }
 if(key==="config"){
  for(const k of Object.keys(v||{})){const x=v[k];
   if(k==="minPlayers"&&!(Number.isInteger(x)&&x>=2&&x<=12))return "Minimum players must be 2-12";
   if(k==="maxPlayers"&&!(Number.isInteger(x)&&x>=2&&x<=20))return "Maximum players must be 2-20";
   if(/^(level|cond)/.test(k)&&typeof x!=="boolean")return "Invalid setting "+k}
  if(v?.minPlayers>v?.maxPlayers)return "Minimum players cannot exceed maximum";
 }
 return null};
export const ROLES=["super","content","moderator","analyst"];
export const ip=(r:any)=>String(r.headers["x-forwarded-for"]||"").split(",")[0].trim();
export const hash=(p:string)=>{const s=randomBytes(16).toString("hex");return s+":"+scryptSync(p,s,64).toString("hex")};
export const check=(p:string,st:string)=>{const[s,x]=st.split(":"),a=Buffer.from(x,"hex"),b=scryptSync(p,s,64);return a.length===b.length&&timingSafeEqual(a,b)};
const sign=(s:string)=>{const k=env("ADMIN_SESSION_SECRET");if(k.length<32)throw new Error("ADMIN_SESSION_SECRET must be 32+ chars");return createHmac("sha256",k).update(s).digest("hex")};
export const newSession=async(a:any,req:any)=>{const sid=randomBytes(24).toString("hex"),all:any=await kget("sessions",{}),now=Date.now();for(const k in all)if(all[k].exp<now)delete all[k];all[sid]={uid:a.id,exp:now+8*36e5,t:now,ip:ip(req),ua:String(req.headers["user-agent"]||"").slice(0,120)};await kset("sessions",all);return sid+"."+sign(sid)};
export const session=async(req:any)=>{const m=/(?:^|; )dealt_admin=([^;]+)/.exec(req.headers.cookie||"");if(!m)return null;const[sid,sig]=m[1].split(".");if(!sid||!sig||sig.length!==64||!timingSafeEqual(Buffer.from(sig),Buffer.from(sign(sid))))return null;const all:any=await kget("sessions",{}),s=all[sid];if(!s||s.exp<Date.now())return null;const admin=(await kget("admins",[])).find((a:any)=>a.id===s.uid&&a.active);return admin?{admin,sid}:null};
export const audit=async(a:any,action:string,detail="")=>{const l:any[]=await kget("audit",[]);l.unshift({t:Date.now(),u:a.email,action,detail:detail.slice(0,200)});await kset("audit",l.slice(0,500))};
// Mirrors maintenance settings into Vercel Edge Config (optional; needs EDGE_CONFIG_ID + VERCEL_API_TOKEN).
export const pushEdge=async(v:any)=>{const id=env("EDGE_CONFIG_ID"),t=env("VERCEL_API_TOKEN");if(!id||!t)return;const q=env("VERCEL_TEAM_ID")?`?teamId=${env("VERCEL_TEAM_ID")}`:"";await fetch(`https://api.vercel.com/v1/edge-config/${id}/items${q}`,{method:"PATCH",headers:{Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify({items:[{operation:"upsert",key:"maintenance",value:v}]})})};
