import { SoundEngine } from './audio/sound'
import { BOARD_COLS } from './game/board'
import { GameEngine } from './game/engine'
import { KeyboardController } from './input/keyboard'
import { FireworksSystem } from './render/fireworks'
import { colToPixelCenter, renderBoard, renderNextPreview, rowToPixelCenter } from './render/renderer'

// Booms are timed to land when the rocket reaches its apex (see the rocket rise
// time in fireworks.ts) rather than the instant the line clears.
const BURST_SOUND_DELAY_MS = 490
const BURST_SOUND_STAGGER_MS = 110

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

const muteIndicator = document.querySelector<HTMLElement>('#mute-indicator')!

const fireworks = new FireworksSystem()
fireworks.setCanvasSize(boardCanvas.width, boardCanvas.height)

const sound = new SoundEngine()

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

    // Sound: an immediate launch whistle, then a boom per burst timed to the
    // rocket's apex. Bigger clears get louder, deeper booms.
    sound.playLaunch()
    const burstCount = count >= 4 ? 5 : count
    const scale = 1 + count * 0.12
    for (let i = 0; i < burstCount; i++) {
      window.setTimeout(
        () => sound.playBurst(scale),
        BURST_SOUND_DELAY_MS + i * BURST_SOUND_STAGGER_MS,
      )
    }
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

// Browsers block audio until a user gesture; unlock on the first key or click.
const unlockAudio = () => sound.unlock()
window.addEventListener('keydown', unlockAudio, { once: true })
window.addEventListener('pointerdown', unlockAudio, { once: true })

// M toggles mute. Handled here (not in KeyboardController) since it's audio, not
// gameplay; the indicator in the controls panel reflects the current state.
function updateMuteIndicator(): void {
  muteIndicator.textContent = sound.isMuted ? '🔇' : '🔊'
}
window.addEventListener('keydown', (event) => {
  if (event.key === 'm' || event.key === 'M') {
    sound.toggleMute()
    updateMuteIndicator()
  }
})
updateMuteIndicator()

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
