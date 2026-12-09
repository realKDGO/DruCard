import {useEffect,useMemo,useRef,useState} from "react";
import {LayoutDashboard,BookOpen,Settings,Wrench,Megaphone,Palette,FlaskConical,ShieldCheck,Menu,LogOut} from "lucide-react";
import {MaintenanceView} from "../runtime";
import {BUILT_IN_QUESTIONS} from "../data/questions";
import {CONDITIONS,CONDITION_META,LEVELS,LEVEL_META} from "../config";
import {INSTRUCTION_MAX,OPTION_MAX,QUESTION_MAX,normalizeQuestion,normalizeText,optionsFor,qualityIssues,resolveQuestions} from "../lib/questions";
import type {Condition,Question} from "../types";
import "./admin.css";
type F={k:string;l?:string;t?:string;o?:string[];h?:string};
const uid=()=>Math.random().toString(36).slice(2,10);
const cap=(s:string)=>{const t=/^[a-z]+[A-Z]/.test(s)?s.replace(/([a-z])([A-Z])/g,"$1 $2").toLowerCase():s;return t?t[0].toUpperCase()+t.slice(1):t};
const RL:any={super:"Super admin",content:"Content manager",moderator:"Moderator",analyst:"Analyst"};
const mobile=()=>window.matchMedia("(max-width:760px)").matches;
const readImg=(file:File,max=256):Promise<string>=>new Promise((ok,no)=>{const png=file.type==="image/png",r=new FileReader();r.onerror=()=>no();r.onload=()=>{const im=new Image();im.onerror=()=>no();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));const x=c.getContext("2d")!;if(!png){x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height)}x.drawImage(im,0,0,c.width,c.height);ok(c.toDataURL(png?"image/png":"image/jpeg",.88))};im.src=String(r.result)};r.readAsDataURL(file)});
const modalStack:any[]=[];
function Modal({onClose,label,children}:any){const tok=useRef({}).current;useEffect(()=>{modalStack.push(tok);const o=document.body.style.overflow;document.body.style.overflow="hidden";return()=>{modalStack.splice(modalStack.indexOf(tok),1);document.body.style.overflow=o}},[tok]);useEffect(()=>{const vv=window.visualViewport,f=()=>document.documentElement.style.setProperty("--vvh",(vv?vv.height:window.innerHeight)+"px");f();vv?.addEventListener("resize",f);vv?.addEventListener("scroll",f);return()=>{vv?.removeEventListener("resize",f);vv?.removeEventListener("scroll",f);document.documentElement.style.removeProperty("--vvh")}},[]);useEffect(()=>{const h=(e:KeyboardEvent)=>{if(e.key==="Escape"&&modalStack[modalStack.length-1]===tok)onClose()};document.addEventListener("keydown",h);return()=>document.removeEventListener("keydown",h)},[onClose,tok]);return <div className="modal" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="mc" role="dialog" aria-modal="true" aria-label={label}>{children}</div></div>}
const api=async(a:string,d:any={})=>{const r=await fetch("/api/admin",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json","x-admin":"1"},body:JSON.stringify({a,...d})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||"Request failed");return j};
const ANN:F[]=[{k:"title"},{k:"body",l:"Message",t:"area"},{k:"type",t:"sel",o:["info","warning","success"]},{k:"publishAt",l:"Publish at",t:"date"},{k:"expiresAt",l:"Expires at",t:"date"},{k:"published",t:"bool"}];
const b=(k:string,l:string):F=>({k,l,t:"bool"});
const CFG:F[]=[b("levelUnfiltered","Level 1: Unfiltered"),b("levelExposed","Level 2: Exposed"),b("levelNoFilter","Level 3: No Filter"),b("condSolo","Condition: Solo"),b("condGroup","Condition: Group"),b("condComparison","Condition: Comparison"),b("condMajority","Condition: Majority"),b("condWildcard","Condition: Wildcard"),{k:"minPlayers",l:"Minimum players (2-12)",t:"num"},{k:"maxPlayers",l:"Maximum players (2-20)",t:"num"}];
const CFG0:any=Object.fromEntries(CFG.map(f=>[f.k,f.t==="bool"?true:0]));Object.assign(CFG0,{minPlayers:2,maxPlayers:12});
const MNT:F[]=[b("on","Maintenance on"),{k:"title"},{k:"message",t:"area"},{k:"logo",l:"Logo image",t:"img"},{k:"bg",l:"Background",t:"color"},{k:"accent",t:"color"},{k:"returnAt",l:"Expected return (optional)",t:"date",h:"Shows a live countdown on the maintenance page. Leave empty to turn the countdown off. Uses your local time zone."},{k:"scheduleStart",l:"Scheduled start",t:"date",h:"Turns maintenance on automatically. Does not affect the countdown."},{k:"scheduleEnd",l:"Scheduled end",t:"date",h:"Turns maintenance off automatically. Does not affect the countdown."}];
const BRD:F[]=[{k:"logo",l:"Logo URL (https)",h:"Replaces the diamond emblem on the home screen."},{k:"favicon",l:"Favicon URL (https)"},{k:"accent",l:"Accent colour",t:"color"},{k:"accent2",l:"Highlight colour",t:"color"},{k:"banner",l:"Home banner text"}];
const toL=(v:string)=>{const d=new Date(v);return v&&!isNaN(+d)?new Date(+d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16):""};
const fromL=(v:string)=>{const d=new Date(v);return v&&!isNaN(+d)?d.toISOString():""};
const dl=(n:string,t:string,ty:string)=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([t],{type:ty}));a.download=n;a.click()};
const toCsv=(rows:any[],spec:F[])=>[spec.map(f=>f.k).join(","),...rows.map(r=>spec.map(f=>`"${String(Array.isArray(r[f.k])?r[f.k].join(" | "):r[f.k]??"").replace(/"/g,'""')}"`).join(","))].join("\n");
const parseCsv=(t:string)=>{const rows:string[][]=[];let r:string[]=[],c="",q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch==='"'&&t[i+1]==='"'){c+='"';i++}else if(ch==='"')q=false;else c+=ch}else if(ch==='"')q=true;else if(ch===",")r.push(c),c="";else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&t[i+1]==="\n")i++;r.push(c);c="";rows.push(r);r=[]}else c+=ch}if(c||r.length){r.push(c);rows.push(r)}return rows.filter(x=>x.some(Boolean))};
function Fld({f,v,on,ro,ui}:any){const p={disabled:ro,"aria-label":f.l||cap(f.k)};
 if(f.t==="img"){const ok=/^(https:|data:image\/)/.test(v||"");const pick=async(e:any)=>{const file:File|undefined=e.target.files?.[0];e.target.value="";if(!file)return;if(!/^image\/(png|jpeg)$/.test(file.type))return ui?.toast("Use a PNG or JPG image",1);if(file.size>2e6)return ui?.toast("Image must be under 2 MB",1);try{on(await readImg(file))}catch{ui?.toast("Could not read that image",1)}};
  return <div className="upl">{ok&&<img src={v} alt="Logo preview"/>}<div className="acts" style={{marginTop:0}}><label className={"btn ghost sm"+(ro?" dis":"")}>{ok?"Replace image":"Upload image"}<input type="file" accept="image/png,image/jpeg" hidden disabled={ro} onChange={pick}/></label>{ok&&<button type="button" className="btn sm red" disabled={ro} onClick={()=>on("")}>Remove</button>}</div><small>PNG or JPG, up to 2 MB. Applies after you save.</small></div>}
 if(f.t==="bool")return <label className="sw"><input type="checkbox" checked={!!v} onChange={e=>on(e.target.checked)} {...p}/><i/></label>;
 if(f.t==="sel")return <select value={v??f.o[0]} onChange={e=>on(e.target.value)} {...p}>{f.o.map((o:string)=><option key={o} value={o}>{cap(o)}</option>)}</select>;
 if(f.t==="area")return <textarea rows={3} value={v||""} onChange={e=>on(e.target.value)} {...p}/>;
 if(f.t==="list")return <textarea rows={4} value={(v||[]).join("\n")} onChange={e=>on(e.target.value.split("\n"))} {...p}/>;
 if(f.t==="num")return <input type="number" value={v??0} onChange={e=>on(+e.target.value)} {...p}/>;
 if(f.t==="date")return <div className="dt"><input type="datetime-local" value={toL(v)} onChange={e=>on(fromL(e.target.value))} {...p}/>{!!v&&!ro&&<button type="button" className="btn ghost sm" onClick={()=>on("")}>Clear</button>}</div>;
 if(f.t==="color")return <input type="color" value={v||"#8b5cf6"} onChange={e=>on(e.target.value)} {...p}/>;
 return <input value={v||""} onChange={e=>on(e.target.value)} {...p}/>}
const Form=({spec,v,set,ro,ui}:any)=><div className="fg">{spec.map((f:F)=><div key={f.k} className="fr"><span>{f.l||cap(f.k)}</span><Fld f={f} v={v[f.k]} on={(x:any)=>set({...v,[f.k]:x})} ro={ro} ui={ui}/>{f.h&&<small className="help">{f.h}</small>}</div>)}</div>;
function useKey(key:string,def:any,ui:any){
 const[d,setD]=useState<any>(null),[sv,setSv]=useState(false);
 useEffect(()=>{api("get",{key}).then(r=>setD({...def,...(r.value||{})})).catch(e=>ui.toast(e.message,1))},[key]);
 const save=async(v:any)=>{setSv(true);try{await api("put",{key,value:v});setD(v);ui.toast("Changes saved");return true}catch(e:any){ui.toast(e.message,1);return false}finally{setSv(false)}};
 return[d,save,setD,sv] as const}
function Settings1({k,title,spec,def,ui,ro,extra}:any){const[d,save,setD,sv]=useKey(k,def,ui);if(!d)return <div className="skel"/>;
 return <><div className="card"><h2>{title}</h2><Form spec={spec} v={d} set={setD} ro={ro} ui={ui}/><button className={"btn"+(sv?" busy":"")} disabled={ro||sv} onClick={()=>save(d)}>Save changes</button>{ro&&<small> Your role has read-only access.</small>}</div>{extra&&extra(d)}</>}
function Coll({k,title,spec,cols,ui,ro,filter,dup}:any){
 const[d,save,,sv]=useKey(k,{items:[]},ui),[q,setQ]=useState(""),[fv,setFv]=useState(""),[ed,setEd]=useState<any>(null);
 const items:any[]=d?.items||[];
 const rows=useMemo(()=>items.filter(x=>(!fv||x[filter?.k]===fv)&&JSON.stringify(x).toLowerCase().includes(q.toLowerCase())),[items,q,fv]);
 if(!d)return <div className="skel"/>;
 const lab=(c:string)=>spec.find((f:F)=>f.k===c)?.l||cap(c);
 const commit=(arr:any[])=>save({...d,items:arr});
 const clean=(x:any)=>{const o={...x};spec.filter((f:F)=>f.t==="list").forEach((f:F)=>{o[f.k]=(o[f.k]||[]).map((s:string)=>s.trim()).filter(Boolean)});return o};
 const submit=async()=>{const x=clean(ed);
  if(dup&&items.some(i=>i.id!==x.id&&dup(i)===dup(x))&&!await ui.confirm("Possible duplicate: "+dup(x)+". Save anyway?"))return;
  const arr=x.id&&items.some(i=>i.id===x.id)?items.map(i=>i.id===x.id?x:i):[...items,{...x,id:uid()}];if(await commit(arr))setEd(null)};
 const del=async(x:any)=>{if(await ui.confirm("Delete this item permanently?"))commit(items.filter(i=>i.id!==x.id))};
 const imp=async(file:File)=>{try{const t=await file.text();let arr:any[];
  if(file.name.endsWith(".json")){const j=JSON.parse(t);arr=Array.isArray(j)?j:j.items}
  else{const[h,...r]=parseCsv(t);arr=r.map(row=>Object.fromEntries(h.map((c,i)=>{const f=spec.find((s:F)=>s.k===c);return[c,f?.t==="list"?(row[i]||"").split("|").map(s=>s.trim()).filter(Boolean):f?.t==="bool"?row[i]==="true":f?.t==="num"?+row[i]:row[i]]})))}
  const fresh=arr.filter(x=>x&&typeof x==="object"&&(!dup||!items.some(i=>dup(i)===dup(x)))).map(x=>({...x,id:uid()}));
  if(await ui.confirm(`Import ${fresh.length} new item(s)? ${arr.length-fresh.length} duplicate/invalid skipped.`))commit([...items,...fresh])}catch{ui.toast("Could not read that file",1)}};
 return <div className="card"><h2>{title} <span className="badge">{items.length}</span></h2>
  <div className="toolbar"><input placeholder="Search…" value={q} onChange={e=>setQ(e.target.value)}/>
   {filter&&<select value={fv} onChange={e=>setFv(e.target.value)}><option value="">All {filter.k}s</option>{filter.o.map((o:string)=><option key={o}>{o}</option>)}</select>}
   <button className="btn" disabled={ro} onClick={()=>setEd({enabled:true,published:false})}>+ Add</button>
   <button className="btn ghost" onClick={()=>dl(k+".json",JSON.stringify(items,null,2),"application/json")}>Export JSON</button>
   <button className="btn ghost" onClick={()=>dl(k+".csv",toCsv(items,spec),"text/csv")}>Export CSV</button>
   <label className="btn ghost">Import<input type="file" accept=".json,.csv" hidden disabled={ro} onChange={e=>{if(e.target.files?.[0])imp(e.target.files[0]);e.target.value=""}}/></label></div>
  <div className="tw"><table className="stack"><thead><tr>{cols.map((c:string)=><th key={c}>{lab(c)}</th>)}<th/></tr></thead><tbody>{rows.slice(0,300).map(x=><tr key={x.id}>{cols.map((c:string)=><td key={c} data-label={lab(c)}>{Array.isArray(x[c])?x[c].join(", "):typeof x[c]==="boolean"?(x[c]?"Yes":"No"):String(x[c]??"")}</td>)}<td className="act"><button className="btn sm ghost" disabled={ro} onClick={()=>setEd(x)}>Edit</button> <button className="btn sm red" disabled={ro} onClick={()=>del(x)}>Delete</button></td></tr>)}</tbody></table>{rows.length>300&&<small>Showing 300 of {rows.length}. Refine your search.</small>}</div>
  {ed&&<Modal onClose={()=>setEd(null)} label={ed.id?"Edit item":"New item"}><h2>{ed.id?"Edit":"New"} item</h2><Form spec={spec} v={ed} set={setEd}/><div className="acts"><button className={"btn"+(sv?" busy":"")} disabled={sv} onClick={submit}>Save</button><button className="btn ghost" onClick={()=>setEd(null)}>Cancel</button></div></Modal>}</div>}
const merged=(items:Question[])=>resolveQuestions(BUILT_IN_QUESTIONS,items,{custom:[],edits:{},deleted:[]});
function Dash({ui}:any){
 const[s,setS]=useState<any>(null),[m,setM]=useState<any>({}),[lg,setLg]=useState<any[]>([]),[an,setAn]=useState<any>({items:[]}),[qs,setQs]=useState<any>({items:[]});
 useEffect(()=>{api("stats").then(r=>setS(r.stats||{})).catch(e=>ui.toast(e.message,1));api("get",{key:"maintenance"}).then(r=>setM(r.value||{}));api("get",{key:"announcements"}).then(r=>setAn(r.value||{items:[]}));api("get",{key:"questions"}).then(r=>setQs(r.value||{items:[]}));api("logs").then(r=>setLg(r.audit||[])).catch(()=>{})},[]);
 const days=Object.keys(s?.days||{}).sort().slice(-14),sum=(k:string)=>days.reduce((n,d)=>n+(s.days[d][k]||0),0);
 const agg=(k:string)=>{const o:any={};days.forEach(d=>Object.entries(s.days[d][k]||{}).forEach(([n,v]:any)=>{o[n]=(o[n]||0)+v}));return Object.entries(o).sort((a:any,b:any)=>b[1]-a[1]).slice(0,6) as [string,number][]};
 const all=merged(qs.items||[]),active=all.filter(x=>x.enabled).length,max=Math.max(1,...days.map(d=>s.days[d].visit||0));
 const Top=({t,k,names}:any)=>{const r=agg(k),mx=Math.max(1,...r.map(x=>x[1]));return <div className="card"><b>{t}</b>{!r.length&&<p><small>No data yet</small></p>}{r.map(([n,v])=><div className="hb" key={n}><span>{names[n]||n}</span><i style={{width:v/mx*100+"%"}}/><span>{v}</span></div>)}</div>};
 const lvNames:any=Object.fromEntries(LEVELS.map(l=>[l,LEVEL_META[l].label])),cdNames:any=Object.fromEntries(CONDITIONS.map(c=>[c,CONDITION_META[c].label]));
 return <><h2>Dashboard</h2>
  <div className="grid"><div className="stat"><small>Visits (14 days)</small><b>{s?sum("visit"):"…"}</b></div><div className="stat"><small>Turns played (14 days)</small><b>{s?sum("turn"):"…"}</b></div><div className="stat"><small>Active questions</small><b>{active}<small> / {all.length}</small></b></div><div className="stat"><small>Live announcements</small><b>{(an.items||[]).filter((a:any)=>a.published).length}</b></div>
   <div className="stat"><small>Website status</small><b style={{fontSize:18}}><span className={"dot"+(m.on?" off":"")}/>{m.on?"Maintenance":"Online"}</b></div></div>
  <div className="card"><b>Daily visits</b><svg viewBox="0 0 280 70" width="100%" height="110">{days.map((d,i)=>{const h=(s.days[d].visit||0)/max*56;return <rect key={d} x={i*20+2} y={64-h} width={14} height={h} rx={3} fill="var(--violet)"><title>{d}: {s.days[d].visit||0}</title></rect>})}</svg></div>
  <div className="grid"><Top t="Turns by level" k="level" names={lvNames}/><Top t="Turns by condition" k="condition" names={cdNames}/></div>
  <div className="card"><b>Recent changes</b>{!lg.length&&<p><small>Visible to Super Admin and Analyst.</small></p>}{lg.slice(0,8).map((l,i)=><div key={i}><small>{new Date(l.t).toLocaleString()}</small> · {l.u} · {l.action}</div>)}</div>
  <small>Turn stats are anonymous counters sent when a turn is answered or skipped. No names or answers are collected.</small></>}
function Quality({ui}:any){
 const[d]=useKey("questions",{items:[]},ui),[fl,setFl]=useState("all"),items:Question[]=d?.items||[];
 const all=useMemo(()=>merged(items),[d]),issues=useMemo(()=>qualityIssues(all),[all]);
 const byLevel=LEVELS.map(l=>({l,n:all.filter(x=>x.enabled&&x.level===l).length})),types=[...new Set(issues.map(i=>i.kind))],shown=issues.filter(i=>fl==="all"||i.kind===fl);
 if(!d)return <div className="skel"/>;
 return <><div className="card"><h2>Deck overview</h2><div className="grid">{byLevel.map(x=><div className="stat" key={x.l}><small>{LEVEL_META[x.l].short}: {LEVEL_META[x.l].label}</small><b>{x.n}</b></div>)}</div>
  <div className="grid">{CONDITIONS.map(c=><div className="stat" key={c}><small>{CONDITION_META[c].label}</small><b>{all.filter(x=>x.enabled&&x.condition===c).length}</b></div>)}</div></div>
  <div className="card"><h2>Content quality <span className="badge">{issues.length} issues / {all.length} questions</span></h2><div className="toolbar"><select value={fl} onChange={e=>setFl(e.target.value)}><option value="all">All issue types</option>{types.map(t=><option key={t}>{t}</option>)}</select></div>
  {!issues.length&&<p className="help">No problems found.</p>}
  <div className="tw"><table className="stack"><tbody>{shown.slice(0,200).map((i,x)=><tr key={x}><td data-label="Issue">{i.kind}</td><td data-label="Question">{i.text}</td><td data-label="Id">{i.id}</td></tr>)}</tbody></table></div>{shown.length>200&&<small>Showing 200 of {shown.length}.</small>}</div></>}
function Security({me,ui}:any){
 const[tab,setTab]=useState("password"),[users,setUsers]=useState<any[]>([]),[ses,setSes]=useState<any[]>([]),[lg,setLg]=useState<any>({audit:[],logins:[]}),[nu,setNu]=useState<any>({role:"content"}),[pw,setPw]=useState<any>({}),isSuper=me.user.role==="super";
 const[bz,setBz]=useState(false),run=async(f:()=>Promise<any>,ok?:string)=>{setBz(true);try{await f();if(ok)ui.toast(ok)}catch(e:any){ui.toast(e.message,1)}finally{setBz(false)}};
 const U=(d:any)=>run(async()=>setUsers((await api("users",d)).users));
 useEffect(()=>{if(tab==="users"&&isSuper)U({op:"list"});if(tab==="sessions")run(async()=>setSes((await api("sessions")).sessions));if(tab==="logs")run(async()=>setLg(await api("logs")))},[tab]);
 return <><h2>Admin & security</h2><div className="tabs">{["password","sessions",...(isSuper?["users"]:[]),...(isSuper||me.user.role==="analyst"?["logs"]:[])].map(t=><button key={t} aria-pressed={tab===t} className={"btn "+(tab===t?"":"ghost")} onClick={()=>setTab(t)}>{cap(t)}</button>)}</div>
 {tab==="password"&&<div className="card"><div className="fg"><div className="fr"><span>Current password</span><input type="password" value={pw.old||""} onChange={e=>setPw({...pw,old:e.target.value})}/></div><div className="fr"><span>New password (10+ characters)</span><input type="password" value={pw.next||""} onChange={e=>setPw({...pw,next:e.target.value})}/></div></div><button className={"btn"+(bz?" busy":"")} disabled={bz} onClick={()=>run(async()=>{await api("changepw",pw);setPw({})},"Password changed; other sessions signed out")}>Change password</button></div>}
 {tab==="sessions"&&<div className="card"><div className="tw"><table className="stack"><thead><tr><th>User</th><th>IP</th><th>Device</th><th>Expires</th><th/></tr></thead><tbody>{ses.map(s=><tr key={s.id}><td data-label="User">{s.user}{s.current&&<span className="badge">This device</span>}</td><td data-label="IP">{s.ip}</td><td data-label="Device">{s.ua}</td><td data-label="Expires">{new Date(s.exp).toLocaleString()}</td><td className="act"><button className="btn sm red" onClick={async()=>{if(await ui.confirm("Sign this session out?"))run(async()=>setSes((await api("sessions",{revoke:s.id})).sessions),"Session revoked")}}>Revoke</button></td></tr>)}</tbody></table></div></div>}
 {tab==="users"&&<div className="card"><div className="fg">{["email","name","password"].map(k=><div className="fr" key={k}><span>{cap(k)}</span><input type={k==="password"?"password":"text"} value={nu[k]||""} onChange={e=>setNu({...nu,[k]:e.target.value})}/></div>)}<div className="fr"><span>Role</span><select value={nu.role} onChange={e=>setNu({...nu,role:e.target.value})}>{["super","content","moderator","analyst"].map(r=><option key={r} value={r}>{RL[r]}</option>)}</select></div></div><button className={"btn"+(bz?" busy":"")} disabled={bz} onClick={()=>run(async()=>{await U({op:"create",...nu});setNu({role:"content"})},"User created")}>Add admin</button>
  <div className="tw"><table className="stack"><thead><tr><th>Email</th><th>Role</th><th>Status</th><th/></tr></thead><tbody>{users.map(u=><tr key={u.id}><td data-label="Email">{u.email}</td><td data-label="Role"><select value={u.role} onChange={e=>U({op:"role",id:u.id,role:e.target.value})}>{["super","content","moderator","analyst"].map(r=><option key={r} value={r}>{RL[r]}</option>)}</select></td><td data-label="Status">{u.active?"Active":"Disabled"}</td><td className="act"><button className="btn sm ghost" onClick={()=>U({op:"active",id:u.id,active:!u.active})}>{u.active?"Disable":"Enable"}</button> <button className="btn sm ghost" onClick={()=>{const p=prompt("New password (10+ characters)");if(p)U({op:"reset",id:u.id,password:p})}}>Reset password</button> <button className="btn sm red" onClick={async()=>{if(await ui.confirm("Delete "+u.email+"?"))U({op:"delete",id:u.id})}}>Delete</button></td></tr>)}</tbody></table></div></div>}
 {tab==="logs"&&<><div className="card"><b>Login monitor</b><div className="tw"><table className="stack"><tbody>{lg.logins.slice(0,40).map((l:any,i:number)=><tr key={i}><td>{new Date(l.t).toLocaleString()}</td><td>{l.email}</td><td>{l.ok?"Success":"Failed"}</td><td>{l.ip}</td></tr>)}</tbody></table></div></div><div className="card"><b>Activity log</b><div className="tw"><table className="stack"><tbody>{lg.audit.slice(0,100).map((l:any,i:number)=><tr key={i}><td>{new Date(l.t).toLocaleString()}</td><td>{l.u}</td><td>{l.action}</td></tr>)}</tbody></table></div></div></>}</>}
function QuestionMgr({ui,ro}:any){
 const[d,save]=useKey("questions",{items:[]},ui),items:Question[]=d?.items||[];
 const[q,setQ]=useState(""),[lv,setLv]=useState(""),[cd,setCd]=useState(""),[st,setSt]=useState(""),[ed,setEd]=useState<any>(null),[lim,setLim]=useState(100),[err,setErr]=useState(""),[saving,setSaving]=useState(false);
 const builtIn=useMemo(()=>new Set(BUILT_IN_QUESTIONS.map(x=>x.id)),[]),remoteIds=useMemo(()=>new Set(items.map(x=>x.id)),[d]);
 const all=useMemo(()=>merged(items),[d]);
 const rows=useMemo(()=>{const t=q.trim().toLowerCase();return all.filter(x=>(!lv||x.level===lv)&&(!cd||x.condition===cd)&&(!st||x.enabled===(st==="on"))&&(!t||x.question.toLowerCase().includes(t)||x.id.toLowerCase()===t))},[all,q,lv,cd,st]);
 if(!d)return <div className="skel"/>;
 const commit=async(arr:Question[])=>save({...d,items:arr});
 const put=(x:Question)=>commit([...items.filter(i=>i.id!==x.id),x]);
 const src=(x:Question)=>!builtIn.has(x.id)?"Custom":remoteIds.has(x.id)?"Edited":"Built-in";
 const open=(x:Question|null)=>{setErr("");setEd(x?{...x,o1:optionsFor(x)[0],o2:optionsFor(x)[1],isNew:false}:{id:"q_"+uid(),question:"",level:"unfiltered",condition:"solo",enabled:true,o1:"Yes",o2:"No",isNew:true})};
 const submit=async()=>{const r=ed,text=r.question.replace(/\s+/g," ").trim(),ins=(r.instruction||"").trim();
  if(text.length<8)return setErr("Write at least 8 characters.");
  if(all.some(x=>x.id!==r.id&&normalizeText(x.question)===normalizeText(text))&&!await ui.confirm("Another question has the same wording. Save anyway?"))return;
  if(r.condition==="wildcard"&&!ins)return setErr("A wildcard needs a twist.");
  const o:any={id:r.id,question:text,level:r.level,condition:r.condition,enabled:r.enabled};if(ins)o.instruction=ins;
  if(r.condition==="majority"&&r.o1.trim()&&r.o2.trim()&&r.o1.trim().toLowerCase()!==r.o2.trim().toLowerCase())o.options=[r.o1.trim(),r.o2.trim()];
  const n=normalizeQuestion(o);if(!n)return setErr("Check the question fields.");
  setSaving(true);const ok=await put(n);setSaving(false);if(ok)setEd(null)};
 const del=async(x:Question)=>{const s=src(x);
  if(s==="Custom"){if(await ui.confirm("Delete this question permanently?"))commit(items.filter(i=>i.id!==x.id))}
  else if(s==="Edited"){if(await ui.confirm("Reset this question to its built-in version?"))commit(items.filter(i=>i.id!==x.id))}
  else if(await ui.confirm("Built-in questions cannot be deleted. Deactivate it instead?"))put({...x,enabled:false})};
 const exp=()=>dl("questions.json",JSON.stringify(all,null,2),"application/json");
 const imp=async(file:File)=>{try{const j=JSON.parse(await file.text()),arr:any[]=Array.isArray(j)?j:j.items,seen=new Set(all.map(x=>normalizeText(x.question))),ids=new Set(all.map(x=>x.id)),fresh:Question[]=[];
  for(const r of arr){const n=normalizeQuestion({...r,id:r?.id&&!ids.has(r.id)?r.id:"q_"+uid()});if(n&&!seen.has(normalizeText(n.question))){seen.add(normalizeText(n.question));ids.add(n.id);fresh.push(n)}}
  if(await ui.confirm(`Import ${fresh.length} new question(s)? ${arr.length-fresh.length} duplicate/invalid skipped.`))commit([...items,...fresh])}catch{ui.toast("Could not read that file",1)}};
 const set=(k:string,v:any)=>{setEd({...ed,[k]:v});setErr("")};
 return <><div className="card"><h2>Questions <span className="badge">{all.filter(x=>x.enabled).length} active / {all.length}</span></h2>
  <p className="help">Changes reach players the next time they open the game. Games in progress keep the cards they already have.</p>
  <div className="toolbar"><input placeholder="Search…" aria-label="Search questions" value={q} onChange={e=>{setQ(e.target.value);setLim(100)}}/>
   <select value={lv} aria-label="Level" onChange={e=>setLv(e.target.value)}><option value="">All levels</option>{LEVELS.map(l=><option key={l} value={l}>{LEVEL_META[l].label}</option>)}</select>
   <select value={cd} aria-label="Condition" onChange={e=>setCd(e.target.value)}><option value="">All conditions</option>{CONDITIONS.map(c=><option key={c} value={c}>{CONDITION_META[c].label}</option>)}</select>
   <select value={st} aria-label="Status" onChange={e=>setSt(e.target.value)}><option value="">Any status</option><option value="on">Active</option><option value="off">Inactive</option></select>
   <button className="btn" disabled={ro} onClick={()=>open(null)}>+ Add</button><button className="btn ghost" onClick={exp}>Export JSON</button>
   <label className={"btn ghost"+(ro?" dis":"")}>Import<input type="file" accept=".json" hidden disabled={ro} onChange={e=>{if(e.target.files?.[0])imp(e.target.files[0]);e.target.value=""}}/></label></div>
  <div className="tw"><table className="stack"><thead><tr><th>Question</th><th>Level</th><th>Condition</th><th>Source</th><th>Active</th><th/></tr></thead><tbody>{rows.slice(0,lim).map(x=><tr key={x.id}>
   <td data-label="Question">{x.question}</td><td data-label="Level">{LEVEL_META[x.level].label}</td><td data-label="Condition">{CONDITION_META[x.condition].label}</td><td data-label="Source">{src(x)}</td>
   <td data-label="Active"><label className="sw"><input type="checkbox" checked={x.enabled} disabled={ro} aria-label="Active" onChange={e=>put({...x,enabled:e.target.checked})}/><i/></label></td>
   <td className="act"><button className="btn sm ghost" disabled={ro} onClick={()=>open(x)}>Edit</button> <button className="btn sm red" disabled={ro} onClick={()=>del(x)}>{src(x)==="Custom"?"Delete":src(x)==="Edited"?"Reset":"Deactivate"}</button></td></tr>)}</tbody></table></div>
  {!rows.length&&<p className="help">No questions match.</p>}{rows.length>lim&&<button className="btn ghost" onClick={()=>setLim(lim+100)}>Show more ({rows.length-lim})</button>}</div>
  {ed&&<Modal onClose={()=>setEd(null)} label={ed.isNew?"New question":"Edit question"}><div className="dhead"><h2>{ed.isNew?"New question":"Edit question"}</h2></div>
   <div className="fg one"><div className="fr"><label htmlFor="q-text">Question</label><textarea id="q-text" rows={3} maxLength={QUESTION_MAX} value={ed.question} onChange={e=>set("question",e.target.value)}/></div>
   <div className="fr"><label htmlFor="q-lv">Level</label><select id="q-lv" value={ed.level} onChange={e=>set("level",e.target.value)}>{LEVELS.map(l=><option key={l} value={l}>{LEVEL_META[l].short}: {LEVEL_META[l].label}</option>)}</select></div>
   <div className="fr"><label htmlFor="q-cd">Interaction condition</label><select id="q-cd" value={ed.condition} onChange={e=>set("condition",e.target.value)}>{CONDITIONS.map(c=><option key={c} value={c}>{CONDITION_META[c].label}</option>)}</select><small className="help">{CONDITION_META[ed.condition as Condition].how}</small></div>
   {ed.condition==="majority"&&<><div className="fr"><label htmlFor="q-o1">Option 1</label><input id="q-o1" maxLength={OPTION_MAX} value={ed.o1} onChange={e=>set("o1",e.target.value)}/></div><div className="fr"><label htmlFor="q-o2">Option 2</label><input id="q-o2" maxLength={OPTION_MAX} value={ed.o2} onChange={e=>set("o2",e.target.value)}/></div></>}
   <div className="fr"><label htmlFor="q-in">{ed.condition==="wildcard"?"Twist (required)":"Extra note (optional)"}</label><textarea id="q-in" rows={2} maxLength={INSTRUCTION_MAX} value={ed.instruction||""} onChange={e=>set("instruction",e.target.value)}/></div>
   <label className="tgl"><span>{ed.enabled?"Active":"Inactive"}</span><span className="sw"><input type="checkbox" checked={ed.enabled} onChange={e=>set("enabled",e.target.checked)}/><i/></span></label>{err&&<small className="err" role="alert">{err}</small>}</div>
   <div className="acts"><button className={"btn"+(saving?" busy":"")} disabled={saving} onClick={submit}>Save</button><button className="btn ghost" onClick={()=>setEd(null)}>Cancel</button></div></Modal>}</>}
const NAV:[string,string,any][]=[["dash","Dashboard",LayoutDashboard],["questions","Questions",BookOpen],["quality","Quality checks",FlaskConical],["config","Game config",Settings],["announcements","Announcements",Megaphone],["maintenance","Maintenance",Wrench],["branding","Branding",Palette],["security","Admin & security",ShieldCheck]];
export default function Admin(){
 const[me,setMe]=useState<any>(undefined),[pg,setPg]=useState("dash"),[col,setCol]=useState(()=>mobile()),[busy,setBusy]=useState(false),[tt,setTt]=useState<any[]>([]),[cf,setCf]=useState<any>(null),[lg,setLg]=useState<any>({});
 const ui=useMemo(()=>({toast:(m:string,bad?:any)=>{const id=uid(),life=bad?5000:3000;setTt(t=>[...t.slice(-2),{id,m,bad}]);setTimeout(()=>setTt(t=>t.map(x=>x.id===id?{...x,out:1}:x)),life);setTimeout(()=>setTt(t=>t.filter(x=>x.id!==id)),life+250)},confirm:(m:string)=>new Promise<boolean>(r=>setCf({m,r}))}),[]);
 useEffect(()=>{document.title="DEALT Admin";const m=document.createElement("meta");m.name="robots";m.content="noindex,nofollow";document.head.appendChild(m);api("me").then(r=>setMe(r)).catch(()=>setMe(null));return()=>m.remove()},[]);
 useEffect(()=>{const q=window.matchMedia("(max-width:760px)"),f=()=>setCol(q.matches),k=(e:KeyboardEvent)=>{if(e.key==="Escape"&&q.matches)setCol(true)};q.addEventListener("change",f);document.addEventListener("keydown",k);return()=>{q.removeEventListener("change",f);document.removeEventListener("keydown",k)}},[]);
 useEffect(()=>{document.body.style.overflow=mobile()&&!col?"hidden":"";return()=>{document.body.style.overflow=""}},[col]);
 if(me===undefined)return null;
 const shell=(c:any)=><div className={"adm"+(col?" col":"")}>{c}<div className="toasts" aria-live="polite">{tt.map(t=><div key={t.id} role={t.bad?"alert":"status"} className={"toast"+(t.bad==="warn"?" warn":t.bad?" bad":"")+(t.out?" out":"")}><span className="ti">{t.bad==="warn"?"!":t.bad?"✕":"✓"}</span><span className="tm">{t.m}</span><button aria-label="Dismiss message" onClick={()=>setTt(x=>x.filter(y=>y.id!==t.id))}>×</button></div>)}</div>{cf&&<Modal onClose={()=>{cf.r(false);setCf(null)}} label="Confirm action"><p>{cf.m}</p><div className="acts"><button className="btn red" onClick={()=>{cf.r(true);setCf(null)}}>Confirm</button><button className="btn ghost" onClick={()=>{cf.r(false);setCf(null)}}>Cancel</button></div></Modal>}</div>;
 if(!me)return shell(<main className="login-wrap"><form className="card login" onSubmit={async e=>{e.preventDefault();setBusy(true);try{await api("login",lg);setMe(await api("me"))}catch(x:any){ui.toast(x.message,1)}finally{setBusy(false)}}}><h1 className="lt">DEALT</h1><p className="sub">Sign in to manage questions and game settings.</p><div className="fr"><label htmlFor="em">Email</label><input id="em" type="email" inputMode="email" autoComplete="username" required value={lg.email||""} onChange={e=>setLg({...lg,email:e.target.value})}/></div><div className="fr"><label htmlFor="pw">Password</label><input id="pw" type="password" autoComplete="current-password" required value={lg.password||""} onChange={e=>setLg({...lg,password:e.target.value})}/></div><button className={"btn lg"+(busy?" busy":"")} disabled={busy}>Sign in</button></form></main>);
 const ro=(k:string)=>!me.perm[k];
 const P:any={
  dash:<Dash ui={ui}/>,
  questions:<QuestionMgr ui={ui} ro={ro("questions")}/>,
  quality:<Quality ui={ui}/>,
  config:<Settings1 k="config" title="Game configuration" spec={CFG} def={CFG0} ui={ui} ro={ro("config")}/>,
  maintenance:<Settings1 k="maintenance" title="Maintenance" spec={MNT} def={{title:"We’ll be right back",bg:"#07070b",accent:"#c4b5fd"}} ui={ui} ro={ro("maintenance")} extra={(d:any)=><div className="card"><b>Live preview</b><p><small>Admins stay signed in and bypass this screen on the public site.</small></p><MaintenanceView m={d} preview/></div>}/>,
  announcements:<Coll k="announcements" title="Announcements" spec={ANN} cols={["title","type","publishAt","expiresAt","published"]} ui={ui} ro={ro("announcements")}/>,
  branding:<Settings1 k="branding" title="Appearance & branding" spec={BRD} def={{accent:"#8b5cf6",accent2:"#c4b5fd"}} ui={ui} ro={ro("branding")} extra={(d:any)=><div className="card"><b>Preview</b><div style={{display:"flex",flexWrap:"wrap",gap:14,alignItems:"center",marginTop:10,padding:16,background:"var(--bg)",borderRadius:16}}>{d.logo&&/^(https:|data:image\/)/.test(d.logo)&&<img src={d.logo} width={56} height={56} style={{borderRadius:14}} alt=""/>}<button className="btn" style={{background:d.accent2}}>New game</button><span style={{color:d.accent,fontWeight:800}}>{d.banner||"Home banner text"}</span></div></div>}/>,
  security:<Security me={me} ui={ui}/>};
 return shell(<><aside id="adm-nav" aria-label="Main navigation"><div className="ah"><h3>DEALT</h3><button className="ico nc" aria-label="Close menu" onClick={()=>setCol(true)}>×</button></div>{NAV.map(([id,l,Ic])=><button key={id} className={"nav"+(pg===id?" on":"")} aria-current={pg===id?"page":undefined} onClick={()=>{setPg(id);if(mobile())setCol(true)}} title={l}><Ic/><span>{l}</span></button>)}</aside><div className="scrim" onClick={()=>setCol(true)}/>
  <div className="main"><header><button className="ico" onClick={()=>setCol(!col)} aria-expanded={!col} aria-controls="adm-nav" aria-label={col?"Open menu":"Close menu"}><Menu/></button><b>{NAV.find(n=>n[0]===pg)?.[1]}</b><span className="badge">{RL[me.user.role]}</span><small className="hm">{me.user.email}</small><a className="ico" href="/" title="Open game"><BookOpen/></a><button className="ico" title="Sign out" onClick={async()=>{await api("logout").catch(()=>{});setMe(null)}}><LogOut/></button></header><div className="page" key={pg}>{P[pg]}</div></div></>);
}
