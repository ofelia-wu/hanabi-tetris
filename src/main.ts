import { BOARD_COLS } from './game/board'
import { GameEngine } from './game/engine'
import { KeyboardController } from './input/keyboard'
import { FireworksSystem } from './render/fireworks'
import { colToPixelCenter, renderBoard, renderNextPreview, rowToPixelCenter } from './render/renderer'

const boardCanvas = document.querySelector<HTMLCanvasElement>('#board-canvas')!
const nextCanvas = document.querySelector<HTMLCanvasElement>('#next-canvas')!
const boardCtx = boardCanvas.getContext('2d')!
const nextCtx = nextCanvas.getContext('2d')!

const scoreEl = document.querySelector<HTMLElement>('#score-value')!
const levelEl = document.querySelector<HTMLElement>('#level-value')!
const highScoreEl = document.querySelector<HTMLElement>('#high-score-value')!
const finalScoreEl = document.querySelector<HTMLElement>('#final-score-value')!
const gameOverOverlay = document.querySelector<HTMLElement>('#game-over-overlay')!
const pauseOverlay = document.querySelector<HTMLElement>('#pause-overlay')!
const restartButton = document.querySelector<HTMLButtonElement>('#restart-button')!

const fireworks = new FireworksSystem()
fireworks.setCanvasSize(boardCanvas.width, boardCanvas.height)

const engine = new GameEngine({
  onScoreChange: (score) => {
    scoreEl.textContent = String(score)
  },
  onLevelChange: (level) => {
    levelEl.textContent = String(level)
  },
  onHighScoreChange: (highScore) => {
    highScoreEl.textContent = String(highScore)
  },
  onNextPieceChange: (type) => {
    renderNextPreview(nextCtx, type)
  },
  onLinesCleared: ({ rows, count }) => {
    const rowCenters = rows.map((row, index) => ({
      x: colToPixelCenter(((index + 1) * BOARD_COLS) / (rows.length + 1)),
      y: rowToPixelCenter(row),
    }))
    fireworks.triggerLineClear(rowCenters, count)
  },
  onGameOver: (finalScore) => {
    finalScoreEl.textContent = String(finalScore)
    gameOverOverlay.classList.remove('hidden')
  },
})

highScoreEl.textContent = String(engine.highScore)

const keyboard = new KeyboardController(engine)
keyboard.attach()

restartButton.addEventListener('click', () => {
  gameOverOverlay.classList.add('hidden')
  engine.restart()
})

let lastTimestamp: number | undefined

function frame(timestamp: number): void {
  const deltaMs = lastTimestamp === undefined ? 0 : timestamp - lastTimestamp
  lastTimestamp = timestamp

  engine.tick(deltaMs)
  fireworks.update(deltaMs)

  pauseOverlay.classList.toggle('hidden', engine.status !== 'paused')

  renderBoard(boardCtx, engine.board.grid, engine.current)
  fireworks.draw(boardCtx)

  requestAnimationFrame(frame)
}

requestAnimationFrame(frame)
