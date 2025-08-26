(() => {
  const board = document.getElementById('board');
  const ctx = board.getContext('2d');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayDesc = document.getElementById('overlayDesc');
  const startBtn = document.getElementById('startBtn');
  let restartBtn = document.getElementById('restartBtn');
  const scoreEl = document.getElementById('score');
  const highScoreEl = document.getElementById('highScore');
  const speedRange = document.getElementById('speedRange');
  const speedLabel = document.getElementById('speedLabel');
  const pauseBtn = document.getElementById('pauseBtn');
  const touchControls = document.getElementById('touchControls');
  const canvasStartBtn = document.getElementById('canvasStartBtn');

  const GRID_SIZE = 24; // logical grid cells per axis
  const CELL = Math.floor(board.width / GRID_SIZE);
  const BOARD_PX = CELL * GRID_SIZE; // ensure integral pixels
  board.width = BOARD_PX;
  board.height = BOARD_PX;

  /** Game state */
  let snake; // array of {x,y}
  let direction; // {x,y}
  let pendingDirection; // to buffer instant turns per tick
  let food; // {x,y}
  let score;
  let highScore = Number(localStorage.getItem('snake_high_score') || 0);
  // Map slider: 越往右越快 (更小的 tickMs)
  const SPEED_MIN = speedRange ? Number(speedRange.min || 50) : 50; // fastest
  const SPEED_MAX = speedRange ? Number(speedRange.max || 200) : 200; // slowest
  const toTick = (sliderValue) => (SPEED_MIN + SPEED_MAX - Number(sliderValue));
  let tickMs = speedRange ? toTick(speedRange.value) : 110;
  let timer = null;
  let isPaused = false;
  let isRunning = false;

  highScoreEl.textContent = String(highScore);

  function resetGame() {
    const startX = Math.floor(GRID_SIZE / 2);
    const startY = Math.floor(GRID_SIZE / 2);
    snake = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY },
    ];
    direction = { x: 1, y: 0 };
    pendingDirection = { x: 1, y: 0 };
    score = 0;
    scoreEl.textContent = '0';
    spawnFood();
  }

  function spawnFood() {
    while (true) {
      const x = Math.floor(Math.random() * GRID_SIZE);
      const y = Math.floor(Math.random() * GRID_SIZE);
      const occupied = snake.some(p => p.x === x && p.y === y);
      if (!occupied) {
        food = { x, y };
        return;
      }
    }
  }

  function drawGrid() {
    ctx.clearRect(0, 0, board.width, board.height);
    ctx.fillStyle = '#0e1627';
    ctx.fillRect(0, 0, board.width, board.height);
    // subtle grid
    ctx.strokeStyle = '#1b2741';
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.55;
    for (let i = 1; i < GRID_SIZE; i++) {
      const p = i * CELL + 0.5;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, BOARD_PX); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(BOARD_PX, p); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawSnake() {
    // gradient for head
    const head = snake[0];
    const headX = head.x * CELL;
    const headY = head.y * CELL;
    const grad = ctx.createLinearGradient(headX, headY, headX + CELL, headY + CELL);
    grad.addColorStop(0, '#56f39a');
    grad.addColorStop(1, '#3aaef9');
    ctx.fillStyle = grad;
    roundRect(headX + 2, headY + 2, CELL - 4, CELL - 4, 6, true, false);

    // body
    ctx.fillStyle = '#3aaef9';
    for (let i = 1; i < snake.length; i++) {
      const s = snake[i];
      roundRect(s.x * CELL + 3, s.y * CELL + 3, CELL - 6, CELL - 6, 5, true, false);
    }
  }

  function drawFood() {
    const px = food.x * CELL;
    const py = food.y * CELL;
    ctx.fillStyle = '#ff6b6b';
    roundRect(px + 4, py + 4, CELL - 8, CELL - 8, 6, true, false);
  }

  function roundRect(x, y, w, h, r, fill, stroke) {
    if (w < 2 * r) r = w / 2;
    if (h < 2 * r) r = h / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function tick() {
    if (isPaused) return;
    direction = validateTurn(direction, pendingDirection);

    const next = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };

    // wall collision
    if (next.x < 0 || next.y < 0 || next.x >= GRID_SIZE || next.y >= GRID_SIZE) {
      return gameOver();
    }
    // self collision
    for (let i = 0; i < snake.length; i++) {
      if (snake[i].x === next.x && snake[i].y === next.y) {
        return gameOver();
      }
    }

    // move
    snake.unshift(next);
    if (next.x === food.x && next.y === food.y) {
      score += 1;
      scoreEl.textContent = String(score);
      if (score > highScore) {
        highScore = score;
        localStorage.setItem('snake_high_score', String(highScore));
        highScoreEl.textContent = String(highScore);
      }
      spawnFood();
    } else {
      snake.pop();
    }

    // draw
    drawGrid();
    drawFood();
    drawSnake();
  }

  function validateTurn(current, next) {
    // prevent reversing directly
    if (current.x + next.x === 0 && current.y + next.y === 0) return current;
    return next;
  }

  function startLoop() {
    if (timer) clearInterval(timer);
    timer = setInterval(tick, tickMs);
    isRunning = true;
    isPaused = false;
    pauseBtn.textContent = '暂停';
    pauseBtn.disabled = false;
  }

  function stopLoop() {
    if (timer) clearInterval(timer);
    timer = null;
    isRunning = false;
  }

  function gameOver() {
    stopLoop();
    isPaused = false;
    overlay.hidden = false;
    overlayTitle.textContent = '游戏结束';
    overlayDesc.textContent = `本局分数：${score}`;
    if (startBtn) startBtn.hidden = true;
    // Ensure restart button exists and is visible
    if (!restartBtn) {
      const controls = overlay.querySelector('.controls');
      const btn = document.createElement('button');
      btn.id = 'restartBtn';
      btn.textContent = '重新开始';
      controls.appendChild(btn);
      btn.addEventListener('click', startGame);
      restartBtn = btn;
    }
    restartBtn.hidden = false;
    // place focus for accessibility
    setTimeout(() => restartBtn && restartBtn.focus && restartBtn.focus(), 0);
  }

  function startGame() {
    resetGame();
    overlay.hidden = true;
    if (startBtn) startBtn.hidden = true;
    restartBtn.hidden = true;
    if (canvasStartBtn) canvasStartBtn.hidden = true;
    drawGrid();
    drawFood();
    drawSnake();
    startLoop();
  }

  function pauseResume() {
    if (!isRunning) return;
    isPaused = !isPaused;
    pauseBtn.textContent = isPaused ? '继续' : '暂停';
  }

  // Input
  const KeyToDir = {
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    w: { x: 0, y: -1 },
    s: { x: 0, y: 1 },
    a: { x: -1, y: 0 },
    d: { x: 1, y: 0 },
    W: { x: 0, y: -1 },
    S: { x: 0, y: 1 },
    A: { x: -1, y: 0 },
    D: { x: 1, y: 0 },
  };
  window.addEventListener('keydown', (e) => {
    if (KeyToDir[e.key]) {
      pendingDirection = KeyToDir[e.key];
      e.preventDefault();
    } else if (e.key === ' ') {
      pauseResume();
    } else if (!isRunning && (e.key === 'Enter' || e.key === ' ')) {
      startGame();
    }
  }, { passive: false });

  // Touch: on-screen buttons
  touchControls.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-dir]');
    if (!btn) return;
    const dir = btn.getAttribute('data-dir');
    const map = { up: {x:0,y:-1}, down: {x:0,y:1}, left: {x:-1,y:0}, right: {x:1,y:0} };
    pendingDirection = map[dir];
  });

  // Touch: swipe
  let touchStartX = 0, touchStartY = 0, touchStartTime = 0;
  const THRESHOLD = 24; // px
  board.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    touchStartX = t.clientX; touchStartY = t.clientY; touchStartTime = Date.now();
  }, { passive: true });
  board.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;
    if (Math.abs(dx) < THRESHOLD && Math.abs(dy) < THRESHOLD) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      pendingDirection = { x: dx > 0 ? 1 : -1, y: 0 };
    } else {
      pendingDirection = { x: 0, y: dy > 0 ? 1 : -1 };
    }
  }, { passive: true });

  // UI bindings
  if (startBtn) startBtn.addEventListener('click', startGame);
  if (canvasStartBtn) canvasStartBtn.addEventListener('click', startGame);
  restartBtn.addEventListener('click', startGame);
  pauseBtn.addEventListener('click', pauseResume);
  if (speedRange) {
    const updateLabelFromTick = (n) => {
      let text = '中';
      if (n >= (SPEED_MIN + SPEED_MAX) / 2 + 30) text = '慢';
      else if (n <= (SPEED_MIN + SPEED_MAX) / 2 - 30) text = '快';
      speedLabel.textContent = `${text} (${Math.round(n)}ms，右侧更快)`;
    };
    updateLabelFromTick(tickMs);
    speedRange.addEventListener('input', () => {
      tickMs = toTick(speedRange.value);
      updateLabelFromTick(tickMs);
      if (isRunning) startLoop();
    });
  }

  // initial paint (no start overlay, wait for toolbar Start)
  resetGame();
  drawGrid();
  drawFood();
  drawSnake();
  overlay.hidden = true;
  if (canvasStartBtn) canvasStartBtn.hidden = false;
})();


