// Reel « écran » : de vraies captures d'EZIO (shorts/capture-screens.mjs), filmées comme un enregistrement
// d'écran — défilement, zoom sur ce qui compte, toucher, encadré — sous une voix de synthèse. Pas de mascotte.
// Usage : node shorts/render-screen.mjs shorts/<spec>.json [voix.wav] [--preview] [--cuts t1,t2,…] [--words mots.json] [--music piste]
// Spec : { id, note, steps?, keywords?, segments: [{ text, say?, hook?, shot, cam: [{ at, focus | y, zoom }], mark?, tap? }] }
//   shot  : nom d'une prise de shorts/screens/ (PNG + JSON de rectangles), ou "@cta" pour la carte de fin ;
//   cam   : images clés de la caméra, at = fraction de la phrase (0 → 1) ; focus = rectangle nommé à centrer, y = haut de la vue ;
//   step  : n° d'étape affiché en compteur « n/steps » ; keywords : mots surlignés en jaune dans les sous-titres (le mot-clé à commenter) ;
//   mark  : { rect, color: "red"|"green"|"indigo", label?, strike?, at } encadre un élément ; tap : { rect, at } touche du doigt.
// Sortie : out/shorts/<id>.mp4 (1080×1920, 30 i/s, H.264 + AAC) et <id>-cover.jpg.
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
#s{position:relative;width:${W}px;height:${H}px;overflow:hidden;font-family:Geist;background:#0b1020}
.layer{position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;will-change:transform}
.layer img{position:absolute;left:0;top:0;transform-origin:0 0}.layer img.spot{display:none}
.mark{position:absolute;border-radius:18px;box-sizing:border-box;pointer-events:none}
.mark b{position:absolute;left:-4px;bottom:calc(100% + 14px);white-space:nowrap;font-weight:800;font-size:40px;color:#fff;padding:10px 22px;border-radius:14px;letter-spacing:-.01em}
.strike{position:absolute;height:8px;border-radius:4px;background:#ef4444;transform-origin:0 50%}
.tap{position:absolute;width:120px;height:120px;margin:-60px 0 0 -60px;border-radius:50%;background:rgba(255,255,255,.35);border:5px solid rgba(255,255,255,.9);box-shadow:0 6px 30px rgba(0,0,0,.35)}
.hook{position:absolute;left:60px;right:60px;top:300px;z-index:9;text-align:center;line-height:1.68}
.shade{position:absolute;left:0;right:0;top:0;height:820px;z-index:8;background:linear-gradient(#000e,#000a 65%,#0000)}
.hook span{background:#fff;color:#0a0a0a;font-weight:800;font-size:70px;letter-spacing:-.02em;padding:6px 26px;border-radius:18px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.hook em{font-style:normal;color:#dc2626}
.cap{position:absolute;left:50px;right:50px;top:1420px;z-index:8;text-align:center;line-height:1.1}
.cap span{color:#fff;font-weight:900;font-size:92px;letter-spacing:-.03em;-webkit-text-stroke:10px #000;paint-order:stroke fill;text-shadow:0 8px 30px rgba(0,0,0,.9)}
.cap i{font-style:normal;color:#fde047}
.note{position:absolute;right:36px;top:${H - 90}px;z-index:9;font-family:'Geist Mono';font-size:26px;color:rgba(255,255,255,.85);background:rgba(0,0,0,.55);padding:8px 18px;border-radius:12px}
.cta{position:absolute;inset:0;background:radial-gradient(1100px 900px at 50% 45%,#1e1b4b,#05060c 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff}
.cta img{position:static;height:150px;margin-bottom:70px}.cta h1{font-size:120px;margin:0;letter-spacing:-.04em}
.cta p{font-family:'Geist Mono';font-size:44px;margin:40px 0 0;background:#fff;color:#0a0a0b;padding:22px 46px;border-radius:999px}
.bar{position:absolute;left:0;top:0;height:8px;background:#6366f1;z-index:10}
.steps{position:absolute;left:50%;top:200px;transform:translateX(-50%);z-index:9;display:flex;align-items:center;gap:14px;background:rgba(0,0,0,.8);padding:16px 26px;border-radius:999px}
.steps i{display:block;width:70px;height:14px;border-radius:7px;background:rgba(255,255,255,.25)}.steps i.on{background:#fde047}
.steps b{font-family:'Geist Mono';font-weight:700;font-size:40px;color:#fff;margin-left:8px}
.cap b{color:#fde047}
</style></head><body><div id="s"><div id="layers"></div>
<div class="shade" id="shade"></div><div class="hook" id="hook"></div><div class="cap" id="cap"></div>
<div class="steps" id="steps"></div><div class="note">${esc(spec.note || '')}</div><div class="bar" id="bar"></div></div>
<script>
const SEG=${JSON.stringify(spec.segments)}, NSTEPS=${spec.steps || 0}, KEYS=${JSON.stringify((spec.keywords || []).map((k) => k.toLowerCase()))}, TIMES=${JSON.stringify(times)}, SHOTS=${JSON.stringify(SHOTS)}, WORDS=${JSON.stringify(words)}, FPS=${FPS}, DUR=${duration}, W=${W}, H=${H}, LOGO='${A('lockup-white.svg')}';
const $=(i)=>document.getElementById(i), cl=(x)=>Math.min(1,Math.max(0,x)), ease=(x)=>{x=cl(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}, eo=(x)=>1-Math.pow(1-cl(x),3);
const COL={red:'#ef4444',green:'#22c55e',indigo:'#6366f1',amber:'#f59e0b'};
// une couche par segment
$('layers').innerHTML=SEG.map((s,i)=>s.shot==='@cta'
  ?'<div class="layer" id="L'+i+'"><div class="cta"><img src="'+LOGO+'"><h1>'+(s.ctaTitle||'Audit gratuit')+'</h1><p>'+(s.ctaLabel||'Lien en bio ↗')+'</p></div></div>'
  :'<div class="layer" id="L'+i+'"><img class="base" src="'+SHOTS[s.shot].src+'"><img class="spot" src="'+SHOTS[s.shot].src+'"><div class="mark" id="M'+i+'"><b></b></div><div class="strike" id="K'+i+'"></div><div class="tap" id="T'+i+'"></div></div>').join('');
// caméra : vue {x,y,z} sur l'image ; une clé = focus (rectangle centré) ou y (haut de la vue)
function view(shot,k){const S=SHOTS[shot];let z=k.zoom||1;
  // un zoom ne coupe jamais l'élément visé : il tient dans la largeur, marge comprise
  if(k.focus&&S.rects[k.focus])z=Math.max(1,Math.min(z,W/(S.rects[k.focus][2]+90)));
  const vw=W/z,vh=H/z;let x,y;
  if(k.focus){const r=S.rects[k.focus];x=r[0]+r[2]/2-vw/2;y=r[1]+r[3]/2-vh*(k.v??0.42)}else{x=k.x||0;y=k.y||0}
  return{x:Math.max(0,Math.min(S.width-vw,x)),y:Math.max(0,Math.min(S.height-vh,y)),z}}
function camAt(i,u){const s=SEG[i],ks=(s.cam&&s.cam.length?s.cam:[{at:0,y:0}]).map(k=>({at:k.at||0,...view(s.shot,k)}));
  if(u<=ks[0].at)return ks[0];for(let j=1;j<ks.length;j++)if(u<=ks[j].at){const a=ks[j-1],b=ks[j],e=ease((u-a.at)/(b.at-a.at));return{x:a.x+(b.x-a.x)*e,y:a.y+(b.y-a.y)*e,z:a.z+(b.z-a.z)*e}}return ks[ks.length-1]}
// sous-titres : groupes de ~5 mots, calés sur la voix quand --words est fourni
const CAP=SEG.map((s,i)=>{const words=s.text.replace(/[«»]/g,'').replace(/\\s+([:;?!])/g,'\u00a0$1').split(/[ \\n\\t]+/).filter(Boolean);const T=TIMES[i];const tot=words.reduce((a,w)=>a+w.length+1,0);let acc=0;
  const Wd=WORDS&&WORDS[i]&&WORDS[i].length===words.length?WORDS[i]:null;
  const ws=words.map((w,k)=>{const a=T.start+(T.end-T.start)*acc/tot;acc+=w.length+1;return{w,t:Wd?Wd[k]:a}});const groups=[];
  for(let k=0;k<ws.length;){let g=[ws[k++]];while(k<ws.length&&g.length<3&&!/[.:?!,]$/.test(g.at(-1).w))g.push(ws[k++]);groups.push(g)}return groups});
window.render=function(f){
  const t=f/FPS; $('bar').style.width=(100*t/DUR)+'%';
  let si=TIMES.findIndex((x,i)=>t<(TIMES[i+1]?TIMES[i+1].start-0.15:1e9)); if(si<0)si=TIMES.length-1;
  SEG.forEach((s,i)=>{const L=$('L'+i);
    // segment i visible de (début - 0,15 s) à la fin du suivant moins 0,15 ; une prise différente arrive en glissant (navigation)
    const a=i===0?-1:TIMES[i].start-0.15, b=TIMES[i+1]?TIMES[i+1].start-0.15:1e9;
    if(t<a-0.4||t>b+0.4){L.style.display='none';return} L.style.display='block';
    const same=i>0&&SEG[i-1].shot===s.shot;
    const kin=i===0||same?1:eo((t-a)/0.35), kout=TIMES[i+1]&&SEG[i+1].shot!==s.shot&&t>b?eo((t-b)/0.35):0;
    if(same&&t<a){L.style.display='none';return}
    L.style.zIndex=i; L.style.transform='translateX('+((1-kin)*W-kout*W*0.3)+'px)'; L.style.filter=kout?'brightness('+(1-0.4*kout)+')':'';
    if(s.shot==='@cta'){const q=L.querySelector('.cta');q.style.transform='scale('+(0.92+0.08*eo((t-a)/0.6))+')';return}
    const D=TIMES[i].end-TIMES[i].start, u=cl((t-TIMES[i].start)/Math.max(0.5,D));
    // un segment sur la même prise part de là où le précédent s'est arrêté
    let c=camAt(i,u); if(same){const p=camAt(i-1,1),e=ease((t-TIMES[i].start+0.15)/0.7);if(e<1)c={x:p.x+(c.x-p.x)*e,y:p.y+(c.y-p.y)*e,z:p.z+(c.z-p.z)*e}}
    const tf='translate('+(-c.x*c.z)+'px,'+(-c.y*c.z)+'px) scale('+c.z+')', img=L.querySelector('img.base'), sp=L.querySelector('img.spot');
    img.style.transform=tf; sp.style.transform=tf;
    const sr=s.mark&&SHOTS[s.shot].rects[s.mark.rect], sk=sr?eo((u-(s.mark.at??0.25))*D/0.45):0;
    img.style.filter=sk?'blur('+(7*sk)+'px) brightness('+(1-0.6*sk)+')':'';
    if(sr&&sk>0){const S0=SHOTS[s.shot],pd=26;sp.style.display='block';sp.style.clipPath='inset('+(sr[1]-pd)+'px '+(S0.width-sr[0]-sr[2]-pd)+'px '+(S0.height-sr[1]-sr[3]-pd)+'px '+(sr[0]-pd)+'px round 22px)'}else sp.style.display='none';
    const S=SHOTS[s.shot], P=(r,pad=26)=>({l:(r[0]-pad-c.x)*c.z,t:(r[1]-pad-c.y)*c.z,w:(r[2]+2*pad)*c.z,h:(r[3]+2*pad)*c.z});
    const M=$('M'+i),K=$('K'+i),T=$('T'+i);M.style.opacity=0;K.style.opacity=0;T.style.opacity=0;
    if(s.mark&&S.rects[s.mark.rect]){const k=(u-(s.mark.at??0.25))*D/0.45,col=COL[s.mark.color||'indigo'];
      if(k>0){const p=P(S.rects[s.mark.rect]);Object.assign(M.style,{left:p.l+'px',top:p.t+'px',width:p.w+'px',height:p.h+'px',opacity:cl(k*2),
        border:'7px solid '+col,boxShadow:'0 0 0 '+(6+4*Math.sin(t*5))+'px '+col+'55',transform:'scale('+(1.15-0.15*eo(k))+')'});
        const lb=M.querySelector('b');lb.textContent=s.mark.label||'';lb.style.display=s.mark.label?'block':'none';lb.style.background=col}
      if(s.mark.strike){const r=S.rects[s.mark.rect],kk=(u-(s.mark.strikeAt??0.6))*D/0.4;if(kk>0){const p=P(r,0);Object.assign(K.style,{left:p.l+'px',top:(p.t+p.h/2-4)+'px',width:p.w+'px',opacity:1,transform:'scaleX('+eo(kk)+')'})}}}
    if(s.tap&&S.rects[s.tap.rect]){const k=(u-(s.tap.at??0.5))*D/0.6;if(k>0&&k<1){const p=P(S.rects[s.tap.rect],0);Object.assign(T.style,{left:(p.l+p.w/2)+'px',top:(p.t+p.h/2)+'px',opacity:k<0.5?1:2-2*k,transform:'scale('+(0.6+0.6*eo(k))+')'})}}
  });
  // accroche : écrite dès la première image du premier segment
  const s0=SEG[0],hk=$('hook');if(s0.hook&&t<TIMES[0].end+0.2){hk.style.opacity=1;$('shade').style.opacity=1;hk.innerHTML='<span>'+s0.hook.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/\\*(.+?)\\*/g,'<em>$1</em>')+'</span>'}else{hk.style.opacity=0;$('shade').style.opacity=0}
  // sous-titres (pas pendant l'accroche écrite, pour ne pas doubler le texte)
  const showCap=!(si===0&&s0.hook)&&SEG[si].shot!=='@cta'&&t>=TIMES[si].start-0.1&&t<=TIMES[si].end+0.4;
  if(showCap){const groups=CAP[si];let gi=0;for(let k=0;k<groups.length;k++)if(t>=groups[k][0].t-0.05)gi=k;
    const kw=(w)=>KEYS.includes(w.toLowerCase().replace(/[^\\p{L}\\p{N}]/gu,''));
    $('cap').innerHTML='<span>'+groups[gi].map(x=>kw(x.w)?'<b>'+x.w+'</b>':t>=x.t&&t<x.t+0.3?'<i>'+x.w+'</i>':x.w).join(' ')+'</span>'}else $('cap').innerHTML='';
  // compteur visible (« 2/5 ») : le spectateur voit ce qu'il lui reste à obtenir
  const st=SEG[si].step, sp=$('steps');
  if(NSTEPS&&st){sp.style.display='flex';sp.innerHTML=Array.from({length:NSTEPS},(_,k)=>'<i class="'+(k<st?'on':'')+'"></i>').join('')+'<b>'+st+'/'+NSTEPS+'</b>'}else sp.style.display='none';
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
