import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import packageJson from "./package.json";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const appVersion=packageJson.version;
const versionServiceWorker=()=>({name:"dealt-version-service-worker",closeBundle(){const path=resolve("dist/sw.js"),source=readFileSync(path,"utf8");writeFileSync(path,source.replaceAll("__APP_VERSION__",appVersion));writeFileSync(resolve("dist/version.json"),JSON.stringify({version:appVersion}))}});

// Serve admin.html (which links /admin.webmanifest) for /admin and /admin/* in
// `vite` and `vite preview`, mirroring the rewrite in vercel.json.
const adminMiddleware=(req:{url?:string},_res:unknown,next:()=>void)=>{if(req.url&&/^\/admin(\/|\?|$)/.test(req.url))req.url="/admin.html"+(req.url.includes("?")?req.url.slice(req.url.indexOf("?")):"");next()};
const adminEntry=()=>({name:"dealt-admin-entry",configureServer(server:{middlewares:{use:(fn:typeof adminMiddleware)=>void}}){server.middlewares.use(adminMiddleware)},configurePreviewServer(server:{middlewares:{use:(fn:typeof adminMiddleware)=>void}}){server.middlewares.use(adminMiddleware)}});

export default defineConfig({define:{__APP_VERSION__:JSON.stringify(appVersion)},plugins:[react(),adminEntry(),versionServiceWorker()],build:{rollupOptions:{input:{main:resolve(__dirname,"index.html"),admin:resolve(__dirname,"admin.html")}}}});
