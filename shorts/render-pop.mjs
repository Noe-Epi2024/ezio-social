// Reel « pop » : fonds de couleurs vives, vrai écran d'EZIO (thème clair) dans un téléphone, loupe sur l'élément
// qui compte, gros titre de quelques mots qui claque dès la première image, émoji. Pas de mascotte, pas de fond sombre.
// Usage : node shorts/render-pop.mjs shorts/<spec>.json [voix.wav] [--preview] [--cuts t1,t2,…] [--words mots.json]
// Spec : { id, note, steps?, segments: [{ text, say?, headline, bg, emoji?, tone?, shot, focus, step? } | { text, shot: "@cta", headline, sub }] }
//   headline : 2 à 6 mots, *mot* surligné ; tone : red | green | indigo.
//   bg : red → orange → yellow → lime → green, dans cet ordre : du problème à la solution (décidé avec Noé le 13/12) ; le fond glisse d'une couleur à l'autre.
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const A = (f) => 'file://' + path.join(ROOT, 'assets', f)
const FPS = 30, W = 1080, H = 1920
const args = process.argv.slice(2)
const spec = JSON.parse(fs.readFileSync(args[0], 'utf8'))
const audio = args.find((a, i) => i > 0 && !a.startsWith('--') && args[i - 1] !== '--music' && args[i - 1] !== '--cuts' && args[i - 1] !== '--words') || spec.audio || null
// --cuts 5.06,9.56,… : frontières de phrases connues (milieu de chaque pause), quand la détection automatique hésite
const ci = args.indexOf('--cuts'), cuts = ci > 0 ? args[ci + 1].split(',').map(Number) : null
// --words fichier.json : instant de chaque mot, phrase par phrase (écrit par tts-voice.py), pour des sous-titres calés sur la voix
const wi = args.indexOf('--words'), words = wi > 0 ? JSON.parse(fs.readFileSync(args[wi + 1], 'utf8')) : null
const preview = args.includes('--preview')

// ---------- 1. Énergie de la voix, image par image ----------
function envelopeFromAudio(file) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 30 })
  const pcm = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2)
  const per = 16000 / FPS, n = Math.floor(pcm.length / per), env = new Float32Array(n)
  for (let f = 0; f < n; f++) { const a = Math.floor(f * per), b = Math.floor((f + 1) * per); let s = 0; for (let i = a; i < b; i++) s += pcm[i] * pcm[i]; env[f] = Math.sqrt(s / (b - a)) }
  const sorted = [...env].sort((a, b) => a - b), ref = sorted[Math.floor(n * 0.95)] || 1
  return { env: env.map((v) => Math.min(1, v / ref)), duration: pcm.length / 16000 }
}

// Pauses (≥ 0,35 s sous le seuil) → frontières de segments les plus proches des proportions attendues
function segmentTimes(env, duration, segs) {
  const thr = 0.12, minGap = Math.round(0.35 * FPS), gaps = []
  let run = 0
  for (let f = 0; f <= env.length; f++) {
    if (f < env.length && env[f] < thr) run++
    else { if (run >= minGap) gaps.push({ start: (f - run) / FPS, end: f / FPS, mid: (f - run / 2) / FPS }); run = 0 }
  }
  const speechStart = gaps.length && gaps[0].start === 0 ? gaps.shift().end : 0
  const speechEnd = gaps.length && gaps.at(-1).end >= duration - 0.05 ? gaps.pop().start : duration
  const w = segs.map((s) => s.text.length), tot = w.reduce((a, b) => a + b, 0)
  const bounds = [speechStart]; let acc = 0, used = -1
  for (let i = 0; i < segs.length - 1; i++) {
    acc += w[i]; const target = speechStart + (speechEnd - speechStart) * acc / tot
    let best = null
    for (let g = used + 1; g < gaps.length - (segs.length - 2 - i); g++) if (!best || Math.abs(gaps[g].mid - target) < Math.abs(gaps[best].mid - target)) best = g
    if (best == null) { bounds.push(target); continue }
    used = best; bounds.push(gaps[best].mid)
  }
  bounds.push(speechEnd)
  return segs.map((s, i) => ({ start: bounds[i], end: bounds[i + 1] }))
}

function cutTimes(env, duration, cuts, segs) {
  if (cuts.length !== segs.length - 1) throw new Error(`--cuts : ${segs.length - 1} frontières attendues, ${cuts.length} reçues`)
  const thr = 0.12, on = (f) => env[f] >= thr
  let a = 0; while (a < env.length && !on(a)) a++
  let b = env.length - 1; while (b > 0 && !on(b)) b--
  const bounds = [a / FPS, ...cuts, Math.min(duration, (b + 1) / FPS)]
  return segs.map((s, i) => ({ start: bounds[i], end: bounds[i + 1] }))
}

function fakeTimeline(segs) {
  let t = 0.4; const times = [], env = []
  for (const s of segs) { const d = s.text.split(/\s+/).length / 2.7; times.push({ start: t, end: t + d }); t += d + 0.5 }
  const duration = t + 1.2, n = Math.ceil(duration * FPS)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let f = 0; f < n; f++) {
    const tt = f / FPS, on = times.some((x) => tt >= x.start && tt < x.end)
    env.push(on ? Math.max(0, Math.sin(tt * Math.PI * 9.5 + rnd() * 0.8)) * (0.55 + rnd() * 0.45) : 0)
  }
  return { env, duration, times }
}

let env, duration, times
if (audio) { ({ env, duration } = envelopeFromAudio(audio)); times = cuts ? cutTimes(env, duration, cuts, spec.segments) : segmentTimes(env, duration, spec.segments); duration += 0.6 }
else ({ env, duration, times } = fakeTimeline(spec.segments))
const nFrames = Math.ceil(duration * FPS)
console.log(`${spec.id} : ${duration.toFixed(1)} s, ${nFrames} images, ${audio ? 'voix ' + path.basename(audio) : 'aperçu muet'}`)
times.forEach((t, i) => console.log(`  segment ${i + 1} : ${t.start.toFixed(2)} → ${t.end.toFixed(2)} s`))

// ---------- 2. Page HTML : toute l'image est une fonction pure de t ----------
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const SCR = path.join(ROOT, 'shorts', 'screens')
const SHOTS = {}
for (const s of spec.segments) if (s.shot && s.shot[0] !== '@' && !SHOTS[s.shot]) {
  const meta = JSON.parse(fs.readFileSync(path.join(SCR, s.shot + '.json'), 'utf8'))
  SHOTS[s.shot] = { src: 'file://' + path.join(SCR, s.shot + '.png'), ...meta }
}
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Geist;src:url(${A('Geist-Variable.woff2')});font-weight:100 900}
@font-face{font-family:'Geist Mono';src:url(${A('GeistMono-Variable.woff2')});font-weight:100 900}
html,body{margin:0;background:#000}
#s{position:relative;width:${W}px;height:${H}px;overflow:hidden;font-family:Geist,'Noto Color Emoji'}
.seg{position:absolute;inset:0;overflow:hidden}
.blob{position:absolute;border-radius:50%;opacity:.35}
.head{position:absolute;left:60px;right:60px;top:150px;text-align:center;font-weight:900;font-size:112px;line-height:1.02;letter-spacing:-.045em;color:#0b0b12;z-index:5}
.head span{display:inline-block;margin:0 .1em}
.head em{font-style:normal;display:inline-block;background:#fff;color:#4f46e5;padding:0 .18em;border-radius:.2em;transform:rotate(-2.5deg);box-shadow:0 7px 0 rgba(11,11,18,.9)}
.phone{position:absolute;left:240px;top:720px;width:600px;height:1400px;border-radius:78px;background:#fff;box-shadow:0 30px 70px rgba(0,0,0,.18),0 0 0 3px rgba(11,11,18,.85);overflow:hidden;z-index:2}
.phone .scr{position:absolute;left:14px;top:14px;right:14px;bottom:0;border-radius:64px 64px 0 0;overflow:hidden;background:#fff}
.phone img{position:absolute;left:0;top:0;transform-origin:0 0}
.ring{position:absolute;border-radius:14px;border:5px solid;box-sizing:border-box}
.loupe{position:absolute;left:100px;width:880px;border-radius:44px;overflow:hidden;background:#fff;z-index:4;box-shadow:0 26px 60px rgba(0,0,0,.22),0 4px 12px rgba(0,0,0,.08);transform-origin:30% 50%}
.loupe img{position:absolute;left:0;top:0;transform-origin:0 0}
.hl{position:absolute;border-radius:12px;background:color-mix(in srgb,var(--tone) 22%,transparent);box-shadow:0 0 0 5px var(--tone)}
.loupe::after{content:'';position:absolute;left:0;top:0;bottom:0;width:14px;background:var(--tone)}
.emo{position:absolute;font-size:190px;line-height:1;z-index:6;font-family:'Noto Color Emoji';filter:drop-shadow(5px 0 0 #fff) drop-shadow(-5px 0 0 #fff) drop-shadow(0 5px 0 #fff) drop-shadow(0 -5px 0 #fff) drop-shadow(0 16px 18px rgba(0,0,0,.28))}
.burst{position:absolute;width:8px;height:46px;border-radius:4px;background:#fff;z-index:5;transform-origin:50% 150px}
.step{position:absolute;left:70px;top:610px;z-index:6;background:#0b0b12;color:#fff;font-family:'Geist Mono';font-weight:700;font-size:54px;padding:14px 30px;border-radius:999px;transform:rotate(-6deg)}
.note{position:absolute;left:40px;top:${H - 86}px;z-index:9;font-family:'Geist Mono';font-size:26px;color:#0b0b12;background:rgba(255,255,255,.85);padding:8px 18px;border-radius:12px}
.cta .box{position:absolute;left:90px;right:90px;top:820px;background:#fff;border-radius:44px;padding:44px 50px;box-shadow:0 26px 60px rgba(0,0,0,.22);z-index:3}
.cta .lbl{font-weight:600;font-size:40px;color:#64748b}.cta .inp{margin-top:22px;font-weight:800;font-size:110px;letter-spacing:-.03em;color:#0b0b12}
.cta .inp i{font-style:normal;color:#4f46e5}.cta .sub{position:absolute;left:80px;right:80px;top:1240px;text-align:center;font-weight:800;font-size:64px;color:#0b0b12;z-index:3}
.cta .logo{position:absolute;left:50%;top:1500px;transform:translateX(-50%);height:110px;z-index:3}
.rv,.fc{zoom:1.22}.gbar{zoom:1.1}
.rv{position:absolute;left:30px;right:30px;background:#fff;border-radius:22px;padding:30px 32px;box-shadow:0 2px 0 #e5e7eb;border:2px solid #eef0f3;font-family:Geist}
.rvh{display:flex;gap:18px;align-items:center}.rva{width:64px;height:64px;border-radius:50%;background:#f59e0b;color:#fff;font-weight:800;font-size:32px;display:flex;align-items:center;justify-content:center}
.rvn{font-weight:700;font-size:32px;color:#111827}.rvd{font-size:24px;color:#6b7280}.rvs{font-size:38px;color:#fbbc04;margin:14px 0 6px;letter-spacing:3px}
.rvt{font-size:31px;line-height:1.4;color:#1f2937}.rpl{margin-top:22px;background:#f1f5f9;border-radius:18px;padding:22px 24px}
.rplh{font-weight:700;font-size:26px;color:#334155;display:flex;gap:10px;align-items:center}.rplh b{background:#4f46e5;color:#fff;font-size:20px;padding:4px 12px;border-radius:999px}
.rplt{margin-top:10px;font-size:30px;line-height:1.4;color:#1f2937;min-height:84px}
.fc{position:absolute;left:30px;right:30px;top:160px;background:#fff;border-radius:22px;padding:30px 32px;border:2px solid #eef0f3;font-family:Geist}
.fct{font-weight:700;font-size:28px;color:#6b7280;margin-bottom:16px}.chips{display:flex;flex-wrap:wrap;gap:14px}
.chip{font-size:30px;font-weight:600;padding:12px 22px;border-radius:999px;background:#eef2ff;color:#3730a3;border:2px solid #c7d2fe}.chip.p{background:#4f46e5;color:#fff;border-color:#4f46e5}
.fl{height:22px;border-radius:11px;background:#eef0f3;margin:16px 0}.ok{position:absolute;right:30px;top:26px;width:72px;height:72px;border-radius:50%;background:#16a34a;color:#fff;font-size:44px;display:flex;align-items:center;justify-content:center;font-weight:900}
.gbar{position:absolute;left:0;right:0;top:0;height:150px;background:#fff;border-bottom:2px solid #eef0f3;padding:56px 44px 0;box-sizing:border-box;font-family:Geist}
.gbar .n{font-weight:800;font-size:38px;color:#111827}.gbar .r{font-size:26px;color:#6b7280;margin-top:4px}.gbar .r i{font-style:normal;color:#fbbc04}
.bar{position:absolute;left:0;top:0;height:10px;background:#0b0b12;z-index:10}
</style></head><body><div id="s"><div id="segs"></div><div class="note">${esc(spec.note || '')}</div><div class="bar" id="bar"></div></div>
<script>
const SEG=${JSON.stringify(spec.segments)}, TIMES=${JSON.stringify(times)}, SHOTS=${JSON.stringify(SHOTS)}, NSTEPS=${spec.steps || 0}, FPS=${FPS}, DUR=${duration}, W=${W}, H=${H}, LOGO='${A('lockup-white.svg').replace('lockup-white', 'lockup-white')}';
const $=(i)=>document.getElementById(i), cl=(x)=>Math.min(1,Math.max(0,x)), eo=(x)=>1-Math.pow(1-cl(x),3), spr=(x)=>{x=cl(x);return 1-Math.exp(-6*x)*Math.cos(11*x)};
const BG={red:['#ff5c5c','#ff9e9e'],orange:['#ff8b3d','#ffc394'],yellow:['#ffd032','#ffeb8f'],lime:['#b7e84f','#e2f8a6'],green:['#3fd98a','#abf0ca'],coral:['#ff7a6b','#ffb4a8'],sky:['#5fc3ff','#bfe7ff'],violet:['#b69bff','#e3d8ff']};
const hex=(h)=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16)), mix=(a,b,k)=>{const x=hex(a),y=hex(b);return 'rgb('+x.map((v,j)=>Math.round(v+(y[j]-v)*k)).join(',')+')'};
const TONE={red:'#ef4444',green:'#16a34a',indigo:'#4f46e5'};
const PH={x:240,y:720,w:600,inner:572}, SC=PH.inner/1080;
const words=(h)=>h.replace(/&/g,'&amp;').replace(/</g,'&lt;').split(/(\\*[^*]+\\*)/).filter(Boolean).flatMap(p=>p[0]==='*'?['<em>'+p.slice(1,-1)+'</em>']:p.trim().split(/\\s+/).filter(Boolean)).map(w=>'<span>'+w+'</span>').join(' ');
$('segs').innerHTML=SEG.map((s,i)=>{const b=BG[s.bg||'yellow'];
  const blobs='<div class="blob" style="width:900px;height:900px;left:-300px;top:-200px;background:'+b[1]+'"></div><div class="blob" style="width:700px;height:700px;right:-260px;bottom:-120px;background:'+b[1]+'"></div>';
  if(s.shot==='@cta')return '<div class="seg cta" id="G'+i+'">'+blobs+'<div class="head">'+words(s.headline)+'</div><div class="box"><div class="lbl">Ajouter un commentaire…</div><div class="inp"><i></i><b class="cur">|</b></div></div><div class="sub">'+(s.sub||'')+'</div>'+(s.emoji?'<div class="emo">'+s.emoji+'</div>':'')+'<img class="logo" src="'+LOGO+'" style="filter:invert(1)"></div>';
  if(s.shot==='@fiche')return '<div class="seg" id="G'+i+'">'+blobs+'<div class="head">'+words(s.headline)+'</div>'+(s.step&&NSTEPS?'<div class="step">'+s.step+'/'+NSTEPS+'</div>':'')
   +'<div class="phone"><div class="scr" style="background:#f6f7f9"><div class="gbar"><div class="n">'+(s.biz||'Plomberie Durand')+'</div><div class="r">Fiche d’établissement Google</div></div>'
   +'<div class="fc"><div class="fct">'+(s.cardTitle||'Votre fiche')+'</div>'+(s.chips?'<div class="chips">'+s.chips.map((c,k)=>'<div class="chip'+(k===0?' p':'')+'">'+(k===0?'★ ':'')+c+'</div>').join('')+'</div>':'<div class="fl" style="width:80%"></div><div class="fl" style="width:60%"></div><div class="fl" style="width:70%"></div>')+(s.check?'<div class="ok">✓</div>':'')+'</div></div></div>'
   +(s.emoji?'<div class="emo">'+s.emoji+'</div>'+Array.from({length:8},()=>'<div class="burst"></div>').join(''):'')+'</div>';
  if(s.shot==='@review')return '<div class="seg" id="G'+i+'">'+blobs+'<div class="head">'+words(s.headline)+'</div>'+(s.step&&NSTEPS?'<div class="step">'+s.step+'/'+NSTEPS+'</div>':'')
   +'<div class="phone"><div class="scr" style="background:#f6f7f9"><div class="gbar"><div class="n">'+(s.biz||'Plomberie Durand')+'</div><div class="r">4,8 <i>★★★★★</i> · Avis Google</div></div>'
   +'<div class="rv" style="top:190px"><div class="rvh"><div class="rva">'+(s.author||'S')[0]+'</div><div><div class="rvn">'+(s.author||'Sophie L.')+'</div><div class="rvd">il y a 2 heures</div></div></div><div class="rvs">'+'★'.repeat(s.stars||5)+'<span style="color:#d1d5db">'+'★'.repeat(5-(s.stars||5))+'</span></div><div class="rvt">'+s.review+'</div>'
   +(s.reply?'<div class="rpl"><div class="rplh">Réponse du propriétaire <b>EZIO</b></div><div class="rplt"><span class="done"></span><span class="cur">|</span></div></div>':'<div class="rpl" style="background:#fef2f2"><div class="rplh" style="color:#b91c1c">Sans réponse depuis '+(s.waiting||'12 jours')+'</div></div>')+'</div></div></div>'+(s.emoji?'<div class="emo">'+s.emoji+'</div>'+Array.from({length:8},()=>'<div class="burst"></div>').join(''):'')+'</div>';
  const S=SHOTS[s.shot];
  return '<div class="seg" id="G'+i+'">'+blobs+'<div class="head">'+words(s.headline)+'</div>'+(s.step&&NSTEPS?'<div class="step">'+s.step+'/'+NSTEPS+'</div>':'')
   +'<div class="phone"><div class="scr"><img src="'+S.src+'"><div class="ring"></div></div></div>'
   +'<div class="loupe" style="--tone:'+TONE[s.tone||'indigo']+'"><img src="'+S.src+'"><div class="hl"></div></div>'+(s.emoji?'<div class="emo">'+s.emoji+'</div>'+Array.from({length:8},()=>'<div class="burst"></div>').join(''):'')+'</div>'}).join('');
window.render=function(f){
  const t=f/FPS; $('bar').style.width=(100*t/DUR)+'%';
  let si=TIMES.findIndex((x,i)=>t<(TIMES[i+1]?TIMES[i+1].start-0.12:1e9)); if(si<0)si=TIMES.length-1;
  SEG.forEach((s,i)=>{const G=$('G'+i); G.style.display=i===si?'block':'none'; if(i!==si)return;
    const t0=i===0?-10:TIMES[i].start-0.12, lt=t-t0, D=TIMES[i].end-TIMES[i].start;
    const c1=BG[s.bg||'yellow'][0], c0=i?BG[SEG[i-1].bg||'yellow'][0]:c1; $('s').style.background=mix(c0,c1,eo(lt/0.45));
    // coup de zoom à chaque changement de plan, fond qui respire
    G.style.transform='scale('+(1+0.06*(1-eo(lt/0.25)))+')';
    G.querySelectorAll('.blob').forEach((b,k)=>b.style.transform='translate('+Math.sin(t*0.8+k)*40+'px,'+Math.cos(t*0.6+k)*40+'px)');
    // titre : les mots tombent un à un (tous présents dès la première image du Reel)
    G.querySelectorAll('.head span').forEach((w,k)=>{const k2=i===0?1:spr((lt-0.04-k*0.07)/0.35);w.style.opacity=cl(k2*3);w.style.transform='translateY('+(1-k2)*-60+'px) scale('+(0.7+0.3*k2)+')'});
    const st=G.querySelector('.step');if(st)st.style.transform='rotate(-6deg) scale('+(i===0?1:spr((lt-0.2)/0.4))+')';
    if(s.shot==='@cta'){const word=(s.type||'AUDIT'),n=Math.round(word.length*cl((lt-0.5)/0.8));G.querySelector('.inp i').textContent=word.slice(0,n);
      G.querySelector('.cur').style.opacity=Math.floor(t*3)%2;const bx=G.querySelector('.box');bx.style.transform='scale('+spr((lt-0.15)/0.5)+') rotate(-2deg)';
      G.querySelector('.sub').style.opacity=cl((lt-1.2)/0.3);const ce=G.querySelector('.emo');if(ce){const ek=spr((lt-0.35)/0.45);Object.assign(ce.style,{left:'760px',top:(660+Math.sin(t*3)*10)+'px',opacity:cl(ek*3),transform:'scale('+ek+') rotate('+(10+Math.sin(t*2.6)*7)+'deg)'})}return}
    if(s.shot==='@review'||s.shot==='@fiche'){if(s.shot==='@fiche'){G.querySelectorAll('.chip').forEach((c,k)=>{const ck=i===0?1:spr((lt-0.5-k*0.18)/0.4);c.style.transform='scale('+ck+')';c.style.opacity=cl(ck*3)});const ok=G.querySelector('.ok');if(ok){const kk=i===0?1:spr((lt-0.6)/0.4);ok.style.transform='scale('+kk+')'}}
      const ph=G.querySelector('.phone'),k=i===0?1:spr(lt/0.5);ph.style.transform='translateY('+(1-k)*500+'px) rotate('+(-3+Math.sin(t*0.9)*0.8)+'deg)';
      if(s.shot==='@review'&&s.reply){const full=s.reply,n=Math.round(full.length*cl((lt-0.5)/Math.max(0.8,D*0.7)));G.querySelector('.done').textContent=full.slice(0,n);G.querySelector('.cur').style.opacity=n<full.length&&Math.floor(t*3)%2?1:0}
      const e=G.querySelector('.emo');if(e){const ek=i===0?1:spr((lt-0.4)/0.45),ex=W-250,ey=640;e.style.left=ex+'px';e.style.top=(ey+Math.sin(t*3)*10)+'px';e.style.transform='scale('+ek+') rotate('+((1-ek)*-60-8+Math.sin(t*2.6)*7)+'deg)';e.style.opacity=cl(ek*3);
        const bk=cl((lt-0.4)/0.5);G.querySelectorAll('.burst').forEach((b,j)=>{Object.assign(b.style,{left:(ex+95-4)+'px',top:(ey+95-150)+'px',opacity:i===0?0:(bk>0&&bk<1?1-bk:0),transform:'rotate('+(j*45)+'deg) translateY('+(-40*eo(bk))+'px) scaleY('+(1-bk)+')'})})}
      return}
    const S=SHOTS[s.shot], r=S.rects[s.focus];
    // téléphone : l'écran est calé pour que l'élément visé tombe au tiers haut ; il monte en ressort
    const sy=Math.max(0,Math.min(S.height-1500/SC,(r[1]+r[3]/2)-330/SC)), drift=Math.min(60,lt*12);
    const ph=G.querySelector('.phone'), k=i===0?1:spr(lt/0.5);
    ph.style.transform='translateY('+(1-k)*500+'px) rotate('+(-3+Math.sin(t*0.9)*0.8)+'deg)';
    const img=ph.querySelector('img');img.style.transform='translate(0px,'+(-(sy+drift)*SC)+'px) scale('+SC+')';
    const ring=ph.querySelector('.ring'),pad=14;Object.assign(ring.style,{left:(r[0]-pad)*SC+'px',top:(r[1]-pad-sy-drift)*SC+'px',width:(r[2]+2*pad)*SC+'px',height:(r[3]+2*pad)*SC+'px',borderColor:TONE[s.tone||'indigo']});
    // loupe : l'élément agrandi, posé sur le téléphone, avec son émoji
    const q=S.rects[s.loupe||s.focus]||r,L=G.querySelector('.loupe'),lz=Math.min(1.7,800/(q[2]+60),560/(q[3]+44)),lh=Math.max(200,(q[3]+44)*lz),lk=i===0?1:spr((lt-0.25)/0.45);
    const ly=Math.min(H-lh-160,Math.max(640,PH.y+18+(r[1]-sy-drift)*SC+r[3]*SC+70));
    Object.assign(L.style,{top:ly+'px',height:lh+'px',transform:'translateY('+Math.sin(t*2.2)*7+'px) scale('+lk+') rotate('+(-2.5+4*(1-lk))+'deg)',opacity:cl(lk*3)});
    const ox=447-(q[0]+q[2]/2)*lz, oy=lh/2-(q[1]+q[3]/2)*lz; L.querySelector('img').style.transform='translate('+ox+'px,'+oy+'px) scale('+lz+')';
    const hl=L.querySelector('.hl'),hk=i===0?1:eo((lt-0.6)/0.4),hp=8;Object.assign(hl.style,{left:(ox+(r[0]-hp)*lz)+'px',top:(oy+(r[1]-hp)*lz)+'px',width:((r[2]+2*hp)*lz*hk)+'px',height:((r[3]+2*hp)*lz)+'px',display:s.loupe&&s.loupe!==s.focus?'block':'none'});
    const e=G.querySelector('.emo');if(e){const ek=i===0?1:spr((lt-0.4)/0.45),ex=W-250,ey=ly-200;e.style.left=ex+'px';e.style.top=(ey+Math.sin(t*3)*10)+'px';e.style.transform='scale('+ek+') rotate('+((1-ek)*-60-8+Math.sin(t*2.6)*7)+'deg)';e.style.opacity=cl(ek*3);
      const bk=i===0?1:cl((lt-0.4)/0.5);G.querySelectorAll('.burst').forEach((b,j)=>{Object.assign(b.style,{left:(ex+95-4)+'px',top:(ey+95-150)+'px',opacity:i===0?0:(bk>0&&bk<1?1-bk:0),transform:'rotate('+(j*45)+'deg) translateY('+(-40*eo(bk))+'px) scaleY('+(1-bk)+')'})})}
  });
};
</script></body></html>`

// ---------- 3. Rendu image par image, puis encodage ----------
const outDir = path.join(ROOT, 'out', 'shorts', spec.id); fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(outDir, { recursive: true })
const htmlPath = path.join(outDir, 'page.html'); fs.writeFileSync(htmlPath, html)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--allow-file-access-from-files'] })
const page = await browser.newPage({ viewport: { width: W, height: H } })
await page.goto('file://' + htmlPath); await page.evaluate(() => document.fonts.ready)
const step = preview ? 2 : 1
for (let f = 0; f < nFrames; f += step) {
  await page.evaluate((f) => window.render(f), f)
  await page.screenshot({ path: path.join(outDir, `f${String(f / step | 0).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 })
  if (f % 150 === 0) process.stdout.write(`  ${Math.round(100 * f / nFrames)} %\r`)
}
await page.evaluate((f) => window.render(f), Math.round(nFrames * 0.12))
await page.screenshot({ path: path.join(ROOT, 'out', 'shorts', `${spec.id}-cover.jpg`), type: 'jpeg', quality: 90 })
await browser.close()
const mp4 = path.join(ROOT, 'out', 'shorts', `${spec.id}${audio ? '' : '-apercu'}.mp4`)
const ff = ['-v', 'error', '-y', '-framerate', String(FPS / step), '-i', path.join(outDir, 'f%05d.jpg')]
const mi = args.indexOf('--music'), music = mi > 0 ? args[mi + 1] : spec.music || null
if (audio && music) {
  // nappe musicale très basse sous la voix, fondue en entrée et en sortie, coupée à la durée de la vidéo
  ff.push('-i', audio, '-stream_loop', '-1', '-i', music, '-filter_complex',
    `[1:a]apad=pad_dur=0.6[v];[2:a]volume=0.07,afade=t=in:d=1,afade=t=out:st=${(duration - 1.5).toFixed(2)}:d=1.5,atrim=0:${duration.toFixed(2)}[m];[v][m]amix=inputs=2:duration=first:normalize=0[a]`,
    '-map', '0:v', '-map', '[a]', '-c:a', 'aac', '-b:a', '160k')
} else if (audio) ff.push('-i', audio, '-c:a', 'aac', '-b:a', '160k', '-af', 'apad=pad_dur=0.6')
ff.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-crf', '20', '-movflags', '+faststart', '-shortest', mp4)
execFileSync('ffmpeg', ff)
fs.rmSync(outDir, { recursive: true, force: true })
console.log('→ ' + path.relative(ROOT, mp4))
