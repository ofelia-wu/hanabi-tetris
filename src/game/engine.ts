import { Board } from './board'
import {
  ActivePiece,
  SevenBagRandomizer,
  TetrominoType,
  getCells,
  rotationCount,
  spawnPiece,
} from './piece'

const BASE_DROP_INTERVAL_MS = 1000
const MIN_DROP_INTERVAL_MS = 100
const DROP_INTERVAL_DECAY = 0.88
const LINES_PER_LEVEL = 10
const HIGH_SCORE_STORAGE_KEY = 'hanabi-tetris-high-score'

export type GameStatus = 'running' | 'paused' | 'gameover'

export interface LineClearEvent {
  rows: number[]
  count: number
}

export interface GameEngineCallbacks {
  onScoreChange?: (score: number) => void
  onLevelChange?: (level: number) => void
  onLinesCleared?: (event: LineClearEvent) => void
  onGameOver?: (finalScore: number) => void
  onHighScoreChange?: (highScore: number) => void
  onNextPieceChange?: (type: TetrominoType) => void
}

function dropIntervalForLevel(level: number): number {
  const interval = BASE_DROP_INTERVAL_MS * DROP_INTERVAL_DECAY ** (level - 1)
  return Math.max(MIN_DROP_INTERVAL_MS, interval)
}

function readStoredHighScore(): number {
  const raw = window.localStorage.getItem(HIGH_SCORE_STORAGE_KEY)
  const parsed = raw === null ? 0 : Number.parseInt(raw, 10)
  return Number.isFinite(parsed) ? parsed : 0
}

export class GameEngine {
  readonly board = new Board()
  private randomizer = new SevenBagRandomizer()

  current!: ActivePiece
  nextType!: TetrominoType
  status: GameStatus = 'running'

  score = 0
  level = 1
  totalLinesCleared = 0
  highScore = readStoredHighScore()

  private dropAccumulatorMs = 0
  private callbacks: GameEngineCallbacks

  constructor(callbacks: GameEngineCallbacks = {}) {
    this.callbacks = callbacks
    this.startNewGame()
  }

  get dropIntervalMs(): number {
    return dropIntervalForLevel(this.level)
  }

  startNewGame(): void {
    this.board.reset()
    this.randomizer = new SevenBagRandomizer()
    this.score = 0
    this.level = 1
    this.totalLinesCleared = 0
    this.dropAccumulatorMs = 0
    this.status = 'running'
    this.current = spawnPiece(this.randomizer.next())
    this.nextType = this.randomizer.next()
    this.callbacks.onScoreChange?.(this.score)
    this.callbacks.onLevelChange?.(this.level)
    this.callbacks.onNextPieceChange?.(this.nextType)
  }

  restart(): void {
    this.startNewGame()
  }

  togglePause(): void {
    if (this.status === 'running') {
      this.status = 'paused'
    } else if (this.status === 'paused') {
      this.status = 'running'
    }
  }

  /** Advances the automatic drop timer; call once per animation frame with elapsed ms. */
  tick(deltaMs: number): void {
    if (this.status !== 'running') return

    this.dropAccumulatorMs += deltaMs
    if (this.dropAccumulatorMs >= this.dropIntervalMs) {
      this.dropAccumulatorMs -= this.dropIntervalMs
      this.softDrop()
    }
  }

  moveLeft(): void {
    this.tryMove(0, -1)
  }

  moveRight(): void {
    this.tryMove(0, 1)
  }

  /** Moves the active piece down one row, locking it if it cannot move further. */
  softDrop(): void {
    if (this.status !== 'running') return

    const moved = { ...this.current, row: this.current.row + 1 }
    if (this.board.isValidPosition(getCells(moved))) {
      this.current = moved
    } else {
      this.lockAndAdvance()
    }
  }

  hardDrop(): void {
    if (this.status !== 'running') return

    let dropped = this.current
    while (this.board.isValidPosition(getCells({ ...dropped, row: dropped.row + 1 }))) {
      dropped = { ...dropped, row: dropped.row + 1 }
    }
    this.current = dropped
    this.lockAndAdvance()
  }

  rotate(): void {
    if (this.status !== 'running') return

    const nextRotation = (this.current.rotation + 1) % rotationCount(this.current.type)
    const rotated = { ...this.current, rotation: nextRotation }
    if (this.board.isValidPosition(getCells(rotated))) {
      this.current = rotated
    }
  }

  private tryMove(rowDelta: number, colDelta: number): void {
    if (this.status !== 'running') return

    const moved = {
      ...this.current,
      row: this.current.row + rowDelta,
      col: this.current.col + colDelta,
    }
    if (this.board.isValidPosition(getCells(moved))) {
      this.current = moved
    }
  }

  private lockAndAdvance(): void {
    this.board.lock(getCells(this.current), this.current.type)

    const { clearedRows, scoreAwarded } = this.board.clearLines(this.level)
    if (clearedRows.length > 0) {
      this.score += scoreAwarded
      this.totalLinesCleared += clearedRows.length
      this.callbacks.onScoreChange?.(this.score)
      this.callbacks.onLinesCleared?.({ rows: clearedRows, count: clearedRows.length })

      const newLevel = 1 + Math.floor(this.totalLinesCleared / LINES_PER_LEVEL)
      if (newLevel !== this.level) {
        this.level = newLevel
        this.callbacks.onLevelChange?.(this.level)
      }
    }

    const spawned = spawnPiece(this.nextType)
    if (!this.board.isValidPosition(getCells(spawned))) {
      this.endGame()
      return
    }

    this.current = spawned
    this.nextType = this.randomizer.next()
    this.callbacks.onNextPieceChange?.(this.nextType)
  }

  private endGame(): void {
    this.status = 'gameover'
    if (this.score > this.highScore) {
      this.highScore = this.score
      window.localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(this.highScore))
      this.callbacks.onHighScoreChange?.(this.highScore)
    }
    this.callbacks.onGameOver?.(this.score)
  }
}
