// ═══════════════════════════════════════════════
// PARTICLES — Canvas star/sparkle background
// ═══════════════════════════════════════════════

export class ParticleSystem {
  constructor() {
    this.canvas = document.getElementById('particlesCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.animationId = null;

    this.isPaused = false;

    this._resize();
    window.addEventListener('resize', () => this._resize());
    this._createParticles();
    this._animate();
  }

  pause() {
    this.isPaused = true;
  }

  resume() {
    if (this.isPaused) {
      this.isPaused = false;
      this._animate();
    }
  }

  _resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  _createParticles() {
    const count = 60;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * this.canvas.width,
        y: Math.random() * this.canvas.height,
        size: Math.random() * 2.5 + 0.5,
        speedX: (Math.random() - 0.5) * 0.3,
        speedY: (Math.random() - 0.5) * 0.2,
        opacity: Math.random() * 0.6 + 0.1,
        twinkleSpeed: Math.random() * 0.02 + 0.005,
        twinkleOffset: Math.random() * Math.PI * 2,
        // Color: gold or purple
        color: Math.random() > 0.5
          ? `rgba(212, 168, 83, VAR_OPACITY)`
          : `rgba(139, 92, 246, VAR_OPACITY)`,
      });
    }
  }

  _animate() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const time = Date.now() * 0.001;

    for (const p of this.particles) {
      // Move
      p.x += p.speedX;
      p.y += p.speedY;

      // Wrap around
      if (p.x < 0) p.x = this.canvas.width;
      if (p.x > this.canvas.width) p.x = 0;
      if (p.y < 0) p.y = this.canvas.height;
      if (p.y > this.canvas.height) p.y = 0;

      // Twinkle
      const twinkle = Math.sin(time * p.twinkleSpeed * 10 + p.twinkleOffset);
      const opacity = p.opacity * (0.5 + twinkle * 0.5);

      // Draw star
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      this.ctx.fillStyle = p.color.replace('VAR_OPACITY', opacity.toFixed(2));
      this.ctx.fill();

      // Draw glow
      if (p.size > 1.5) {
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2);
        this.ctx.fillStyle = p.color.replace('VAR_OPACITY', (opacity * 0.15).toFixed(3));
        this.ctx.fill();
      }
    }

    this.animationId = requestAnimationFrame(() => {
      if (!this.isPaused) {
        this._animate();
      }
    });
  }

  destroy() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
  }
}
