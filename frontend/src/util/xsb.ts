// TODO: remove
// export const sum = (a, b) => a + b

import invariant from "tiny-invariant"

export type TileType = "wall" | "floor" | "goal"

interface Entity {
  x: number
  y: number
  id: string
}

// TODO: multiple floors
export interface GameState {
  grid: TileType[][]
  // TODO: it'd be useful to have a validator that ensure there are no
  //   collisions between player and crate coordinates.  Just to sanity
  //   check.
  player: Entity
  crates: Entity[]
}

export type Action = "move" | "reset"
export type Direction = "left" | "down" | "up" | "right"

export interface MoveMessage {
  action: "move"
  payload: { direction: Direction }
}

export interface ResetMessage {
  action: "reset"
  payload: null
}

export type Message = MoveMessage | ResetMessage

export const dimensions = (
  state: GameState,
): { width: number; height: number } => {
  const width = Math.max(...state.grid.map((row) => row.length))
  const height = state.grid.length

  return { width, height }
}

const XSB_CHARS = new Set(["#", " ", ".", "@", "$", "*", "+", "-", "\r"])

export const parseCampaign = (xsb: string): GameState[] => {
  const normalized = xsb.replace(/\r\n/g, "\n")
  const isXsbLine = (line: string): boolean =>
    line.length > 0 && [...line].every((c) => XSB_CHARS.has(c))
  const splitLevels = normalized.split("\n\n")

  const campaign = []
  for (const level of splitLevels) {
    // Edge case: if a level is only one line long then it's actually the title to
    // the following level.  This only occurs if there's a newline between the title
    // and the level spec.
    const levelLines = level.split("\n").filter(isXsbLine)
    if (levelLines.length <= 1) {
      continue
    }

    const levelState = parse(levelLines.join("\n"))
    campaign.push(levelState)
  }

  return campaign
}

export const parse = (xsb: string): GameState => {
  // simple traversal parse, no need to be complicated
  const gamestate: GameState = {
    grid: [],
    player: { id: "player", x: -1, y: -1 },
    crates: [],
  }

  // Skip all opening newlines in the xsb string
  let firstNonNewlineIndex = 0
  while (xsb.at(firstNonNewlineIndex) === "\n") {
    firstNonNewlineIndex += 1
  }

  let [x, y] = [0, 0]
  let cur_grid_row: TileType[] = []
  let crate_id = 0
  for (let c of xsb.slice(firstNonNewlineIndex)) {
    switch (c) {
      case "#":
        cur_grid_row.push("wall")
        break
      case " ":
        cur_grid_row.push("floor")
        break
      case ".":
        cur_grid_row.push("goal")
        break
      case "@":
        cur_grid_row.push("floor")
        gamestate.player = {
          id: "player",
          x,
          y,
        }
        break
      case "$":
        cur_grid_row.push("floor")
        gamestate.crates.push({
          id: `crate-${crate_id}`,
          x,
          y,
        })
        crate_id = crate_id + 1
        break
      case "+":
        cur_grid_row.push("goal")
        gamestate.player = {
          id: "player",
          x,
          y,
        }
        break
      case "*":
        cur_grid_row.push("goal")
        gamestate.crates.push({
          id: `crate-${crate_id}`,
          x,
          y,
        })
        crate_id = crate_id + 1
        break
      case "\n":
        // x gets incremented regardless, set it to -1 here
        x = -1
        y = y + 1
        gamestate.grid.push(cur_grid_row)
        cur_grid_row = []
        break
    }
    x = x + 1
  }

  if (cur_grid_row.length > 0) {
    gamestate.grid.push(cur_grid_row)
  }

  const maxWidth = Math.max(...gamestate.grid.map((row) => row.length))
  gamestate.grid = gamestate.grid.map((row) => {
    while (row.length < maxWidth) {
      row.push("floor")
    }
    return row
  })

  return gamestate
}

export function serialize(state: GameState): string {
  // TODO: this could be cleaner, also we need to support
  //   player_on_goal
  const tileTypeToChar: Record<TileType, string> = {
    wall: "#",
    floor: " ",
    goal: ".",
  }

  const charGrid: string[][] = state.grid.map((row) =>
    row.map((tile) => tileTypeToChar[tile]),
  )

  const { y, x } = state.player
  if (state.grid[y][x] == "goal") {
    charGrid[y][x] = "+"
  } else {
    charGrid[y][x] = "@"
  }

  for (const crate of state.crates) {
    if (state.grid[crate.y][crate.x] == "goal") {
      charGrid[crate.y][crate.x] = "*"
    } else {
      charGrid[crate.y][crate.x] = "$"
    }
  }

  return charGrid.map((row) => row.join("")).join("\n")
}

export type WinState = "undecided" | "won"

export function winState(state?: GameState): WinState {
  if (!state) {
    return "undecided"
  }

  const { grid, crates } = state

  for (const [j, row] of grid.entries()) {
    for (const [i, tile] of row.entries()) {
      if (tile !== "goal") {
        continue
      }

      const crate = crates.find((c) => c.x === i && c.y === j)

      if (crate === undefined) {
        return "undecided"
      }
    }
  }

  return "won"
}

export function dispatch(state: GameState, message: Message): GameState {
  switch (message.action) {
    case "move":
      return handleMove(state, message)
    case "reset":
      invariant(
        message.action != "reset",
        "xsb module does not handle reset action",
      )
      return state
  }
}

function handleMove(state: GameState, message: MoveMessage): GameState {
  const { direction } = message.payload
  const moved = move(state, state.player, direction)

  if (moved === state.player) {
    // The move failed, return the existing game state
    return state
  }

  // There's a possibility that the player pushed a crate

  let movedCrate: Entity | null = null
  for (const crate of state.crates) {
    if (crate.x !== moved.x || crate.y !== moved.y) {
      continue
    }

    // this crate inhabits the same tile the player moved to, attempt
    // to move the crate.
    movedCrate = move(state, crate, direction)
    if (movedCrate === crate) {
      // The move failed, return existing game state
      return state
    }
  }

  const crates =
    movedCrate === null
      ? state.crates
      : state.crates.map((crate) =>
          crate.id === movedCrate.id ? movedCrate : crate,
        )

  return {
    ...state,
    crates,
    player: moved,
  }
}

function move(state: GameState, entity: Entity, direction: Direction): Entity {
  // Simple move command to move a single entity.  Does not handle a player
  // pushing a crate.  That requires to calls to this function, one for the
  // crate followed by one for the player.  Note that ordering.

  const { x, y } = entity
  let newX, newY
  switch (direction) {
    case "left":
      newX = x - 1
      newY = y
      break
    case "right":
      newX = x + 1
      newY = y
      break
    case "down":
      newX = x
      newY = y + 1
      break
    case "up":
      newX = x
      newY = y - 1
      break
  }

  if (newX < 0 || newY < 0) {
    return entity
  }

  if (newX >= state.grid[0].length || newY >= state.grid.length) {
    return entity
  }

  if (state.grid[newY][newX] === "wall") {
    return entity
  }

  // slight edge case, if the entity is a player we want to allow it
  // to inhabit the same location as a crate.  This should be
  // rectified by handleMove.

  if (state.player === entity) {
    return {
      ...entity,
      y: newY,
      x: newX,
    }
  } else {
    for (const crate of state.crates) {
      if (entity === crate) {
        continue
      }

      if (crate.x === newX && crate.y === newY) {
        return entity
      }
    }

    return {
      ...entity,
      y: newY,
      x: newX,
    }
  }
}
