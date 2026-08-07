import { useMemo, useState } from "react"
import { useParams } from "react-router"
import { SCHEME_KEYBINDS, useLevels, useSettings } from "../main"
import { Header } from "../components/header"
import Game from "../game/Game"
import { parseCampaign } from "../util/xsb"
import "./Index.css"

import type { Action } from "../main"
import type { Direction, Message, MoveMessage } from "../util/xsb"

const mmsg = (dir: Direction): MoveMessage => ({
  action: "move",
  payload: { direction: dir },
})

const ActionMap: Record<Action, Message> = {
  moveDown: mmsg("down"),
  moveUp: mmsg("up"),
  moveLeft: mmsg("left"),
  moveRight: mmsg("right"),
}

const Index = () => {
  const levels = useLevels()
  const { settings } = useSettings()
  const { sequenceName, levelNumber = "1" } = useParams()

  const sequence = useMemo(() => {
    const sequence = levels.find((l) => l.name === sequenceName)
    if (!sequence) return []
    return parseCampaign(sequence.xsb)
  }, [sequenceName, levels])

  const keymap: Record<string, Message> = useMemo(() => {
    return Object.entries(SCHEME_KEYBINDS[settings.keyScheme]).reduce(
      (acc, entry) => ({
        ...acc,
        [entry[1]]: ActionMap[entry[0] as Action],
      }),
      {},
    )
  }, [settings.keyScheme])

  const [levelIndex, setLevelIndex] = useState(parseInt(levelNumber))

  return (
    <>
      <Header />
      {sequence.length === 0 ? null : (
        <Game
          key={levelIndex}
          level={sequence[levelIndex]}
          keybinds={keymap}
          onWon={() => {
            fetch("/api/progress", {
              method: "PUT",
              credentials: "include",
              body: JSON.stringify({
                sequences: [
                  { name: "Microban_155", highestCompleted: levelIndex },
                ],
              }),
            })
            setLevelIndex((i) => i + 1)
          }}
        />
      )}
    </>
  )
}

export default Index
