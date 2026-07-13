import { useState, useEffect } from "react"
import { parse, dispatch, winState } from "../util/xsb"
import type {
  Message,
  MoveMessage,
  Direction,
  TileType,
  GameState,
} from "../util/xsb"

import "./Game.css"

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

type KeyMap = Record<string, Message>

const mmsg = (dir: Direction): MoveMessage => ({
  action: "move",
  payload: { direction: dir },
})

const DEFAULT_KEYMAP: KeyMap = {
  ArrowUp: mmsg("up"),
  ArrowDown: mmsg("down"),
  ArrowRight: mmsg("right"),
  ArrowLeft: mmsg("left"),
  k: mmsg("up"),
  j: mmsg("down"),
  l: mmsg("right"),
  h: mmsg("left"),
}

export interface GameProps {
  level: GameState
  onWon: () => void
}
const Game = ({ level, onWon }: GameProps) => {
  const [gameState, setGameState] = useState(level)

  const state = winState(gameState)

  useEffect(() => {
    if (winState(gameState) === "won") {
      onWon()
    }
  }, [gameState])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const message = DEFAULT_KEYMAP[e.key]

      if (!message) {
        return
      }

      setGameState((state) => dispatch(state, message))
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [DEFAULT_KEYMAP])

  // useEffect(() => {
  //   setTimeout(() => setGameState(
  //     dispatch(gameState, { action: "move", payload: { direction: "up" } })),
  //     1000)
  // })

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
