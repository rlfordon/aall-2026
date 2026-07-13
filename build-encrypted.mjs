#!/usr/bin/env node
// Build an encrypted, password-protected index.html from the plaintext planner.
//
// The plaintext HTML is AES-GCM-256 encrypted with a key derived from a
// passphrase via PBKDF2-SHA256. The output index.html ships ONLY ciphertext
// plus a self-contained Web Crypto decryptor + password screen — no secrets,
// no external libraries. View-Source without the passphrase reveals nothing.
//
// Usage (run it yourself so the passphrase never passes through the chat):
//   PLAN_PASSPHRASE='your secret phrase' node build-encrypted.mjs
// Optional: SRC=aall-2026-schedule.html OUT=index.html
//
// Node 18+ (uses global WebCrypto — same crypto.subtle API as the browser).

import { readFileSync, writeFileSync } from 'node:fs';

const SRC  = process.env.SRC  || 'aall-2026-schedule.html';
const OUT  = process.env.OUT  || 'index.html';
const PASS = process.env.PLAN_PASSPHRASE;
const ITER = 250000;

if (!PASS) {
  console.error('Set PLAN_PASSPHRASE, e.g.:\n  PLAN_PASSPHRASE=\'my secret phrase\' node build-encrypted.mjs');
  process.exit(1);
}

const subtle = globalThis.crypto.subtle;
const b64 = buf => Buffer.from(buf).toString('base64');

const plaintext = readFileSync(SRC);            // raw bytes of the finished app
const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
const iv   = globalThis.crypto.getRandomValues(new Uint8Array(12));

const keyMat = await subtle.importKey('raw', new TextEncoder().encode(PASS), 'PBKDF2', false, ['deriveKey']);
const key = await subtle.deriveKey(
  { name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' },
  keyMat, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const cipher = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext));

const SALT_B64 = b64(salt), IV_B64 = b64(iv), CIPHER_B64 = b64(cipher);

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Rebecca&rsquo;s AALL 2026</title>
<style>
:root{--canvas:#E8EAEE;--card:#FFFFFF;--ink:#16203B;--muted:#5A6274;--line:#D3D7DE;
  --gold:#B07A18;--gold-ac:#C9962E;--gold-line:#EAD6A6;--gold-bg:#FBF3E2;--task-ac:#D25A38;--task-line:#F2CDBF;}
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;background:var(--canvas);color:var(--ink);
  font-family:Inter,system-ui,-apple-system,sans-serif;
  display:grid;place-items:center;padding:24px;-webkit-font-smoothing:antialiased;}
.gate{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--gold-ac);
  border-radius:14px;padding:26px 24px;max-width:360px;width:100%;
  box-shadow:0 8px 40px -18px rgba(176,122,24,.6);}
.lockrow{display:flex;align-items:center;gap:10px;margin-bottom:4px;}
h1{font-size:19px;margin:0;letter-spacing:-.01em;}
.sub{font-size:12.5px;color:var(--muted);margin:2px 0 18px;}
label.f{display:block;font-size:12px;color:var(--muted);margin:0 0 6px;font-weight:500;}
input[type=password]{width:100%;font-size:16px;padding:11px 12px;border:1px solid var(--line);
  border-radius:9px;background:#fff;color:var(--ink);}
input[type=password]:focus{outline:2px solid var(--gold-ac);outline-offset:1px;border-color:var(--gold-ac);}
button.go{margin-top:14px;width:100%;font-size:15px;font-weight:600;padding:11px;border:none;
  border-radius:9px;background:var(--ink);color:#fff;cursor:pointer;transition:.15s;}
button.go:hover{background:#0d1732;}
button.go:disabled{opacity:.6;cursor:default;}
.rememb{display:flex;align-items:center;gap:8px;margin-top:13px;font-size:12.5px;color:var(--muted);cursor:pointer;}
.err{color:var(--task-ac);font-size:12.5px;margin-top:11px;min-height:16px;}
</style>
</head>
<body>
<form class="gate" id="gate" autocomplete="off">
  <div class="lockrow">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><rect x="4.5" y="10.5" width="15" height="10" rx="2.2" stroke="#8a5e12" stroke-width="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" stroke="#8a5e12" stroke-width="2"/></svg>
    <h1>Rebecca&rsquo;s AALL&nbsp;2026</h1>
  </div>
  <p class="sub">Enter your passphrase to open your schedule.</p>
  <label class="f" for="pw">Passphrase</label>
  <input type="password" id="pw" autofocus autocomplete="current-password"/>
  <button class="go" type="submit" id="go">Unlock</button>
  <label class="rememb"><input type="checkbox" id="remember" checked/> Remember me on this device</label>
  <div class="err" id="err"></div>
</form>
<script>
const ITER=${ITER};
const SALT=Uint8Array.from(atob("${SALT_B64}"),c=>c.charCodeAt(0));
const IV=Uint8Array.from(atob("${IV_B64}"),c=>c.charCodeAt(0));
const CIPHER=Uint8Array.from(atob("${CIPHER_B64}"),c=>c.charCodeAt(0));
const KEY_STORE="aall2026-key";
const gate=document.getElementById('gate'),pw=document.getElementById('pw'),
      err=document.getElementById('err'),go=document.getElementById('go'),
      remember=document.getElementById('remember');

async function keyFromPass(pass){
  const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt:SALT,iterations:ITER,hash:'SHA-256'},
    km,{name:'AES-GCM',length:256},true,['decrypt']);
}
async function decryptWith(key){
  const buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:IV},key,CIPHER);
  return new TextDecoder().decode(buf);
}
function reveal(html){
  document.open(); document.write(html); document.close();
}
async function tryRemembered(){
  let raw; try{ raw=localStorage.getItem(KEY_STORE); }catch(e){ return; }
  if(!raw) return;
  try{
    const bytes=Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
    const key=await crypto.subtle.importKey('raw',bytes,{name:'AES-GCM'},false,['decrypt']);
    const html=await decryptWith(key);
    reveal(html);
  }catch(e){ try{localStorage.removeItem(KEY_STORE);}catch(_){} }
}
gate.addEventListener('submit',async ev=>{
  ev.preventDefault(); err.textContent=''; go.disabled=true; go.textContent='Unlocking\\u2026';
  try{
    const key=await keyFromPass(pw.value);
    const html=await decryptWith(key);          // throws on wrong passphrase
    if(remember.checked){
      try{ const raw=new Uint8Array(await crypto.subtle.exportKey('raw',key));
        localStorage.setItem(KEY_STORE,btoa(String.fromCharCode(...raw))); }catch(e){}
    }
    reveal(html);
  }catch(e){
    err.textContent='That passphrase didn\\u2019t work. Try again.';
    go.disabled=false; go.textContent='Unlock'; pw.select();
  }
});
tryRemembered();
</script>
</body>
</html>
`;

writeFileSync(OUT, page);
console.log(`Wrote ${OUT}  (${(cipher.length/1024).toFixed(0)} KB ciphertext, PBKDF2 ${ITER} iters)`);
