const menuToggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');

menuToggle?.addEventListener('click', () => {
  const isOpen = navLinks.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(isOpen));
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

  const colors = ['#e66a3c', '#eccb67', '#9ab6a4'];
  let gameState = 'menu';
  let score = 0;
  let timeLeft = 30;
  let pieces = [];
  let lastTime = 0;
  let timerId;
  let animationFrame;
  let basket = { x: 0, y: 0, width: 92, height: 18 };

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

  function setState(nextState) {
    gameState = nextState;

    if (nextState === 'menu') {
      statePanel.hidden = false;
      gameKicker.textContent = 'Fresco Catch';
      gameTitle.textContent = 'Ready?';
      gameMessage.textContent = 'Move the basket and collect eight falling color pieces.';
      gameButton.textContent = 'Start game';
    } else if (nextState === 'playing') {
      statePanel.hidden = true;
    } else if (nextState === 'win') {
      showResult('You won!', 'All eight pieces collected.', 'Play again');
    } else if (nextState === 'lose') {
      showResult('Time is up', `You collected ${score} of 8 pieces.`, 'Try again');
    }

    canvas.setAttribute('aria-label', `Game state: ${nextState}`);
  }

  function showResult(kicker, message, buttonText) {
    statePanel.hidden = false;
    gameKicker.textContent = kicker;
    gameTitle.textContent = kicker === 'You won!' ? 'Beautiful!' : 'Almost!';
    gameMessage.textContent = message;
    gameButton.textContent = buttonText;
  }

  function startGame() {
    score = 0;
    timeLeft = 30;
    pieces = [];
    scoreDisplay.textContent = '0';
    timeDisplay.textContent = '30';
    setState('playing');

    clearInterval(timerId);
    timerId = window.setInterval(() => {
      timeLeft -= 1;
      timeDisplay.textContent = String(timeLeft);
      if (timeLeft <= 0) finishGame('lose');
    }, 1000);

    lastTime = performance.now();
  }

  function finishGame(nextState) {
    if (gameState !== 'playing') return;
    clearInterval(timerId);
    cancelAnimationFrame(animationFrame);
    setState(nextState);
  }

  function addPiece() {
    const width = canvas.getBoundingClientRect().width;
    pieces.push({
      x: 20 + Math.random() * Math.max(1, width - 50),
      y: -24,
      radius: 10 + Math.random() * 7,
      speed: 95 + Math.random() * 80,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }

  function update(delta) {
    const height = canvas.getBoundingClientRect().height;

    pieces.forEach((piece) => {
      piece.y += piece.speed * delta;

      if (
        piece.y + piece.radius >= basket.y &&
        piece.y - piece.radius <= basket.y + basket.height &&
        piece.x >= basket.x - piece.radius &&
        piece.x <= basket.x + basket.width + piece.radius
      ) {
        piece.caught = true;
        score += 1;
        scoreDisplay.textContent = String(score);
        if (score >= 8) finishGame('win');
      }
    });

    pieces = pieces.filter((piece) => !piece.caught && piece.y - piece.radius < height + 20);
  }

  function draw() {
    const bounds = canvas.getBoundingClientRect();
    context.clearRect(0, 0, bounds.width, bounds.height);

    context.fillStyle = '#f6f3ea';
    context.fillRect(0, 0, bounds.width, bounds.height);

    pieces.forEach((piece) => {
      context.fillStyle = piece.color;
      context.beginPath();
      context.arc(piece.x, piece.y, piece.radius, 0, Math.PI * 2);
      context.fill();
    });

    context.fillStyle = '#18322b';
    context.beginPath();
    context.roundRect(basket.x, basket.y, basket.width, basket.height, 9);
    context.fill();
  }

  function loop(time) {
    if (gameState !== 'playing') {
      draw();
      return;
    }

    const delta = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    if (!loop.spawnedAt || time - loop.spawnedAt > 700) {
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
    const bounds = canvas.getBoundingClientRect();
    basket.x = clientX - bounds.left - basket.width / 2;
    basket.x = Math.max(0, Math.min(bounds.width - basket.width, basket.x));
  }

  canvas.addEventListener('pointermove', (event) => moveBasket(event.clientX));
  canvas.addEventListener('pointerdown', (event) => moveBasket(event.clientX));

  window.addEventListener('keydown', (event) => {
    if (gameState !== 'playing') {
      if (event.key === 'Enter' || event.key === ' ') startGame();
      return;
    }

    const width = canvas.getBoundingClientRect().width;
    if (event.key === 'ArrowLeft') basket.x = Math.max(0, basket.x - 24);
    if (event.key === 'ArrowRight') basket.x = Math.min(width - basket.width, basket.x + 24);
  });

  gameButton.addEventListener('click', () => {
    if (gameState === 'menu' || gameState === 'win' || gameState === 'lose') {
      startGame();
      cancelAnimationFrame(animationFrame);
      loop.spawnedAt = 0;
      animationFrame = requestAnimationFrame(loop);
    }
  });

  if ('ResizeObserver' in window) {
    new ResizeObserver(resizeCanvas).observe(canvas);
  } else {
    window.addEventListener('resize', resizeCanvas);
  }

  resizeCanvas();
  setState('menu');
}
