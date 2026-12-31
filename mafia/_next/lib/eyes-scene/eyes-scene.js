/*
 * eyes-scene.js — مشهد غمض العيون للعبة مافيا 3D
 * ------------------------------------------------
 * كل لاعب يشوف نسخة دوره هو بس. اللي مش دوره عينه تفضل مقفولة
 * بشكل عام (generic) من غير أي علامة تكشف دوره لغيره.
 *
 * الأدوار الرسمية (١٠): شيخ المافيا، مافيا عادي، مافيا التسكيت، الطبيب،
 * المحقق، القناص، عمدة الصالحين، الولد الصالح المنتقم، الولد الصالح
 * العادي، صالح فقط.
 * ترتيب الليل حسب قوانين اللعبة:
 *   مافيا ← قناص ← مافيا التسكيت ← الولد الصالح المنتقم ← طبيب ← صباح
 * المحقق يكشف في النهار، والعمدة صوته بحسابين، والولد الصالح العادي
 * والصالح فقط مالهمش قدرة ليلية.
 *
 * الاستخدام:
 *   import { createEyesScene, NIGHT_ORDER, canWake } from './eyes-scene.js';
 *   const eyes = createEyesScene();               // يتركب على body
 *   await eyes.close({ role:'doctor', playerName:'كريم', night:1 });
 *   await eyes.wake({ role:'doctor' });        // دورك: العين تفتح
 *   // ... اللاعب يختار هدفه في واجهة اللعبة ...
 *   await eyes.sleep({ role:'detective' });       // غمض تاني
 *   await eyes.openDay();                          // النهار: فتح كامل
 *
 * mode:'other' يعرض الغمضة العامة الآمنة (لشاشة لاعب تاني/متفرج)
 * من غير اسم دور ولا لون ولا رمز.
 */

export const NIGHT_ORDER = ['mafia', 'sniper', 'silencer', 'avenger', 'doctor'];

// أي أدوار تصحى في كل خطوة ليلية
const WAKE_AT = {
  mafia:    ['leader', 'mafia', 'silencer'],
  sniper:   ['sniper'],
  silencer: ['silencer'],
  avenger:  ['avenger'],
  doctor:   ['doctor'],
};

export function canWake(role, step) {
  return (WAKE_AT[step] || []).includes(role);
}

const ICONS = {
  crown:  '<path d="M4 18h16M5 16l-1.5-8L9 12l3-6 3 6 5.5-4L19 16z"/>',
  mask:   '<path d="M3 9c3-2 15-2 18 0-1 6-4 9-9 9S4 15 3 9z"/><circle cx="8.5" cy="11" r="1.6"/><circle cx="15.5" cy="11" r="1.6"/>',
  mute:   '<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M16 9l6 6M22 9l-6 6"/>',
  cross:  '<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  scope:  '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 1v6M12 17v6M1 12h6M17 12h6"/>',
  scale:  '<path d="M12 3v18M6 21h12M12 6H5m7 0h7"/><path d="M5 6l-2.5 6a3.5 3.5 0 0 0 5 0zM19 6l-2.5 6a3.5 3.5 0 0 0 5 0z"/>',
  flame:  '<path d="M12 3c1 4-4 6-4 11a4.5 4.5 0 0 0 9 0c0-2-1-3.5-2-5 0 2-1 3-2 3 1-3 0-6-1-9z"/>',
  moon:   '<path d="M20 15A8.5 8.5 0 1 1 9 4a7 7 0 0 0 11 11z"/>',
  eye:    '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
};

export const ROLES = {
  leader:    { name:'شيخ المافيا',        team:'mafia', color:'#e63946', color2:'#f4c542', icon:'crown',  effect:'embers',
               sleep:'غمض عينك… المجلس نام، وانت اللي هتحكم الليل.',
               wake:'المافيا تصحى. انت اللي تختار الضحية، وحصانتك محسوبة.' },
  mafia:     { name:'مافيا عادي',           team:'mafia', color:'#e63946', color2:'#8d0801', icon:'mask',   effect:'embers',
               sleep:'غمض عينك… واستنى إشارة الشيخ.',
               wake:'المافيا تصحى. اختاروا ضحيتكم في صمت.' },
  silencer:  { name:'مافيا التسكيت',       team:'mafia', color:'#9d4edd', color2:'#e63946', icon:'mute',   effect:'waves',
               sleep:'غمض عينك… صوتك هيتسمع في السكوت.',
               wake:'دورك. اختار مين هتسكّته في اليوم التالي.' },
  doctor:    { name:'الطبيب',              team:'good',  color:'#2ec4b6', color2:'#caffbf', icon:'cross',  effect:'pulse',
               sleep:'غمض عينك… وقلبك صاحي على الكل.',
               wake:'اصحى يا دكتور. احمي لاعب من القتل أو القص.' },
  detective: { name:'المحقق',              team:'good',  color:'#f4a261', color2:'#4361ee', icon:'search', effect:'scan',
               sleep:'غمض عينك… كشفك في النهار، مش في الليل.',
               wake:'النهار بدأ. اكشف اللي عرفته قدام المجلس.' },
  sniper:    { name:'القناص',              team:'good',  color:'#90e0a8', color2:'#1b4332', icon:'scope',  effect:'scope',
               sleep:'غمض عينك… معاك رصاصتين طول اللعبة، متضيعهمش.',
               wake:'اصحى يا قناص. اختار هدفك — رصاصتين طول اللعبة.' },
  mayor:     { name:'عمدة الصالحين',              team:'good',  color:'#f4c542', color2:'#fff3b0', icon:'scale',  effect:'rays',
               sleep:'غمض عينك… صوتك في النهار بحسابين.',
               wake:'النهار بتاعك يا عمدة، صوتك بحسابين.' },
  avenger:   { name:'الولد الصالح المنتقم', team:'good',  color:'#fb8500', color2:'#ffb703', icon:'flame',  effect:'embers',
               sleep:'غمض عينك… ولو خرجت، مش هتخرج لوحدك.',
               wake:'اصحى واختار هدفك من دلوقتي — هيتقتل لما تخرج من اللعبة.' },
  goodboy:   { name:'الولد الصالح العادي', team:'good',  color:'#ffd6a5', color2:'#caffbf', icon:'moon',   effect:'stars',
               sleep:'غمض عينك ونام… مفيش قدرة خاصة، بس عينك على المجلس.',
               wake:'صباح الخير. النهار بدأ.' },
  citizen:   { name:'صالح فقط',          team:'good',  color:'#a8dadc', color2:'#f1faee', icon:'moon',   effect:'stars',
               sleep:'غمض عينك ونام… سلاحك التحليل والتصويت في النهار.',
               wake:'صباح الخير. النهار بدأ.' },
  generic:   { name:'',                    team:'',      color:'#c9a227', color2:'#5a4a1f', icon:'eye',    effect:'stars',
               sleep:'غمض عينك… الليل بدأ.',
               wake:'افتح عينك.' },
};

const CSS = `
.eyes-scene{position:fixed;inset:0;z-index:9999;pointer-events:none;
  font-family:inherit;overflow:hidden;visibility:hidden}
.eyes-scene.on{visibility:visible;pointer-events:auto}
.eyes-scene .veil{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,
  rgba(6,6,12,.55),rgba(2,2,6,.94) 78%);backdrop-filter:blur(3px) saturate(.6);
  opacity:0;transition:opacity 1.1s ease}
.eyes-scene.closed .veil,.eyes-scene.waking .veil{opacity:1}
.eyes-scene.day .veil{opacity:0}
.eyes-scene .lid{position:absolute;left:-6%;width:112%;height:56%;
  background:linear-gradient(180deg,#05050a 55%,#0d0d18 88%,#171726);
  transition:transform 1.5s cubic-bezier(.65,0,.25,1)}
.eyes-scene .lid.top{top:0;transform:translateY(-102%);
  border-radius:0 0 50% 50%/0 0 22% 22%;
  box-shadow:0 18px 60px rgba(0,0,0,.9),inset 0 -3px 0 var(--eyes-color,#c9a227)}
.eyes-scene .lid.bottom{bottom:0;transform:translateY(102%) rotate(180deg);
  border-radius:0 0 50% 50%/0 0 22% 22%;
  box-shadow:0 18px 60px rgba(0,0,0,.9),inset 0 -3px 0 var(--eyes-color,#c9a227)}
.eyes-scene.closed .lid.top{transform:translateY(-8%)}
.eyes-scene.closed .lid.bottom{transform:translateY(8%) rotate(180deg)}
.eyes-scene.waking .lid.top{transform:translateY(-46%)}
.eyes-scene.waking .lid.bottom{transform:translateY(46%) rotate(180deg)}
.eyes-scene .lash{position:absolute;left:50%;width:min(72vw,640px);height:2px;
  transform:translateX(-50%);background:linear-gradient(90deg,transparent,
  var(--eyes-color,#c9a227),transparent);filter:blur(.4px);
  box-shadow:0 0 18px var(--eyes-color,#c9a227);opacity:0;transition:opacity .8s .5s}
.eyes-scene .lash.t{top:47%}.eyes-scene .lash.b{top:53%}
.eyes-scene.closed .lash{opacity:.9}
.eyes-scene .card{position:absolute;inset:0;display:flex;flex-direction:column;
  align-items:center;justify-content:center;gap:14px;text-align:center;
  padding:24px;color:#f5efe0;opacity:0;transform:translateY(14px) scale(.985);
  transition:opacity .9s .45s ease,transform .9s .45s ease}
.eyes-scene.closed .card,.eyes-scene.waking .card{opacity:1;transform:none}
.eyes-scene .emblem{width:104px;height:104px;border-radius:50%;display:grid;
  place-items:center;color:var(--eyes-color,#c9a227);
  background:radial-gradient(circle at 50% 38%,rgba(255,255,255,.10),rgba(0,0,0,.55) 70%);
  border:1px solid var(--eyes-color,#c9a227);
  box-shadow:0 0 0 6px rgba(0,0,0,.35),0 0 42px -6px var(--eyes-color,#c9a227),
  inset 0 0 26px rgba(0,0,0,.7);animation:eyesBreath 3.6s ease-in-out infinite}
.eyes-scene .emblem svg{width:54px;height:54px;fill:none;stroke:currentColor;
  stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
@keyframes eyesBreath{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}
.eyes-scene .who{font-size:15px;letter-spacing:.14em;color:#cbbd93}
.eyes-scene .role{font-size:clamp(30px,6vw,52px);font-weight:800;line-height:1.15;
  color:#fff;text-shadow:0 2px 26px var(--eyes-color,#c9a227)}
.eyes-scene .line{font-size:clamp(16px,2.6vw,21px);color:#e8dfc8;max-width:560px;line-height:1.9}
.eyes-scene .night{font-size:13px;color:#9a8f74;letter-spacing:.2em}
.eyes-scene .dots{display:flex;gap:8px}
.eyes-scene .dots i{width:7px;height:7px;border-radius:50%;
  background:var(--eyes-color,#c9a227);opacity:.25;animation:eyesDot 1.8s infinite}
.eyes-scene .dots i:nth-child(2){animation-delay:.25s}
.eyes-scene .dots i:nth-child(3){animation-delay:.5s}
@keyframes eyesDot{0%,100%{opacity:.2;transform:scale(.8)}50%{opacity:1;transform:scale(1.25)}}
.eyes-scene .fx{position:absolute;inset:0;overflow:hidden;opacity:0;transition:opacity 1s .6s}
.eyes-scene.closed .fx,.eyes-scene.waking .fx{opacity:1}
.eyes-scene .fx span{position:absolute;border-radius:50%;pointer-events:none;
  background:var(--eyes-color,#c9a227);animation:eyesFloat linear infinite}
@keyframes eyesFloat{from{transform:translateY(12vh);opacity:0}
  18%{opacity:.75}to{transform:translateY(-58vh);opacity:0}}
.eyes-scene .fx.scan::after{content:"";position:absolute;left:8%;right:8%;height:2px;
  background:linear-gradient(90deg,transparent,var(--eyes-color),transparent);
  box-shadow:0 0 22px var(--eyes-color);animation:eyesScan 3.2s ease-in-out infinite alternate}
@keyframes eyesScan{from{top:22%}to{top:76%}}
.eyes-scene .fx.scope::before,.eyes-scene .fx.scope::after{content:"";position:absolute;
  left:50%;top:50%;border:1px solid var(--eyes-color);border-radius:50%;
  transform:translate(-50%,-50%);opacity:.5}
.eyes-scene .fx.scope::before{width:min(62vmin,460px);height:min(62vmin,460px)}
.eyes-scene .fx.scope::after{width:min(30vmin,220px);height:min(30vmin,220px)}
.eyes-scene .fx.pulse::after{content:"";position:absolute;left:12%;right:12%;top:50%;
  height:44px;opacity:.65;background:
  linear-gradient(90deg,transparent,var(--eyes-color),transparent);
  clip-path:polygon(0 55%,38% 55%,44% 20%,50% 85%,56% 55%,100% 55%,100% 60%,57% 60%,51% 92%,44% 28%,39% 60%,0 60%)}
.eyes-scene .fx.waves::before,.eyes-scene .fx.waves::after{content:"";position:absolute;
  left:50%;top:50%;border:2px solid var(--eyes-color);border-radius:50%;
  transform:translate(-50%,-50%);animation:eyesWave 2.6s ease-out infinite}
.eyes-scene .fx.waves::after{animation-delay:1.3s}
@keyframes eyesWave{from{width:120px;height:120px;opacity:.7}
  to{width:min(88vmin,640px);height:min(88vmin,640px);opacity:0}}
@media (prefers-reduced-motion:reduce){
  .eyes-scene .lid,.eyes-scene .card,.eyes-scene .veil{transition-duration:.15s}
  .eyes-scene .emblem,.eyes-scene .fx span,.eyes-scene .dots i{animation:none}}
`;

const wait = ms => new Promise(r => setTimeout(r, ms));

export function createEyesScene(options = {}) {
  const mount = options.mount || document.body;
  if (!document.getElementById('eyes-scene-css')) {
    const style = document.createElement('style');
    style.id = 'eyes-scene-css';
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  const root = document.createElement('div');
  root.className = 'eyes-scene';
  root.setAttribute('dir', 'rtl');
  root.innerHTML = `
    <div class="veil"></div><div class="fx"></div>
    <div class="lid top"></div><div class="lid bottom"></div>
    <div class="lash t"></div><div class="lash b"></div>
    <div class="card">
      <div class="night"></div>
      <div class="emblem"></div>
      <div class="who"></div>
      <div class="role"></div>
      <div class="line"></div>
      <div class="dots"><i></i><i></i><i></i></div>
    </div>`;
  mount.appendChild(root);

  const fx = root.querySelector('.fx');
  const emblem = root.querySelector('.emblem');
  const who = root.querySelector('.who');
  const roleEl = root.querySelector('.role');
  const lineEl = root.querySelector('.line');
  const nightEl = root.querySelector('.night');
  let state = 'open'; // open | closed | waking | day

  function paint(role, mode, phase, playerName, night) {
    // mode:'other' => غمضة عامة آمنة، مفيش أي علامة على الدور
    const key = mode === 'other' ? 'generic' : (ROLES[role] ? role : 'generic');
    const r = ROLES[key];
    root.style.setProperty('--eyes-color', r.color);
    emblem.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[r.icon]}</svg>`;
    roleEl.textContent = r.name;
    roleEl.style.display = r.name ? '' : 'none';
    who.textContent = playerName && mode !== 'other' ? playerName : '';
    nightEl.textContent = night ? `الليلة ${night}` : '';
    lineEl.textContent = phase === 'wake' ? r.wake : r.sleep;
    fx.className = 'fx ' + r.effect;
    fx.innerHTML = '';
    if (['embers', 'stars', 'rays'].includes(r.effect)) {
      for (let i = 0; i < 26; i++) {
        const s = document.createElement('span');
        const size = 2 + Math.random() * 3.5;
        s.style.cssText = `left:${Math.random() * 100}%;top:${58 + Math.random() * 42}%;
          width:${size}px;height:${size}px;opacity:.5;
          animation-duration:${5 + Math.random() * 6}s;
          animation-delay:${-Math.random() * 8}s`;
        fx.appendChild(s);
      }
    }
    return r;
  }

  async function close({ role = 'generic', mode = 'self', playerName = '', night = 0, holdMs = 0 } = {}) {
    paint(role, mode, 'sleep', playerName, night);
    root.classList.remove('day', 'waking');
    root.classList.add('on');
    // إطار واحد عشان الانتقال يشتغل من حالة الفتح
    await wait(30);
    root.classList.add('closed');
    state = 'closed';
    await wait(1550 + holdMs);
    return state;
  }

  async function wake({ role = 'generic', mode = 'self', playerName = '', night = 0, holdMs = 900 } = {}) {
    paint(role, mode, 'wake', playerName, night);
    root.classList.add('on');
    root.classList.remove('day', 'closed');
    root.classList.add('waking');
    state = 'waking';
    await wait(1500 + holdMs);
    return state;
  }

  // بعد الصحيان: المشهد ينسحب بهدوء عشان واجهة الاختيار تظهر تحته
  async function release() {
    root.classList.remove('closed', 'waking');
    root.classList.add('day');
    state = 'open';
    await wait(1150);
    root.classList.remove('on', 'day');
    return state;
  }

  async function openDay({ holdMs = 0 } = {}) {
    paint('generic', 'other', 'wake', '', 0);
    lineEl.textContent = 'صباح جديد… افتح عينك.';
    roleEl.style.display = 'none';
    root.classList.add('on');
    root.classList.remove('closed', 'waking');
    root.classList.add('day');
    state = 'day';
    await wait(1150 + holdMs);
    root.classList.remove('on', 'day');
    state = 'open';
    return state;
  }

  return {
    close,
    wake,
    sleep: close,
    release,
    openDay,
    get state() { return state; },
    destroy() { root.remove(); },
  };
}
