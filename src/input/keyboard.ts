import { GameEngine } from '../game/engine'

const INITIAL_REPEAT_DELAY_MS = 150
const REPEAT_INTERVAL_MS = 50

const MOVE_LEFT_KEYS = new Set(['ArrowLeft', 'a', 'A'])
const MOVE_RIGHT_KEYS = new Set(['ArrowRight', 'd', 'D'])
const SOFT_DROP_KEYS = new Set(['ArrowDown', 's', 'S'])
const ROTATE_KEYS = new Set(['ArrowUp', 'w', 'W', 'x', 'X'])
const HARD_DROP_KEYS = new Set([' ', 'Spacebar'])
const PAUSE_KEYS = new Set(['p', 'P'])

type RepeatableAction = 'moveLeft' | 'moveRight' | 'softDrop'

/**
 * Handles keyboard input for gameplay, including a simplified DAS
 * (Delayed Auto Shift): a held direction key moves once immediately,
 * then repeats after an initial delay at a shorter fixed interval.
 */
export class KeyboardController {
  private engine: GameEngine
  private activeRepeat: RepeatableAction | null = null
  private repeatTimeoutId: number | undefined
  private repeatIntervalId: number | undefined
  private keydownHandler = (event: KeyboardEvent) => this.handleKeyDown(event)
  private keyupHandler = (event: KeyboardEvent) => this.handleKeyUp(event)

  constructor(engine: GameEngine) {
    this.engine = engine
  }

  attach(): void {
    window.addEventListener('keydown', this.keydownHandler)
    window.addEventListener('keyup', this.keyupHandler)
  }

  detach(): void {
    window.removeEventListener('keydown', this.keydownHandler)
    window.removeEventListener('keyup', this.keyupHandler)
    this.clearRepeat()
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (
      MOVE_LEFT_KEYS.has(event.key) ||
      MOVE_RIGHT_KEYS.has(event.key) ||
      SOFT_DROP_KEYS.has(event.key) ||
      ROTATE_KEYS.has(event.key) ||
      HARD_DROP_KEYS.has(event.key) ||
      PAUSE_KEYS.has(event.key)
    ) {
      event.preventDefault()
    }

    if (event.repeat) return

    if (PAUSE_KEYS.has(event.key)) {
      this.engine.togglePause()
      return
    }

    if (ROTATE_KEYS.has(event.key)) {
      this.engine.rotate()
      return
    }

    if (HARD_DROP_KEYS.has(event.key)) {
      this.engine.hardDrop()
      return
    }

    if (MOVE_LEFT_KEYS.has(event.key)) {
      this.startRepeat('moveLeft')
    } else if (MOVE_RIGHT_KEYS.has(event.key)) {
      this.startRepeat('moveRight')
    } else if (SOFT_DROP_KEYS.has(event.key)) {
      this.startRepeat('softDrop')
    }
  }

  private handleKeyUp(event: KeyboardEvent): void {
    const isRepeatKey =
      MOVE_LEFT_KEYS.has(event.key) || MOVE_RIGHT_KEYS.has(event.key) || SOFT_DROP_KEYS.has(event.key)
    if (isRepeatKey) {
      this.clearRepeat()
    }
  }

  private startRepeat(action: RepeatableAction): void {
    this.clearRepeat()
    this.activeRepeat = action
    this.runAction(action)

    this.repeatTimeoutId = window.setTimeout(() => {
      this.repeatIntervalId = window.setInterval(() => {
        if (this.activeRepeat) this.runAction(this.activeRepeat)
      }, REPEAT_INTERVAL_MS)
    }, INITIAL_REPEAT_DELAY_MS)
  }

  private clearRepeat(): void {
    this.activeRepeat = null
    if (this.repeatTimeoutId !== undefined) {
      window.clearTimeout(this.repeatTimeoutId)
      this.repeatTimeoutId = undefined
    }
    if (this.repeatIntervalId !== undefined) {
      window.clearInterval(this.repeatIntervalId)
      this.repeatIntervalId = undefined
    }
  }

  private runAction(action: RepeatableAction): void {
    if (action === 'moveLeft') this.engine.moveLeft()
    else if (action === 'moveRight') this.engine.moveRight()
    else this.engine.softDrop()
  }
}
