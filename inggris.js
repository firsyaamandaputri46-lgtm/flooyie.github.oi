/* ================================================================
   PRINCESS QUEST — inggris.js v5.0 (FIXED)
   5 Levels · 15 Questions · CSS Character Battle Animations
   BUG FIXES:
   - Zombie fully resets (position, HP, color, name, visibility) on every level
   - Ground track selector fixed (was using $$ querySelector which only returns first match)
   - HUD level label shows correct level number
   - HP bar formula corrected for princess
   - Timer properly cleared on level transition
   - Zombie shown with monster appear effect on every new level
   ================================================================ */
"use strict";

/* ================================================================
   AUDIO ENGINE
   ================================================================ */
const AudioEngine = (() => {
  let ctx = null;

  function init() {
    if (ctx) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
  }

  function tone(freq, type, dur, vol = 0.22, delay = 0) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = type; osc.frequency.value = freq;
    const t = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.02);
    gain.gain.linearRampToValueAtTime(0, t + dur);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function noise(dur, vol = 0.08) {
    if (!ctx) return;
    const sz = ctx.sampleRate * dur;
    const buf = ctx.createBuffer(1, sz, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < sz; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = buf; src.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + dur);
    src.start(); src.stop(ctx.currentTime + dur + 0.05);
  }

  const SFX = {
    correct()       { tone(523,'sine',0.09,0.3); tone(659,'sine',0.1,0.3,0.1); tone(784,'sine',0.18,0.32,0.2); tone(1047,'sine',0.15,0.28,0.32); },
    wrong()         { tone(220,'sawtooth',0.07,0.3); tone(165,'sawtooth',0.13,0.25,0.1); noise(0.12,0.07); },
    swordSlash()    { noise(0.08,0.15); tone(880,'square',0.06,0.2); tone(660,'square',0.08,0.15,0.06); },
    zombieMoan()    { tone(120,'sawtooth',0.2,0.35); tone(80,'sawtooth',0.25,0.3,0.15); noise(0.3,0.1); },
    levelUp()       { [392,523,659,784,1047].forEach((f,i)=>tone(f,'sine',0.15,0.28,i*0.1)); },
    victory()       { [523,587,659,698,784,880,988,1047].forEach((f,i)=>tone(f,'sine',0.14,0.28,i*0.1)); },
    gameOver()      { [200,180,160,140,100].forEach((f,i)=>tone(f,'sawtooth',0.18,0.28,i*0.13)); },
    click()         { tone(440,'square',0.04,0.12); },
    heartLoss()     { tone(300,'sawtooth',0.06,0.2); tone(200,'sawtooth',0.1,0.15,0.06); },
    monsterAppear() { tone(80,'sawtooth',0.12,0.38); noise(0.15,0.08); },
    levelClear()    { [659,784,880,1047,1319].forEach((f,i)=>tone(f,'sine',0.2,0.3,i*0.12)); }
  };

  function speak(text, onEnd) {
    if (!window.speechSynthesis) { if(onEnd) onEnd(); return; }
    speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'en-US'; utt.rate = 0.9; utt.pitch = 1; utt.volume = 1;
    const vs = speechSynthesis.getVoices();
    const v = vs.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('female'))
           || vs.find(v => v.lang.startsWith('en')) || vs[0];
    if (v) utt.voice = v;
    if (onEnd) utt.onend = onEnd;
    speechSynthesis.speak(utt);
  }

  let bgOn = false, bgTO = null;
  const MELODY = [523,587,659,523,659,784,698,659,523,587,659,523,392,440,523,392];
  let mIdx = 0;

  function playBGMusic() {
    if (!ctx || bgOn) return;
    bgOn = true;
    function next() {
      if (!bgOn) return;
      tone(MELODY[mIdx++ % MELODY.length], 'sine', 0.26, 0.04);
      bgTO = setTimeout(next, 285);
    }
    next();
  }
  function stopBGMusic() { bgOn = false; clearTimeout(bgTO); }

  return { init, SFX, speak, playBGMusic, stopBGMusic };
})();

/* ================================================================
   LEVEL CONFIG — 5 Levels with distinct maps
   ================================================================ */
const LEVEL_CONFIG = [
  {
    id: 1,
    name: 'The Haunted Forest',
    badge: '🌲',
    skyClass: 'sky-forest',
    groundClass: 'ground-forest',
    zombieName: 'Forest Zombie',
    zombieColor: '#4a7a40',
    zombieHairColor: '#2a4a20',
    theme: 'Grammar & Word Order',
    envColor: '#1a4010',
    moodColor: 'rgba(20,100,20,0.3)'
  },
  {
    id: 2,
    name: 'The Dark Swamp',
    badge: '🌊',
    skyClass: 'sky-swamp',
    groundClass: 'ground-swamp',
    zombieName: 'Swamp Ghoul',
    zombieColor: '#3a6a50',
    zombieHairColor: '#1a3a28',
    theme: 'Grammar & Error Recognition',
    envColor: '#0a3020',
    moodColor: 'rgba(0,80,60,0.3)'
  },
  {
    id: 3,
    name: 'The Cursed Mountain',
    badge: '⛰️',
    skyClass: 'sky-mountain',
    groundClass: 'ground-mountain',
    zombieName: 'Shadow Wizard',
    zombieColor: '#5a4a8a',
    zombieHairColor: '#2a1a5a',
    theme: 'Grammar & Listening',
    envColor: '#202030',
    moodColor: 'rgba(60,40,120,0.3)'
  },
  {
    id: 4,
    name: 'The Volcano Ruins',
    badge: '🌋',
    skyClass: 'sky-volcano',
    groundClass: 'ground-volcano',
    zombieName: 'Lava Wraith',
    zombieColor: '#8a3a20',
    zombieHairColor: '#4a1a10',
    theme: 'Word Order & Error Recognition',
    envColor: '#3a1505',
    moodColor: 'rgba(180,40,10,0.3)'
  },
  {
    id: 5,
    name: 'The Dark Castle Gate',
    badge: '🏰',
    skyClass: 'sky-castle',
    groundClass: 'ground-castle',
    zombieName: 'Undead Knight',
    zombieColor: '#4a4a6a',
    zombieHairColor: '#1a1a3a',
    theme: 'All Skills Final Challenge',
    envColor: '#150825',
    moodColor: 'rgba(80,0,120,0.3)'
  }
];

/* ================================================================
   CHALLENGE DATA — 5 Levels × 3 Questions = 15 Total
   ================================================================ */
const ALL_CHALLENGES = [

  /* ======== LEVEL 1 — The Haunted Forest ======== */
  {
    level: 1, qNum: 1,
    type: 'grammar', typeName: 'Grammar',
    prompt: 'Which sentence is grammatically CORRECT?',
    options: [
      "She don't know the answer to the question.",
      "She doesn't knows the answer to the question.",
      "She doesn't know the answer to the question.",
      "She not know the answer of the question."
    ],
    answer: 2,
    explanation: '"She doesn\'t know" is correct. With third-person singular (she/he/it), use "doesn\'t" + base verb, not "knows".'
  },
  {
    level: 1, qNum: 2,
    type: 'word_order', typeName: 'Word Order',
    prompt: '🔀 Arrange these words to make a correct sentence:\n[ quickly / the / ran / princess / forest / through ]',
    options: [
      'Quickly ran the princess the forest through.',
      'The princess ran quickly through the forest.',
      'Through the forest quickly ran the princess.',
      'The princess through the forest quickly ran.'
    ],
    answer: 1,
    explanation: 'Correct order: Subject + Verb + Adverb + Prepositional Phrase.\n"The princess ran quickly through the forest."'
  },
  {
    level: 1, qNum: 3,
    type: 'listening', typeName: 'Listening',
    prompt: '🔊 Listen to the sentence, then choose the correct meaning:',
    listenText: 'The princess ran as fast as she could to escape the zombies.',
    options: [
      'The princess walked slowly because she was tired.',
      'The princess ran with all her speed to get away from the zombies.',
      'The princess stopped running and fought the zombies.',
      'The zombies were faster than the princess.'
    ],
    answer: 1,
    explanation: '"As fast as she could" = maximum speed. "To escape" = to get away from danger — the zombies.'
  },

  /* ======== LEVEL 2 — The Dark Swamp ======== */
  {
    level: 2, qNum: 4,
    type: 'grammar', typeName: 'Grammar',
    prompt: 'Choose the sentence with the correct PRESENT PERFECT tense:',
    options: [
      'She has went to the castle yesterday.',
      'She have gone to the castle before.',
      'She has gone to the castle before.',
      'She had go to the castle.'
    ],
    answer: 2,
    explanation: 'Present perfect = "has/have" + past participle.\n"She has gone" is correct. "Has went" is wrong — "gone" is the correct participle.'
  },
  {
    level: 2, qNum: 5,
    type: 'error_recognition', typeName: 'Error Recognition',
    prompt: '🔍 Find the ERROR in:\n"The princess, who she defeated the evil dragon, was very brave."',
    options: [
      '"The" should be "A"',
      '"she" should be removed (redundant subject)',
      '"defeated" should be "defeat"',
      '"very" should be "too"'
    ],
    answer: 1,
    explanation: 'In relative clauses with "who", we don\'t repeat the subject.\n"Who she defeated" → "who defeated" is correct.'
  },
  {
    level: 2, qNum: 6,
    type: 'word_order', typeName: 'Word Order',
    prompt: '🔀 Arrange to make a correct sentence:\n[ never / the / danger / princess / despite / gave / the / up ]',
    options: [
      'The princess never gave up the danger despite.',
      'Despite the danger, the princess never gave up.',
      'The danger despite the princess never up gave.',
      'Never gave up despite the danger the princess.'
    ],
    answer: 1,
    explanation: '"Despite the danger, the princess never gave up."\n"Despite" begins a concessive phrase, followed by the main clause.'
  },

  /* ======== LEVEL 3 — The Cursed Mountain ======== */
  {
    level: 3, qNum: 7,
    type: 'grammar', typeName: 'Grammar',
    prompt: 'Which sentence correctly uses PAST CONTINUOUS tense?',
    options: [
      'The princess was run through the forest when she saw the monster.',
      'The princess were running through the forest when she saw the monster.',
      'The princess was running through the forest when she saw the monster.',
      'The princess running through the forest when she saw the monster.'
    ],
    answer: 2,
    explanation: 'Past continuous = "was/were" + verb-ing.\n"She was running" is correct — singular subject uses "was".'
  },
  {
    level: 3, qNum: 8,
    type: 'error_recognition', typeName: 'Error Recognition',
    prompt: '🔍 Find the ERROR in:\n"The brave princess, accompanied by her friends, are ready to fight."',
    options: [
      '"brave" should be "bravely"',
      '"accompanied" should be "accompanying"',
      '"are" should be "is" (subject is "princess", singular)',
      '"to fight" should be "fighting"'
    ],
    answer: 2,
    explanation: 'The subject is "The brave princess" (singular), so the verb must be "is", not "are". The phrase "accompanied by her friends" is a parenthetical phrase, not part of the subject.'
  },
  {
    level: 3, qNum: 9,
    type: 'listening', typeName: 'Listening',
    prompt: '🔊 Listen, then choose what the princess is planning:',
    listenText: 'The princess decided to climb the mountain at dawn to reach the wizard\'s tower before nightfall.',
    options: [
      'The princess will climb the mountain in the evening.',
      'The princess plans to climb at sunrise and arrive at the tower before dark.',
      'The princess is already at the wizard\'s tower.',
      'The princess decided not to climb the mountain.'
    ],
    answer: 1,
    explanation: '"At dawn" = at sunrise. "Before nightfall" = before dark. She is planning ahead, so option B matches perfectly.'
  },

  /* ======== LEVEL 4 — The Volcano Ruins ======== */
  {
    level: 4, qNum: 10,
    type: 'word_order', typeName: 'Word Order',
    prompt: '🔀 Arrange to form a correct sentence:\n[ the / princess / have / could / without / escaped / help / never ]',
    options: [
      'The princess could never have escaped without help.',
      'The princess never could escaped without have help.',
      'Could the princess never have escaped without help.',
      'Without help the princess never escaped could have.'
    ],
    answer: 0,
    explanation: '"The princess could never have escaped without help." — uses modal perfect structure: could + have + past participle.'
  },
  {
    level: 4, qNum: 11,
    type: 'error_recognition', typeName: 'Error Recognition',
    prompt: '🔍 Find the ERROR:\n"If the princess would have known about the trap, she would have avoided it."',
    options: [
      '"If the princess would have known" should be "If the princess had known"',
      '"would have avoided" should be "would avoid"',
      '"about the trap" should be "of the trap"',
      'There is no error in this sentence'
    ],
    answer: 0,
    explanation: 'In third conditional (hypothetical past), the if-clause uses "had + past participle", NOT "would have".\nCorrect: "If the princess had known..."'
  },
  {
    level: 4, qNum: 12,
    type: 'grammar', typeName: 'Grammar',
    prompt: 'Choose the sentence with correct PASSIVE VOICE:',
    options: [
      'The dragon was defeat by the brave princess.',
      'The dragon was defeated by the brave princess.',
      'The dragon is being defeat by the brave princess.',
      'The dragon defeated was by the brave princess.'
    ],
    answer: 1,
    explanation: 'Passive voice = "to be" + past participle.\n"Was defeated" is correct. "Was defeat" misses the -ed ending.'
  },

  /* ======== LEVEL 5 — The Dark Castle Gate ======== */
  {
    level: 5, qNum: 13,
    type: 'grammar', typeName: 'Grammar',
    prompt: 'Which sentence uses REPORTED SPEECH correctly?',
    options: [
      'She said that she is not afraid of the dark.',
      'She said that she was not afraid of the dark.',
      'She said that she were not afraid of the dark.',
      'She said that she will not afraid of the dark.'
    ],
    answer: 1,
    explanation: 'In reported speech, the tense shifts back (backshifting).\n"is" → "was". So "She said that she was not afraid" is correct.'
  },
  {
    level: 5, qNum: 14,
    type: 'listening', typeName: 'Listening',
    prompt: '🔊 Listen carefully, then choose the best conclusion:',
    listenText: 'Although the journey was long and the obstacles were many, the princess never lost hope. She believed that determination and courage would always lead her to victory.',
    options: [
      'The princess gave up because the journey was too difficult.',
      'The princess succeeded only because the journey was short.',
      'The princess\'s hope and determination helped her face challenges.',
      'The princess was afraid throughout the entire journey.'
    ],
    answer: 2,
    explanation: '"Never lost hope" = maintained hope. "Determination and courage would lead to victory" = these qualities helped her succeed. Option C correctly summarizes the main idea.'
  },
  {
    level: 5, qNum: 15,
    type: 'error_recognition', typeName: 'Error Recognition',
    prompt: '🔍 Final Challenge! Find the ERROR:\n"Neither the zombie nor the dark castle were able to stop the princess from reaching her goal."',
    options: [
      '"Neither...nor" should be "Either...or"',
      '"were able" should be "was able" (subject closest to verb is singular "castle")',
      '"reaching" should be "to reach"',
      'There is no error'
    ],
    answer: 1,
    explanation: 'With "neither...nor", the verb agrees with the subject closer to it.\n"the dark castle" is singular → "was able" is correct, not "were able".'
  }
];

/* ================================================================
   PARTICLE CANVAS (Splash)
   ================================================================ */
function initParticleCanvas() {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas) return;
  const ctx2d = canvas.getContext('2d');
  let W = canvas.width  = window.innerWidth;
  let H = canvas.height = window.innerHeight;
  window.addEventListener('resize', () => {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  });
  const particles = Array.from({length: 80}, () => ({
    x: Math.random() * W, y: Math.random() * H,
    r: Math.random() * 2 + 0.5,
    dx: (Math.random() - 0.5) * 0.4,
    dy: -Math.random() * 0.6 - 0.2,
    opacity: Math.random() * 0.6 + 0.2,
    color: `hsl(${250 + Math.random() * 100},80%,70%)`
  }));
  function draw() {
    ctx2d.clearRect(0, 0, W, H);
    particles.forEach(p => {
      ctx2d.beginPath();
      ctx2d.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx2d.fillStyle = p.color;
      ctx2d.globalAlpha = p.opacity;
      ctx2d.fill();
      p.x += p.dx; p.y += p.dy;
      if (p.y < -5)  { p.y = H + 5; p.x = Math.random() * W; }
      if (p.x < -5)  { p.x = W + 5; }
      if (p.x > W+5) { p.x = -5; }
    });
    ctx2d.globalAlpha = 1;
    requestAnimationFrame(draw);
  }
  draw();
}

/* ================================================================
   GAME ENGINE
   ================================================================ */
const GameEngine = (() => {
  const $ = id => document.getElementById(id);

  /* State */
  let state = {};
  let timerInterval = null;

  function defaultState() {
    return {
      level: 0,
      qIndex: 0,
      lives: 3,
      score: 0,
      totalCorrect: 0,
      gamePhase: 'idle',
      levelQuestions: [],
      selectedOption: null,
      answered: false,
      princessPos: 10,
      zombiePos: 60,
      zombieHP: 100,
      princessHP: 100,
      timerVal: 30,
      levelCleared: false,
      castleAnimating: false,
      shuffledIndices: null,
      shuffledCorrectDisplay: null
    };
  }

  /* ── Navigation ────────────────────────────────────────────── */
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => {
      s.classList.remove('active', 'fade-in');
    });
    const el = $(id);
    if (el) {
      el.classList.add('active', 'fade-in');
    }
  }

  function showSplash() {
    AudioEngine.stopBGMusic();
    showScreen('screen-splash');
  }

  function showHelp() {
    AudioEngine.SFX.click();
    showScreen('screen-help');
  }

  /* ── Start / Restart ───────────────────────────────────────── */
  function startGame() {
    AudioEngine.init();
    AudioEngine.SFX.click();
    state = defaultState();
    state.gamePhase = 'playing';
    showLevelTransition(0, () => {
      setupLevel(0);
      showScreen('screen-game');
      setTimeout(() => runPhase(), 600);
    });
  }

  function restartGame() {
    AudioEngine.init();
    AudioEngine.SFX.click();
    clearInterval(timerInterval);
    state = defaultState();
    state.gamePhase = 'playing';
    showLevelTransition(0, () => {
      setupLevel(0);
      showScreen('screen-game');
      setTimeout(() => runPhase(), 600);
    });
  }

  /* ── Level Transition Animation ────────────────────────────── */
  function showLevelTransition(levelIdx, callback) {
    const cfg = LEVEL_CONFIG[levelIdx];
    showScreen('screen-level');

    const stars = $('lt-stars');
    if (stars) {
      stars.innerHTML = '';
      for (let i = 0; i < 40; i++) {
        const s = document.createElement('div');
        s.style.cssText = `
          position:absolute;
          left:${Math.random()*100}%;
          top:${Math.random()*100}%;
          width:${2+Math.random()*3}px;
          height:${2+Math.random()*3}px;
          background:#fff;
          border-radius:50%;
          opacity:${0.2+Math.random()*0.8};
          animation:starTwinkle ${0.5+Math.random()*1.5}s ease-in-out ${Math.random()*2}s infinite alternate;
        `;
        stars.appendChild(s);
      }
    }

    const badge = $('lt-badge');
    const title = $('lt-title');
    const sub   = $('lt-subtitle');
    const theme = $('lt-theme');
    const bar   = $('lt-bar');

    if (badge) badge.textContent = cfg.badge;
    if (title) title.textContent = `Level ${levelIdx + 1}`;
    if (sub)   sub.textContent   = cfg.name;
    if (theme) theme.textContent = `📚 ${cfg.theme}`;

    const livesInfo = $('lt-lives-info');
    if (livesInfo) livesInfo.textContent = '❤️❤️❤️ Lives this level: 3';

    if (bar) {
      bar.style.width = '0';
      setTimeout(() => { bar.style.width = '100%'; }, 200);
    }

    AudioEngine.SFX.levelUp();
    setTimeout(callback, 2400);
  }

  /* ── Setup Level — FIX: Full zombie reset on every level ──── */
  function setupLevel(levelIdx) {
    const cfg = LEVEL_CONFIG[levelIdx];

    // --- Set environment ---
    const sky = $('sky-bg');
    if (sky) sky.className = `sky-bg ${cfg.skyClass}`;

    // FIX: use getElementById instead of querySelector to avoid selector issues
    const groundTrack = $('ground-track');
    if (groundTrack) groundTrack.className = `ground-track ${cfg.groundClass}`;

    // Draw environment decorations
    drawEnvironment(levelIdx);

    // --- FIX: Full zombie reset on every level change ---
    resetZombie(cfg, levelIdx);

    // Get questions for this level
    state.levelQuestions = ALL_CHALLENGES.filter(q => q.level === levelIdx + 1);
    state.qIndex = 0;
    state.zombieHP = 100;
    state.princessHP = 100;
    state.levelCleared = false;

    // Reset princess visibility/transform (might be hidden from castle entry)
    const princessEl = $('princess-wrapper');
    if (princessEl) {
      princessEl.style.transition = 'none';
      princessEl.style.transform = '';
      princessEl.style.opacity = '1';
      // Reset animation
      const wrap = princessEl.querySelector('.princess-body-wrap');
      if (wrap) {
        wrap.style.animation = '';
      }
    }

    // Position entities
    const zombieStartPct = 62 + levelIdx * 3;
    setPrincessPos(8, false);
    setZombiePos(zombieStartPct, false);
    updateEntityHPBars();
    updateHUD();
    updateLevelDots();
    updateProgress();
    updateQDots(0);

    // Hide next level overlay
    const nlo = $('next-level-overlay');
    if (nlo) nlo.classList.add('hidden');

    AudioEngine.playBGMusic();

    // FIX: Play monster appear sound with slight delay so it's heard
    setTimeout(() => AudioEngine.SFX.monsterAppear(), 300);
  }

  /* ── FIX: Dedicated zombie reset function ──────────────────── */
  function resetZombie(cfg, levelIdx) {
    // Reset visibility and transform (zombie may be hidden/faded from previous level defeat)
    const zombieGroup = $('zombie-group');
    if (zombieGroup) {
      zombieGroup.style.transition = 'none';
      zombieGroup.style.opacity = '1';
      zombieGroup.style.transform = '';
    }

    // Reset zombie body wrap animation
    const zombieBodyWrap = $('zombie-body-wrap');
    if (zombieBodyWrap) {
      zombieBodyWrap.style.animation = '';
      zombieBodyWrap.style.transition = 'none';
    }

    // Update zombie name
    const zombieName = $('zombie-name');
    if (zombieName) zombieName.textContent = cfg.zombieName;

    // Update zombie head color (skin) — applies to head, hands, legs
    const zombHead = $('zomb-head');
    if (zombHead) {
      zombHead.style.background = cfg.zombieColor;
    }

    // Update zombie hair color via CSS variable and direct styling
    // Enhanced: update all spike elements
    const zombieWrap = zombieBodyWrap || document.querySelector('.zombie-body-wrap');
    if (zombieWrap) {
      // Update CSS custom properties for dynamic coloring
      zombieWrap.style.setProperty('--zc',  cfg.zombieColor);
      zombieWrap.style.setProperty('--zhc', cfg.zombieHairColor);

      // Direct style updates for hair back
      const hairBack = zombieWrap.querySelector('.zomb-hair-back');
      if (hairBack) hairBack.style.background = cfg.zombieHairColor;

      // Spikes
      zombieWrap.querySelectorAll('.zomb-hair-spike').forEach(spike => {
        spike.style.borderBottomColor = cfg.zombieHairColor;
      });

      // Hands
      zombieWrap.querySelectorAll('.zomb-hand').forEach(hand => {
        hand.style.background = cfg.zombieColor;
      });
    }

    // Arms color
    const zombArmL = $('zomb-arm-l');
    const zombArmR = $('zomb-arm-r');
    if (zombArmL) zombArmL.style.background = cfg.zombieColor;
    if (zombArmR) zombArmR.style.background = cfg.zombieColor;

    // Also update legs
    document.querySelectorAll('.zomb-leg').forEach(leg => {
      leg.style.background = '#3a3020'; // keep pants color consistent
    });

    // Reset zombie HP bar to full
    const zHp = $('zombie-hp-fill');
    if (zHp) zHp.style.width = '100%';

    // Restore transition after a frame
    requestAnimationFrame(() => {
      if (zombieGroup) zombieGroup.style.transition = '';
      if (zombieBodyWrap) zombieBodyWrap.style.transition = '';
    });
  }

  /* ── Environment Decoration ────────────────────────────────── */
  function drawEnvironment(levelIdx) {
    const envLayer = $('env-layer');
    if (!envLayer) return;
    envLayer.innerHTML = '';

    const configs = [
      // Forest
      { count: 6, create: (i) => {
        const el = document.createElement('div');
        el.className = 'env-tree-css';
        const height = 60 + Math.random() * 40;
        el.style.cssText = `position:absolute;bottom:${24+Math.random()*5}%;left:${5+i*16+Math.random()*8}%;opacity:${0.7+Math.random()*0.3};transform:scale(${0.7+Math.random()*0.5});`;
        el.innerHTML = `
          <div style="width:0;height:0;border-left:${18+Math.random()*12}px solid transparent;border-right:${18+Math.random()*12}px solid transparent;border-bottom:${height*0.5}px solid #1d5e14;margin-bottom:-6px;"></div>
          <div style="width:0;height:0;border-left:${22+Math.random()*14}px solid transparent;border-right:${22+Math.random()*14}px solid transparent;border-bottom:${height*0.6}px solid #1a4a10;margin-bottom:-8px;"></div>
          <div style="width:10px;height:${height*0.3}px;background:#5c3d1e;margin:0 auto;border-radius:2px;"></div>
        `;
        return el;
      }},
      // Swamp
      { count: 5, create: (i) => {
        const el = document.createElement('div');
        el.style.cssText = `position:absolute;bottom:${22+Math.random()*8}%;left:${3+i*20+Math.random()*10}%;`;
        const isLilypad = Math.random() > 0.5;
        if (isLilypad) {
          el.innerHTML = `<div style="width:${30+Math.random()*20}px;height:${15+Math.random()*10}px;background:rgba(20,100,50,0.6);border-radius:50%;box-shadow:0 0 8px rgba(20,180,80,0.3);"></div>`;
        } else {
          el.innerHTML = `<div style="width:4px;height:${40+Math.random()*30}px;background:#1a5040;margin:0 auto;"></div><div style="width:${20+Math.random()*15}px;height:${20+Math.random()*15}px;background:#0d3020;border-radius:50%;border:2px solid rgba(20,120,80,0.4);"></div>`;
        }
        return el;
      }},
      // Mountain
      { count: 4, create: (i) => {
        const el = document.createElement('div');
        const size = 40 + Math.random() * 40;
        el.style.cssText = `position:absolute;bottom:${22+Math.random()*6}%;left:${2+i*24+Math.random()*10}%;opacity:0.6;`;
        el.innerHTML = `
          <div style="width:0;height:0;border-left:${size}px solid transparent;border-right:${size}px solid transparent;border-bottom:${size*1.2}px solid #2a2a3e;"></div>
          <div style="width:0;height:0;border-left:${size*0.4}px solid transparent;border-right:${size*0.4}px solid transparent;border-bottom:${size*0.3}px solid rgba(220,240,255,0.5);position:absolute;top:0;left:50%;transform:translateX(-50%);"></div>
        `;
        return el;
      }},
      // Volcano
      { count: 5, create: (i) => {
        const el = document.createElement('div');
        el.style.cssText = `position:absolute;bottom:${22+Math.random()*8}%;left:${3+i*20+Math.random()*8}%;`;
        const isFlame = Math.random() > 0.4;
        if (isFlame) {
          el.innerHTML = `<div style="width:${12+Math.random()*10}px;height:${20+Math.random()*20}px;background:linear-gradient(to top,#ff4500,#ff8c00,rgba(255,200,0,0));border-radius:50% 50% 20% 20%;animation:flameFlicker ${0.3+Math.random()*0.4}s ease-in-out infinite alternate;opacity:0.8;"></div>`;
        } else {
          el.innerHTML = `<div style="width:${20+Math.random()*15}px;height:${15+Math.random()*10}px;background:#2a0a00;border-radius:4px;box-shadow:0 0 6px rgba(200,50,0,0.3);"></div>`;
        }
        return el;
      }},
      // Castle
      { count: 4, create: (i) => {
        const el = document.createElement('div');
        el.style.cssText = `position:absolute;bottom:${22+Math.random()*6}%;left:${2+i*26+Math.random()*10}%;opacity:0.5;`;
        el.innerHTML = `<div style="width:${18+Math.random()*14}px;height:${45+Math.random()*35}px;background:linear-gradient(180deg,#3a2a60,#1a0a30);border:1px solid rgba(100,80,160,0.3);border-radius:2px;"></div>`;
        return el;
      }}
    ];

    const cfg = configs[levelIdx];
    if (cfg) {
      for (let i = 0; i < cfg.count; i++) {
        envLayer.appendChild(cfg.create(i));
      }
    }
  }

  /* ── Run Phase (show challenge) ────────────────────────────── */
  function runPhase() {
    if (state.qIndex >= state.levelQuestions.length) {
      levelClear();
      return;
    }
    const q = state.levelQuestions[state.qIndex];
    showStatus(`⚔️ ${LEVEL_CONFIG[state.level].zombieName} challenges you!`);
    setTimeout(() => showChallenge(q), 800);
  }

  /* ── Show Challenge ────────────────────────────────────────── */
  function showChallenge(q) {
    state.selectedOption = null;
    state.answered = false;
    state.shuffledIndices = null;
    state.shuffledCorrectDisplay = null;

    const overlay = $('challenge-overlay');
    if (overlay) overlay.classList.remove('hidden');

    // Header
    const monster = $('ch-monster');
    if (monster) {
      monster.innerHTML = `
        <div class="ch-mini-zombie" style="--zc:${LEVEL_CONFIG[state.level].zombieColor}">
          <div class="cmz-head"></div>
          <div class="cmz-body"></div>
        </div>`;
    }

    const typeBadge  = $('ch-type-badge');
    const levelBadge = $('ch-level-badge');
    if (typeBadge)  typeBadge.textContent  = q.typeName;
    if (levelBadge) levelBadge.textContent = `Level ${state.level + 1}`;

    const qCur = $('q-current');
    const qTot = $('q-total');
    if (qCur) qCur.textContent = state.qIndex + 1;
    if (qTot) qTot.textContent = state.levelQuestions.length;

    updateQDots(state.qIndex);

    // Audio section
    const audioSec = $('audio-section');
    if (audioSec) {
      if (q.type === 'listening') {
        audioSec.classList.remove('hidden');
      } else {
        audioSec.classList.add('hidden');
      }
    }

    const prompt = $('ch-prompt');
    if (prompt) prompt.textContent = q.prompt;

    // Render options — shuffled so correct answer appears at random position
    const content = $('ch-content');
    if (content) {
      content.innerHTML = '';
      const letters = ['A','B','C','D'];

      // Build shuffled index array
      const indices = [0, 1, 2, 3];
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }

      state.shuffledIndices = indices;
      state.shuffledCorrectDisplay = indices.indexOf(q.answer);

      indices.forEach((origIdx, displayPos) => {
        const btn = document.createElement('button');
        btn.className = 'mcq-option';
        btn.innerHTML = `<span class="opt-letter">${letters[displayPos]}</span><span>${q.options[origIdx]}</span>`;
        btn.addEventListener('click', () => selectOption(displayPos));
        content.appendChild(btn);
      });
    }

    const feedback = $('ch-feedback');
    if (feedback) { feedback.textContent = ''; feedback.className = 'ch-feedback'; }

    const submit = $('btn-submit');
    if (submit) submit.disabled = true;

    startTimer(30);
  }

  /* ── Select Option ─────────────────────────────────────────── */
  function selectOption(idx) {
    if (state.answered) return;
    state.selectedOption = idx;
    const options = document.querySelectorAll('.mcq-option');
    options.forEach((btn, i) => {
      btn.classList.toggle('selected', i === idx);
    });
    const submit = $('btn-submit');
    if (submit) submit.disabled = false;
    AudioEngine.SFX.click();
  }

  /* ── Timer ─────────────────────────────────────────────────── */
  function startTimer(seconds) {
    clearInterval(timerInterval);
    state.timerVal = seconds;
    const circle  = $('timer-circle');
    const counter = $('timer-count');
    const total   = 113;

    function update() {
      const pct = state.timerVal / seconds;
      if (circle) circle.style.strokeDashoffset = total * (1 - pct);
      if (counter) counter.textContent = state.timerVal;
      if (state.timerVal <= 5 && circle) circle.style.stroke = '#ef4444';
      else if (circle) circle.style.stroke = '#e91e8c';
    }

    update();
    timerInterval = setInterval(() => {
      state.timerVal--;
      update();
      if (state.timerVal <= 0) {
        clearInterval(timerInterval);
        if (!state.answered) {
          state.selectedOption = -1;
          submitAnswer(true);
        }
      }
    }, 1000);
  }

  function stopTimer() {
    clearInterval(timerInterval);
  }

  /* ── Submit Answer ─────────────────────────────────────────── */
  function submitAnswer(timeout = false) {
    if (state.answered) return;
    if (state.selectedOption === null && !timeout) return;
    state.answered = true;
    stopTimer();

    AudioEngine.SFX.click();

    const q = state.levelQuestions[state.qIndex];
    const correctDisplay = (state.shuffledCorrectDisplay !== undefined && state.shuffledCorrectDisplay !== null)
      ? state.shuffledCorrectDisplay
      : q.answer;
    const isCorrect = state.selectedOption === correctDisplay;

    // Reveal options
    const options = document.querySelectorAll('.mcq-option');
    options.forEach((btn, i) => {
      if (i === correctDisplay) btn.classList.add('correct-reveal');
      else if (i === state.selectedOption && !isCorrect) btn.classList.add('wrong-reveal');
    });

    const submit = $('btn-submit');
    if (submit) submit.disabled = true;

    if (isCorrect) {
      state.score += 100 + Math.ceil(state.timerVal * 2);
      state.totalCorrect++;
      AudioEngine.SFX.correct();
      showFeedback('✅ Correct! Well done!', true);
    } else {
      state.lives = Math.max(0, state.lives - 1);
      AudioEngine.SFX.wrong();
      AudioEngine.SFX.heartLoss();
      showFeedback(timeout ? '⏰ Time\'s up! Wrong answer!' : '❌ Wrong! Be careful!', false);
    }

    setTimeout(() => {
      closeChallenge();
      if (isCorrect) {
        doBattleAnimation('princess_attack', () => {
          showResultOverlay(true, q);
        });
      } else {
        doBattleAnimation('zombie_attack', () => {
          showResultOverlay(false, q);
        });
      }
    }, 900);
  }

  function closeChallenge() {
    const overlay = $('challenge-overlay');
    if (overlay) overlay.classList.add('hidden');
  }

  /* ── Battle Animation ──────────────────────────────────────── */
  function doBattleAnimation(type, callback) {
    const zombieEl   = $('zombie-group');
    const princessEl = $('princess-wrapper');
    const fxLayer    = $('battle-fx');

    if (type === 'princess_attack') {
      AudioEngine.SFX.swordSlash();

      if (princessEl) {
        const wrap = princessEl.querySelector('.princess-body-wrap');
        if (wrap) {
          wrap.style.animation = 'none';
          void wrap.offsetHeight;
          wrap.style.animation = 'princessAttack 0.5s ease-in-out forwards';
          setTimeout(() => { wrap.style.animation = ''; }, 600);
        }
      }

      if (fxLayer && zombieEl) {
        const rect = zombieEl.getBoundingClientRect();
        const worldRect = $('game-world').getBoundingClientRect();
        const slash = document.createElement('div');
        slash.className = 'slash-fx';
        slash.textContent = '⚡';
        slash.style.cssText = `left:${rect.left - worldRect.left - 10}px;top:${rect.top - worldRect.top + 10}px;color:#f59e0b;`;
        fxLayer.appendChild(slash);
        setTimeout(() => slash.remove(), 600);

        const dmg = document.createElement('div');
        dmg.className = 'damage-num';
        dmg.textContent = '-' + (25 + Math.floor(Math.random()*15));
        dmg.style.cssText = `left:${rect.left - worldRect.left + 5}px;top:${rect.top - worldRect.top - 10}px;color:#ef4444;`;
        fxLayer.appendChild(dmg);
        setTimeout(() => dmg.remove(), 1000);
      }

      setTimeout(() => {
        if (zombieEl) {
          const wrap = zombieEl.querySelector('.zombie-body-wrap');
          if (wrap) {
            wrap.style.animation = 'entityHit 0.4s ease-in-out';
            setTimeout(() => { wrap.style.animation = ''; }, 500);
          }
        }
        state.zombieHP = Math.max(0, state.zombieHP - 34);
        updateEntityHPBars();
        flashScreen('green');
        const newPos = Math.min(state.princessPos + 14, 60);
        animatePrincessTo(newPos, 600, null);
      }, 250);

    } else {
      AudioEngine.SFX.zombieMoan();

      if (zombieEl) {
        const wrap = zombieEl.querySelector('.zombie-body-wrap');
        if (wrap) {
          wrap.style.animation = 'none';
          void wrap.offsetHeight;
          wrap.style.animation = 'zombieAttack 0.5s ease-in-out forwards';
          setTimeout(() => { wrap.style.animation = ''; }, 600);
        }
      }

      if (fxLayer && princessEl) {
        const rect = princessEl.getBoundingClientRect();
        const worldRect = $('game-world').getBoundingClientRect();
        const hit = document.createElement('div');
        hit.className = 'slash-fx';
        hit.textContent = '💥';
        hit.style.cssText = `left:${rect.left - worldRect.left}px;top:${rect.top - worldRect.top + 10}px;color:#ef4444;`;
        fxLayer.appendChild(hit);
        setTimeout(() => hit.remove(), 600);

        const dmg = document.createElement('div');
        dmg.className = 'damage-num';
        dmg.textContent = '-1 ❤️';
        dmg.style.cssText = `left:${rect.left - worldRect.left}px;top:${rect.top - worldRect.top - 20}px;color:#ec4899;`;
        fxLayer.appendChild(dmg);
        setTimeout(() => dmg.remove(), 1000);
      }

      setTimeout(() => {
        if (princessEl) {
          const wrap = princessEl.querySelector('.princess-body-wrap');
          if (wrap) {
            wrap.style.animation = 'entityHit 0.4s ease-in-out';
            setTimeout(() => { wrap.style.animation = ''; }, 500);
          }
        }
        state.princessHP = Math.max(0, state.princessHP - 34);
        updateEntityHPBars();
        shakeScreen();
        flashScreen('red');
        updateHUD();
      }, 250);
    }

    setTimeout(callback, 800);
  }

  /* ── Show Result Overlay ───────────────────────────────────── */
  function showResultOverlay(isCorrect, q) {
    const overlay = $('result-overlay');
    if (overlay) overlay.classList.remove('hidden');

    $('result-emoji').textContent = isCorrect ? '✨' : '💔';
    const titleEl = $('result-title');
    titleEl.textContent = isCorrect ? 'Correct!' : 'Wrong!';
    titleEl.className   = 'result-title ' + (isCorrect ? 'ok' : 'bad');

    const msgs_ok  = ['Amazing! +' + (100 + Math.ceil(state.timerVal * 2)) + ' pts', 'Brilliant! Princess advances!', 'Perfect! The zombie is weakened!'];
    const msgs_bad = ['The zombie strikes! -1 life', 'Wrong answer! Be careful!', 'Try harder next time!'];
    $('result-msg').textContent = isCorrect ? msgs_ok[Math.floor(Math.random()*msgs_ok.length)] : msgs_bad[Math.floor(Math.random()*msgs_bad.length)];
    $('result-score').textContent = `Score: ${state.score}`;
    $('result-explanation').textContent = q.explanation || '';

    if (isCorrect) spawnParticles(['✨','⭐','💫','🌟'], 10);
  }

  /* ── Continue After Result ─────────────────────────────────── */
  function continueAfterResult() {
    AudioEngine.SFX.click();
    const overlay = $('result-overlay');
    if (overlay) overlay.classList.add('hidden');

    if (state.lives <= 0) {
      setTimeout(triggerGameOver, 400);
      return;
    }

    state.qIndex++;

    if (state.qIndex >= state.levelQuestions.length) {
      levelClear();
    } else {
      updateQDots(state.qIndex);
      setTimeout(() => runPhase(), 400);
    }
  }

  /* ── Level Clear ───────────────────────────────────────────── */
  function levelClear() {
    if (state.levelCleared) return;
    state.levelCleared = true;
    AudioEngine.SFX.levelClear();

    // Animate zombie defeat
    const zombieEl = $('zombie-group');
    if (zombieEl) {
      const wrap = zombieEl.querySelector('.zombie-body-wrap');
      if (wrap) {
        wrap.style.animation = 'entityHit 0.3s ease-in-out 3';
        setTimeout(() => {
          zombieEl.style.transition = 'opacity 0.8s ease, transform 0.8s ease';
          zombieEl.style.opacity = '0';
          zombieEl.style.transform = 'translateY(20px)';
        }, 900);
      }
    }

    state.zombieHP = 0;
    updateEntityHPBars();
    flashScreen('gold');
    spawnParticles(['⭐','✨','💖','🌟','🎊'], 15);

    const castlePos = state.level === 4 ? 82 : 72;
    animatePrincessTo(castlePos, 1400, () => {
      showStatus('🏰 Princess enters the castle!');
      animatePrincessIntoCastle(() => {
        setTimeout(() => {
          const nlo = $('next-level-overlay');
          const nlTitle = $('nl-title');
          const nlMsg   = $('nl-msg');
          const nlScore = $('nl-score');
          const nlBonus = $('nl-lives-bonus');

          const levelName = LEVEL_CONFIG[state.level].name;
          if (nlTitle) nlTitle.textContent = `Level ${state.level + 1} Clear! ✨`;
          if (nlMsg)   nlMsg.textContent   = `"${levelName}" conquered! The princess advances!`;
          if (nlScore) nlScore.textContent = state.score;
          if (nlBonus) nlBonus.textContent = '❤️❤️❤️ Lives restored for next level!';

          if (nlo) nlo.classList.remove('hidden');
        }, 400);
      });
    });
  }

  /* ── Princess Castle Entry Animation ──────────────────────── */
  function animatePrincessIntoCastle(callback) {
    const princessEl = $('princess-wrapper');
    const castleEl   = $('castle-wrapper');
    if (!princessEl) { if (callback) callback(); return; }

    const wrap = princessEl.querySelector('.princess-body-wrap');
    if (wrap) {
      wrap.style.animation = 'princessAttack 0.25s ease-in-out infinite';
    }

    spawnParticles(['✨','💫','🌟','🌸'], 8);

    const finalCastlePos = 80;
    animatePrincessTo(finalCastlePos, 800, () => {
      if (princessEl) {
        princessEl.style.transition = 'transform 0.5s ease, opacity 0.6s ease';
        princessEl.style.transform = 'scale(0.4) translateY(30px)';
        princessEl.style.opacity = '0';
      }

      if (castleEl) {
        const gate = castleEl.querySelector('.castle-gate');
        if (gate) {
          gate.style.background = 'rgba(245,158,11,0.9)';
          gate.style.boxShadow = '0 0 30px rgba(245,158,11,1), 0 0 60px rgba(245,158,11,0.6)';
          gate.style.transition = 'all 0.5s ease';
          setTimeout(() => {
            gate.style.background = '';
            gate.style.boxShadow = '';
          }, 800);
        }
      }

      AudioEngine.SFX.levelUp();
      spawnParticles(['🏰','✨','🌟','💖','🎊'], 12);

      setTimeout(() => {
        if (callback) callback();
      }, 900);
    });
  }

  /* ── Go Next Level ─────────────────────────────────────────── */
  function goNextLevel() {
    AudioEngine.SFX.click();
    const nlo = $('next-level-overlay');
    if (nlo) nlo.classList.add('hidden');

    state.level++;

    if (state.level >= LEVEL_CONFIG.length) {
      // All levels done — Victory!
      showStatus('🏰 You did it! Run to the castle!');
      // Reset princess for final run
      const princessEl = $('princess-wrapper');
      if (princessEl) {
        princessEl.style.transition = 'none';
        princessEl.style.transform = '';
        princessEl.style.opacity = '1';
        const wrap = princessEl.querySelector('.princess-body-wrap');
        if (wrap) wrap.style.animation = 'princessAttack 0.3s ease-in-out infinite';
      }
      animatePrincessTo(82, 2000, () => {
        animatePrincessIntoCastle(() => {
          triggerVictory();
        });
      });
    } else {
      // Restore hearts to 3 on level up
      state.lives = 3;
      // FIX: stop BG music before transition so it restarts properly
      AudioEngine.stopBGMusic();
      showLevelTransition(state.level, () => {
        setupLevel(state.level);
        showScreen('screen-game');
        setTimeout(() => runPhase(), 700);
      });
    }
  }

  /* ── Listen Audio ──────────────────────────────────────────── */
  function playListenAudio() {
    const q = state.levelQuestions[state.qIndex];
    if (!q || !q.listenText) return;
    AudioEngine.init();
    const wave = $('audio-wave');
    const btn  = $('listen-btn');
    if (wave) wave.style.opacity = '1';
    if (btn)  btn.disabled = true;
    AudioEngine.speak(q.listenText, () => {
      if (wave) wave.style.opacity = '0.4';
      if (btn)  btn.disabled = false;
    });
  }

  /* ── Level Dots ────────────────────────────────────────────── */
  function updateLevelDots() {
    const dotsEl = $('level-dots');
    if (!dotsEl) return;
    dotsEl.innerHTML = '';
    for (let i = 0; i < LEVEL_CONFIG.length; i++) {
      const d = document.createElement('div');
      d.className = 'level-dot';
      if (i < state.level) d.classList.add('done');
      else if (i === state.level) d.classList.add('active');
      dotsEl.appendChild(d);
    }
  }

  function updateQDots(currentQ) {
    const qdots = $('q-dots');
    if (!qdots) return;
    qdots.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const d = document.createElement('div');
      d.className = 'q-dot';
      if (i < currentQ) d.classList.add('answered');
      else if (i === currentQ) d.classList.add('current');
      qdots.appendChild(d);
    }
  }

  /* ── Princess/Zombie position ──────────────────────────────── */
  function setPrincessPos(pct, animate = true) {
    state.princessPos = pct;
    const el = $('princess-wrapper');
    if (el) {
      if (!animate) el.style.transition = 'none';
      el.style.left = pct + '%';
      if (!animate) requestAnimationFrame(() => el.style.transition = '');
    }
    updateProgress();
  }

  function setZombiePos(pct, animate = true) {
    state.zombiePos = pct;
    const el = $('zombie-group');
    if (el) {
      if (!animate) el.style.transition = 'none';
      el.style.left = pct + '%';
      if (!animate) requestAnimationFrame(() => el.style.transition = '');
    }
  }

  function animatePrincessTo(targetPos, duration, onDone) {
    const start = state.princessPos;
    const dist  = targetPos - start;
    const fps   = 30;
    const steps = duration / (1000 / fps);
    let step = 0;
    const iv = setInterval(() => {
      step++;
      const t = step / steps;
      const ease = t < 0.5 ? 2*t*t : -1+(4-2*t)*t;
      state.princessPos = start + dist * ease;
      updateProgress();
      const el = $('princess-wrapper');
      if (el) el.style.left = state.princessPos + '%';
      if (step >= steps) { clearInterval(iv); if(onDone) onDone(); }
    }, 1000/fps);
  }

  function updateEntityHPBars() {
    const zHp = $('zombie-hp-fill');
    const pHp = $('princess-hp-fill');
    if (zHp) zHp.style.width = Math.max(0, state.zombieHP) + '%';
    // FIX: princess HP bar uses lives ratio, clamped 0-100
    if (pHp) pHp.style.width = Math.max(0, Math.min(100, (state.lives / 3) * 100)) + '%';
  }

  /* ── HUD ───────────────────────────────────────────────────── */
  function updateHUD() {
    ['h1','h2','h3'].forEach((id, i) => {
      const el = $(id);
      if (!el) return;
      if (i >= state.lives) el.classList.add('lost');
      else el.classList.remove('lost');
    });
    // FIX: level label shows current level correctly (1-indexed)
    const levelLabel = $('level-label');
    if (levelLabel) levelLabel.textContent = `Level ${state.level + 1}`;
    const sd = $('score-display');
    if (sd) sd.textContent = state.score;
    updateLevelDots();
  }

  function updateProgress() {
    const minPos = 8, maxPos = 85;
    const pct = Math.min(((state.princessPos - minPos) / (maxPos - minPos)) * 100, 100);
    const fill = $('progress-fill');
    if (fill) fill.style.width = Math.max(0, pct) + '%';
  }

  /* ── Effects ───────────────────────────────────────────────── */
  function flashScreen(color) {
    const el = document.createElement('div');
    el.className = 'screen-flash ' + color;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 600);
  }

  function shakeScreen() {
    const world = $('game-world');
    if (!world) return;
    world.style.animation = 'none';
    void world.offsetHeight;
    world.style.animation = 'shakeWorld 0.5s ease';
    setTimeout(() => world.style.animation = '', 600);
  }

  function spawnParticles(emojis, count) {
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      p.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      const tx = (Math.random()-0.5)*260;
      const ty = -(Math.random()*200+60);
      p.style.cssText = `left:${Math.random()*80+10}%;top:${Math.random()*50+25}%;--tx:${tx}px;--ty:${ty}px;animation-delay:${Math.random()*0.3}s;font-size:${1+Math.random()*1.2}rem;position:fixed;z-index:999;pointer-events:none;`;
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 1200);
    }
  }

  function spawnConfetti() {
    const rain = $('confetti-rain');
    if (!rain) return;
    const pieces = ['🌸','⭐','✨','💖','🎊','💕','🌟','🎉'];
    for (let i = 0; i < 50; i++) {
      const p = document.createElement('div');
      p.className = 'confetti-piece';
      p.textContent = pieces[Math.floor(Math.random()*pieces.length)];
      p.style.cssText = `left:${Math.random()*100}%;animation-delay:${Math.random()*4}s;animation-duration:${2.5+Math.random()*2.5}s;font-size:${0.9+Math.random()*1.1}rem;`;
      rain.appendChild(p);
    }
  }

  function showStatus(msg, duration = 3000) {
    const el = $('status-msg');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._st);
    el._st = setTimeout(() => el.classList.remove('show'), duration);
  }

  function showFeedback(msg, isOk) {
    const el = $('ch-feedback');
    if (!el) return;
    el.textContent = msg;
    el.className = 'ch-feedback ' + (isOk ? 'feedback-ok' : 'feedback-err');
  }

  /* ── Victory & Game Over ───────────────────────────────────── */
  function triggerVictory() {
    AudioEngine.SFX.victory();
    AudioEngine.stopBGMusic();
    state.gamePhase = 'victory';

    const liveBonus = state.lives * 200;
    const accBonus  = state.totalCorrect >= 13 ? 500 : state.totalCorrect >= 10 ? 300 : state.totalCorrect >= 7 ? 150 : 0;
    state.score += liveBonus + accBonus;

    $('final-score-win').textContent = state.score;
    $('final-lives-win').textContent = '❤️'.repeat(state.lives) || '💔';

    const stars = state.score > 2500 ? '⭐⭐⭐' : state.score > 1500 ? '⭐⭐' : '⭐';
    $('star-rating').textContent = stars;

    spawnConfetti();
    showScreen('screen-victory');
  }

  function triggerGameOver() {
    AudioEngine.SFX.gameOver();
    AudioEngine.stopBGMusic();
    state.gamePhase = 'gameover';
    $('final-score-go').textContent = state.score;
    showScreen('screen-gameover');
  }

  /* ── Public API ────────────────────────────────────────────── */
  return {
    showSplash,
    showHelp,
    startGame,
    restartGame,
    submitAnswer,
    continueAfterResult,
    playListenAudio,
    goNextLevel
  };
})();

/* ================================================================
   INIT
   ================================================================ */
window.addEventListener('DOMContentLoaded', () => {
  initParticleCanvas();

  if (window.speechSynthesis) {
    speechSynthesis.getVoices();
    speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices();
  }
});