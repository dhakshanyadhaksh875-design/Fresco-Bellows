const menuToggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');

menuToggle?.addEventListener('click', () => {
  const isOpen = navLinks.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(isOpen));
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && navLinks?.classList.contains('open')) {
    navLinks.classList.remove('open');
    menuToggle?.setAttribute('aria-expanded', 'false');
    menuToggle?.focus();
  }
});

navLinks?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    navLinks.classList.remove('open');
    menuToggle?.setAttribute('aria-expanded', 'false');
  });
});

const year = document.querySelector('#year');
if (year) {
  year.textContent = new Date().getFullYear();
}

const canvas = document.querySelector('#hero-canvas');

if (canvas) {
  const context = canvas.getContext('2d');
  const statePanel = document.querySelector('#game-state');
  const gameTitle = document.querySelector('#game-title');
  const gameKicker = document.querySelector('#game-kicker');
  const gameMessage = document.querySelector('#game-message');
  const gameButton = document.querySelector('#game-button');
  const scoreDisplay = document.querySelector('#game-score');
  const timeDisplay = document.querySelector('#game-time');
  const temperatureDisplay = document.querySelector('#game-temperature');
  const plasterDisplay = document.querySelector('#game-plaster');
  const guideArea = document.querySelector('#game-guide-area');
  const guideDisplay = document.querySelector('#game-guide');
  const guideToggle = document.querySelector('#game-guide-toggle');
  const guidePanel = document.querySelector('#game-guide-panel');
  const guideStepText = document.querySelector('#game-guide-step');
  const guideStepCounter = document.querySelector('#game-guide-counter');
  const guidePrevious = document.querySelector('#game-guide-previous');
  const guideNext = document.querySelector('#game-guide-next');
  const guideControls = document.querySelector('#game-controls');
  const moveLeftButton = document.querySelector('#game-left');
  const bellowsButton = document.querySelector('#game-bellows');
  const moveRightButton = document.querySelector('#game-right');
  const repositionButton = document.querySelector('#game-reposition');
  const soundButton = document.querySelector('#game-sound');
  const levelDisplay = document.querySelector('#game-level');
  const statusDisplay = document.querySelector('#game-status');

  const colors = ['#e66a3c', '#eccb67', '#9ab6a4'];
  let gameState = 'menu';
  let score = 0;
  let timeLeft = 30;
  let temperature = 18;
  let forgeTargetTemperature = 18;
  let hearthTemperatures = [18, 18, 18];
  let limePlasterDryness = 0;
  let coolingFailureTimer = 0;
  let level = 1;
  let pieces = [];
  let lastTime = 0;
  let timerId;
  let animationFrame;
  let basket = { x: 0, y: 0, width: 92, height: 18 };
  let compression = 0;
  let targetCompression = 0;
  let airflowPhase = 0;
  let guideStep = 0;
  let repositionTargetX = null;
  let particles = [];
  let impactRipples = [];
  let basketPulse = 0;
  let audioContext = null;
  let soundEnabled = true;
  let forgeSoundCooldown = 0;

  const guideSteps = [
    'Move with the mouse, drag, or left/right arrows. Use the on-screen controls too.',
    'Catch fresco tiles in the cart. Each tile charges the next rail and hearth.',
    'Press Bellows, Space, or double-click the canvas to raise pressure.',
    'After eight tiles, keep the forge above 45°C until the plaster reaches 100%.'
  ];
  const advancedGuideSteps = [
    'Use Reposition or R to move the cart to the next node on the zig-zag route.',
    'Catch tiles in sequence. The advanced route charges B1 through B5 one node at a time.',
    'Press Bellows, Space, or double-click the canvas to raise pressure.',
    'After eight tiles, keep the forge above 45°C while the plaster dries rapidly.'
  ];

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    basket.y = bounds.height - 38;
    if (!basket.x) basket.x = bounds.width / 2 - basket.width / 2;
    basket.x = Math.max(0, Math.min(bounds.width - basket.width, basket.x));
    draw();
  }

  function setState(nextState, failureReason) {
    gameState = nextState;

    if (nextState === 'menu') {
      guideArea.hidden = true;
      guideControls.hidden = true;
      statePanel.hidden = false;
      gameKicker.textContent = 'Dome Restoration';
      gameTitle.textContent = 'The scaffold awaits.';
      gameMessage.textContent = 'Catch eight fresco tiles, then keep the hearth hot until the lime plaster dries.';
      gameButton.textContent = 'Begin restoration';
    } else if (nextState === 'playing') {
      statePanel.hidden = true;
      guideArea.hidden = false;
      guideControls.hidden = false;
    } else if (nextState === 'win') {
      guideArea.hidden = true;
      guideControls.hidden = true;
      showResult('Restoration complete!', 'All eight fresco tiles are restored and the lime plaster is dry.', 'Restore again');
      playWinSound();
    } else if (nextState === 'levelComplete') {
      guideArea.hidden = true;
      guideControls.hidden = true;
      showResult(
        'Level 1 complete',
        'The lime plaster is dry. Continue to the warmer, faster Level 2 puzzle.',
        'Begin Level 2',
        'Level 1 complete'
      );
      playLevelCompleteSound();
    } else if (nextState === 'lose') {
      guideArea.hidden = true;
      guideControls.hidden = true;
      const failureMessages = {
        overheating: 'The forge reached 975°C. Lower the bellows pressure before the hearth overheats.',
        cooling: 'The lime plaster cooled below 45°C for too long. Keep the hearth hot while it dries.',
        drying: 'The workshop closed before the lime plaster finished drying.',
        timer: `You restored ${score} of 8 fresco tiles before the workshop closed.`
      };
      showResult(
        'Restoration failed',
        failureMessages[failureReason] || failureMessages.timer,
        'Try again',
        'The bells have rung.'
      );
      playFailureSound();
    }

    canvas.setAttribute('aria-label', `Game state: ${nextState}`);

    const statusLabels = {
      menu: 'Ready',
      playing: 'Restoring',
      win: 'Complete',
      levelComplete: 'Level 1 complete',
      lose: 'Failed'
    };
    statusDisplay.textContent = statusLabels[nextState] || nextState;
  }

  function showResult(kicker, message, buttonText, title) {
    statePanel.hidden = false;
    gameKicker.textContent = kicker;
    gameTitle.textContent = title || (kicker === 'Restoration complete!' ? 'Masterpiece!' : 'The bells have rung.');
    gameMessage.textContent = message;
    gameButton.textContent = buttonText;
  }

  function startGame(nextLevel = 1) {
    score = 0;
    timeLeft = 30;
    pieces = [];
    scoreDisplay.textContent = '0';
    timeDisplay.textContent = '30';
    temperature = 18;
    forgeTargetTemperature = 18;
    hearthTemperatures = [18, 18, 18];
    limePlasterDryness = 0;
    coolingFailureTimer = 0;
    level = nextLevel;
    temperatureDisplay.textContent = '18°C';
    plasterDisplay.textContent = '0%';
    levelDisplay.textContent = String(level);
    repositionButton.hidden = level !== 2;
    repositionTargetX = null;
    guideStep = 0;
    guidePanel.hidden = true;
    guideToggle.setAttribute('aria-expanded', 'false');
    updateInstructionStep();
    updateGuide();
    setState('playing');

    clearInterval(timerId);
    timerId = window.setInterval(() => {
      timeLeft -= 1;
      timeDisplay.textContent = String(timeLeft);
      if (timeLeft <= 0) {
        finishGame('lose', score >= 8 ? 'drying' : 'timer');
      }
    }, 1000);

    lastTime = performance.now();

    compression = 0;
    targetCompression = 0;
    airflowPhase = 0;
    particles = [];
    impactRipples = [];
    basketPulse = 0;
    forgeSoundCooldown = 0;
  }

  function finishGame(nextState, failureReason) {
    if (gameState !== 'playing') return;
    clearInterval(timerId);
    cancelAnimationFrame(animationFrame);
    setState(nextState, failureReason);
  }

  function beginGame(nextLevel = 1) {
    startGame(nextLevel);
    cancelAnimationFrame(animationFrame);
    loop.spawnedAt = 0;
    animationFrame = requestAnimationFrame(loop);
    canvas.focus({ preventScroll: true });
    playUiSound();
  }

  function addPiece() {
    const width = canvas.getBoundingClientRect().width;
    pieces.push({
      x: 20 + Math.random() * Math.max(1, width - 50),
      y: -24,
      radius: 10 + Math.random() * 7,
      speed: 95 + Math.random() * 80,
      vx: (Math.random() - 0.5) * 26,
      vy: 95 + Math.random() * 80,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: (Math.random() - 0.5) * 0.35
    });
  }

  function calculateForgeTemperature(delta) {
    const hearthTargets = [360, 680, 960];
    const levelHeat = level * 12;
    const pressure = compression;
    const hasPressure = pressure > 0.08;
    const heatMultiplier = 0.24 + pressure * 0.42;
    const pressureBoost = pressure * 360;
    const thresholds = [2, 4, 6];
    let activeHearthCount = 0;

    hearthTemperatures = hearthTemperatures.map((currentTemperature, index) => {
      const active = score >= thresholds[index];
      const targetTemperature = active && hasPressure
        ? 18 + hearthTargets[index] * heatMultiplier + pressureBoost + levelHeat
        : 18;
      const responseRate = active ? 0.48 + pressure * 0.3 : 1.8;

      if (active) activeHearthCount += 1;

      return Math.round(
        currentTemperature + (targetTemperature - currentTemperature) * Math.min(1, delta * responseRate)
      );
    });

    forgeTargetTemperature = activeHearthCount > 0
      ? Math.max(...hearthTemperatures.filter((_, index) => score >= thresholds[index]))
      : 18;
    forgeTargetTemperature = Math.min(980, forgeTargetTemperature);

    const coolingRate = activeHearthCount === 0 ? 1.8 : pressure > 0.08 ? 0.32 : 20;
    const responseRate = activeHearthCount === 0
      ? coolingRate
      : pressure > 0.08
        ? 2.0 + pressure * 0.8
        : coolingRate;
    temperature += (forgeTargetTemperature - temperature) * Math.min(1, delta * responseRate);

    temperature = Math.round(temperature);
    temperatureDisplay.textContent = `${temperature}°C`;

    forgeSoundCooldown -= delta;
    if (activeHearthCount > 0 && forgeSoundCooldown <= 0) {
      playForgeSound(temperature);
      forgeSoundCooldown = 1.8;
    }

    return activeHearthCount;
  }

  function updateLimePlaster(delta) {
    if (score < 8 || limePlasterDryness >= 100) return;

    const dryingHeat = Math.max(0, Math.min(1, (temperature - 45) / 935));
    const dryingRate = (0.8 + dryingHeat * 6.7) * (level === 2 ? 2.5 : 1);
    limePlasterDryness = Math.min(100, limePlasterDryness + dryingRate * delta);
    plasterDisplay.textContent = `${Math.round(limePlasterDryness)}%`;

    if (limePlasterDryness >= 100) {
      finishGame(level === 1 ? 'levelComplete' : 'win');
    }
  }

  function getPuzzleGuide() {
    if (score >= 8) {
      return limePlasterDryness >= 100
        ? 'Restoration complete.'
        : `Keep the forge above 45°C. Plaster drying: ${Math.round(limePlasterDryness)}%.`;
    }

    const beginnerGuides = [
      'Catch a tile. Follow the yellow guide rail from B1 to B2.',
      'Catch another tile to charge B2 and light H1.',
      'B2 is charged. Follow the yellow guide rail to N1.',
      'Catch another tile to charge N1.',
      'N1 is charged. Follow the yellow guide rail to B3.',
      'Catch another tile to charge B3.',
      'B3 is charged. Follow the yellow guide rail to B4.',
      'Catch the final tile to charge B4.'
    ];

    const advancedGuides = [
      'Catch tile 1. Follow the yellow rail from B1 to B2.',
      'B2 is charged. Follow the yellow rail from B2 to N1.',
      'N1 is charged. Follow the yellow rail from N1 to B3.',
      'B3 is charged. Follow the yellow rail from B3 to N2.',
      'N2 is charged. Follow the yellow rail from N2 to B4.',
      'B4 is charged. Follow the yellow rail from B4 to N3.',
      'N3 is charged. Follow the yellow rail from N3 to B5.',
      'B5 is charged. Catch the final tile to complete the route.'
    ];

    return (level === 2 ? advancedGuides : beginnerGuides)[score];
  }

  function updateGuide() {
    const message = getPuzzleGuide();
    guideDisplay.textContent = message;
    canvas.setAttribute('aria-label', `Renaissance dome restoration puzzle. ${message}`);
  }

  function updateInstructionStep() {
    const steps = level === 2 ? advancedGuideSteps : guideSteps;
    guideStepText.textContent = steps[guideStep];
    guideStepCounter.textContent = `${guideStep + 1} / ${steps.length}`;
    guidePrevious.disabled = guideStep === 0;
    guideNext.disabled = guideStep === steps.length - 1;
  }

  function applyBellowsPressure() {
    if (gameState !== 'playing') return;
    targetCompression = Math.min(1, targetCompression + 0.28);
    airflowPhase += 0.4;
    playBellowsSound();
  }

  function getAudioContext() {
    if (!soundEnabled) return null;
    if (!audioContext) {
      const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextConstructor) {
        console.warn('Web Audio is not supported by this browser.');
        return null;
      }
      audioContext = new AudioContextConstructor();
    }
    if (audioContext.state === 'suspended') {
      audioContext.resume().catch((error) => console.warn('Unable to resume game audio.', error));
    }
    return audioContext;
  }

  function playTone(frequency, duration, type, volume, endFrequency) {
    const audio = getAudioContext();
    if (!audio) return;

    const start = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  function playNoise(duration, volume) {
    const audio = getAudioContext();
    if (!audio) return;

    const frameCount = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, frameCount, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < frameCount; index += 1) {
      samples[index] = Math.random() * 2 - 1;
    }

    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = buffer;
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    source.connect(gain);
    gain.connect(audio.destination);
    source.start();
  }

  function playBellowsSound() {
    playTone(115, 0.32, 'sawtooth', 0.07, 48);
    playNoise(0.22, 0.025);
  }

  function playForgeSound(heat) {
    const pitch = 90 + Math.min(1, heat / 980) * 55;
    playTone(pitch, 0.16, 'triangle', 0.035, pitch * 0.72);
    playNoise(0.09, 0.018);
  }

  function playCollisionSound() {
    playTone(180, 0.09, 'square', 0.035, 90);
    playNoise(0.06, 0.018);
  }

  function playCatchSound() {
    playTone(420, 0.12, 'sine', 0.045, 620);
    window.setTimeout(() => playTone(620, 0.14, 'sine', 0.04, 760), 70);
  }

  function playUiSound() {
    playTone(360, 0.08, 'sine', 0.025, 420);
  }

  function playWinSound() {
    [440, 554, 659, 880].forEach((frequency, index) => {
      window.setTimeout(() => playTone(frequency, 0.24, 'sine', 0.055), index * 110);
    });
  }

  function playLevelCompleteSound() {
    [440, 554, 659].forEach((frequency, index) => {
      window.setTimeout(() => playTone(frequency, 0.2, 'sine', 0.05), index * 125);
    });
  }

  function playFailureSound() {
    playTone(220, 0.42, 'sawtooth', 0.05, 75);
    playNoise(0.22, 0.025);
  }

  function emitParticles(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.35 + Math.random() * 0.65);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 2 + Math.random() * 3,
        color
      });
    }
  }

  function addImpactRipple(x, y, color) {
    impactRipples.push({ x, y, color, life: 0.42 });
  }

  function updateEffects(delta) {
    particles.forEach((particle) => {
      particle.life -= delta;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.vy += 70 * delta;
      particle.vx *= Math.max(0, 1 - delta * 1.8);
    });
    particles = particles.filter((particle) => particle.life > 0);

    impactRipples.forEach((ripple) => {
      ripple.life -= delta;
    });
    impactRipples = impactRipples.filter((ripple) => ripple.life > 0);
    basketPulse = Math.max(0, basketPulse - delta * 3.8);
  }

  function checkFailureConditions(delta) {
    if (score >= 8 && compression <= 0.08) {
      temperature = Math.round(Math.max(18, temperature - delta * 180));
      temperatureDisplay.textContent = `${temperature}°C`;
    }

    if (temperature >= 975) {
      finishGame('lose', 'overheating');
      return true;
    }

    if (score >= 8 && temperature < 45) {
      coolingFailureTimer += delta;
      if (coolingFailureTimer >= 1.5) {
        finishGame('lose', 'cooling');
        return true;
      }
    } else {
      coolingFailureTimer = 0;
    }

    return false;
  }

  function update(delta) {
    const height = canvas.getBoundingClientRect().height;
    const width = canvas.getBoundingClientRect().width;
    const rails = getRailSegments(width, height);

    compression += (targetCompression - compression) * Math.min(1, delta * 4);
    targetCompression *= Math.max(0, 1 - delta * 0.42);
    airflowPhase += delta * (1.8 + level * 0.35);
    const airflow = compression * Math.sin(airflowPhase) * 18;
    updateEffects(delta);

    if (repositionTargetX !== null) {
      basket.x += (repositionTargetX - basket.x) * Math.min(1, delta * 6);
      if (Math.abs(repositionTargetX - basket.x) < 0.5) {
        basket.x = repositionTargetX;
        repositionTargetX = null;
      }
    }

    if (gameState === 'playing') {
      calculateForgeTemperature(delta);
      updateGuide();
      if (!checkFailureConditions(delta)) updateLimePlaster(delta);
    }

    pieces.forEach((piece) => {
      if (score >= 8) return;
      piece.vy += 22 * delta;
      piece.x += piece.vx * delta;
      piece.y += piece.vy * delta;
      piece.vx += airflow * delta;

      rails.forEach((rail) => {
        if (!rail.active || piece.railHit === rail.id) return;

        const collision = getSegmentCollision(piece, rail, 8);
        if (!collision) return;

        const penetration = piece.radius + 4 - collision.distance;
        piece.x += collision.normalX * penetration;
        piece.y += collision.normalY * penetration;

        const velocityDotNormal = piece.vx * collision.normalX + piece.vy * collision.normalY;
        if (velocityDotNormal < 0) {
          piece.vx -= 1.65 * velocityDotNormal * collision.normalX;
          piece.vy -= 1.65 * velocityDotNormal * collision.normalY;
          piece.vx *= 0.82;
          piece.vy *= 0.82;
        }

        piece.railHit = rail.id;
        playCollisionSound();
        emitParticles(collision.closestX, collision.closestY, '#eccb67', 7, 72);
        addImpactRipple(collision.closestX, collision.closestY, '#e66a3c');
        targetCompression = Math.min(1, targetCompression + 0.08);
        airflowPhase += 0.18;
      });

      if (piece.x < piece.radius) {
        piece.x = piece.radius;
        piece.vx = Math.abs(piece.vx) * 0.75;
      } else if (piece.x > width - piece.radius) {
        piece.x = width - piece.radius;
        piece.vx = -Math.abs(piece.vx) * 0.75;
      }

      if (piece.railHit && !rails.some((rail) => rail.id === piece.railHit && getSegmentCollision(piece, rail, 12))) {
        piece.railHit = null;
      }

      if (
        piece.y + piece.radius >= basket.y &&
        piece.y - piece.radius <= basket.y + basket.height &&
        piece.x >= basket.x - piece.radius &&
        piece.x <= basket.x + basket.width + piece.radius
      ) {
        piece.caught = true;
        if (score < 8) {
          score += 1;
          scoreDisplay.textContent = String(score);
          playCatchSound();
          emitParticles(piece.x, piece.y, piece.color, 12, 92);
          addImpactRipple(basket.x + basket.width / 2, basket.y, '#eccb67');
          basketPulse = 1;
          targetCompression = Math.min(1, targetCompression + 0.16);
          airflowPhase += 0.35;
          if (score === 8) {
            compression = 0;
            targetCompression = 0;
          }
        }
      }
    });

    pieces = score >= 8
      ? []
      : pieces.filter((piece) => !piece.caught && piece.y - piece.radius < height + 20);
  }

  function draw() {
    const bounds = canvas.getBoundingClientRect();
    const width = bounds.width;
    const height = bounds.height;
    context.clearRect(0, 0, width, height);

    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#fffdf7');
    sky.addColorStop(1, '#e9dcae');
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    const domeWidth = Math.min(width * 0.74, 430);
    const domeLeft = (width - domeWidth) / 2;
    const domeTop = height * 0.06;

    context.fillStyle = '#c9b98e';
    context.beginPath();
    context.moveTo(domeLeft, height * 0.48);
    context.quadraticCurveTo(width * 0.5, domeTop - 10, domeLeft + domeWidth, height * 0.48);
    context.closePath();
    context.fill();

    context.fillStyle = '#e8d99f';
    context.beginPath();
    context.moveTo(domeLeft + 8, height * 0.46);
    context.quadraticCurveTo(width * 0.5, domeTop, domeLeft + domeWidth - 8, height * 0.46);
    context.closePath();
    context.fill();

    drawLimePlaster(width, height, domeLeft, domeTop, domeWidth);

    context.strokeStyle = '#9a8051';
    context.lineWidth = 2;
    for (let i = -3; i <= 3; i += 1) {
      context.beginPath();
      context.moveTo(width * 0.5 + i * domeWidth * 0.065, domeTop + 20);
      context.quadraticCurveTo(width * 0.5 + i * domeWidth * 0.09, height * 0.27, width * 0.5 + i * domeWidth * 0.14, height * 0.46);
      context.stroke();
    }

    context.fillStyle = '#18322b';
    context.beginPath();
    context.arc(width * 0.5, domeTop + 24, Math.min(18, width * 0.035), 0, Math.PI * 2);
    context.fill();

    const floorTop = height * 0.64;
    context.fillStyle = '#d8c28d';
    context.fillRect(0, floorTop, width, height - floorTop);

    context.strokeStyle = '#aa9670';
    context.lineWidth = 1;
    for (let x = 0; x < width; x += 24) {
      context.beginPath();
      context.moveTo(x, floorTop);
      context.lineTo(x - 30, height);
      context.stroke();
    }

    context.strokeStyle = '#75694f';
    context.lineWidth = 5;
    context.strokeRect(domeLeft - 28, height * 0.29, domeWidth + 56, height * 0.38);

    context.lineWidth = 3;
    for (let y = height * 0.31; y < height * 0.67; y += 30) {
      context.beginPath();
      context.moveTo(domeLeft - 28, y);
      context.lineTo(domeLeft + domeWidth + 28, y);
      context.stroke();
    }
    for (let x = domeLeft - 28; x <= domeLeft + domeWidth + 28; x += 48) {
      context.beginPath();
      context.moveTo(x, height * 0.29);
      context.lineTo(x, height * 0.67);
      context.stroke();
    }

    context.fillStyle = '#18322b';
    const columnWidth = Math.max(12, width * 0.035);
    [domeLeft - 8, domeLeft + domeWidth + 8 - columnWidth].forEach((x) => {
      context.fillRect(x, height * 0.43, columnWidth, height * 0.29);
      context.fillRect(x - 8, height * 0.71, columnWidth + 16, 10);
      context.fillRect(x - 5, height * 0.40, columnWidth + 10, 9);
    });

    pieces.forEach((piece) => {
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.rotation);
      context.fillStyle = piece.color;
      context.fillRect(-piece.radius, -piece.radius, piece.radius * 2, piece.radius * 2);
      context.strokeStyle = '#fffdf7';
      context.lineWidth = 2;
      context.strokeRect(-piece.radius + 3, -piece.radius + 3, piece.radius * 2 - 6, piece.radius * 2 - 6);
      context.restore();
    });

    context.save();
    context.translate(basket.x + basket.width / 2, basket.y + basket.height / 2);
    context.scale(1 + basketPulse * 0.08, 1 - basketPulse * 0.12);
    context.translate(-basket.width / 2, -basket.height / 2);
    context.fillStyle = '#18322b';
    context.beginPath();
    context.roundRect(0, 0, basket.width, basket.height, 8);
    context.fill();
    context.restore();
    context.fillStyle = '#eccb67';
    context.beginPath();
    context.arc(basket.x + 18, basket.y + basket.height + 8, 8, 0, Math.PI * 2);
    context.arc(basket.x + basket.width - 18, basket.y + basket.height + 8, 8, 0, Math.PI * 2);
    context.fill();

    drawEffects();

    drawBellowsNetwork(width, height);
    drawForgeHearths(width, height);

    const railSegments = getRailSegments(width, height);

    railSegments.forEach((rail) => {
      const dx = rail.b.x - rail.a.x;
      const dy = rail.b.y - rail.a.y;
      const length = Math.hypot(dx, dy) || 1;
      const normalX = -dy / length;
      const normalY = dx / length;

      context.save();
      context.lineCap = 'round';
      [-3.5, 3.5].forEach((offset) => {
        context.beginPath();
        context.moveTo(rail.a.x + normalX * offset, rail.a.y + normalY * offset);
        context.lineTo(rail.b.x + normalX * offset, rail.b.y + normalY * offset);
        context.strokeStyle = rail.active ? '#18322b' : '#a89a79';
        context.lineWidth = 3;
        context.stroke();
      });

      for (let distance = 12; distance < length; distance += 18) {
        const ratio = distance / length;
        const sleeperX = rail.a.x + dx * ratio;
        const sleeperY = rail.a.y + dy * ratio;
        context.beginPath();
        context.moveTo(sleeperX - normalX * 7, sleeperY - normalY * 7);
        context.lineTo(sleeperX + normalX * 7, sleeperY + normalY * 7);
        context.strokeStyle = rail.active ? '#75694f' : '#c9b98e';
        context.lineWidth = 3;
        context.stroke();
      }
      context.restore();
    });
  }

  function drawEffects() {
    particles.forEach((particle) => {
      context.save();
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      context.fill();
      context.restore();
    });

    impactRipples.forEach((ripple) => {
      const progress = 1 - ripple.life / 0.42;
      context.save();
      context.globalAlpha = 1 - progress;
      context.strokeStyle = ripple.color;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(ripple.x, ripple.y, 5 + progress * 22, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    });
  }

  function drawLimePlaster(width, height, domeLeft, domeTop, domeWidth) {
    if (score < 8) return;

    const progress = limePlasterDryness / 100;
    const wet = [255, 253, 247];
    const dry = [232, 217, 159];
    const color = wet.map((channel, index) => Math.round(channel + (dry[index] - channel) * progress));

    context.save();
    context.globalAlpha = 0.72 + progress * 0.28;
    context.fillStyle = `rgb(${color.join(',')})`;
    context.beginPath();
    context.moveTo(domeLeft + 8, height * 0.46);
    context.quadraticCurveTo(width * 0.5, domeTop, domeLeft + domeWidth - 8, height * 0.46);
    context.closePath();
    context.fill();

    if (progress > 0.35) {
      context.globalAlpha = (progress - 0.35) * 0.8;
      context.strokeStyle = '#75694f';
      context.lineWidth = 1.2;
      for (let index = 0; index < 5; index += 1) {
        const startX = domeLeft + domeWidth * (0.18 + index * 0.14);
        const startY = domeTop + 34 + (index % 2) * 18;
        context.beginPath();
        context.moveTo(startX, startY);
        context.lineTo(startX + 7, startY + 15);
        context.lineTo(startX - 4, startY + 27);
        context.stroke();
      }
    }

    context.restore();
  }

  function drawBellowsNetwork(width, height, time = performance.now()) {
    const pulse = 0.5 + Math.sin(time * 0.004) * 0.5;
    const nodes = getNodeModels(width, height);

    context.save();

    const guideRailIndex = score < 8
      ? level === 2
        ? Math.min(nodes.length - 2, score)
        : Math.floor(score / 2)
      : -1;

    for (let i = 0; i < nodes.length - 1; i += 1) {
      const mayShareRail = nodesMayShareRail(nodes[i], nodes[i + 1]);
      const sourceActive = nodes[i].state === 'charged' || nodes[i].state === 'overload';
      const targetActive = nodes[i + 1].state === 'charged' || nodes[i + 1].state === 'overload';
      const railActive = mayShareRail && sourceActive && targetActive;

      context.beginPath();
      context.moveTo(nodes[i].x, nodes[i].y);
      context.lineTo(nodes[i + 1].x, nodes[i + 1].y);
      const isGuideRail = i === guideRailIndex && gameState === 'playing';
      context.strokeStyle = isGuideRail ? '#eccb67' : railActive ? '#e66a3c' : '#75694f';
      context.lineWidth = isGuideRail ? 6 : railActive ? 5 : 3;
      context.setLineDash(isGuideRail ? [12, 7] : railActive ? [8, 5] : [10, 8]);
      context.stroke();

      if (isGuideRail) {
        const dx = nodes[i + 1].x - nodes[i].x;
        const dy = nodes[i + 1].y - nodes[i].y;
        const length = Math.hypot(dx, dy) || 1;
        const arrowX = nodes[i].x + dx * 0.5;
        const arrowY = nodes[i].y + dy * 0.5;
        const normalX = -dy / length;
        const normalY = dx / length;
        context.beginPath();
        context.moveTo(arrowX + dx / length * 8, arrowY + dy / length * 8);
        context.lineTo(arrowX - dx / length * 7 + normalX * 7, arrowY - dy / length * 7 + normalY * 7);
        context.lineTo(arrowX - dx / length * 7 - normalX * 7, arrowY - dy / length * 7 - normalY * 7);
        context.closePath();
        context.fillStyle = '#e66a3c';
        context.fill();
      }

      if (railActive) {
        const flowOffset = (time * 0.03) % 13;
        context.save();
        context.setLineDash([3, 10]);
        context.lineDashOffset = -flowOffset;
        context.strokeStyle = '#eccb67';
        context.lineWidth = 2;
        context.stroke();
        context.restore();
      }
    }

    context.setLineDash([]);

    nodes.forEach((node, index) => {
      const radius = node.state === 'overload' ? 13 : node.state === 'charged' ? 11 : 8;
      const palette = {
        dormant: '#c9b98e',
        charging: '#eccb67',
        charged: index === 2 ? '#9ab6a4' : '#e66a3c',
        overload: '#e66a3c'
      };

      context.beginPath();
      context.arc(node.x, node.y, radius, 0, Math.PI * 2);
      context.fillStyle = palette[node.state];
      context.fill();
      context.strokeStyle = node.state === 'overload' ? '#18322b' : '#75694f';
      context.lineWidth = node.state === 'overload' ? 4 : 2;
      context.stroke();

      if (node.state === 'charging') {
        context.beginPath();
        context.arc(node.x, node.y, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * node.charge);
        context.strokeStyle = '#18322b';
        context.lineWidth = 3;
        context.stroke();

        context.beginPath();
        context.arc(node.x, node.y, 17, 0, Math.PI * 2);
        context.setLineDash([3, 4]);
        context.strokeStyle = '#75694f';
        context.stroke();
        context.setLineDash([]);
      }

      if (node.state === 'charged') {
        context.beginPath();
        context.arc(node.x, node.y, 15 + pulse * 3, 0, Math.PI * 2);
        context.strokeStyle = 'rgba(230, 106, 60, 0.42)';
        context.lineWidth = 2;
        context.stroke();
      }

      if (node.state === 'overload') {
        context.beginPath();
        context.arc(node.x, node.y, 18 + pulse * 7, 0, Math.PI * 2);
        context.strokeStyle = 'rgba(230, 106, 60, 0.65)';
        context.lineWidth = 3;
        context.setLineDash([4, 3]);
        context.stroke();
        context.setLineDash([]);
      }

      context.fillStyle = '#18322b';
      context.font = '800 9px Arial';
      context.textAlign = 'center';
      context.fillText(node.label, node.x, node.y - 22);

      context.font = '700 7px Arial';
      context.fillStyle = node.state === 'dormant' ? '#75694f' : '#18322b';
      context.fillText(node.state.toUpperCase(), node.x, node.y + 25);
    });

    context.restore();

    const bellows = [
      { x: width * 0.08, y: height * 0.60, flip: 1 },
      { x: width * 0.92, y: height * 0.60, flip: -1 }
    ];

    bellows.forEach((bellowsNode) => {
      context.save();
      context.translate(bellowsNode.x, bellowsNode.y);
      const bellowsCompression = 1 - compression * 0.42;
      context.scale(bellowsNode.flip * bellowsCompression, 1 + compression * 0.12);
      context.fillStyle = '#18322b';
      context.beginPath();
      context.moveTo(-20, -8);
      context.lineTo(18, -16);
      context.lineTo(26, 16);
      context.lineTo(-20, 8);
      context.closePath();
      context.fill();

      context.strokeStyle = '#eccb67';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(-12, -8);
      context.lineTo(-2, 8);
      context.lineTo(10, -9);
      context.stroke();

      context.restore();

      context.strokeStyle = '#75694f';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(bellowsNode.x + bellowsNode.flip * 24, bellowsNode.y);
      context.lineTo(bellowsNode.flip > 0 ? width * 0.16 : width * 0.84, height * 0.52);
      context.stroke();
    });
  }

  function drawForgeHearths(width, height, time = performance.now()) {
    const hearths = [
      { x: width * 0.20, y: height * 0.76, threshold: 2, label: 'H1' },
      { x: width * 0.50, y: height * 0.72, threshold: 4, label: 'H2' },
      { x: width * 0.80, y: height * 0.76, threshold: 6, label: 'H3' }
    ];

    context.save();
    context.strokeStyle = '#75694f';
    context.lineWidth = 4;

    for (let i = 0; i < hearths.length - 1; i += 1) {
      const a = hearths[i];
      const b = hearths[i + 1];
      context.beginPath();
      context.moveTo(a.x, a.y - 22);
      context.quadraticCurveTo((a.x + b.x) / 2, height * 0.64, b.x, b.y - 22);
      context.strokeStyle = score >= b.threshold ? '#e66a3c' : '#a89a79';
      context.setLineDash(score >= b.threshold ? [7, 5] : [10, 8]);
      context.stroke();
    }

    context.setLineDash([]);

    hearths.forEach((hearth, index) => {
      const active = score >= hearth.threshold;
      const heatLevel = Math.min(1, hearthTemperatures[index] / 980);
      const flare = active
        ? 0.75 + Math.sin(time * 0.008 + index * 1.7) * 0.18 + compression * 0.28 + heatLevel * 0.22
        : 0.75;
      const hearthWidth = Math.max(42, width * 0.105);

      context.fillStyle = '#c9b98e';
      context.beginPath();
      context.moveTo(hearth.x - hearthWidth * 0.58, hearth.y + 12);
      context.lineTo(hearth.x - hearthWidth * 0.44, hearth.y - 20);
      context.lineTo(hearth.x + hearthWidth * 0.44, hearth.y - 20);
      context.lineTo(hearth.x + hearthWidth * 0.58, hearth.y + 12);
      context.closePath();
      context.fill();

      context.fillStyle = '#18322b';
      context.fillRect(hearth.x - hearthWidth * 0.46, hearth.y - 4, hearthWidth * 0.92, 14);

      context.strokeStyle = '#75694f';
      context.lineWidth = 2;
      for (let x = hearth.x - hearthWidth * 0.40; x < hearth.x + hearthWidth * 0.40; x += 14) {
        context.beginPath();
        context.moveTo(x, hearth.y - 20);
        context.lineTo(x, hearth.y - 6);
        context.stroke();
      }

      if (active) {
        context.fillStyle = '#e66a3c';
        context.beginPath();
        context.moveTo(hearth.x - 16 * flare, hearth.y - 5);
        context.quadraticCurveTo(hearth.x - 8, hearth.y - 48 * flare, hearth.x, hearth.y - 20);
        context.quadraticCurveTo(hearth.x + 10, hearth.y - 55 * flare, hearth.x + 18 * flare, hearth.y - 5);
        context.closePath();
        context.fill();

        context.fillStyle = '#eccb67';
        context.beginPath();
        context.moveTo(hearth.x - 7, hearth.y - 5);
        context.quadraticCurveTo(hearth.x, hearth.y - 30 * flare, hearth.x + 8, hearth.y - 5);
        context.closePath();
        context.fill();
      } else {
        context.fillStyle = '#75694f';
        context.beginPath();
        context.arc(hearth.x - 7, hearth.y - 3, 4, 0, Math.PI * 2);
        context.arc(hearth.x + 7, hearth.y - 3, 4, 0, Math.PI * 2);
        context.fill();
      }

      context.fillStyle = '#18322b';
      context.font = '800 8px Arial';
      context.textAlign = 'center';
      context.fillText(hearth.label, hearth.x, hearth.y + 30);

      const ductX = index === 0 ? width * 0.08 : index === 2 ? width * 0.92 : width * 0.50;
      const ductY = index === 1 ? height * 0.60 : height * 0.60;
      context.strokeStyle = active ? '#e66a3c' : '#75694f';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(hearth.x, hearth.y - 20);
      context.quadraticCurveTo(ductX, ductY, ductX, height * 0.52);
      context.stroke();
    });

    context.restore();
  }

  function getRailSegments(width, height) {
    const nodes = getNodeModels(width, height);

    return nodes.slice(0, -1).map((node, index) => ({
      id: `rail-${index}`,
      a: node,
      b: nodes[index + 1],
      active: nodesMayShareRail(node, nodes[index + 1])
        && node.state !== 'dormant'
        && nodes[index + 1].state !== 'dormant'
    }));
  }

  function getNodeModels(width, height) {
    const beginnerNodes = [
      { x: width * 0.16, y: height * 0.52, label: 'B1', threshold: 0 },
      { x: width * 0.34, y: height * 0.38, label: 'B2', threshold: 2 },
      { x: width * 0.50, y: height * 0.30, label: 'N1', threshold: 4 },
      { x: width * 0.66, y: height * 0.38, label: 'B3', threshold: 6 },
      { x: width * 0.84, y: height * 0.52, label: 'B4', threshold: 8 }
    ];
    const advancedNodes = [
      { x: width * 0.12, y: height * 0.52, label: 'B1', threshold: 0 },
      { x: width * 0.24, y: height * 0.36, label: 'B2', threshold: 1 },
      { x: width * 0.36, y: height * 0.52, label: 'N1', threshold: 2 },
      { x: width * 0.48, y: height * 0.36, label: 'B3', threshold: 3 },
      { x: width * 0.60, y: height * 0.52, label: 'N2', threshold: 4 },
      { x: width * 0.72, y: height * 0.36, label: 'B4', threshold: 5 },
      { x: width * 0.84, y: height * 0.52, label: 'N3', threshold: 6 },
      { x: width * 0.92, y: height * 0.36, label: 'B5', threshold: 7 }
    ];

    return (level === 2 ? advancedNodes : beginnerNodes).map((node) => {
      const chargeSpan = level === 2 ? 1 : 2;
      const previousThreshold = Math.max(0, node.threshold - chargeSpan);
      const charge = node.threshold === 0
        ? 1
        : Math.max(0, Math.min(1, (score - previousThreshold) / chargeSpan));

      let state = 'dormant';
      if (gameState === 'menu' || gameState === 'lose') {
        state = 'dormant';
      } else if (charge >= 1) {
        state = temperature >= 720 && level >= 4 ? 'overload' : 'charged';
      } else if (charge > 0) {
        state = 'charging';
      }

      return { ...node, charge, state };
    });
  }

  function nodesMayShareRail(source, target) {
    return source.state !== target.state;
  }

  function getSegmentCollision(piece, segment, railWidth) {
    const ax = segment.a.x;
    const ay = segment.a.y;
    const bx = segment.b.x;
    const by = segment.b.y;
    const abX = bx - ax;
    const abY = by - ay;
    const lengthSquared = abX * abX + abY * abY;

    if (lengthSquared === 0) return null;

    const t = Math.max(0, Math.min(1, ((piece.x - ax) * abX + (piece.y - ay) * abY) / lengthSquared));
    const closestX = ax + t * abX;
    const closestY = ay + t * abY;
    const dx = piece.x - closestX;
    const dy = piece.y - closestY;
    const distance = Math.hypot(dx, dy);

    if (distance >= piece.radius + railWidth * 0.5) return null;

    const normalX = distance > 0 ? dx / distance : -abY / Math.sqrt(lengthSquared);
    const normalY = distance > 0 ? dy / distance : abX / Math.sqrt(lengthSquared);
    return { closestX, closestY, normalX, normalY, distance, t };
  }

  function loop(time) {
    if (gameState !== 'playing') {
      draw();
      return;
    }

    const delta = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    if (score < 8 && (!loop.spawnedAt || time - loop.spawnedAt > 700)) {
      addPiece();
      loop.spawnedAt = time;
    }

    update(delta);
    draw();

    if (gameState === 'playing') {
      animationFrame = requestAnimationFrame(loop);
    }
  }

  function moveBasket(clientX) {
    repositionTargetX = null;
    const bounds = canvas.getBoundingClientRect();
    basket.x = clientX - bounds.left - basket.width / 2;
    basket.x = Math.max(0, Math.min(bounds.width - basket.width, basket.x));
  }

  function moveBasketBy(distance) {
    if (gameState !== 'playing') return;
    repositionTargetX = null;
    const width = canvas.getBoundingClientRect().width;
    basket.x = Math.max(0, Math.min(width - basket.width, basket.x + distance));
    playUiSound();
  }

  function repositionBasket() {
    if (gameState !== 'playing' || level !== 2) return;
    const bounds = canvas.getBoundingClientRect();
    const nodes = getNodeModels(bounds.width, bounds.height);
    const targetNode = nodes[Math.min(nodes.length - 1, score + 1)];
    repositionTargetX = Math.max(0, Math.min(bounds.width - basket.width, targetNode.x - basket.width / 2));
    playUiSound();
  }

  canvas.addEventListener('pointermove', (event) => {
    if (gameState === 'playing') moveBasket(event.clientX);
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (gameState !== 'playing') return;
    if (event.button === 2) {
      applyBellowsPressure();
      return;
    }
    if (event.button !== 0) return;
    moveBasket(event.clientX);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  });
  canvas.addEventListener('dblclick', () => {
    applyBellowsPressure();
  });
  canvas.addEventListener('wheel', (event) => {
    if (gameState !== 'playing' || event.deltaY >= 0) return;
    event.preventDefault();
    applyBellowsPressure();
  }, { passive: false });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  window.addEventListener('keydown', (event) => {
    const isButton = event.target instanceof HTMLElement && event.target.closest('button');

    if (gameState !== 'playing') {
      if (!isButton && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        beginGame(gameState === 'levelComplete' ? 2 : 1);
      }
      return;
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveBasketBy(-24);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      moveBasketBy(24);
    }
    if (event.key.toLowerCase() === 'r') {
      event.preventDefault();
      repositionBasket();
    }
    if (event.key === ' ' && !isButton) {
      event.preventDefault();
      applyBellowsPressure();
    }
  });

  guideToggle.addEventListener('click', () => {
    const isOpen = guidePanel.hidden;
    guidePanel.hidden = !isOpen;
    guideToggle.setAttribute('aria-expanded', String(isOpen));
    playUiSound();
  });

  guidePrevious.addEventListener('click', () => {
    guideStep = Math.max(0, guideStep - 1);
    updateInstructionStep();
    playUiSound();
  });

  guideNext.addEventListener('click', () => {
    guideStep = Math.min(guideSteps.length - 1, guideStep + 1);
    updateInstructionStep();
    playUiSound();
  });

  moveLeftButton.addEventListener('click', () => moveBasketBy(-24));
  moveRightButton.addEventListener('click', () => moveBasketBy(24));
  bellowsButton.addEventListener('click', applyBellowsPressure);
  repositionButton.addEventListener('click', repositionBasket);

  soundButton.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundButton.textContent = soundEnabled ? 'Sound On' : 'Sound Off';
    soundButton.setAttribute('aria-pressed', String(soundEnabled));
    if (soundEnabled) playUiSound();
  });

  gameButton.addEventListener('click', () => {
    if (gameState === 'menu' || gameState === 'win' || gameState === 'lose' || gameState === 'levelComplete') {
      beginGame(gameState === 'levelComplete' ? 2 : 1);
    }
  });

  window.addEventListener('resize', () => {
    resizeCanvas();
  });

  resizeCanvas();
  setState('menu');
  draw();
  loop(0);
}