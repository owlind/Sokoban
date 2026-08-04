import { expect, describe, it } from "vitest"
import { readFileSync } from "fs"
import { fileURLToPath } from "url"
import { join, dirname } from "path"
import {
  dimensions,
  parse,
  parseCampaign,
  serialize,
  winState,
  dispatch,
} from "./xsb"
import type { Message, Direction } from "./xsb"

describe("Parses and serializes xsb files correctly", () => {
  it("Parses the nominal case", () => {
    const result = parse(`########
#   .  #
# $.$  #
#  $   #
# ..   #
#   @  #
########
`)

    expect(result).toBeDefined()
    const { grid, player, crates } = result

    expect(grid[0].length).toBe(8)
    expect(grid.length).toBe(7)
    expect(player).toStrictEqual({
      id: "player",
      x: 4,
      y: 5,
    })
    // XXX: this assertion's a little problematic, the crate ids don't have to be
    //   crate-X, and top-down, left-right crate insertion order isn't required
    //   either.  But a looser test is harder to write so skipping for now.
    expect(crates).toStrictEqual([
      { id: "crate-0", y: 2, x: 2 },
      { id: "crate-1", y: 2, x: 4 },
      { id: "crate-2", y: 3, x: 3 },
    ])
  })

  it("Handles opening newlines", () => {
    const result = parse(`

########
#   .  #
# $.$  #
#  $   #
# ..   #
#   @  #
########
`)

    expect(result).toBeDefined()
    const { grid, player, crates } = result

    expect(grid[0].length).toBe(8)
    expect(grid.length).toBe(7)
    expect(player).toStrictEqual({
      id: "player",
      x: 4,
      y: 5,
    })
    // XXX: See note above
    expect(crates).toStrictEqual([
      { id: "crate-0", y: 2, x: 2 },
      { id: "crate-1", y: 2, x: 4 },
      { id: "crate-2", y: 3, x: 3 },
    ])
  })

  it("Handles opening newlines", () => {
    const result = parse(`
########
#   .  #
# $.$  #
#  $   #
# ..   #
#   @  #
########
`)

    expect(result).toBeDefined()
    const { grid, player, crates } = result

    expect(grid[0].length).toBe(8)
    expect(grid.length).toBe(7)
    expect(player).toStrictEqual({
      id: "player",
      x: 4,
      y: 5,
    })
    // XXX: See note above
    expect(crates).toStrictEqual([
      { id: "crate-0", y: 2, x: 2 },
      { id: "crate-1", y: 2, x: 4 },
      { id: "crate-2", y: 3, x: 3 },
    ])
  })

  it("Handles titles before level chars", () => {
    const stringRepresentation = `
Sample level

########
#   .  #
# $.$  #
#  $   #
# ..   #
#   @  #
########

Sample level 2

########
#   .  #
# $.$  #
#  $   #
# ..@  #
#      #
########
`
    const listResult = parseCampaign(stringRepresentation)
    const result0 = listResult[0]

    expect(result0).toBeDefined()
    expect(result0.grid[0].length).toEqual(8)
    expect(result0.grid.length).toEqual(7)
    expect(result0.player).toStrictEqual({
      id: "player",
      x: 4,
      y: 5,
    })

    const result1 = listResult[1]
    expect(result1).toBeDefined()
    expect(result1.grid[0].length).toEqual(8)
    expect(result1.grid.length).toEqual(7)
    expect(result1.player).toStrictEqual({
      id: "player",
      x: 4,
      y: 4,
    })
  })

  it("Handles crates and player on goals", () => {
    const result = parse(`
########
#   *  #
#  *   #
#      #
# *+   #
#      #
########
`)

    expect(result).toBeDefined()
    const { grid, player, crates } = result

    expect(grid[0].length).toEqual(8)
    expect(grid.length).toEqual(7)
    expect(player).toStrictEqual({
      id: "player",
      y: 4,
      x: 3,
    })
    expect(grid[1][4]).toEqual("goal")
    expect(grid[2][3]).toEqual("goal")
    expect(grid[4][2]).toEqual("goal")
    expect(grid[4][3]).toEqual("goal")
    expect(crates.length).toEqual(3)
  })

  it.todo("Parses representations with redundant opening spaces", () => {
    const result = parse(`
        ###
        #@#
        ###
      `)

    expect(result.player).toStrictEqual({
      id: "player",
      y: 1,
      x: 1,
    })
  })

  it("Serializes correctly", () => {
    const stringRepresentation = `
########
#   .  #
# $.$  #
#  $   #
# ..   #
#   @  #
########
`
    const state = parse(stringRepresentation)
    const serialized = serialize(state)

    expect(serialized).toEqual(stringRepresentation.trim())
  })

  it("Serializes players and crates on goals correctly", () => {
    const stringRepresentation = `
########
#   *  #
#  *   #
#      #
# *+   #
#      #
########
`.trim()

    const state = parse(stringRepresentation)
    const serialized = serialize(state)

    expect(serialized).toEqual(stringRepresentation)
  })

  it("Handles complex levels", () => {
    const stringRepresentation = `
    #####
   ##   ######
   #  @   #  #
   #  #  $ * #
####  ###$#. #
#.....#    .##
#.....# #$#. ###
###     . ##   #
 #  ## ##$ ### ####
 #   #  #  $  $   #
 #   $$$# #  $  $ #
 #####  # ######  #
     #$    #   ####
    ## $ # #
    # $    #
    #    ###
    ######`

    const state = parse(stringRepresentation)

    expect(dimensions(state)).toStrictEqual({
      width: 19,
      height: 17,
    })

    expect(state.crates.length).toEqual(15)
    expect(state.player).toStrictEqual({
      id: "player",
      y: 2,
      x: 6,
    })

    // The game depends on each row having "floor" padding even if
    // the source XSB string ends a line early.  Check that each
    // row has the same length and that they all equal the width
    // of the level overall.
    expect(
      state.grid.forEach((row) =>
        expect(row).toHaveLength(dimensions(state).width),
      ),
    )
  })

  //   it("Handles multi-level strings", () => {
  //     const stringRepresentation = `
  // Level 1
  // #####
  // #   #####
  // # $ $ $ #
  // ### # # #
  //   # #   #
  //  ## ### ##
  //  # .....@#
  //  # $ $   #
  //  # ### ###
  //  #     #
  //  #######

  // Level 2
  //      ####
  // ######..#
  // #     . #
  // #  #  ..#
  // #  ## ###
  // #    $  ##
  // #  # #$ @#
  // #  # $ $ #
  // #  ## $ ##
  // #####   #
  //     #####`
  //   })

  it("Handles the Microban xsb file", () => {
    // TODO: The expect(...).toBeTruthy is less tha optimal for error reporting
    //   and debuggability.  Replace with a pattern reminiscent of the below:
    //
    // for (const [i, lvl] of campaign.entries()) {
    //   expect(lvl.player.x, `level ${i} has no player`).not.toBe(-1)
    //   expect(lvl.crates.length, `level ${i} has no crates`).toBeGreaterThan(0)
    // }

    const cwd = dirname(fileURLToPath(import.meta.url))
    const microban = readFileSync(
      join(cwd, "fixtures/Microban_155.xsb"),
      "utf-8",
    )
    const campaign = parseCampaign(microban)

    expect(campaign).toHaveLength(155)

    expect(
      campaign.every((lvl) => lvl.player.x !== -1 && lvl.player.y !== -1),
    ).toBeTruthy()
    expect(campaign.every((lvl) => lvl.crates.length > 0)).toBeTruthy()
    expect(
      campaign.every((lvl) => lvl.grid.some((row) => row.includes("goal"))),
    ).toBeTruthy()

    expect(
      campaign.every((lvl) => {
        const goalCount = lvl.grid.flat().filter((t) => t === "goal").length
        return lvl.crates.length === goalCount
      }),
    ).toBeTruthy()

    expect(
      campaign.every((lvl) =>
        lvl.grid.every((row) => row.length === lvl.grid[0].length),
      ),
    ).toBeTruthy()
  })
})

describe("Movement logic", () => {
  const start = parse(`
#####
#   #
# @ #
#   #
#####
`)

  it("Moves left", () => {
    const result = dispatch(start, {
      action: "move",
      payload: { direction: "left" },
    })
    const expected = `
#####
#   #
#@  #
#   #
#####
`.trim()

    expect(result).not.toBe(start)
    expect(serialize(result)).toEqual(expected)
  })

  it("Moves right", () => {
    const result = dispatch(start, {
      action: "move",
      payload: { direction: "right" },
    })
    const expected = `
#####
#   #
#  @#
#   #
#####
`.trim()

    expect(result).not.toBe(start)
    expect(serialize(result)).toEqual(expected)
  })

  it("Moves up", () => {
    const result = dispatch(start, {
      action: "move",
      payload: { direction: "up" },
    })
    const expected = `
#####
# @ #
#   #
#   #
#####
`.trim()

    expect(result).not.toBe(start)
    expect(serialize(result)).toEqual(expected)
  })

  it("Moves down", () => {
    const result = dispatch(start, {
      action: "move",
      payload: { direction: "down" },
    })
    const expected = `
#####
#   #
#   #
# @ #
#####
`.trim()

    expect(result).not.toBe(start)
    expect(serialize(result)).toEqual(expected)
  })

  const moreComplex = parse(`
####
# @#
####
`)

  it("Stops character at wall", () => {
    const result = dispatch(moreComplex, {
      action: "move",
      payload: { direction: "right" },
    })
    const expected = `
####
# @#
####
`.trim()

    expect(result).toBe(moreComplex)
    expect(serialize(result)).toEqual(expected)
  })

  const crateCase = parse(`
########
# @ .  #
# $.$  #
#  $   #
# ..   #
#      #
########
`)
  it("Pushes a crate", () => {
    const result = dispatch(crateCase, {
      action: "move",
      payload: { direction: "down" },
    })
    const expected = `
########
#   .  #
# @.$  #
# $$   #
# ..   #
#      #
########
`.trim()

    expect(result).not.toBe(crateCase)
    expect(serialize(result)).toEqual(expected)
  })

  it("Does not push a crate into a wall", () => {
    const pmove = (dir: Direction): Message => ({
      action: "move",
      payload: { direction: dir },
    })

    const result = [pmove("right"), pmove("down"), pmove("left")].reduce(
      dispatch,
      crateCase,
    )
    const expected = `
########
#   .  #
#$@.$  #
#  $   #
# ..   #
#      #
########
`
    expect(result).not.toBe(crateCase)
    expect(serialize(result)).toEqual(expected.trim())

    const blockedResult = dispatch(result, pmove("left"))
    expect(blockedResult).toBe(result)
    expect(serialize(blockedResult)).toEqual(expected.trim())
  })

  it("Does not push two crates at once", () => {
    const setup = parse(`
########
#  @$$ #
########
`)
    const expected = parse(`
########
#  @$$ #
########
`)
    const result = dispatch(setup, {
      action: "move",
      payload: { direction: "right" },
    })

    expect(result).toBe(setup)
    expect(result).toEqual(expected)
  })
})

describe("Win state logic", () => {
  it("Terminates a single crate single goal win", () => {
    const state = parse(`
####
#*@#
####`)
    expect(winState(state)).toEqual("won")
  })
  it("doesn't terminate an in progress game", () => {
    const state = parse(`
#####
# *.#
# @$#
#   #
#####`)

    const result = winState(state)
    expect(result).toEqual("undecided")
  })

  it("Terminates a won game", () => {
    const state = parse(`
#####
# **#
#  $#
#   #
#####`)

    const result = winState(state)
    expect(result).toEqual("won")
  })

  it("Doesn't terminate an unwinnable game", () => {
    const state = parse(`
#####
# **#
#  $#
#.  #
#####`)

    const result = winState(state)
    expect(result).toEqual("undecided")
  })
})
