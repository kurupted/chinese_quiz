/**
 * Chinese Arcade — Pinyin / Hanzi Rain
 * Fast-paced English -> Chinese typing defense game.
 * Reuses VOCAB_DATA, getFilteredPool, soundEngine, ttsEngine,
 * extractPinyinTone, parseMixedChineseInput, and openLessonModal from app.js.
 */

(function () {
  const RAIN_STORAGE_KEY = 'chinese_arcade_rain_prefs';

  const SPEED_PRESETS = {
    chill:  { baseSpeed: 28, spawnMs: 3400, maxOnScreen: 5, scoreMult: 1.0 },
    normal: { baseSpeed: 44, spawnMs: 2500, maxOnScreen: 6, scoreMult: 1.25 },
    turbo:  { baseSpeed: 64, spawnMs: 1850, maxOnScreen: 7, scoreMult: 1.6 }
  };

  const rainState = {
    speed: 'normal',       // 'chill' | 'normal' | 'turbo'
    promptMode: 'english', // 'english' | 'visual'
    toneMode: 'lenient',   // 'lenient' | 'strict'
    bestScore: 0,
    bestStreak: 0,

    // Active game runtime
    isRunning: false,
    isPaused: false,
    rafId: null,
    lastFrameTs: 0,
    spawnElapsedMs: 0,
    nextDropId: 1,

    pool: [],
    activeDrops: [],
    missedItems: [],
    lives: 3,
    score: 0,
    streak: 0,
    maxStreak: 0,
    blastedCount: 0,
    level: 1,
    toastTimeout: null
  };

  const els = {};

  function cacheDom() {
    els.arcadeScreen = document.getElementById('arcadeScreen');
    els.arcadeLobbyView = document.getElementById('arcadeLobbyView');
    els.rainGameView = document.getElementById('rainGameView');

    els.rainBestScore = document.getElementById('rainBestScore');
    els.rainBestStreak = document.getElementById('rainBestStreak');
    els.rainSpeedChips = document.querySelectorAll('#rainSpeedChips .chip-btn-c');
    els.rainPromptChips = document.querySelectorAll('#rainPromptChips .chip-btn-c');
    els.rainToneChips = document.querySelectorAll('#rainToneChips .chip-btn-c');
    els.arcadePoolSummary = document.getElementById('arcadePoolSummary');
    els.arcadeChooseLessonsBtn = document.getElementById('arcadeChooseLessonsBtn');
    els.startRainBtn = document.getElementById('startRainBtn');

    els.rainLives = document.getElementById('rainLives');
    els.rainScore = document.getElementById('rainScore');
    els.rainComboPill = document.getElementById('rainComboPill');
    els.rainStreak = document.getElementById('rainStreak');
    els.rainLevel = document.getElementById('rainLevel');
    els.rainPauseBtn = document.getElementById('rainPauseBtn');
    els.rainQuitBtn = document.getElementById('rainQuitBtn');

    els.rainPlayfield = document.getElementById('rainPlayfield');
    els.rainDropsLayer = document.getElementById('rainDropsLayer');
    els.rainFxLayer = document.getElementById('rainFxLayer');
    els.rainToast = document.getElementById('rainToast');

    els.rainPauseOverlay = document.getElementById('rainPauseOverlay');
    els.rainResumeBtn = document.getElementById('rainResumeBtn');
    els.rainPauseQuitBtn = document.getElementById('rainPauseQuitBtn');

    els.rainGameOverOverlay = document.getElementById('rainGameOverOverlay');
    els.rainOverIcon = document.getElementById('rainOverIcon');
    els.rainOverTitle = document.getElementById('rainOverTitle');
    els.rainOverSub = document.getElementById('rainOverSub');
    els.rainOverScore = document.getElementById('rainOverScore');
    els.rainOverBlasted = document.getElementById('rainOverBlasted');
    els.rainOverStreak = document.getElementById('rainOverStreak');
    els.rainMissedSection = document.getElementById('rainMissedSection');
    els.rainMissedList = document.getElementById('rainMissedList');
    els.rainPlayAgainBtn = document.getElementById('rainPlayAgainBtn');
    els.rainBackLobbyBtn = document.getElementById('rainBackLobbyBtn');

    els.rainInput = document.getElementById('rainInput');
    els.rainClearBtn = document.getElementById('rainClearBtn');
  }

  function loadRainPrefs() {
    try {
      const raw = localStorage.getItem(RAIN_STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.speed && SPEED_PRESETS[d.speed]) rainState.speed = d.speed;
      if (d.promptMode === 'english' || d.promptMode === 'visual') rainState.promptMode = d.promptMode;
      if (d.toneMode === 'lenient' || d.toneMode === 'strict') rainState.toneMode = d.toneMode;
      if (typeof d.bestScore === 'number') rainState.bestScore = d.bestScore;
      if (typeof d.bestStreak === 'number') rainState.bestStreak = d.bestStreak;
    } catch (e) {}
  }

  function saveRainPrefs() {
    try {
      localStorage.setItem(RAIN_STORAGE_KEY, JSON.stringify({
        speed: rainState.speed,
        promptMode: rainState.promptMode,
        toneMode: rainState.toneMode,
        bestScore: rainState.bestScore,
        bestStreak: rainState.bestStreak
      }));
    } catch (e) {}
  }

  function syncLobbyUI() {
    if (els.rainBestScore) els.rainBestScore.textContent = rainState.bestScore.toLocaleString();
    if (els.rainBestStreak) els.rainBestStreak.textContent = rainState.bestStreak;

    if (els.rainSpeedChips) {
      els.rainSpeedChips.forEach(c => c.classList.toggle('active', c.dataset.rainSpeed === rainState.speed));
    }
    if (els.rainPromptChips) {
      els.rainPromptChips.forEach(c => c.classList.toggle('active', c.dataset.rainPrompt === rainState.promptMode));
    }
    if (els.rainToneChips) {
      els.rainToneChips.forEach(c => c.classList.toggle('active', c.dataset.rainTone === rainState.toneMode));
    }
    updateArcadePoolSummary();
  }

  function getRainPool() {
    if (typeof getFilteredPool !== 'function') return [];
    let pool = getFilteredPool().filter(v => v.traditional && v.pinyin && v.english);
    if (rainState.promptMode === 'visual') {
      pool = pool.filter(v => v.isVisual || v.localImage || v.photoUrl);
    }
    return pool;
  }

  function updateArcadePoolSummary() {
    if (!els.arcadePoolSummary) return;
    const pool = getRainPool();
    const b1 = typeof state !== 'undefined' ? state.selectedLessonsB1.size : 0;
    const b2 = typeof state !== 'undefined' ? state.selectedLessonsB2.size : 0;
    const totalLessons = b1 + b2;
    const label = rainState.promptMode === 'visual' ? 'visual words' : 'words';
    els.arcadePoolSummary.innerHTML = `<strong>${pool.length} ${label}</strong> across ${totalLessons} lesson${totalLessons === 1 ? '' : 's'}`;
  }

  // Build normalized matching metadata for a vocab item
  function prepareRainTarget(vocabItem) {
    const cleanHanzi = (vocabItem.traditional || '')
      .replace(/（.*?）|\(.*?\)/g, '')
      .replace(/[^\u4e00-\u9fff]/g, '')
      .trim();

    const cleanPinyinStr = (vocabItem.pinyin || '')
      .replace(/（.*?）|\(.*?\)/g, '')
      .trim();

    const rawSyllables = cleanPinyinStr.split(/[\s\-']+/).filter(Boolean);
    const syllables = rawSyllables.map((syl, idx) => {
      const parsed = typeof extractPinyinTone === 'function'
        ? extractPinyinTone(syl)
        : { base: syl.toLowerCase(), tone: 5 };
      return {
        base: parsed.base,
        tone: parsed.tone,
        char: cleanHanzi[idx] || ''
      };
    }).filter(s => s.base);

    const compactPinyin = syllables.map(s => s.base).join('');
    const displayEnglish = (vocabItem.english || '').length > 32
      ? vocabItem.english.split(';')[0].trim()
      : vocabItem.english;

    return {
      vocab: vocabItem,
      hanzi: cleanHanzi || vocabItem.traditional,
      pinyin: vocabItem.pinyin,
      english: displayEnglish,
      syllables,
      compactPinyin,
      imageSrc: vocabItem.localImage || vocabItem.photoUrl || null
    };
  }

  // Check if user's typed input matches a drop target (returns 'exact' | 'prefix' | 'none')
  function matchRainInput(rawInput, target, toneMode) {
    const trimmed = (rawInput || '').trim();
    if (!trimmed) return 'none';

    const compactRaw = trimmed.replace(/[\s\-_'’.,!?，。！？]/g, '').toLowerCase();
    if (!compactRaw) return 'none';

    // 1. Direct Traditional Hanzi match or prefix
    if (target.hanzi) {
      if (compactRaw === target.hanzi) return 'exact';
      if (target.hanzi.startsWith(compactRaw)) return 'prefix';
    }

    // 2. Lenient Pinyin compact match (fast path for typing like "kafei" or "ka fei")
    const hasCjk = /[\u4e00-\u9fff]/.test(compactRaw);
    if (!hasCjk && toneMode === 'lenient') {
      const normInput = compactRaw
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[1-5]/g, '')
        .replace(/([ln])v/g, '$1u');
      if (normInput === target.compactPinyin) return 'exact';
      if (normInput.length > 0 && target.compactPinyin.startsWith(normInput)) return 'prefix';
    }

    // 3. Full mixed Hanzi / Simplified / Tone-Strict token check via app.js parser
    if (typeof parseMixedChineseInput === 'function' && typeof compareTokenWithTarget === 'function') {
      const userTokens = parseMixedChineseInput(trimmed);
      if (userTokens.length === 0) return 'none';

      if (userTokens.length === target.syllables.length) {
        let allMatch = true;
        for (let i = 0; i < target.syllables.length; i++) {
          const cmp = compareTokenWithTarget(userTokens[i], target.syllables[i], toneMode);
          if (cmp !== 'match') {
            allMatch = false;
            break;
          }
        }
        if (allMatch) return 'exact';
      }

      // Check prefix match for lock-on highlight
      if (userTokens.length <= target.syllables.length) {
        let prefixOk = true;
        for (let i = 0; i < userTokens.length; i++) {
          const ut = userTokens[i];
          const tt = target.syllables[i];
          if (i < userTokens.length - 1) {
            if (compareTokenWithTarget(ut, tt, toneMode) !== 'match') {
              prefixOk = false;
              break;
            }
          } else {
            // Last token can be partial syllable prefix
            if (ut.type === 'pinyin' && tt.base.startsWith(ut.base)) {
              prefixOk = true;
            } else if (compareTokenWithTarget(ut, tt, toneMode) === 'match') {
              prefixOk = true;
            } else {
              prefixOk = false;
            }
          }
        }
        if (prefixOk) return 'prefix';
      }
    }

    return 'none';
  }

  function getComboMultiplier(streak) {
    if (streak >= 15) return 5;
    if (streak >= 10) return 4;
    if (streak >= 6) return 3;
    if (streak >= 3) return 2;
    return 1;
  }

  function updateHUD() {
    if (els.rainLives) {
      els.rainLives.textContent = '❤️'.repeat(Math.max(0, rainState.lives)) + '🖤'.repeat(Math.max(0, 3 - rainState.lives));
    }
    if (els.rainScore) els.rainScore.textContent = rainState.score.toLocaleString();
    if (els.rainStreak) els.rainStreak.textContent = rainState.streak;
    if (els.rainLevel) els.rainLevel.textContent = rainState.level;

    if (els.rainComboPill) {
      const mult = getComboMultiplier(rainState.streak);
      const isFever = rainState.streak >= 10;
      els.rainComboPill.textContent = isFever ? `🔥 FEVER ×${mult}` : `×${mult}`;
      els.rainComboPill.classList.toggle('fever', isFever);
    }
  }

  function showToast(html, isMiss = false) {
    if (!els.rainToast) return;
    clearTimeout(rainState.toastTimeout);
    els.rainToast.innerHTML = html;
    els.rainToast.className = `rain-toast${isMiss ? ' miss' : ''}`;
    els.rainToast.style.display = 'block';
    rainState.toastTimeout = setTimeout(() => {
      if (els.rainToast) els.rainToast.style.display = 'none';
    }, 2400);
  }

  function spawnBlastFx(x, y, pts, target) {
    if (!els.rainFxLayer) return;
    const pop = document.createElement('div');
    pop.className = 'rain-pop';
    pop.style.left = `${x}px`;
    pop.style.top = `${y}px`;
    pop.innerHTML = `
      <span class="rain-pop-pts">+${pts}</span>
      <span class="rain-pop-zh">${escapeHtml(target.hanzi)} · ${escapeHtml(target.pinyin)}</span>
    `;
    els.rainFxLayer.appendChild(pop);
    setTimeout(() => pop.remove(), 860);
  }

  function spawnDrop() {
    if (!els.rainPlayfield || !els.rainDropsLayer || rainState.pool.length === 0) return;

    const preset = SPEED_PRESETS[rainState.speed] || SPEED_PRESETS.normal;
    if (rainState.activeDrops.length >= preset.maxOnScreen) return;

    // Avoid spawning a word that is already falling on screen
    const activeIds = new Set(rainState.activeDrops.map(d => d.target.vocab.id));
    const candidates = rainState.pool.filter(item => !activeIds.has(item.id));
    const sourcePool = candidates.length > 0 ? candidates : rainState.pool;
    const chosen = sourcePool[Math.floor(Math.random() * sourcePool.length)];
    const target = prepareRainTarget(chosen);

    const dropEl = document.createElement('div');
    dropEl.className = 'rain-drop';
    if (rainState.promptMode === 'visual' && target.imageSrc) {
      dropEl.innerHTML = `
        <img src="${escapeHtml(target.imageSrc)}" alt="" class="rain-drop-thumb" referrerpolicy="no-referrer" />
        <span class="rain-drop-text">${escapeHtml(target.english)}</span>
      `;
    } else {
      dropEl.innerHTML = `<span class="rain-drop-text">${escapeHtml(target.english)}</span>`;
    }

    els.rainDropsLayer.appendChild(dropEl);

    const fieldW = els.rainPlayfield.clientWidth || 640;
    const dropW = Math.min(dropEl.offsetWidth || 130, fieldW - 24);
    const minX = 12;
    const maxX = Math.max(minX, fieldW - dropW - 12);

    // Choose an X that minimizes overlap with recently spawned drops near top
    let bestX = minX + Math.random() * (maxX - minX);
    const topDrops = rainState.activeDrops.filter(d => d.y < 90);
    if (topDrops.length > 0) {
      let bestDist = -1;
      for (let tries = 0; tries < 6; tries++) {
        const candX = minX + Math.random() * (maxX - minX);
        const minDist = Math.min(...topDrops.map(d => Math.abs((candX + dropW / 2) - (d.x + d.w / 2))));
        if (minDist > bestDist) {
          bestDist = minDist;
          bestX = candX;
        }
      }
    }

    const levelSpeedScale = 1 + Math.min(rainState.level - 1, 10) * 0.08;
    const jitter = 0.9 + Math.random() * 0.22;
    const speedPxPerSec = preset.baseSpeed * levelSpeedScale * jitter;

    const drop = {
      id: rainState.nextDropId++,
      target,
      el: dropEl,
      x: bestX,
      y: -36,
      w: dropW,
      h: dropEl.offsetHeight || 42,
      speed: speedPxPerSec
    };

    dropEl.style.transform = `translate3d(${drop.x}px, ${drop.y}px, 0)`;
    rainState.activeDrops.push(drop);
  }

  function removeDrop(drop) {
    if (drop.el && drop.el.parentNode) {
      drop.el.remove();
    }
    rainState.activeDrops = rainState.activeDrops.filter(d => d.id !== drop.id);
  }

  function blastDrop(drop) {
    const preset = SPEED_PRESETS[rainState.speed] || SPEED_PRESETS.normal;
    rainState.streak++;
    if (rainState.streak > rainState.maxStreak) rainState.maxStreak = rainState.streak;
    rainState.blastedCount++;
    rainState.level = 1 + Math.floor(rainState.blastedCount / 8);

    const mult = getComboMultiplier(rainState.streak);
    const heightBonus = Math.max(0, Math.round((1 - (drop.y / (els.rainPlayfield.clientHeight || 400))) * 40));
    const pts = Math.round((100 + heightBonus) * mult * preset.scoreMult);
    rainState.score += pts;

    if (typeof soundEngine !== 'undefined') soundEngine.playCorrect();
    spawnBlastFx(drop.x + drop.w / 2, Math.max(36, drop.y + drop.h / 2), pts, drop.target);
    removeDrop(drop);

    if (els.rainInput) els.rainInput.value = '';
    updateDropLockHighlights('');
    updateHUD();

    // If screen is now empty, spawn next drop quickly so there's no dead air
    if (rainState.activeDrops.length === 0) {
      rainState.spawnElapsedMs = 99999;
    }
  }

  function handleMissedDrop(drop) {
    removeDrop(drop);
    rainState.lives--;
    rainState.streak = 0;
    rainState.missedItems.push(drop.target);

    if (typeof soundEngine !== 'undefined') soundEngine.playWrong();
    if (els.rainPlayfield) {
      els.rainPlayfield.classList.remove('hit-flash');
      void els.rainPlayfield.offsetWidth;
      els.rainPlayfield.classList.add('hit-flash');
      setTimeout(() => {
        if (els.rainPlayfield) els.rainPlayfield.classList.remove('hit-flash');
      }, 320);
    }

    showToast(
      `Missed: <strong>${escapeHtml(drop.target.hanzi)}</strong> (${escapeHtml(drop.target.pinyin)}) — ${escapeHtml(drop.target.english)}`,
      true
    );
    updateHUD();

    if (rainState.lives <= 0) {
      endRainGame();
    }
  }

  function updateDropLockHighlights(rawInput) {
    rainState.activeDrops.forEach(d => {
      const res = rawInput ? matchRainInput(rawInput, d.target, rainState.toneMode) : 'none';
      d.el.classList.toggle('locked', res === 'prefix' || res === 'exact');
    });
  }

  function evaluateRainInput(rawInput) {
    if (!rainState.isRunning || rainState.isPaused) return false;
    const trimmed = (rawInput || '').trim();
    if (!trimmed) {
      updateDropLockHighlights('');
      return false;
    }

    // Check lowest (most urgent) drops first
    const sorted = [...rainState.activeDrops].sort((a, b) => b.y - a.y);
    for (const drop of sorted) {
      if (matchRainInput(trimmed, drop.target, rainState.toneMode) === 'exact') {
        blastDrop(drop);
        return true;
      }
    }

    updateDropLockHighlights(trimmed);
    return false;
  }

  function gameLoop(ts) {
    if (!rainState.isRunning) return;
    if (rainState.isPaused) {
      rainState.lastFrameTs = ts;
      rainState.rafId = requestAnimationFrame(gameLoop);
      return;
    }

    const dtMs = Math.min(60, Math.max(0, ts - (rainState.lastFrameTs || ts)));
    rainState.lastFrameTs = ts;
    const dtSec = dtMs / 1000;

    const preset = SPEED_PRESETS[rainState.speed] || SPEED_PRESETS.normal;
    const levelSpawnScale = Math.max(0.55, 1 - (rainState.level - 1) * 0.06);
    const currentSpawnMs = preset.spawnMs * levelSpawnScale;

    rainState.spawnElapsedMs += dtMs;
    if (rainState.spawnElapsedMs >= currentSpawnMs) {
      rainState.spawnElapsedMs = 0;
      spawnDrop();
    }

    const fieldH = els.rainPlayfield ? els.rainPlayfield.clientHeight : 400;
    const dangerY = fieldH * 0.72;
    const hitY = fieldH - 8;

    const missedNow = [];
    rainState.activeDrops.forEach(drop => {
      drop.y += drop.speed * dtSec;
      drop.el.style.transform = `translate3d(${drop.x}px, ${drop.y}px, 0)`;
      if (drop.y + drop.h >= dangerY) {
        drop.el.classList.add('danger');
      }
      if (drop.y + drop.h >= hitY) {
        missedNow.push(drop);
      }
    });

    for (const m of missedNow) {
      if (!rainState.isRunning) break;
      handleMissedDrop(m);
    }

    if (rainState.isRunning) {
      rainState.rafId = requestAnimationFrame(gameLoop);
    }
  }

  function startRainGame() {
    const pool = getRainPool();
    if (pool.length === 0) {
      alert(rainState.promptMode === 'visual'
        ? 'No visual words found in your selected lessons. Try switching Prompts to English or selecting more lessons.'
        : 'Please select at least one lesson with vocabulary words first.');
      return;
    }

    stopRainGame(false);

    rainState.pool = pool;
    rainState.activeDrops = [];
    rainState.missedItems = [];
    rainState.lives = 3;
    rainState.score = 0;
    rainState.streak = 0;
    rainState.maxStreak = 0;
    rainState.blastedCount = 0;
    rainState.level = 1;
    rainState.isRunning = true;
    rainState.isPaused = false;
    rainState.spawnElapsedMs = 99999; // spawn first drop immediately
    rainState.lastFrameTs = performance.now();

    if (els.rainDropsLayer) els.rainDropsLayer.innerHTML = '';
    if (els.rainFxLayer) els.rainFxLayer.innerHTML = '';
    if (els.rainToast) els.rainToast.style.display = 'none';
    if (els.rainPauseOverlay) els.rainPauseOverlay.style.display = 'none';
    if (els.rainGameOverOverlay) els.rainGameOverOverlay.style.display = 'none';

    if (els.arcadeLobbyView) els.arcadeLobbyView.style.display = 'none';
    if (els.rainGameView) els.rainGameView.style.display = 'flex';

    if (els.rainInput) {
      els.rainInput.value = '';
      els.rainInput.disabled = false;
      els.rainInput.placeholder = rainState.toneMode === 'strict'
        ? 'Type Pinyin with tones (e.g. ka1fei1) or Hanzi...'
        : 'Type Pinyin or Hanzi to blast falling words...';
      setTimeout(() => els.rainInput.focus(), 40);
    }

    updateHUD();
    rainState.rafId = requestAnimationFrame(gameLoop);
  }

  function endRainGame() {
    rainState.isRunning = false;
    rainState.isPaused = false;
    if (rainState.rafId) {
      cancelAnimationFrame(rainState.rafId);
      rainState.rafId = null;
    }

    const isNewBest = rainState.score > rainState.bestScore;
    if (isNewBest) rainState.bestScore = rainState.score;
    if (rainState.maxStreak > rainState.bestStreak) rainState.bestStreak = rainState.maxStreak;
    saveRainPrefs();
    syncLobbyUI();

    if (els.rainInput) els.rainInput.disabled = true;

    if (els.rainOverIcon) els.rainOverIcon.textContent = isNewBest ? '🏆' : '🌧️';
    if (els.rainOverTitle) els.rainOverTitle.textContent = isNewBest ? 'New High Score!' : 'Game Over!';
    if (els.rainOverSub) {
      els.rainOverSub.textContent = `Reached Level ${rainState.level} • Best Score: ${rainState.bestScore.toLocaleString()}`;
    }
    if (els.rainOverScore) els.rainOverScore.textContent = rainState.score.toLocaleString();
    if (els.rainOverBlasted) els.rainOverBlasted.textContent = rainState.blastedCount;
    if (els.rainOverStreak) els.rainOverStreak.textContent = rainState.maxStreak;

    if (els.rainMissedSection && els.rainMissedList) {
      const seenIds = new Set();
      const reviewRows = [];

      rainState.missedItems.forEach(item => {
        const key = item.vocab ? item.vocab.id : item.hanzi;
        if (!seenIds.has(key)) {
          seenIds.add(key);
          reviewRows.push({ item, inAir: false });
        }
      });

      const remainingDrops = [...rainState.activeDrops].sort((a, b) => b.y - a.y);
      remainingDrops.forEach(drop => {
        const item = drop.target;
        const key = item.vocab ? item.vocab.id : item.hanzi;
        if (!seenIds.has(key)) {
          seenIds.add(key);
          reviewRows.push({ item, inAir: true });
        }
      });

      if (reviewRows.length > 0) {
        els.rainMissedSection.style.display = 'block';
        const labelEl = els.rainMissedSection.querySelector('.rain-missed-label');
        if (labelEl) {
          labelEl.textContent = remainingDrops.length > 0 ? 'Missed & Still-Falling Words' : 'Words That Got Away';
        }
        els.rainMissedList.innerHTML = '';
        reviewRows.forEach(({ item, inAir }) => {
          const row = document.createElement('div');
          row.className = `rain-missed-row${inAir ? ' in-air' : ''}`;
          row.innerHTML = `
            <div>
              <span class="rain-missed-zh">${escapeHtml(item.hanzi)}</span>
              <span class="rain-missed-py">${escapeHtml(item.pinyin)}</span>
              <span class="rain-missed-en">— ${escapeHtml(item.english)}</span>
              ${inAir ? '<span class="rain-in-air-tag">in air</span>' : ''}
            </div>
            <button type="button" class="vocab-audio-btn" title="Pronounce">🔊</button>
          `;
          row.querySelector('.vocab-audio-btn').addEventListener('click', () => {
            if (typeof ttsEngine !== 'undefined') ttsEngine.speak(item.hanzi, { force: true });
          });
          els.rainMissedList.appendChild(row);
        });
      } else {
        els.rainMissedSection.style.display = 'none';
      }
    }

    if (els.rainGameOverOverlay) els.rainGameOverOverlay.style.display = 'flex';
  }

  function stopRainGame(showLobby = true) {
    rainState.isRunning = false;
    rainState.isPaused = false;
    if (rainState.rafId) {
      cancelAnimationFrame(rainState.rafId);
      rainState.rafId = null;
    }
    rainState.activeDrops = [];
    if (els.rainDropsLayer) els.rainDropsLayer.innerHTML = '';
    if (els.rainFxLayer) els.rainFxLayer.innerHTML = '';
    if (els.rainPauseOverlay) els.rainPauseOverlay.style.display = 'none';
    if (els.rainGameOverOverlay) els.rainGameOverOverlay.style.display = 'none';

    if (showLobby) {
      if (els.rainGameView) els.rainGameView.style.display = 'none';
      if (els.arcadeLobbyView) els.arcadeLobbyView.style.display = 'flex';
      syncLobbyUI();
    }
  }

  function togglePauseRain() {
    if (!rainState.isRunning) return;
    rainState.isPaused = !rainState.isPaused;
    if (els.rainPauseOverlay) {
      els.rainPauseOverlay.style.display = rainState.isPaused ? 'flex' : 'none';
    }
    if (!rainState.isPaused && els.rainInput) {
      rainState.lastFrameTs = performance.now();
      els.rainInput.focus();
    }
  }

  function bindArcadeEvents() {
    if (els.rainSpeedChips) {
      els.rainSpeedChips.forEach(chip => {
        chip.addEventListener('click', () => {
          rainState.speed = chip.dataset.rainSpeed;
          saveRainPrefs();
          syncLobbyUI();
        });
      });
    }

    if (els.rainPromptChips) {
      els.rainPromptChips.forEach(chip => {
        chip.addEventListener('click', () => {
          rainState.promptMode = chip.dataset.rainPrompt;
          saveRainPrefs();
          syncLobbyUI();
        });
      });
    }

    if (els.rainToneChips) {
      els.rainToneChips.forEach(chip => {
        chip.addEventListener('click', () => {
          rainState.toneMode = chip.dataset.rainTone;
          saveRainPrefs();
          syncLobbyUI();
        });
      });
    }

    if (els.arcadeChooseLessonsBtn) {
      els.arcadeChooseLessonsBtn.addEventListener('click', () => {
        if (typeof openLessonModal === 'function') openLessonModal();
      });
    }

    if (els.startRainBtn) els.startRainBtn.addEventListener('click', startRainGame);
    if (els.rainPlayAgainBtn) els.rainPlayAgainBtn.addEventListener('click', startRainGame);
    if (els.rainBackLobbyBtn) els.rainBackLobbyBtn.addEventListener('click', () => stopRainGame(true));
    if (els.rainQuitBtn) els.rainQuitBtn.addEventListener('click', () => stopRainGame(true));
    if (els.rainPauseBtn) els.rainPauseBtn.addEventListener('click', togglePauseRain);
    if (els.rainResumeBtn) els.rainResumeBtn.addEventListener('click', togglePauseRain);
    if (els.rainPauseQuitBtn) els.rainPauseQuitBtn.addEventListener('click', () => stopRainGame(true));

    if (els.rainInput) {
      els.rainInput.addEventListener('input', (e) => {
        evaluateRainInput(e.target.value);
      });

      els.rainInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const matched = evaluateRainInput(els.rainInput.value);
          if (!matched) {
            els.rainInput.value = '';
            updateDropLockHighlights('');
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          if (els.rainInput.value) {
            els.rainInput.value = '';
            updateDropLockHighlights('');
          } else {
            togglePauseRain();
          }
        }
      });
    }

    if (els.rainClearBtn) {
      els.rainClearBtn.addEventListener('click', () => {
        if (els.rainInput) {
          els.rainInput.value = '';
          updateDropLockHighlights('');
          els.rainInput.focus();
        }
      });
    }
  }

  function initArcade() {
    cacheDom();
    loadRainPrefs();
    syncLobbyUI();
    bindArcadeEvents();
  }

  // Expose hooks for app.js navigation & lesson picker sync + unit testing
  window.arcadeEngine = {
    stopRainGame,
    updateArcadePoolSummary,
    prepareRainTarget,
    matchRainInput
  };

  document.addEventListener('DOMContentLoaded', initArcade);
})();
