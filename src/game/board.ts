import type { Cell, TetrominoType } from './piece'

export const BOARD_ROWS = 20
export const BOARD_COLS = 10

export type Grid = (TetrominoType | null)[][]

// Score awarded per simultaneous line clear at level 1 (Single/Double/Triple/Tetris).
const CLEAR_SCORE_BASE: Record<1 | 2 | 3 | 4, number> = {
  1: 100,
  2: 300,
  3: 500,
  4: 800,
}

export interface LineClearResult {
  clearedRows: number[]
  scoreAwarded: number
}

export function createEmptyGrid(): Grid {
  return Array.from({ length: BOARD_ROWS }, () =>
    Array<TetrominoType | null>(BOARD_COLS).fill(null),
  )
}

export class Board {
  grid: Grid = createEmptyGrid()

  reset(): void {
    this.grid = createEmptyGrid()
  }

  isValidPosition(cells: Cell[]): boolean {
    return cells.every(({ row, col }) => {
      if (col < 0 || col >= BOARD_COLS || row >= BOARD_ROWS) return false
      if (row < 0) return true // above the visible board is allowed while spawning
      return this.grid[row][col] === null
    })
  }

  lock(cells: Cell[], type: TetrominoType): void {
    for (const { row, col } of cells) {
      if (row >= 0 && row < BOARD_ROWS) {
        this.grid[row][col] = type
      }
    }
  }

  /** Detects and removes full rows, shifting everything above down. */
  clearLines(level: number): LineClearResult {
    const clearedRows: number[] = []
    for (let row = 0; row < BOARD_ROWS; row++) {
      if (this.grid[row].every((cell) => cell !== null)) {
        clearedRows.push(row)
      }
    }

    if (clearedRows.length === 0) {
      return { clearedRows: [], scoreAwarded: 0 }
    }

    const remainingRows = this.grid.filter((_, row) => !clearedRows.includes(row))
    const newEmptyRows = Array.from({ length: clearedRows.length }, () =>
      Array<TetrominoType | null>(BOARD_COLS).fill(null),
    )
    this.grid = [...newEmptyRows, ...remainingRows]

    const clearCount = Math.min(clearedRows.length, 4) as 1 | 2 | 3 | 4
    const scoreAwarded = CLEAR_SCORE_BASE[clearCount] * level

    return { clearedRows, scoreAwarded }
  }
}
