// mafia-audio.js — أصوات وموسيقى ومؤثرات لعبة المافيا
// موديول مستقل من غير أي مكتبات ولا ملفات صوت: كل حاجة بتتولد بـWeb Audio API
// (موسيقى ليل/نهار خفيفة + مؤثرات سحب/قلب/خلط/بداية ليل/بداية نهار/تصويت/فوز).
// زر كتم جاهز، والحالة بتتحفظ في localStorage.
//
// التركيب:
//   import { createMafiaAudio } from './mafia-audio.js';
//   const audio = createMafiaAudio();
//   audio.mountMuteButton();          // زر كتم عائم 🔈/🔇
//   audio.startNight();               // موسيقى ليل + مؤثر بداية الليل
//   audio.startDay();                 // موسيقى نهار + مؤثر بداية النهار
//   audio.cardDraw(); audio.cardFlip(); audio.shuffle();
//   audio.vote(); audio.win(); audio.lose(); audio.tick(); audio.click();
//   audio.setMuted(true); audio.toggleMute(); audio.isMuted();
//
// ملحوظة: المتصفح بيمنع الصوت قبل أول لمسة/ضغطة من المستخدم،
// فالموديول بيستنى أول تفاعل ويفعّل السياق لوحده.

const STORE_KEY = 'mafia-audio-muted';

export function createMafiaAudio(opts = {}) {
  let ctx = null, master = null, musicGain = null, sfxGain = null;
  let muted = false;
  try { muted = localStorage.getItem(STORE_KEY) === '1'; } catch (e) {}
  if (typeof opts.muted === 'boolean') muted = opts.muted;

  let musicTimer = null, musicMode = null, step = 0, nextNoteAt = 0;

  function ensureCtx() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.9; sfxGain.connect(master);
    return ctx;
  }
  // ---------- مستويات صوت مستقلة + خفض الموسيقى وقت كلام الحكم ----------
  function setVolume(kind, v) {
    if (!ensureCtx()) return;
    const k = Math.max(0, Math.min(1, +v || 0));
    try {
      if (kind === 'music') musicGain.gain.value = 0.3 * k;
      else if (kind === 'sfx') sfxGain.gain.value = 1.2 * k;
      else master.gain.value = muted ? 0 : k;
      localStorage.setItem('el6vol_' + kind, String(k));
    } catch (e) {}
  }
  function duck(on) {
    if (!ensureCtx() || !musicGain) return;
    try { musicGain.gain.setTargetAtTime(on ? 0.03 : 0.16, ctx.currentTime, 0.15); } catch (e) {}
  }
  // تفعيل عند أول تفاعل (شرط المتصفحات)
  const unlock = () => { ensureCtx(); };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });

  // ---------- أدوات توليد ----------
  function tone({ freq = 440, freqEnd = null, type = 'sine', at = 0, dur = 0.2, vol = 0.3, dest = null }) {
    if (!ensureCtx()) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise({ at = 0, dur = 0.2, vol = 0.3, filterFreq = 1000, filterEnd = null, type = 'bandpass', q = 0.8 }) {
    if (!ensureCtx()) return;
    const t = ctx.currentTime + at;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(filterFreq, t);
    if (filterEnd) f.frequency.exponentialRampToValueAtTime(filterEnd, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfxGain);
    src.start(t); src.stop(t + dur + 0.05);
  }

  // ---------- الموسيقى ----------
  // ليل: مقام حجاز خفيف وبطيء (عود/بيانو هادي) — نهار: سلم كبير دافي وأسرع شوية
  const NIGHT = { bpm: 52, scale: [220, 233.08, 277.18, 293.66, 329.63, 349.23, 415.3, 440], wave: 'triangle', bass: 110 };
  const DAY = { bpm: 76, scale: [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25], wave: 'sine', bass: 130.81 };
  const PATTERN = [0, -1, 2, -1, 4, -1, 3, 2, 0, -1, 5, -1, 4, 3, 2, -1];

  function scheduleMusic() {
    if (!ctx || !musicMode) return;
    const cfg = musicMode === 'night' ? NIGHT : DAY;
    const beat = 60 / cfg.bpm / 2; // ثمن نوتة
    while (nextNoteAt < ctx.currentTime + 0.35) {
      const at = Math.max(0, nextNoteAt - ctx.currentTime);
      const idx = PATTERN[step % PATTERN.length];
      if (idx >= 0) {
        tone({ freq: cfg.scale[idx], type: cfg.wave, at, dur: beat * 1.9, vol: 0.5, dest: musicGain });
        tone({ freq: cfg.scale[idx] * 2, type: 'sine', at, dur: beat * 1.2, vol: 0.08, dest: musicGain });
      }
      if (step % 8 === 0) tone({ freq: cfg.bass, type: 'sine', at, dur: beat * 7, vol: 0.55, dest: musicGain });
      if (step % 16 === 8) tone({ freq: cfg.bass * 1.5, type: 'sine', at, dur: beat * 7, vol: 0.35, dest: musicGain });
      step++; nextNoteAt += beat;
    }
  }
  function startMusic(mode) {
    if (!ensureCtx()) { musicMode = mode; return; }
    if (musicMode === mode && musicTimer) return;
    musicMode = mode; step = 0; nextNoteAt = ctx.currentTime + 0.06;
    if (!musicTimer) musicTimer = setInterval(scheduleMusic, 120);
    scheduleMusic();
  }
  function stopMusic() {
    musicMode = null;
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  // ---------- المؤثرات ----------
  const sfx = {
    click() { tone({ freq: 660, freqEnd: 520, type: 'triangle', dur: 0.07, vol: 0.18 }); },
    tick() { tone({ freq: 980, type: 'square', dur: 0.035, vol: 0.06 }); },
    cardDraw() { // سحب كارت: حفيف ورق صاعد
      noise({ dur: 0.28, vol: 0.35, filterFreq: 900, filterEnd: 3200, q: 0.6 });
    },
    cardFlip() { // قلب كارت: حفيف سريع + نقرة
      noise({ dur: 0.16, vol: 0.3, filterFreq: 2600, filterEnd: 700, q: 0.7 });
      tone({ freq: 420, freqEnd: 300, type: 'triangle', at: 0.1, dur: 0.08, vol: 0.12 });
    },
    shuffle() { // خلط: حفيفات متتالية
      for (let i = 0; i < 6; i++)
        noise({ at: i * 0.11, dur: 0.14, vol: 0.28, filterFreq: 1200 + Math.random() * 1600, filterEnd: 600, q: 0.6 });
    },
    nightStart() { // بداية ليل: جرس غامض نازل + نبضة قلب
      tone({ freq: 587.33, type: 'sine', dur: 1.4, vol: 0.22 });
      tone({ freq: 440, type: 'sine', at: 0.35, dur: 1.6, vol: 0.22 });
      tone({ freq: 293.66, type: 'sine', at: 0.7, dur: 2.0, vol: 0.25 });
      tone({ freq: 65, type: 'sine', at: 0.9, dur: 0.18, vol: 0.5 });
      tone({ freq: 60, type: 'sine', at: 1.15, dur: 0.16, vol: 0.4 });
    },
    dayStart() { // بداية نهار: صعود دافي + زقزقة خفيفة
      [523.25, 659.25, 783.99].forEach((f, i) =>
        tone({ freq: f, type: 'triangle', at: i * 0.16, dur: 0.7, vol: 0.2 }));
      for (let i = 0; i < 3; i++)
        tone({ freq: 2400 + Math.random() * 600, freqEnd: 3000, type: 'sine', at: 0.5 + i * 0.14, dur: 0.09, vol: 0.05 });
    },
    vote() { // تصويت: طرقة خشب + نغمة تأكيد
      noise({ dur: 0.06, vol: 0.4, filterFreq: 500, type: 'lowpass' });
      tone({ freq: 180, freqEnd: 120, type: 'triangle', dur: 0.12, vol: 0.35 });
      tone({ freq: 880, type: 'sine', at: 0.12, dur: 0.25, vol: 0.15 });
    },
    kill() { // ضربة المافيا: طعنة حادة + همسة نازلة
      noise({ dur: 0.09, vol: 0.45, filterFreq: 3200, filterEnd: 500, q: 1.2 });
      tone({ freq: 320, freqEnd: 70, type: 'sawtooth', dur: 0.35, vol: 0.3 });
      tone({ freq: 62, type: 'sine', at: 0.06, dur: 0.5, vol: 0.35 });
    },
    startHit() { // ضربة سينمائية للبداية + لمعة معدنية للشعار
      tone({ freq: 48, freqEnd: 26, type: 'sine', dur: 2.2, vol: 0.6 });
      noise({ dur: 1.4, vol: 0.28, filterFreq: 1800, filterEnd: 120, type: 'lowpass', q: 0.8 });
      [1568, 2093, 2637].forEach((f, i) => tone({ freq: f, type: 'sine', at: 0.35 + i * 0.05, dur: 0.9, vol: 0.07 }));
    },
    air() { // انتقال الشاشة: هواء قصير منخفض
      noise({ dur: 0.6, vol: 0.16, filterFreq: 300, filterEnd: 1400, type: 'bandpass', q: 0.6 });
    },
    cardShuffle() { // خلط ورق
      for (let i = 0; i < 5; i++) noise({ at: i * 0.06, dur: 0.07, vol: 0.13, filterFreq: 3400, filterEnd: 1400, type: 'bandpass', q: 1.4 });
    },
    cardFlip() { // قلب بطاقة
      noise({ dur: 0.09, vol: 0.16, filterFreq: 2600, filterEnd: 900, type: 'bandpass', q: 1.2 });
      tone({ freq: 1200, type: 'sine', at: 0.02, dur: 0.12, vol: 0.05 });
    },
    roleTone(team) { // نغمة تعريفية لكل فريق (بدون كشف)
      const base = team === 'mafia' ? 138 : (team === 'judge' ? 174 : 220);
      tone({ freq: base, type: 'triangle', dur: 0.5, vol: 0.14 });
      tone({ freq: base * 1.5, type: 'sine', at: 0.09, dur: 0.45, vol: 0.08 });
    },
    confirmClick() { // نقرة تأكيد هادئة
      tone({ freq: 880, freqEnd: 620, type: 'sine', dur: 0.09, vol: 0.14 });
    },
    morning() { // نغمة صعود للصباح
      [262, 330, 392, 523].forEach((f, i) => tone({ freq: f, type: 'sine', at: i * 0.12, dur: 0.7, vol: 0.1 }));
      noise({ dur: 1.2, vol: 0.05, filterFreq: 3000, filterEnd: 6000, type: 'highpass' });
    },
    winGood() { // انتصار الصالحين: نغمة ذهبية مشرقة
      [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', at: i * 0.14, dur: 1.1, vol: 0.12 }));
    },
    winMafia() { // انتصار المافيا: نغمة داكنة عميقة
      tone({ freq: 55, freqEnd: 41, type: 'sine', dur: 2.4, vol: 0.4 });
      [138, 164, 196].forEach((f, i) => tone({ freq: f, type: 'sawtooth', at: i * 0.18, dur: 1.3, vol: 0.08 }));
    },
    scare() { // كت سين «بدأت المحاكمة»: دقّة عميقة + رعدة + نَفَس صاعد + جرس بعيد
      tone({ freq: 55, freqEnd: 30, type: 'sine', dur: 1.7, vol: 0.55 });
      tone({ freq: 110, freqEnd: 68, type: 'triangle', at: 0.02, dur: 1.2, vol: 0.22 });
      noise({ at: 0, dur: 2.4, vol: 0.3, filterFreq: 240, filterEnd: 80, type: 'lowpass', q: 0.7 });
      noise({ at: 0.45, dur: 1.5, vol: 0.16, filterFreq: 600, filterEnd: 2600, type: 'bandpass', q: 1.1 });
      tone({ freq: 880, type: 'sine', at: 1.0, dur: 2.6, vol: 0.1 });
      tone({ freq: 60, type: 'sine', at: 1.9, dur: 0.22, vol: 0.42 });
      tone({ freq: 60, type: 'sine', at: 2.35, dur: 0.2, vol: 0.32 });
    },
    silence() { // مسكّت: صوت مكتوم + «شششش»
      noise({ dur: 0.5, vol: 0.3, filterFreq: 2200, filterEnd: 400, q: 0.8 });
      tone({ freq: 220, freqEnd: 110, type: 'sine', dur: 0.6, vol: 0.18 });
    },
    accuse() { // اتهام: توتر صاعد
      tone({ freq: 196, freqEnd: 392, type: 'triangle', dur: 0.35, vol: 0.22 });
      tone({ freq: 294, freqEnd: 587, type: 'sine', at: 0.05, dur: 0.3, vol: 0.12 });
    },
    reveal() { // كشف دور: رنة كريستال
      [1046.5, 1318.5, 1568].forEach((f, i) => tone({ freq: f, type: 'sine', at: i * 0.07, dur: 0.5, vol: 0.13 }));
    },
    banner() { // بانر الحكم: هوشة هوائية خفيفة
      noise({ dur: 0.35, vol: 0.12, filterFreq: 600, filterEnd: 2400, type: 'highpass' });
    },
    eliminate() { // خروج لاعب: ضربة درامية نازلة
      tone({ freq: 196, freqEnd: 49, type: 'sawtooth', dur: 0.9, vol: 0.16 });
      noise({ dur: 0.5, vol: 0.2, filterFreq: 800, filterEnd: 150, type: 'lowpass' });
    },
    win() { // فوز: فانفار صاعد
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        tone({ freq: f, type: 'triangle', at: i * 0.15, dur: 0.9, vol: 0.25 });
        tone({ freq: f / 2, type: 'sine', at: i * 0.15, dur: 0.9, vol: 0.15 });
      });
      noise({ at: 0.6, dur: 0.5, vol: 0.08, filterFreq: 6000, type: 'highpass' });
    },
    lose() {
      [392, 329.63, 261.63].forEach((f, i) =>
        tone({ freq: f, type: 'triangle', at: i * 0.25, dur: 0.9, vol: 0.2 }));
    },
  };

  // ---------- الكتم ----------
  let muteBtn = null;
  function applyMute() {
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.03);
    try { localStorage.setItem(STORE_KEY, muted ? '1' : '0'); } catch (e) {}
    if (muteBtn) {
      muteBtn.textContent = muted ? '🔇' : '🔈';
      muteBtn.setAttribute('aria-label', muted ? 'تشغيل الصوت' : 'كتم الصوت');
      muteBtn.title = muted ? 'تشغيل الصوت' : 'كتم الصوت';
    }
  }
  function setMuted(v) { muted = !!v; ensureCtx(); applyMute(); return muted; }
  function toggleMute() { return setMuted(!muted); }
  function mountMuteButton(parent) {
    if (muteBtn) return muteBtn;
    muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.style.cssText = [
      'position:fixed', 'top:12px', 'inset-inline-end:12px', 'z-index:9999',
      'width:46px', 'height:46px', 'border-radius:50%', 'border:1px solid rgba(255,255,255,.25)',
      'background:rgba(10,10,18,.72)', 'color:#fff', 'font-size:20px', 'cursor:pointer',
      'display:flex', 'align-items:center', 'justify-content:center',
      'backdrop-filter:blur(6px)', '-webkit-backdrop-filter:blur(6px)',
    ].join(';');
    muteBtn.addEventListener('click', () => { toggleMute(); if (!muted) sfx.click(); });
    (parent || document.body).appendChild(muteBtn);
    applyMute();
    return muteBtn;
  }

  return {
    setVolume, duck,
    // موسيقى + مؤثر البداية معًا
    startNight() { ensureCtx(); sfx.nightStart(); startMusic('night'); },
    startDay() { ensureCtx(); sfx.dayStart(); startMusic('day'); },
    stopMusic,
    // مؤثرات
    ...sfx,
    // كتم
    setMuted, toggleMute, isMuted: () => muted, mountMuteButton,
    // مستوى الصوت (0..1)
    setMusicVolume(v) { if (musicGain) musicGain.gain.value = Math.max(0, Math.min(1, v)) * 0.5; },
    setSfxVolume(v) { if (sfxGain) sfxGain.gain.value = Math.max(0, Math.min(1, v)); },
  };
}
