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
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let animationFrame;

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    drawCanvas(performance.now());
  }

  function drawCanvas(time = 0) {
    const width = canvas.getBoundingClientRect().width;
    const height = canvas.getBoundingClientRect().height;
    const motion = reducedMotion.matches ? 0 : Math.sin(time * 0.0006);

    context.clearRect(0, 0, width, height);

    context.save();
    context.translate(width * 0.08, height * 0.14);
    context.rotate(-0.08);
    context.fillStyle = '#eccb67';
    context.beginPath();
    context.ellipse(width * 0.24, height * 0.55, width * 0.17, height * 0.29, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();

    context.save();
    context.translate(width * 0.58 + motion * 5, height * 0.20);
    context.rotate(0.09);
    context.fillStyle = '#e66a3c';
    context.beginPath();
    context.moveTo(width * 0.03, 0);
    context.bezierCurveTo(width * 0.34, 0, width * 0.33, height * 0.62, width * 0.18, height * 0.75);
    context.bezierCurveTo(width * 0.03, height * 0.88, -width * 0.10, height * 0.66, -width * 0.07, height * 0.30);
    context.bezierCurveTo(-width * 0.05, height * 0.10, -width * 0.01, height * 0.02, width * 0.03, 0);
    context.fill();
    context.restore();

    context.fillStyle = '#9ab6a4';
    context.beginPath();
    context.arc(width * 0.77 - motion * 4, height * 0.15, Math.min(width, height) * 0.15, 0, Math.PI * 2);
    context.fill();

    if (!reducedMotion.matches) {
      cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(drawCanvas);
    }
  }

  resizeCanvas();

  if ('ResizeObserver' in window) {
    new ResizeObserver(resizeCanvas).observe(canvas);
  } else {
    window.addEventListener('resize', resizeCanvas);
  }

  reducedMotion.addEventListener?.('change', resizeCanvas);
}
