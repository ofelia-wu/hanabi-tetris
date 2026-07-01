import { BOARD_COLS, BOARD_ROWS, Grid } from '../game/board'
import { ActivePiece, PIECE_COLOR_VAR, TetrominoType, getCells } from '../game/piece'

export const CELL_SIZE = 30

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function colorForPiece(type: TetrominoType): string {
  return cssVar(PIECE_COLOR_VAR[type])
}

export function rowToPixelCenter(row: number): number {
  return row * CELL_SIZE + CELL_SIZE / 2
}

export function colToPixelCenter(col: number): number {
  return col * CELL_SIZE + CELL_SIZE / 2
}

function drawNightSky(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const gradient = ctx.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, cssVar('--hanabi-night-bottom'))
  gradient.addColorStop(1, cssVar('--hanabi-night-top'))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
}

function drawCell(ctx: CanvasRenderingContext2D, row: number, col: number, color: string): void {
  const x = col * CELL_SIZE
  const y = row * CELL_SIZE
  ctx.fillStyle = color
  ctx.fillRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'
  ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2)
}

export function renderBoard(
  ctx: CanvasRenderingContext2D,
  grid: Grid,
  current: ActivePiece,
): void {
  const width = BOARD_COLS * CELL_SIZE
  const height = BOARD_ROWS * CELL_SIZE

  drawNightSky(ctx, width, height)

  for (let row = 0; row < BOARD_ROWS; row++) {
    for (let col = 0; col < BOARD_COLS; col++) {
      const type = grid[row][col]
      if (type) drawCell(ctx, row, col, colorForPiece(type))
    }
  }

  for (const { row, col } of getCells(current)) {
    if (row >= 0) drawCell(ctx, row, col, colorForPiece(current.type))
  }
}

export function renderNextPreview(ctx: CanvasRenderingContext2D, type: TetrominoType): void {
  const { width, height } = ctx.canvas
  ctx.clearRect(0, 0, width, height)

  const previewCellSize = 24
  const cells = getCells({ type, rotation: 0, row: 0, col: 0 })
  const maxRow = Math.max(...cells.map((c) => c.row))
  const maxCol = Math.max(...cells.map((c) => c.col))
  const offsetX = (width - (maxCol + 1) * previewCellSize) / 2
  const offsetY = (height - (maxRow + 1) * previewCellSize) / 2

  ctx.fillStyle = colorForPiece(type)
  for (const { row, col } of cells) {
    ctx.fillRect(
      offsetX + col * previewCellSize + 1,
      offsetY + row * previewCellSize + 1,
      previewCellSize - 2,
      previewCellSize - 2,
    )
  }
}
