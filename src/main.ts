import Phaser from "phaser";

const COLS = 10;
const ROWS = 20;
const CELL = 28;
const PADDING = 16;

// Right-side panel only (Next + Hold)
const PANEL_W = 200;

const BOARD_W = COLS * CELL;
const BOARD_H = ROWS * CELL;

const WIDTH = PADDING * 2 + BOARD_W + PANEL_W;
const HEIGHT = PADDING * 2 + BOARD_H;

type Cell = number | null;

type TetrominoType = "I" | "O" | "T" | "S" | "Z" | "J" | "L";

type Piece = {
  type: TetrominoType;
  shape: number[][];
  x: number;
  y: number;
  color: number;
};

type Difficulty = "Easy" | "Normal" | "Hard";

type GameOptions = {
  difficulty: Difficulty;
  ghost: boolean;
};

const DEFAULT_OPTIONS: GameOptions = {
  difficulty: "Easy",
  ghost: true,
};

const TYPES: TetrominoType[] = ["I", "O", "T", "S", "Z", "J", "L"];

const TETROMINOES: Record<TetrominoType, { shape: number[][]; color: number }> =
  {
    I: {
      color: 0x00d1ff,
      shape: [
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
    },
    O: {
      color: 0xffd500,
      shape: [
        [1, 1],
        [1, 1],
      ],
    },
    T: {
      color: 0xb45cff,
      shape: [
        [0, 1, 0],
        [1, 1, 1],
        [0, 0, 0],
      ],
    },
    S: {
      color: 0x00e676,
      shape: [
        [0, 1, 1],
        [1, 1, 0],
        [0, 0, 0],
      ],
    },
    Z: {
      color: 0xff5252,
      shape: [
        [1, 1, 0],
        [0, 1, 1],
        [0, 0, 0],
      ],
    },
    J: {
      color: 0x3d5afe,
      shape: [
        [1, 0, 0],
        [1, 1, 1],
        [0, 0, 0],
      ],
    },
    L: {
      color: 0xff9100,
      shape: [
        [0, 0, 1],
        [1, 1, 1],
        [0, 0, 0],
      ],
    },
  };

function cloneMatrix(m: number[][]) {
  return m.map((row) => [...row]);
}

function trimMatrix(m: number[][]) {
  let top = 0;
  let bottom = m.length - 1;
  let left = 0;
  let right = m[0].length - 1;

  const rowHas = (y: number) => m[y].some((v) => v === 1);
  const colHas = (x: number) => m.some((row) => row[x] === 1);

  while (top <= bottom && !rowHas(top)) top++;
  while (bottom >= top && !rowHas(bottom)) bottom--;
  while (left <= right && !colHas(left)) left++;
  while (right >= left && !colHas(right)) right--;

  const out: number[][] = [];
  for (let y = top; y <= bottom; y++) out.push(m[y].slice(left, right + 1));
  return out.length ? out : [[0]];
}

function rotateCW(matrix: number[][]) {
  const h = matrix.length;
  const w = matrix[0].length;
  const size = Math.max(h, w);

  const sq = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => (matrix[y]?.[x] ?? 0))
  );

  const rotated = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 0)
  );

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      rotated[x][size - 1 - y] = sq[y][x];
    }
  }

  return trimMatrix(rotated);
}

function shuffle<T>(arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function difficultyTuning(difficulty: Difficulty) {
  if (difficulty === "Easy") {
    return {
      baseDropDelay: 900,
      lockDelayMs: 900,
      dasInitialMs: 170,
      dasRepeatMs: 70,
    };
  }
  if (difficulty === "Normal") {
    return {
      baseDropDelay: 700,
      lockDelayMs: 500,
      dasInitialMs: 160,
      dasRepeatMs: 45,
    };
  }
  return {
    baseDropDelay: 520,
    lockDelayMs: 320,
    dasInitialMs: 140,
    dasRepeatMs: 35,
  };
}

/* ---------------------------
   BOOT SCENE
---------------------------- */
class BootScene extends Phaser.Scene {
  constructor() {
    super("boot");
  }

  create() {
    this.registry.set("options", { ...DEFAULT_OPTIONS } as GameOptions);
    this.scene.start("menu");
  }
}

/* ---------------------------
   MENU SCENE
---------------------------- */
class MenuScene extends Phaser.Scene {
  private selected = 0;
  private options!: GameOptions;

  private items: Phaser.GameObjects.Text[] = [];
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyEnter!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;

  constructor() {
    super("menu");
  }

  create() {
    this.options = this.registry.get("options") as GameOptions;

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyEnter = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.ENTER
    );
    this.keySpace = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.SPACE
    );

    this.add
      .text(WIDTH / 2, 80, "TETRIS", {
        fontSize: "48px",
        color: "#ffffff",
      })
      .setOrigin(0.5);

    this.items = [
      this.add
        .text(WIDTH / 2, 180, "", { fontSize: "22px", color: "#ffffff" })
        .setOrigin(0.5),
      this.add
        .text(WIDTH / 2, 220, "", { fontSize: "22px", color: "#ffffff" })
        .setOrigin(0.5),
      this.add
        .text(WIDTH / 2, 260, "", { fontSize: "22px", color: "#ffffff" })
        .setOrigin(0.5),
      this.add
        .text(WIDTH / 2, 320, "", { fontSize: "22px", color: "#ffffff" })
        .setOrigin(0.5),
    ];

    this.add
      .text(WIDTH / 2, HEIGHT - 90, "↑/↓ select   SPACE change   ENTER start", {
        fontSize: "16px",
        color: "#bfbfbf",
      })
      .setOrigin(0.5);

    this.renderMenu();
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.cursors.up!)) {
      this.selected = (this.selected + this.items.length - 1) % this.items.length;
      this.renderMenu();
    }
    if (Phaser.Input.Keyboard.JustDown(this.cursors.down!)) {
      this.selected = (this.selected + 1) % this.items.length;
      this.renderMenu();
    }

    if (Phaser.Input.Keyboard.JustDown(this.keySpace)) {
      if (this.selected === 0) this.options.difficulty = "Easy";
      if (this.selected === 1) this.options.difficulty = "Normal";
      if (this.selected === 2) this.options.difficulty = "Hard";
      if (this.selected === 3) this.options.ghost = !this.options.ghost;

      this.registry.set("options", { ...this.options } as GameOptions);
      this.renderMenu();
    }

    if (Phaser.Input.Keyboard.JustDown(this.keyEnter)) {
      this.scene.start("game");
    }
  }

  private renderMenu() {
    const diff = this.options.difficulty;
    this.items[0].setText(
      `${this.selected === 0 ? "▶ " : "  "}Difficulty: Easy${
        diff === "Easy" ? " ✓" : ""
      }`
    );
    this.items[1].setText(
      `${this.selected === 1 ? "▶ " : "  "}Difficulty: Normal${
        diff === "Normal" ? " ✓" : ""
      }`
    );
    this.items[2].setText(
      `${this.selected === 2 ? "▶ " : "  "}Difficulty: Hard${
        diff === "Hard" ? " ✓" : ""
      }`
    );
    this.items[3].setText(
      `${this.selected === 3 ? "▶ " : "  "}Ghost Piece: ${
        this.options.ghost ? "ON" : "OFF"
      }`
    );
  }
}

/* ---------------------------
   GAME SCENE
---------------------------- */
class GameScene extends Phaser.Scene {
  private graphics!: Phaser.GameObjects.Graphics;

  private board: Cell[][] = [];
  private piece!: Piece;

  // 7-bag + next
  private bag: TetrominoType[] = [];
  private nextType!: TetrominoType;

  // HOLD
  private holdType: TetrominoType | null = null;
  private holdUsedThisTurn = false;

  // input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyR!: Phaser.Input.Keyboard.Key;
  private keyC!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;

  // progression
  private score = 0;
  private lines = 0;
  private level = 0;

  // gravity
  private lastDropAt = 0;
  private baseDropDelay = 700;

  // LOCK DELAY
  private lockStartAt: number | null = null;
  private lockDelayMs = 500;

  // DAS
  private moveDir: -1 | 0 | 1 = 0;
  private moveHeldSince = 0;
  private moveLastRepeatAt = 0;
  private dasInitialMs = 160;
  private dasRepeatMs = 45;

  // options
  private options!: GameOptions;

  // UI text
  private scoreText!: Phaser.GameObjects.Text;
  private linesText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private helpText!: Phaser.GameObjects.Text;
  private holdUsedText!: Phaser.GameObjects.Text;

  // layout
  private boardX = PADDING;
  private boardY = PADDING;
  private panelX = PADDING * 2 + BOARD_W;

  constructor() {
    super("game");
  }

  create() {
    this.graphics = this.add.graphics();

    this.options =
      (this.registry.get("options") as GameOptions) ?? { ...DEFAULT_OPTIONS };

    const t = difficultyTuning(this.options.difficulty);
    this.baseDropDelay = t.baseDropDelay;
    this.lockDelayMs = t.lockDelayMs;
    this.dasInitialMs = t.dasInitialMs;
    this.dasRepeatMs = t.dasRepeatMs;

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keySpace = this.input.keyboard!.addKey(
      Phaser.Input.Keyboard.KeyCodes.SPACE
    );
    this.keyR = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.keyC = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.C);
    this.keyEsc = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

    const px = this.panelX + 12;
    const py = PADDING;

    this.scoreText = this.add.text(px, py, "Score: 0", {
      color: "#ffffff",
      fontSize: "16px",
    });

    this.linesText = this.add.text(px, py + 24, "Lines: 0", {
      color: "#ffffff",
      fontSize: "14px",
    });

    this.levelText = this.add.text(px, py + 44, "Level: 0", {
      color: "#ffffff",
      fontSize: "14px",
    });

    this.add.text(px, py + 80, "Next:", { color: "#bfbfbf", fontSize: "14px" });
    this.add.text(px, py + 220, "Hold:", { color: "#bfbfbf", fontSize: "14px" });

    this.holdUsedText = this.add.text(px, py + 220 + 4 * CELL * 0.75 + 26, "", {
      color: "#bfbfbf",
      fontSize: "12px",
    });

    this.helpText = this.add.text(
      px,
      HEIGHT - PADDING - 132,
      `Mode: ${this.options.difficulty}\n← → move (DAS)\n↓ soft drop\n↑ rotate\nSPACE hard drop\nC hold\nR reset\nESC menu`,
      { color: "#bfbfbf", fontSize: "12px", lineSpacing: 4 }
    );

    this.resetGame();
    this.lastDropAt = this.time.now;
  }

  update() {
    const now = this.time.now;

    if (Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      this.scene.start("menu");
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.keyR)) this.resetGame();

    // Hard drop should always work (even if grounded)
    if (Phaser.Input.Keyboard.JustDown(this.keySpace)) this.hardDrop();

    // -------- IMPORTANT CHANGE --------
    // If the piece is grounded, DO NOT accept arrow-key movement/rotation.
    // (It will sit still until lock delay completes.)
    const grounded = this.isGrounded();

    if (!grounded) {
      // HOLD only before touching ground (optional but matches “no movement once grounded”)
      if (Phaser.Input.Keyboard.JustDown(this.keyC)) this.holdPiece();

      // ROTATE only while not grounded
      if (Phaser.Input.Keyboard.JustDown(this.cursors.up!)) this.tryRotateCW();

      // DAS left/right only while not grounded
      this.handleDAS(now);
    } else {
      // stop DAS immediately when grounded so it doesn't keep sliding
      this.moveDir = 0;
      this.moveHeldSince = 0;
      this.moveLastRepeatAt = 0;
    }

    // gravity speed (soft drop ignored if grounded)
    const softDrop = !grounded && this.cursors.down?.isDown;
    const delay = softDrop ? 60 : this.currentDropDelay();

    // gravity tick
    if (now - this.lastDropAt >= delay) {
      const movedDown = this.tryMove(0, 1);

      if (movedDown) {
        this.lockStartAt = null;
      } else {
        if (this.lockStartAt === null) this.lockStartAt = now;
      }

      this.lastDropAt = now;
    }

    // lock delay check
    if (
      this.lockStartAt !== null &&
      now - this.lockStartAt >= this.lockDelayMs
    ) {
      this.lockPiece();
      this.applyLineClearAndScoring();
      this.spawnPieceFromNext();
      this.lockStartAt = null;
      this.lastDropAt = now;
    }

    // UI updates
    this.scoreText.setText(`Score: ${this.score}`);
    this.linesText.setText(`Lines: ${this.lines}`);
    this.levelText.setText(`Level: ${this.level}`);
    this.holdUsedText.setText(this.holdUsedThisTurn ? "(used)" : "");

    this.draw();
  }

  // ---------- speed ----------
  private currentDropDelay() {
    return Math.max(80, this.baseDropDelay - this.level * 55);
  }

  private updateLevelFromLines() {
    this.level = Math.floor(this.lines / 10);
  }

  // ---------- bag ----------
  private refillBagIfNeeded() {
    if (this.bag.length === 0) this.bag = shuffle(TYPES);
  }

  private drawFromBag(): TetrominoType {
    this.refillBagIfNeeded();
    return this.bag.shift()!;
  }

  // ---------- game ----------
  private resetGame() {
    this.score = 0;
    this.lines = 0;
    this.level = 0;

    this.board = Array.from({ length: ROWS }, () =>
      Array.from({ length: COLS }, () => null)
    );

    this.bag = [];
    this.nextType = this.drawFromBag();

    this.holdType = null;
    this.holdUsedThisTurn = false;

    this.lockStartAt = null;

    this.spawnPieceFromNext();
    this.lastDropAt = this.time.now;

    // reset DAS
    this.moveDir = 0;
    this.moveHeldSince = 0;
    this.moveLastRepeatAt = 0;
  }

  private spawnPieceFromNext() {
    const type = this.nextType;
    this.nextType = this.drawFromBag();

    this.spawnPiece(type);

    this.holdUsedThisTurn = false;
    this.lockStartAt = null;
  }

  private spawnPiece(type: TetrominoType) {
    const def = TETROMINOES[type];
    const shape = trimMatrix(cloneMatrix(def.shape));

    const w = shape[0].length;
    const x = Math.floor((COLS - w) / 2);
    const y = 0;

    this.piece = { type, shape, x, y, color: def.color };

    if (!this.canPlace(this.piece.x, this.piece.y, this.piece.shape)) {
      this.resetGame();
    }
  }

  private pieceCells(x: number, y: number, shape: number[][]) {
    const cells: { x: number; y: number }[] = [];
    for (let yy = 0; yy < shape.length; yy++) {
      for (let xx = 0; xx < shape[yy].length; xx++) {
        if (shape[yy][xx] === 1) cells.push({ x: x + xx, y: y + yy });
      }
    }
    return cells;
  }

  private canPlace(x: number, y: number, shape: number[][]) {
    for (const c of this.pieceCells(x, y, shape)) {
      if (c.x < 0 || c.x >= COLS || c.y < 0 || c.y >= ROWS) return false;
      if (this.board[c.y][c.x] !== null) return false;
    }
    return true;
  }

  private isGrounded() {
    return !this.canPlace(this.piece.x, this.piece.y + 1, this.piece.shape);
  }

  private tryMove(dx: number, dy: number) {
    const nx = this.piece.x + dx;
    const ny = this.piece.y + dy;
    if (this.canPlace(nx, ny, this.piece.shape)) {
      this.piece.x = nx;
      this.piece.y = ny;
      return true;
    }
    return false;
  }

  private tryRotateCW() {
    const rotated = rotateCW(this.piece.shape);

    const kicks = [
      { dx: 0, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 1, dy: 0 },
      { dx: -2, dy: 0 },
      { dx: 2, dy: 0 },
      { dx: 0, dy: -1 },
    ];

    for (const k of kicks) {
      const nx = this.piece.x + k.dx;
      const ny = this.piece.y + k.dy;
      if (this.canPlace(nx, ny, rotated)) {
        this.piece.shape = rotated;
        this.piece.x = nx;
        this.piece.y = ny;
        return true;
      }
    }
    return false;
  }

  private hardDrop() {
    // if already grounded, this just locks immediately
    while (this.canPlace(this.piece.x, this.piece.y + 1, this.piece.shape)) {
      this.piece.y += 1;
    }
    this.lockPiece();
    this.applyLineClearAndScoring();
    this.spawnPieceFromNext();

    this.lockStartAt = null;
    this.lastDropAt = this.time.now;

    // stop DAS after a drop
    this.moveDir = 0;
    this.moveHeldSince = 0;
    this.moveLastRepeatAt = 0;
  }

  private holdPiece() {
    if (this.holdUsedThisTurn) return;

    const currentType = this.piece.type;

    if (this.holdType === null) {
      this.holdType = currentType;
      this.spawnPieceFromNext();
    } else {
      const swapType = this.holdType;
      this.holdType = currentType;
      this.spawnPiece(swapType);
      this.lockStartAt = null;
    }

    this.holdUsedThisTurn = true;
    this.lastDropAt = this.time.now;

    // stop DAS auto-sliding after hold
    this.moveDir = 0;
    this.moveHeldSince = 0;
    this.moveLastRepeatAt = 0;
  }

  private lockPiece() {
    for (const c of this.pieceCells(this.piece.x, this.piece.y, this.piece.shape)) {
      this.board[c.y][c.x] = this.piece.color;
    }
  }

  private clearFullLines(): number {
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
      const full = this.board[y].every((cell) => cell !== null);
      if (full) {
        this.board.splice(y, 1);
        this.board.unshift(Array.from({ length: COLS }, () => null));
        cleared++;
        y++;
      }
    }
    return cleared;
  }

  private applyLineClearAndScoring() {
    const cleared = this.clearFullLines();
    if (cleared <= 0) return;

    this.lines += cleared;
    this.updateLevelFromLines();

    const baseScores = [0, 40, 100, 300, 1200];
    this.score += (baseScores[cleared] ?? 0) * (this.level + 1);
  }

  // ---------- DAS ----------
  private handleDAS(now: number) {
    const leftDown = !!this.cursors.left?.isDown;
    const rightDown = !!this.cursors.right?.isDown;

    let desired: -1 | 0 | 1 = 0;
    if (leftDown && !rightDown) desired = -1;
    if (rightDown && !leftDown) desired = 1;

    if (desired !== this.moveDir) {
      this.moveDir = desired;
      if (this.moveDir !== 0) {
        this.tryMove(this.moveDir, 0);
        this.moveHeldSince = now;
        this.moveLastRepeatAt = now;
      } else {
        this.moveHeldSince = 0;
        this.moveLastRepeatAt = 0;
      }
      return;
    }

    if (this.moveDir !== 0) {
      if (now - this.moveHeldSince >= this.dasInitialMs) {
        if (now - this.moveLastRepeatAt >= this.dasRepeatMs) {
          this.tryMove(this.moveDir, 0);
          this.moveLastRepeatAt = now;
        }
      }
    }
  }

  // ---------- draw ----------
  private draw() {
    this.graphics.clear();

    // background
    this.graphics.fillStyle(0x111111, 1);
    this.graphics.fillRect(0, 0, WIDTH, HEIGHT);

    // divider
    this.graphics.lineStyle(1, 0x333333, 1);
    this.graphics.lineBetween(this.panelX, 0, this.panelX, HEIGHT);

    // board grid
    this.graphics.lineStyle(1, 0x2a2a2a, 1);
    for (let y = 0; y <= ROWS; y++) {
      const py = this.boardY + y * CELL;
      this.graphics.lineBetween(this.boardX, py, this.boardX + BOARD_W, py);
    }
    for (let x = 0; x <= COLS; x++) {
      const px = this.boardX + x * CELL;
      this.graphics.lineBetween(px, this.boardY, px, this.boardY + BOARD_H);
    }

    // locked cells
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const color = this.board[y][x];
        if (color !== null) this.drawCell(this.boardX, this.boardY, x, y, color);
      }
    }

    // current piece
    for (const c of this.pieceCells(this.piece.x, this.piece.y, this.piece.shape)) {
      this.drawCell(this.boardX, this.boardY, c.x, c.y, this.piece.color);
    }

    // Next (normal)
    this.drawPreviewBox(this.panelX + 12, PADDING + 104, this.nextType, 1);

    // Hold (smaller)
    this.drawPreviewBox(this.panelX + 12, PADDING + 244, this.holdType, 0.75);
  }

  private drawCell(originX: number, originY: number, x: number, y: number, color: number) {
    const px = originX + x * CELL;
    const py = originY + y * CELL;

    this.graphics.fillStyle(color, 1);
    this.graphics.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);

    this.graphics.lineStyle(1, 0x0b0b0b, 1);
    this.graphics.strokeRect(px + 1, py + 1, CELL - 2, CELL - 2);
  }

  private drawPreviewBox(
    x: number,
    y: number,
    type: TetrominoType | null,
    scale = 1
  ) {
    const size = 4 * CELL * scale;

    this.graphics.lineStyle(1, 0x2a2a2a, 1);
    this.graphics.strokeRect(x, y, size, size);

    if (type === null) return;

    const def = TETROMINOES[type];
    const shape = trimMatrix(cloneMatrix(def.shape));

    const h = shape.length;
    const w = shape[0].length;

    const cellSize = CELL * scale;

    const offsetX = Math.floor((4 - w) / 2);
    const offsetY = Math.floor((4 - h) / 2);

    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        if (shape[yy][xx] !== 1) continue;

        const px = x + (offsetX + xx) * cellSize;
        const py = y + (offsetY + yy) * cellSize;

        this.graphics.fillStyle(def.color, 1);
        this.graphics.fillRect(px + 1, py + 1, cellSize - 2, cellSize - 2);

        this.graphics.lineStyle(1, 0x0b0b0b, 1);
        this.graphics.strokeRect(px + 1, py + 1, cellSize - 2, cellSize - 2);
      }
    }
  }
}

/* ---------------------------
   BOOT THE GAME
---------------------------- */
new Phaser.Game({
  type: Phaser.AUTO,
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: "#111",
  scene: [BootScene, MenuScene, GameScene],
});
