// online.js — غرفة بكود + توزيع أدوار + صوت بالدور (PeerJS/WebRTC، STUN عام، بدون حساب)
// الاستخدام: import { initOnline } from './lib/online.js'; initOnline();

const ROLES = {
  leader:    { name: 'زعيم المافيا', team: 'mafia', art: 'leader' },
  mafia:     { name: 'فرد مافيا',    team: 'mafia', art: 'mafia' },
  silencer:  { name: 'مسكّت المافيا', team: 'mafia', art: 'silencer' },
  citizen:   { name: 'مواطن صالح',   team: 'good',  art: 'citizen' },
  doctor:    { name: 'الطبيب',       team: 'good',  art: 'doctor' },
  detective: { name: 'المحقق',       team: 'good',  art: 'detective' },
  sniper:    { name: 'القناص',       team: 'good',  art: 'sniper' },
  mayor:     { name: 'العمدة',       team: 'good',  art: 'mayor' },
  avenger:   { name: 'الولد الصالح المنتقم', team: 'good', art: 'avenger' },
};

const DESCS = {
  leader: 'تقود الفريق، وقرارك نهائي في اختيار ضحية الليل لو اختلفتوا.',
  mafia: 'تعرف بقية المافيا وتشاركهم الاختيار والتضليل في النهار.',
  silencer: 'تختار لاعب يمنع من الكلام والدفاع في النهار اللي بعده.',
  citizen: 'مفيش قدرة ليلية. سلاحك التحليل والتصويت.',
  doctor: 'تحمي لاعب كل ليلة من اغتيال المافيا. مش تحمي نفسك ليلتين ورا بعض.',
  detective: 'تفحص لاعب في الليل وتعرف هل هو مافيا ولا صالح.',
  sniper: 'طلقة واحدة في اللعبة كلها. تستخدمها لما الحكم يوقظك.',
  mayor: 'صوتك يكسر التعادل في التصويت.',
  avenger: 'لو خرجت من اللعبة، تختار لاعب يخرج معاك فورًا.',
};

// عدد المافيا والصالحين حسب عدد اللاعبين (٨ لـ٢٠)
function buildDeck(n) {
  const deck = [];
  const mafiaCount = Math.max(2, Math.round(n / 4));
  deck.push('leader');
  for (let i = 1; i < mafiaCount; i++) deck.push('mafia');
  if (n >= 10) deck.push('silencer');
  deck.push('doctor', 'detective');
  if (n >= 11) deck.push('sniper');
  if (n >= 9) deck.push('mayor');
  if (n >= 12) deck.push('avenger');
  while (deck.length < n) deck.push('citizen');
  return deck.slice(0, n);
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const CSS = `
.ol-screen{position:fixed;inset:0;display:none;z-index:10001;background:radial-gradient(120% 90% at 50% 0%,#1b1012 0%,#0b0a0c 60%,#07070a 100%);color:#efe6d4;font-family:Cairo,system-ui,sans-serif;overflow:auto;padding:18px}
.ol-screen.on{display:block}
.ol-wrap{max-width:520px;margin:0 auto}
.ol-logo{text-align:center;font-weight:800;letter-spacing:.18em;color:#d4af37;font-size:20px;margin:10px 0 18px}
.ol-card{background:rgba(22,18,20,.92);border:1px solid rgba(212,175,55,.35);border-radius:18px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.ol-h{font-size:19px;font-weight:700;margin:0 0 6px}
.ol-p{color:#b9ad99;font-size:14px;line-height:1.8;margin:0 0 14px}
.ol-input{width:100%;box-sizing:border-box;background:#0f0d10;border:1px solid rgba(212,175,55,.3);border-radius:12px;color:#efe6d4;padding:14px;font-size:17px;text-align:center;font-family:inherit;margin-bottom:10px}
.ol-input::placeholder{color:#6d6459}
.ol-btn{display:block;width:100%;box-sizing:border-box;border:0;border-radius:12px;padding:15px;font-size:17px;font-weight:700;font-family:inherit;cursor:pointer;margin-top:8px}
.ol-btn.p{background:linear-gradient(180deg,#a8202a,#6d1119);color:#fff8ec;box-shadow:0 10px 26px rgba(140,20,30,.35)}
.ol-btn.g{background:transparent;color:#d9cdb4;border:1px solid rgba(212,175,55,.35)}
.ol-btn:disabled{opacity:.45}
.ol-code{font-size:44px;font-weight:800;letter-spacing:.22em;text-align:center;color:#f0d98a;margin:6px 0 4px;direction:ltr}
.ol-list{margin:12px 0 0;padding:0;list-style:none}
.ol-list li{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.04);margin-bottom:8px;font-size:15px}
.ol-dot{width:8px;height:8px;border-radius:50%;background:#3fbf6a;box-shadow:0 0 8px #3fbf6a}
.ol-me{margin-inline-start:auto;color:#d4af37;font-size:12px}
.ol-state{margin-inline-start:auto;font-size:12px;color:#8a8073;border:1px solid rgba(255,255,255,.12);border-radius:999px;padding:2px 10px}
.ol-state.ok{color:#0f1a12;background:#57c777;border-color:#57c777}
.ol-art{width:100%;border-radius:16px;display:block;border:1px solid rgba(212,175,55,.35)}
.ol-role{font-size:28px;font-weight:800;text-align:center;margin:14px 0 2px;color:#f3e3b8}
.ol-team{text-align:center;font-size:13px;letter-spacing:.1em;margin-bottom:10px}
.ol-team.mafia{color:#e2535f}.ol-team.good{color:#6fb0e8}
.ol-warn{color:#e2a35f;font-size:12px;text-align:center;margin-top:10px;line-height:1.7}
`;

let inited = false;
let peer = null;
let conns = new Map();      // host side: peerId -> DataConnection
let hostConn = null;        // guest side
let isHost = false;
let myName = '';
let myId = '';
let roomCode = '';
let roster = [];            // [{id,name,host}]
let myRole = null;
let myReady = false;
let audioCtx = null;
let hostRetries = 0;            // محاولات توليد كود غرفة جديد لما الكود يبقى محجوز
let roomSize = 8;              // العدد اللي صاحب الغرفة اختاره

const $ = (id) => document.getElementById(id);

// PeerJS بيتحمّل وقت الحاجة بس (مش مع أول تحميل للعبة)
let peerLoading = null;
function ensurePeer() {
  if (window.Peer) return Promise.resolve();
  if (peerLoading) return peerLoading;
  peerLoading = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = './lib/peerjs.min.js';
    sc.onload = () => res();
    sc.onerror = () => rej(new Error('peerjs load failed'));
    document.head.appendChild(sc);
  });
  return peerLoading;
}

function screen(id, on = true) { $(id).classList.toggle('on', on); }

function logEvent(t, extra = {}) { try { console.log('[online]', t, extra); } catch (e) {} }


/* ---------- مايك الجماعة (WebRTC صوت عبر PeerJS) ---------- */
let localStream = null, micMuted = false;
const remotes = new Map();      // peerId -> { audio, analyser, data }
let micBtn = null, speakBox = null, levelTimer = null;

function micUI() {
  if (micBtn) return;
  micBtn = document.createElement('button');
  micBtn.id = 'olMic';
  micBtn.textContent = 'المايك';
  // مقاس ثابت عشان النص ما يكبّرش الزرار ولا يركب على حاجة
  micBtn.style.cssText = 'position:fixed;left:10px;bottom:14px;z-index:70;font-family:Cairo,sans-serif;font-weight:700;' +
    'font-size:12px;line-height:1.15;border-radius:14px;padding:4px 8px;border:1px solid rgba(200,162,74,.55);' +
    'background:rgba(16,14,12,.92);color:#f0e6d2;width:118px;height:46px;box-sizing:border-box;' +
    'display:flex;align-items:center;justify-content:center;text-align:center;white-space:normal;overflow:hidden';
  micBtn.onclick = toggleMic;
  document.body.appendChild(micBtn);
  speakBox = document.createElement('div');
  speakBox.id = 'olSpeak';
  speakBox.style.cssText = 'position:fixed;left:10px;bottom:64px;z-index:70;font-family:Cairo,sans-serif;' +
    'font-size:11.5px;color:#e8dfcc;display:flex;flex-direction:column;gap:4px;pointer-events:none';
  document.body.appendChild(speakBox);
}
// رسالة واضحة بالعربي لما المايك يترفض + زرار «جرّب تاني»
function micDeniedPanel(reason) {
  let el = document.getElementById('olMicPanel');
  if (!el) {
    el = document.createElement('div');
    el.id = 'olMicPanel';
    el.style.cssText = 'position:fixed;left:10px;right:10px;bottom:96px;z-index:71;background:rgba(16,14,12,.97);' +
      'border:1px solid rgba(190,70,70,.7);border-radius:14px;padding:12px 14px;color:#f3e8d6;' +
      'font-family:Cairo,sans-serif;font-size:13px;line-height:1.6;box-shadow:0 12px 30px rgba(0,0,0,.55)';
    document.body.appendChild(el);
  }
  const msg = reason === 'nosupport'
    ? 'المايك مش شغال في المتصفح ده (لازم HTTPS). تقدر تكمل اللعبة عادي وتتكلموا بالكتابة.'
    : reason === 'nodevice'
      ? 'مفيش ميكروفون متاح على الجهاز. اللعبة شغالة عادي — الكلام بالكتابة.'
      : 'إذن الميكروفون مرفوض. عادي، اللعبة مكمّلة — تقدر تتكلم بالكتابة، أو تدوس «جرّب تاني» لو غيّرت رأيك.';
  el.innerHTML = '';
  const p = document.createElement('div');
  p.textContent = msg;
  el.appendChild(p);
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:10px';
  const retry = document.createElement('button');
  retry.textContent = 'جرّب تاني';
  retry.style.cssText = 'background:linear-gradient(180deg,#d8b45e,#b58c33);color:#20170a;border:0;border-radius:10px;' +
    'padding:9px 14px;font-family:inherit;font-weight:800;font-size:13px';
  retry.onclick = () => { el.style.display = 'none'; toggleMic(); };
  const close = document.createElement('button');
  close.textContent = 'تمام، كمّلوا بالكتابة';
  close.style.cssText = 'background:rgba(20,19,16,.9);color:#f0e6d2;border:1px solid rgba(200,162,74,.5);' +
    'border-radius:10px;padding:9px 14px;font-family:inherit;font-weight:700;font-size:13px';
  close.onclick = () => { el.style.display = 'none'; };
  row.appendChild(close); row.appendChild(retry);
  el.appendChild(row);
  el.style.display = 'block';
}

async function toggleMic() {
  micUI();
  if (!localStream) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      micBtn.textContent = 'المايك مش متاح';
      micBtn.style.borderColor = '#a52a2a';
      micDeniedPanel('nosupport');
      return;
    }
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    } catch (e) {
      const name = (e && e.name) || '';
      micBtn.textContent = 'المايك مقفول';
      micBtn.style.borderColor = '#a52a2a';
      micDeniedPanel(name === 'NotFoundError' || name === 'DevicesNotFoundError' ? 'nodevice' : 'denied');
      return;                                  // اللعبة تكمل عادي من غير صوت
    }
    micMuted = false;
    micBtn.textContent = 'شغال';
    micBtn.style.borderColor = '#7fb069';
    callAll();
    startLevels();
  } else {
    micMuted = !micMuted;
    localStream.getAudioTracks().forEach(t => { t.enabled = !micMuted; });
    micBtn.textContent = micMuted ? 'مكتوم' : 'شغال';
    micBtn.style.borderColor = micMuted ? '#a52a2a' : '#7fb069';
  }
}
function callAll() {
  if (!localStream || !peer) return;
  if (isHost) conns.forEach((c, id) => { try { bindCall(peer.call(id, localStream)); } catch (e) {} });
  else if (hostConn) { try { bindCall(peer.call(hostConn.peer, localStream)); } catch (e) {} }
}
function bindCall(call) {
  if (!call) return;
  call.on('stream', st => attachRemote(call.peer, st));
  call.on('error', () => {});
}
function attachRemote(pid, stream) {
  if (!pid || !stream) return;
  if (remotes.has(pid)) return;
  const audio = document.createElement('audio');
  audio.autoplay = true; audio.playsInline = true; audio.srcObject = stream;
  audio.style.display = 'none';
  document.body.appendChild(audio);
  let analyser = null, data = null, panner = null, gainNode = null;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaStreamSource(stream);
    analyser = audioCtx.createAnalyser(); analyser.fftSize = 512;
    src.connect(analyser);
    data = new Uint8Array(analyser.frequencyBinCount);
    // الصوت المكاني: كل صوت خارج من كرسي صاحبه — يمين وشمال حسب مكانه من الكاميرا
    if (audioCtx.createStereoPanner) {
      panner = audioCtx.createStereoPanner();
      gainNode = audioCtx.createGain();
      src.connect(panner);
      panner.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      audio.muted = true;              // السمع من المسار المكاني بس، مش من العنصر
    }
  } catch (e) {}
  remotes.set(pid, { audio, analyser, data, panner, gainNode });
  startLevels();
}
// بيتنادى من اللعبة كل ربع ثانية: pan من -١ (شمال) لـ ١ (يمين)، gain من ٠ لـ ١
export function setSpatial(pid, pan, gain) {
  const r = remotes.get(pid);
  if (!r || !r.panner) return false;
  try {
    const t = (audioCtx && audioCtx.currentTime) || 0;
    r.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan || 0)), t, 0.08);
    if (r.gainNode) r.gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, gain == null ? 1 : gain)), t, 0.12);
    return true;
  } catch (e) { return false; }
}
export function spatialInfo() {
  const out = [];
  remotes.forEach((r, pid) => out.push({ pid, spatial: !!r.panner, muted: !!r.audio.muted }));
  return out;
}

function nameOf(pid) {
  const p = roster.find(x => x.id === pid);
  return p ? p.name : 'لاعب';
}
function startLevels() {
  if (levelTimer) return;
  levelTimer = setInterval(() => {
    if (!speakBox) return;
    const talking = [];
    remotes.forEach((r, pid) => {
      if (!r.analyser) return;
      r.analyser.getByteFrequencyData(r.data);
      let sum = 0;
      for (let i = 0; i < r.data.length; i++) sum += r.data[i];
      const lvl = sum / r.data.length;
      if (lvl > 18) talking.push(nameOf(pid));
    });
    speakBox.innerHTML = talking.map(n => '<span style="background:rgba(127,176,105,.22);border:1px solid rgba(127,176,105,.6);border-radius:999px;padding:3px 10px">يتكلم: ' + n + '</span>').join('');
  }, 250);
}
function wireVoice() {
  if (!peer || peer.__voice) return;
  peer.__voice = true;
  micUI();
  peer.on('call', (call) => {
    try { call.answer(localStream || new MediaStream()); } catch (e) {}
    call.on('stream', st => attachRemote(call.peer, st));
  });
}

/* ---------- host ---------- */
async function hostRoom(name) {
  await ensurePeer();
  myName = name;
  isHost = true;
  roomCode = makeCode();
  myId = 'host';
  roster = [{ id: 'host', name, host: true, ready: true }];
  peer = new window.Peer('el6-mafia-' + roomCode, { debug: 1 });
  peer.on('open', () => {
    logEvent('host-open', { roomCode }); wireVoice(); showLobby();
    setTimeout(() => {
      if (conns.size > 0) return;
      netFail('مفيش حد دخل الغرفة لسه — ابعت الكود (' + roomCode + ') لأصحابك واستنى.', null);
    }, 40000);
  });
  peer.on('error', (e) => {
    logEvent('host-error', { type: e.type });
    if (e.type === 'unavailable-id') {
      // الكود محجوز: نفضّي البير القديم الأول (كان بيسيب اتصال معلّق) ونجرب كود تاني
      hostRetries = (hostRetries || 0) + 1;
      try { peer.destroy(); } catch (err) {}
      peer = null; conns.clear();
      if (hostRetries > 6) { hostRetries = 0; olError('مش لاقي كود فاضي، جرّب تاني بعد شوية'); return; }
      roomCode = makeCode();
      hostRoom(name);
    } else olError('مشكلة في الاتصال: ' + e.type);
  });
  peer.on('connection', (c) => {
    conns.set(c.peer, c);
    c.on('data', (d) => hostOnData(c, d));
    if (localStream) { try { bindCall(peer.call(c.peer, localStream)); } catch (e) {} }
    c.on('close', () => {
      conns.delete(c.peer);
      roster = roster.filter(p => p.id !== c.peer);
      broadcastRoster(); showLobby();
      // أي سؤال مستني رده من اللاعب ده يتلغى فورًا (مايستناش الـ٣٠ ثانية)
      for (const [k, v] of Array.from(pendingAsks.entries())) {
        if (v && v.peer === c.peer) { pendingAsks.delete(k); try { v.resolve(null); } catch (e) {} }
      }
      // ونبلّغ المحرك إن الكرسي خرج
      try { window.__netPeerLeft && window.__netPeerLeft(c.peer); } catch (e) {}
    });
  });
}

function hostOnData(c, d) {
  if (d.t === 'hello') {
    if (!roster.some(p => p.id === c.peer)) roster.push({ id: c.peer, name: String(d.name || 'لاعب').slice(0, 18), ready: false });
    broadcastRoster();
    showLobby();
  }
  if (d.t === 'ready') {
    const p = roster.find(x => x.id === c.peer);
    if (p) { p.ready = !!d.ready; broadcastRoster(); showLobby(); }
  }
  if (d.t === 'chat') broadcastAll({ t: 'chat', from: d.from, text: String(d.text).slice(0, 200) });
  if (d.t === 'vote') { try { window.__netVote && window.__netVote(d.from, d.id, d.name); } catch (e) {} }
  if (d.t === 'answer') { const r = pendingAsks.get(d.id); if (r) { pendingAsks.delete(d.id); try { r.resolve(d.v); } catch (e) {} } }
}

function broadcastRoster() {
  const msg = { t: 'roster', players: roster.map(p => ({ id: p.id, name: p.name, ready: !!p.ready, host: !!p.host })) };
  conns.forEach(c => { try { c.send(msg); } catch (e) {} });
}

function broadcastAll(msg) {
  conns.forEach(c => { try { c.send(msg); } catch (e) {} });
}

/* ---------- مزامنة الجولة ---------- */
let netActive = false, lastState = null, syncTimer = null, myVoteId = null, myVoteName = '';
const pendingAsks = new Map();      // askId -> resolve (على المضيف)
let askSeq = 0, pendingAsk = null, netNote = '';   // pendingAsk على الضيف
function startStateSync() {
  netActive = true;
  try { window.__netActive = true; } catch (e) {}
  clearInterval(syncTimer);
  syncTimer = setInterval(() => {
    if (!isHost || !window.__netSnapshot) return;
    let snap = null;
    try { snap = window.__netSnapshot(); } catch (e) { return; }
    if (!snap) return;
    broadcastAll({ t: 'state', s: snap });
  }, 900);
}
function stopStateSync() {
  netActive = false; clearInterval(syncTimer); syncTimer = null; lastState = null; myVoteId = null;
  try { window.__netActive = false; } catch (e) {}
  const el = document.getElementById('netPanel'); if (el) el.remove();
}
function netPanelEl() {
  let el = document.getElementById('netPanel');
  if (!el) {
    el = document.createElement('div');
    el.id = 'netPanel';
    el.style.cssText = 'position:fixed;inset:auto 0 0 0;z-index:40;display:flex;flex-direction:column;gap:8px;' +
      'padding:12px 12px 16px;background:linear-gradient(0deg,rgba(6,6,9,.96),rgba(6,6,9,.72) 70%,transparent);' +
      'font-family:Cairo,sans-serif;color:#efe7d6;max-height:62vh;overflow:auto';
    document.body.appendChild(el);
  }
  return el;
}
// بانر المرحلة عند الضيف — نفس شكل بانر المضيف
function guestBanner(text) {
  let el = document.getElementById('gBanner');
  if (!el) {
    el = document.createElement('div'); el.id = 'gBanner';
    el.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;box-sizing:border-box;padding:104px 18px 152px;' +
      'text-align:center;pointer-events:none;z-index:390;font-family:Cairo,system-ui,sans-serif;font-weight:800;' +
      'font-size:clamp(22px,7vw,52px);color:#f3e6c8;text-shadow:0 0 26px rgba(180,30,30,.85),0 0 70px rgba(120,10,10,.7),0 3px 0 #2a0505;' +
      'opacity:0;transition:opacity .7s ease;background:radial-gradient(60% 50% at 50% 50%,rgba(90,8,8,.28),transparent 70%)';
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.style.opacity = '1';
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.opacity = '0'; }, 2200);
}
// كارت النتيجة عند الضيف — نفس كارت المضيف
function guestResult(s) {
  // كارت الدور مايفضلش فوق كارت النتيجة
  try { screen('olRole', false); } catch (e) {}
  let el = document.getElementById('gResult');
  const win = s && s.winner === 'mafia' ? 'المافيا كسبت' : 'الصالحون كسبوا';
  const rows = ((s && s.out) || []).map(p =>
    `<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 8px;border-bottom:1px solid rgba(200,162,74,.15)">` +
    `<span style="text-decoration:line-through;opacity:.75">${p.name}</span><span style="color:#c8a24a">${p.role || '—'}</span></div>`).join('');
  if (!el) {
    el = document.createElement('div'); el.id = 'gResult';
    el.style.cssText = 'position:fixed;left:10px;right:10px;top:50%;transform:translateY(-50%);z-index:400;' +
      'background:rgba(14,13,11,.97);border:1px solid rgba(200,162,74,.5);border-radius:18px;padding:16px;' +
      'color:#f6ecd4;font-family:Cairo,system-ui,sans-serif;max-height:80vh;overflow:auto';
    document.body.appendChild(el);
  }
  el.innerHTML = `<div style="font-size:22px;font-weight:800;text-align:center;margin-bottom:10px">${win}</div>` +
    `<div style="font-size:12px;opacity:.7;text-align:center;margin-bottom:8px">اللي خرجوا من الجولة</div>${rows}`;
  el.style.display = 'block';
}

function showNetPanel() { netPanelEl(); renderNet(); }
function renderNet() {
  const el = document.getElementById('netPanel');
  if (!el || !lastState) return;
  const s = lastState;
  const phase = s.phase === 'night' ? `الليل — الليلة ${s.night || 1}` : `النهار — اليوم ${s.day || 1}`;
  const out = (s.out || []).map(o => o.name + (o.role ? ` (${o.role})` : '')).join(' · ') || '—';
  const log = (s.log || []).map(l => `<div style="font-size:12px;color:#cbbfa6;line-height:1.5">${l}</div>`).join('');
  if (pendingAsk) {
    const a = pendingAsk;
    el.innerHTML = `<div style="font-size:14px;font-weight:800;color:#e3c47b">${a.label || 'دورك'}</div>` +
      (a.desc ? `<div style="font-size:12px;color:#cbbfa6">${a.desc}</div>` : '') +
      `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">` + (a.options || []).map(o =>
        `<button data-ask="${a.id}" data-id="${o.id}" style="font-family:inherit;font-size:12.5px;font-weight:700;padding:10px 12px;border-radius:10px;` +
        `border:1px solid rgba(200,162,74,.6);background:rgba(20,18,14,.95);color:#f2e6c6">${o.name}</button>`).join('') + `</div>`;
    el.querySelectorAll('[data-ask]').forEach(btn => {
      btn.onclick = () => {
        const aid = btn.dataset.ask, id = +btn.dataset.id;
        try { hostConn && hostConn.send({ t: 'answer', id: aid, v: id }); } catch (e) {}
        pendingAsk = null; netNote = 'تم الاختيار: ' + btn.textContent; renderNet();
      };
    });
    return;
  }
  const voteBtns = (s.voting && !myVoteId)
    ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">` + (s.alive || []).map(p =>
        `<button data-vote="${p.id}" data-name="${p.name}" style="font-family:inherit;font-size:12.5px;font-weight:700;padding:9px 12px;border-radius:10px;` +
        `border:1px solid rgba(200,162,74,.5);background:rgba(20,18,14,.92);color:#f2e6c6">${p.name}</button>`).join('') + `</div>`
    : (myVoteId ? `<div style="font-size:12.5px;color:#e3c47b">صوتك: ${myVoteName}</div>` : '');
  el.innerHTML = `<div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800;color:#e3c47b">${phase}</div>` +
    `<div style="font-size:12px;color:#cbbfa6">حيّ: ${(s.alive || []).length} · خارج: ${out}</div>` +
    (s.banner ? `<div style="font-size:13px;font-weight:700;color:#f3e6c8">${s.banner}</div>` : '') +
    log + (netNote ? `<div style="font-size:12.5px;color:#e3c47b">${netNote}</div>` : '') + voteBtns;
  el.querySelectorAll('[data-vote]').forEach(b => {
    b.onclick = () => {
      const id = +b.dataset.vote, name = b.dataset.name;
      myVoteId = id; myVoteName = name;
      try { hostConn && hostConn.send({ t: 'vote', from: myId, id, name }); } catch (e) {}
      renderNet();
    };
  });
}

// المضيف بيسأل لاعب على جهازه ويستنى رده
function netAsk(peerId, payload) {
  return new Promise((resolve) => {
    const conn = conns.get(peerId);
    if (!conn) return resolve(null);
    const id = 'ask' + (++askSeq);
    pendingAsks.set(id, { resolve, peer: peerId });
    try { conn.send({ t: 'ask', id, ...payload }); } catch (e) { pendingAsks.delete(id); return resolve(null); }
    setTimeout(() => { if (pendingAsks.has(id)) { pendingAsks.delete(id); resolve(null); } }, 30000);
  });
}
function netTell(peerId, text) {
  try { const c = conns.get(peerId); if (c) c.send({ t: 'tell', text }); } catch (e) {}
}
try { window.__netAsk = netAsk; window.__netTell = netTell; } catch (e) {}

function startGame(force) {
  const need = roomSize;
  const min = 5;
  if (roster.length < min && !force) { olError('محتاج ' + min + ' لاعبين على الأقل'); return; }
  if (roster.length < need && !force) { olError('محتاج ' + need + ' لاعبين — ناقص ' + (need - roster.length) + '، أو ابدأ باللي موجود'); return; }
  const deck = shuffle(buildDeck(roster.length));
  roster.forEach((p, i) => {
    const role = deck[i];
    if (p.id === 'host') { myRole = role; }
    else { const c = conns.get(p.id); if (c) c.send({ t: 'role', role }); }
  });
  const seats = roster.map((p, i) => ({ id: p.id, name: p.name, role: deck[i] }));
  const order = roster.map(p => p.name);
  broadcastAll({ t: 'started', order, count: roster.length });
  try { showRoleCard(myRole, true); } catch (e) { console.warn('role card:', e && e.message); }
  startStateSync();          // المضيف بيشغّل المحرك وبيبعت الحالة للكل
  // المحرك ممكن ميكونش جاهز في أول لحظة — بنعيد المحاولة لحد ما اللاعبين يتحمّلوا فعلاً
  let engineTries = 0;
  const kickEngine = () => {
    // بنعيد النداء لحد ما اللاعبين يتحمّلوا فعلاً (النداء قبل تحميل الشخصيات بيرجع من غير لاعبين)
    window.__kicks = (window.__kicks || 0) + 1; window.__kickLast = { n: roster.length, role: myRole };
    try { window.__hostEngineStart && window.__hostEngineStart(seats.length, myRole, seats); } catch (e) { window.__kickErr = String(e && e.message); }
    let ready = false;
    try { const sn = window.__netSnapshot && window.__netSnapshot(); ready = !!(sn && sn.alive && sn.alive.length); } catch (e) {}
    if (!ready && ++engineTries < 40) setTimeout(kickEngine, 800);
  };
  kickEngine();
}

/* ---------- guest ---------- */
async function joinRoom(code, name) {
  await ensurePeer();
  myName = name;
  try { localStorage.setItem('el6room', JSON.stringify({ code: code.toUpperCase().trim(), name })); } catch (e) {}
  isHost = false;
  roomCode = code.toUpperCase().trim();
  peer = new window.Peer(undefined, { debug: 1 });
  peer.on('open', (id) => {
    myId = id;
    hostConn = peer.connect('el6-mafia-' + roomCode, { reliable: true });
    let joined = false;
    hostConn.on('open', () => { joined = true; hostConn.send({ t: 'hello', name }); });
    // مفيش فشل صامت: لو القناة مافتحتش في ١٠ ثواني، رسالة واضحة وزرار محاولة تانية
    setTimeout(() => {
      if (joined) return;
      netFail('مش قادر أوصل للغرفة — اتأكد من الكود والنت، وجرب تاني', () => joinRoom(roomCode, myName));
    }, 10000);
    hostConn.on('data', guestOnData);
    wireVoice();
    hostConn.on('close', () => olError('الاتصال بالغرفة اتقطع'));
    showLobby();
  });
  peer.on('error', (e) => {
    logEvent('guest-error', { type: e.type });
    if (e.type === 'peer-unavailable') olError('مفيش غرفة بالكود ده');
    else olError('مشكلة في الاتصال: ' + e.type);
  });
}

function guestOnData(d) {
  if (d.t === 'roster') { roster = d.players; showLobby(); }
  if (d.t === 'role') { myRole = d.role; }
  if (d.t === 'started') { try { showRoleCard(myRole, false); } catch (e) {} showNetPanel(); }
  if (d.t === 'state') {
    const prev = lastState || {};
    lastState = d.s; renderNet();
    // الضيف يشوف نفس البانر ونفس كارت النتيجة اللي المضيف شايفهم
    try {
      if (d.s && d.s.over && !prev.over) { (window.__guestResult || guestResult)(d.s); }
      else if (d.s && (d.s.phase !== prev.phase || d.s.day !== prev.day || d.s.night !== prev.night)) {
        const txt = d.s.phase === 'night' ? ('الليل — الليلة ' + (d.s.night || 1)) : ('النهار — اليوم ' + (d.s.day || 1));
        (window.__guestBanner || guestBanner)(txt);
      }
    } catch (e) {}
  }
  if (d.t === 'ask') { pendingAsk = d; netNote = ''; showNetPanel(); }
  if (d.t === 'tell') { netNote = d.text; renderNet(); }
  if (d.t === 'chat') { appendChat(d.from, d.text); }
}

/* ---------- ui ---------- */
// خروج نظيف: يقفل الاتصالات، يوقف المايك، ينضّف الحالة والواجهة
export function leaveRoom() {
  try { conns.forEach(c => { try { c.close(); } catch (e) {} }); } catch (e) {}
  conns.clear();
  try { if (peer) peer.destroy(); } catch (e) {}
  peer = null; hostConn = null; roomCode = null; roster = []; try { stopStateSync(); } catch (e) {} myName = ''; myReady = false; isHost = false; myId = null; myRole = null;
  try { if (localStream) localStream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} }); } catch (e) {}
  localStream = null; micMuted = false;
  remotes.forEach(r => { try { if (r.audio && r.audio.remove) r.audio.remove(); } catch (e) {} });
  remotes.clear();
  try { clearInterval(levelTimer); } catch (e) {}
  try { const p = document.getElementById('olMicPanel'); if (p) p.remove(); } catch (e) {}
  try { if (micBtn && micBtn.remove) micBtn.remove(); } catch (e) {}
  try { ['olEntry','olLobby','olRole'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('on'); }); } catch (e) {}
  try { const st = document.getElementById('startScreen'); if (st) st.classList.add('on'); } catch (e) {}
  try { if (speakBox && speakBox.remove) speakBox.remove(); } catch (e) {}
  micBtn = null; speakBox = null;
  try { screen('olEntry', true); screen('olLobby', false); screen('olRole', false); } catch (e) {}
  try { const c = document.getElementById('olCode'); if (c) c.textContent = '----'; } catch (e) {}
  try { const l = document.getElementById('olPlayers'); if (l) l.innerHTML = ''; } catch (e) {}
  logEvent('leave-room', {});
}

function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)];
  return s;
}

// رسالة فشل واضحة + زرار «حاول تاني» — مفيش فشل صامت
function netFail(msg, onRetry, retryLabel) {
  let el = document.getElementById('olFail');
  if (!el) {
    el = document.createElement('div');
    el.id = 'olFail';
    el.style.cssText = 'position:fixed;inset:0;z-index:10005;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(4,4,8,.86);padding:20px;font-family:Cairo,system-ui,sans-serif';
    document.body.appendChild(el);
  }
  el.innerHTML = `<div style="max-width:340px;width:100%;background:rgba(16,14,12,.98);border:1px solid rgba(200,162,74,.45);` +
    `border-radius:16px;padding:18px;text-align:center;color:#efe7d6">` +
    `<div style="font-size:15px;font-weight:800;line-height:1.7;color:#f0e2bd">${msg}</div>` +
    `<div id="olFailRow" style="display:flex;gap:8px;margin-top:14px;justify-content:center;flex-wrap:wrap"></div></div>`;
  const row = el.querySelector('#olFailRow');
  const close = document.createElement('button');
  close.className = 'ol-btn g'; close.textContent = 'حسنًا'; close.style.minWidth = '110px';
  close.onclick = () => el.remove();
  if (onRetry) {
    const r = document.createElement('button');
    r.className = 'ol-btn p'; r.textContent = retryLabel || 'حاول تاني'; r.style.minWidth = '130px';
    r.onclick = () => { el.remove(); onRetry(); };
    row.appendChild(r);
  }
  row.appendChild(close);
  logEvent('ui-fail', { msg });
}

function olError(msg) {
  const el = $('olErr');
  if (el) { el.textContent = msg; el.style.display = 'block'; }
  logEvent('ui-error', { msg });
}

function showEntry() {
  // شاشة البداية كانت بتغطي الغرفة (z-index 10000) — بنشيلها لما الغرفة تفتح
  try { const st = document.getElementById('startScreen'); if (st) st.classList.remove('on'); } catch (e) {}
  try { const sp = document.getElementById('splashScreen'); if (sp) sp.classList.remove('on'); } catch (e) {}
  screen('olEntry', true); screen('olLobby', false); screen('olRole', false);
}

function showLobby() {
  screen('olEntry', false); screen('olRole', false); screen('olLobby', true);
  $('olCode').textContent = roomCode;
  const ul = $('olPlayers');
  ul.innerHTML = '';
  roster.forEach((p) => {
    const li = document.createElement('li');
    li.innerHTML = '<span class="ol-dot"></span>';
    const nm = document.createElement('span');
    nm.textContent = p.name + (p.host ? ' (المضيف)' : '');
    li.appendChild(nm);
    const st = document.createElement('span');
    st.className = 'ol-state' + (p.ready ? ' ok' : '');
    st.textContent = p.ready ? 'جاهز' : 'مستني';
    li.appendChild(st);
    if ((isHost && p.id === 'host') || (!isHost && p.id === myId)) {
      const me = document.createElement('span'); me.className = 'ol-me'; me.textContent = 'أنت'; li.appendChild(me);
    }
    ul.appendChild(li);
  });
  $('olCount').textContent = roster.length + ' لاعب';
  $('olStart').style.display = isHost ? 'block' : 'none';
  const need = roomSize;
  const allReady = roster.length >= 5 && roster.every(p => p.ready);
  $('olStart').disabled = !allReady;
  if (roster.length < 5) $('olStart').textContent = 'محتاج ٥ لاعبين على الأقل (' + roster.length + '/' + need + ')';
  else if (roster.length < need) $('olStart').textContent = 'ابدأ باللي موجود (' + roster.length + '/' + need + ')';
  else $('olStart').textContent = allReady ? 'ابدأ وتوزيع الأدوار' : 'مستني الكل يبقى جاهز';
  $('olWait').style.display = isHost ? 'none' : 'block';
  $('olReady').style.display = isHost ? 'none' : 'block';
}

function showRoleCard(role, isMe) {
  if (!role) return;
  const r = ROLES[role] || ROLES.citizen;
  screen('olEntry', false); screen('olLobby', false); screen('olRole', true);
  $('olRoleArt').src = './assets/art/roles/' + r.art + '.jpg';
  $('olRoleName').textContent = r.name;
  $('olRoleTeam').textContent = r.team === 'mafia' ? 'فريق المافيا' : 'فريق الصالحين';
  $('olRoleTeam').className = 'ol-team ' + r.team;
  $('olRoleDesc').textContent = DESCS[role] || '';
  $('olRoleTitle').textContent = isMe ? 'دورك' : 'دورك — متقولوش لحد';
}

function appendChat(from, text) {
  const box = $('olChatLog');
  if (!box) return;
  const line = document.createElement('div');
  line.textContent = from + ': ' + text;
  box.appendChild(line);
  box.scrollTop = box.scrollHeight;
}

export function setRoomSize(n) { roomSize = Math.max(5, Math.min(20, n | 0)) || 8; }

export function initOnline() {
  if (inited) return;
  inited = true;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const html = `
  <div class="ol-screen" id="olEntry">
    <div class="ol-wrap">
      <div class="ol-logo">EL6 MAFIA</div>
      <div class="ol-card">
        <h2 class="ol-h">العبوا من موبايلاتكم</h2>
        <p class="ol-p">واحد يفتح غرفة ويطلع كود، والباقي يدخلوا بالكود. كل واحد يشوف كرته على تليفونه.</p>
        <input class="ol-input" id="olName" placeholder="اسمك" maxlength="18">
        <button class="ol-btn p" id="olCreate">افتح غرفة</button>
        <div style="height:14px"></div>
        <input class="ol-input" id="olCodeIn" placeholder="كود الغرفة" maxlength="4" style="letter-spacing:.3em;direction:ltr">
        <button class="ol-btn g" id="olJoin">ادخل بالكود</button>
        <div class="ol-warn" id="olErr" style="display:none"></div>
        <div class="ol-warn">الغرفة شغالة اتصال مباشر بين الموبايلات. محتاج نت عادي على كل جهاز.</div>
        <button class="ol-btn g" id="olBack">رجوع</button>
      </div>
    </div>
  </div>

  <div class="ol-screen" id="olLobby">
    <div class="ol-wrap">
      <div class="ol-logo">EL6 MAFIA</div>
      <div class="ol-card">
        <h2 class="ol-h">كود الغرفة</h2>
        <div class="ol-code" id="olCode">----</div>
        <p class="ol-p" style="text-align:center">قول الكود لأصحابك يدخلوا بيه</p>
        <div class="ol-h" style="font-size:15px">اللاعبين <span style="color:#d4af37" id="olCount">0 لاعب</span></div>
        <ul class="ol-list" id="olPlayers"></ul>
        <button class="ol-btn p" id="olStart">ابدأ وتوزيع الأدوار</button>
        <button class="ol-btn p" id="olReady">أنا جاهز</button>
        <div class="ol-warn" id="olWait" style="display:none">مستنيين المضيف يبدأ</div>
        <button class="ol-btn g" id="olLeave">خروج من الغرفة</button>
      </div>
    </div>
  </div>

  <div class="ol-screen" id="olRole">
    <div class="ol-wrap">
      <div class="ol-logo">EL6 MAFIA</div>
      <div class="ol-card">
        <div class="ol-p" id="olRoleTitle" style="text-align:center;margin-bottom:8px">دورك</div>
        <img class="ol-art" id="olRoleArt" alt="">
        <div class="ol-role" id="olRoleName">—</div>
        <div class="ol-team" id="olRoleTeam">—</div>
        <p class="ol-p" id="olRoleDesc"></p>
        <button class="ol-btn g" id="olRoleOk">فهمت، اقفل الكارت</button>
      </div>
    </div>
  </div>`;
  const holder = document.createElement('div');
  holder.innerHTML = html;
  document.body.appendChild(holder);

  $('olCreate').onclick = () => {
    const n = ($('olName').value || '').trim();
    if (!n) { olError('اكتب اسمك الأول'); return; }
    hostRoom(n);
  };
  $('olJoin').onclick = () => {
    const n = ($('olName').value || '').trim();
    const c = ($('olCodeIn').value || '').trim();
    if (!n) { olError('اكتب اسمك الأول'); return; }
    if (c.length < 4) { olError('الكود ٤ حروف'); return; }
    joinRoom(c, n);
  };
  $('olStart').onclick = () => startGame(roster.length < roomSize);
  $('olReady').onclick = () => {
    if (!hostConn || !hostConn.open) return;
    myReady = !myReady;
    hostConn.send({ t: 'ready', ready: myReady });
    $('olReady').textContent = myReady ? 'جاهز ✓ (دوس للإلغاء)' : 'أنا جاهز';
  };
  $('olBack').onclick = () => { leaveRoom(); screen('olEntry', false); };
  const lv = $('olLeave'); if (lv) lv.onclick = () => { leaveRoom(); };
  try {
    const saved = JSON.parse(localStorage.getItem('el6room') || 'null');
    if (saved && saved.code) { $('olCodeIn').value = saved.code; $('olName').value = saved.name || ''; }
  } catch (e) {}
  $('olRoleOk').onclick = () => { $('olRoleArt').src = $('olRoleArt').src; screen('olRole', false); };
}

export function openOnlineEntry() { initOnline(); showEntry(); }
export function closeOnlineEntry() {
  try { screen('olEntry', false); screen('olLobby', false); screen('olRole', false); } catch (e) {}
}

if (new URLSearchParams(location.search).get('testhook') === '1') {
  window.__olMicTest = { toggleMic, micDeniedPanel, state: () => ({ hasStream: !!localStream, muted: micMuted, btn: micBtn && micBtn.textContent, panel: !!(document.getElementById('olMicPanel') && document.getElementById('olMicPanel').style.display !== 'none') }) };
  window.__olRoomTest = {
    hostRoom, joinRoom, leaveRoom, startGame, makeCode, startStateSync, renderNet, showNetPanel,
    state: () => ({ roomCode, isHost, roster: roster.map(p => ({ id: p.id, name: p.name, ready: !!p.ready })), peerId: peer && peer.id, peerOpen: !!(peer && peer.open), conns: conns.size, hostConn: !!hostConn, stream: !!localStream, code: roomCode }),
    setRoster: (list) => { roster = list.map((p, i) => ({ id: p.id || ('p' + i), name: p.name, ready: !!p.ready, host: !!p.host })); },
    startEnabled: () => { const b = document.getElementById('olStart'); return b ? { disabled: !!b.disabled, text: b.textContent } : null; },
    refresh: () => { try { showLobby(); } catch (e) {} },
  };
}
