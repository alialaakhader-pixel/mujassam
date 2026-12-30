/* ============================================================
   El6 mafia — theme / art assets
   كل حاجة بصرية قابلة للتبديل من هنا.
   لما علي يبعت الشعار وصور الأدوار: حطّهم في assets/art/ بنفس
   الأسماء اللي تحت، وغيّر exists لـ true — وبس.
   ============================================================ */
export const THEME = {
  name: 'El6 mafia',
  tagline: 'كل شخص لديه سر… هل ستكتشفه؟',
  colors: {
    charcoal: '#0d0d10',
    blood: '#7e1414',
    gold: '#c8a24a',
    goldSoft: '#e6cd8c',
    night: '#22304d',
  },
  art: {
    // logo: 'assets/art/el6-logo.png',
    // cardBack: 'assets/art/card-back.png',
    // roles: { leader: 'assets/art/role-leader.png', ... }
    exists: false,
  },
  audio: {
    music: 0.35,
    sfx: 0.7,
    muted: false,
  },
};

export function logoMarkup() {
  if (THEME.art.exists && THEME.art.logo) {
    return `<img class="el6-logo-img" src="${THEME.art.logo}" alt="El6 mafia">`;
  }
  return `<div class="el6-wordmark"><span class="el6-el">EL6</span><span class="el6-mafia">MAFIA</span></div>`;
}
