import {useEffect,useState,type ReactNode} from "react";
import {normalizeQuestion} from "./lib/questions";
import {RemoteContext,sanitizeConfig,type RemoteData} from "./state/remote";
import "./maintenance.css";
const safe=(u:string)=>/^(https:\/\/|data:image\/|\/)/.test(u||"")?u:"";
export const parseReturn=(v:any)=>{const t=v?Date.parse(String(v)):NaN;return Number.isFinite(t)?t:null};
export const splitMs=(ms:number)=>{const s=Math.max(0,Math.floor(ms/1000));return{d:Math.floor(s/86400),h:Math.floor(s%86400/3600),m:Math.floor(s%3600/60),s:s%60}};
function Countdown({target,preview}:{target:number;preview?:boolean}){
 const[now,setNow]=useState(()=>Date.now());
 useEffect(()=>{
  const tick=()=>{const n=Date.now();setNow(n);if(n>=target&&id)clearInterval(id)};
  let id:any=null;tick();
  if(Date.now()<target){id=setInterval(tick,1000);document.addEventListener("visibilitychange",tick)}
  return()=>{if(id)clearInterval(id);document.removeEventListener("visibilitychange",tick)}
 },[target]);
 if(now>=target)return <div className="mt-done"><p>The wait should be over. Refresh to check.</p><button type="button" className="mt-btn" title={preview?"Preview only":undefined} onClick={()=>{if(!preview)window.location.reload()}}>Refresh</button></div>;
 const t=splitMs(target-now),p=(n:number)=>String(n).padStart(2,"0");
 const u:[string,string][]=[...(t.d>0?[["Days",String(t.d)] as [string,string]]:[]),["Hours",p(t.h)],["Minutes",p(t.m)],["Seconds",p(t.s)]];
 return <div className="mt-cd" role="timer" aria-label="Time until maintenance ends">{u.map(([l,v])=><div className="mt-u" key={l}><b>{v}</b><small>{l}</small></div>)}</div>
}
export function MaintenanceView({m,preview}:{m:any;preview?:boolean}){
 const logo=safe(m.logo);
 const target=parseReturn(m.returnAt);
 return <div style={{minHeight:preview?320:"100vh",background:m.bg||"#07070b",color:"#f6f7f9",display:"grid",placeItems:"center",textAlign:"center",padding:24,borderRadius:preview?16:0,["--mt-ac" as any]:m.accent||"#c4b5fd"}}><div style={{width:"100%",maxWidth:440}}>{logo&&<img src={logo} alt="" width={96} height={96} style={{borderRadius:24,objectFit:"contain"}}/>}<h1 style={{color:m.accent||"#c4b5fd",overflowWrap:"anywhere"}}>{m.title||"We’ll be right back"}</h1><p style={{opacity:.8,lineHeight:1.6,overflowWrap:"anywhere"}}>{m.message||"The game is undergoing maintenance."}</p>{target!==null&&<><Countdown target={target} preview={preview}/><p className="mt-ret">Expected back: <b>{new Date(target).toLocaleString(undefined,{dateStyle:"full",timeStyle:"short"})}</b></p></>}</div></div>
}
const clamp=(v:string)=>v.replace(/["\\\n]/g,"");
function applyBranding(b:any){
 const r=document.documentElement;
 if(/^#[0-9a-f]{6}$/i.test(b?.accent||""))r.style.setProperty("--violet",b.accent);
 if(/^#[0-9a-f]{6}$/i.test(b?.accent2||""))r.style.setProperty("--hi",b.accent2);
 const fav=safe(b?.favicon),l=document.querySelector<HTMLLinkElement>('link[rel="icon"]');if(fav&&l){l.href=fav;l.removeAttribute("type")}
 const logo=clamp(safe(b?.logo));if(logo){const s=document.createElement("style");s.textContent=`.hero-mark{background:url("${logo}") center/contain no-repeat;color:transparent}.hero-mark svg{display:none}`;document.head.appendChild(s)}
}
const toRemote=(d:any):RemoteData=>({questions:(Array.isArray(d?.questions)?d.questions:[]).map(normalizeQuestion).filter(Boolean),config:sanitizeConfig(d?.config),ready:true});
const CACHE="dealt_ctl";
const cached=()=>{try{return JSON.parse(localStorage.getItem(CACHE)||"null")}catch{return null}};
export default function Gate({children}:{children:ReactNode}){
 const[d,setD]=useState<any>(null),[hide,setHide]=useState(false),waiting=!!d?.maintenance?.active&&!d?.bypass;
 // While the maintenance screen is up, pick up settings changes. Never reloads the page.
 useEffect(()=>{if(!waiting)return;const id=setInterval(()=>fetch("/api/public",{credentials:"include"}).then(r=>r.json()).then(j=>{if(j?.maintenance?.active)setD((x:any)=>({...x,maintenance:j.maintenance}))}).catch(()=>{}),30000);return()=>clearInterval(id)},[waiting]);
 useEffect(()=>{
  (window as any).dealtTrack=(type:string,x:any={})=>fetch("/api/public",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type,...x}),keepalive:true}).catch(()=>{});
  const c=new AbortController(),t=setTimeout(()=>c.abort(),3000);
  fetch("/api/public",{signal:c.signal,credentials:"include"}).then(r=>r.json()).then(j=>{
   const ok=j&&Array.isArray(j.questions);
   if(ok)try{localStorage.setItem(CACHE,JSON.stringify({questions:j.questions,config:j.config,branding:j.branding}))}catch{}
   try{applyBranding((ok?j:{...j,...(cached()||{})}).branding)}catch{}
   setD(ok?j:{...j,...(cached()||{})});(window as any).dealtTrack("visit");
  }).catch(()=>{const k=cached();if(k)try{applyBranding(k.branding)}catch{}setD(k||{})}).finally(()=>clearTimeout(t));
 },[]);
 if(!d)return null;
 const m=d.maintenance;
 if(m?.active&&!d.bypass)return <MaintenanceView m={m}/>;
 const a=(d.announcements||[])[0],text=a?a.title+(a.body?" — "+a.body:""):d.branding?.banner;
 return <RemoteContext.Provider value={toRemote(d)}>{m?.active&&<div className="adm-bar">Maintenance is ON — you are viewing as an admin</div>}{text&&!hide&&<div className="adm-bar" onClick={()=>setHide(true)} title="Tap to dismiss">{text}</div>}{children}</RemoteContext.Provider>
}
