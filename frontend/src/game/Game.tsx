import { useEffect } from "react"
import { winState } from "../util/xsb"
import type { Message, TileType } from "../util/xsb"

import "./Game.css"
import { useGameSession } from "../main"

interface CellProps {
  underEntity: boolean
  type: TileType
}

const CELL_MAP: Record<TileType, string> = {
  wall: "#",
  floor: " ",
  goal: ".",
}
const Cell = ({ underEntity, type }: CellProps) => (
  <div className={`static ${type}`}>{underEntity ? " " : CELL_MAP[type]}</div>
)

interface EntityProps {
  y: number
  x: number
  overGoal: boolean
  type: "crate" | "player"
}

const Entity = ({ y, x, overGoal, type }: EntityProps) => {
  const repr = type === "player" ? (overGoal ? "+" : "@") : overGoal ? "*" : "$"
  const className =
    type === "player" ? "player" : overGoal ? "crate-on-goal" : "crate"
  return (
    <div
      className={`dynamic ${className}`}
      style={{
        transform: `translate(${x * 40}px, ${y * 40}px)`,
      }}
    >
      {repr}
    </div>
  )
}

export type KeyMap = Record<string, Message>

export interface GameProps {
  keybinds: KeyMap
  onWon: () => void
}
const Game = ({ keybinds, onWon }: GameProps) => {
  const { current, dispatch } = useGameSession()

  const state = winState(current?.state)

  useEffect(() => {
    if (current === null) return

    if (winState(current.state) === "won") {
      onWon()
    }
  }, [current])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const message = keybinds[e.key]

      if (!message) {
        return
      }

      dispatch(message)
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [keybinds, dispatch, onWon])

  if (current === null) return null

  const gameState = current.state

  const { grid, player, crates } = gameState
  const [n_cols, n_rows] = [grid[0].length, grid.length]
  const crate_inds = crates.map((crate) => crate.y * n_cols + crate.x)
  const player_ind = player.y * n_cols + player.x

  return (
    <div className="game">
      <div
        className="game-grid"
        style={{ gridTemplateColumns: `repeat(${n_cols}, 40px)` }}
      >
        <>
          {[...Array(n_rows * n_cols).keys()].map((n) => (
            <Cell
              key={`tile-${n}`}
              type={grid[Math.floor(n / n_cols)][n % n_cols]}
              underEntity={crate_inds.indexOf(n) !== -1 || n === player_ind}
            />
          ))}
        </>
      </div>
      <div className="dynamic-container">
        <Entity
          {...player}
          type="player"
          overGoal={grid[player.y][player.x] === "goal"}
        />
        {[...Array(crates.length).keys()].map((n) => (
          <Entity
            {...crates[n]}
            type="crate"
            overGoal={grid[crates[n].y][crates[n].x] === "goal"}
          />
        ))}
      </div>
      {state === "won" ? <h2>You win!</h2> : null}
    </div>
  )
}

export default Game
