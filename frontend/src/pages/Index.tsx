import { useMemo, useEffect, useRef } from "react"
import { useNavigate, useParams } from "react-router"
import { SCHEME_KEYBINDS, useSettings, useGameSession } from "../main"
import { Header } from "../components/header"
import Game from "../game/Game"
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
  reset: { action: "reset", payload: null },
}

const Index = () => {
  const { settings } = useSettings()
  const gameSession = useGameSession()
  const { sequenceName = "Microban_155", levelNumber = "0" } = useParams()

  const navigate = useNavigate()

  const syncedRef = useRef<{ sequenceName: string; levelIndex: number } | null>(
    null,
  )

  const sameId = (
    a: { sequenceName: string; levelIndex: number } | null,
    b: { sequenceName: string; levelIndex: number } | null,
  ) => a?.sequenceName === b?.sequenceName && a?.levelIndex === b?.levelIndex

  useEffect(() => {
    const urlId = { sequenceName, levelIndex: Number(levelNumber) }
    const sessionId = gameSession.current && {
      sequenceName: gameSession.current.sequenceName,
      levelIndex: gameSession.current.levelIndex,
    }

    if (sameId(urlId, sessionId)) {
      syncedRef.current = urlId
      return
    }

    const sessionUnchanged =
      sessionId !== null && sameId(sessionId, syncedRef.current)
    const urlUnchanged = sameId(urlId, syncedRef.current)

    if (urlUnchanged && !sessionUnchanged) {
      // An event changed the underlying session, redirect to the new URL to catch up.
      navigate(`/${sessionId!.sequenceName}/${sessionId!.levelIndex}`, {
        replace: true,
      })
      return
    }

    if (
      sessionId != null &&
      !confirm(
        `Switch to a different level?  Your progress on ${sessionId.sequenceName} level ${sessionId.levelIndex} will be lost.`,
      )
    ) {
      navigate(`/${sessionId.sequenceName}/${sessionId.levelIndex}`, {
        replace: true,
      })
      return
    }

    gameSession.startLevel(sequenceName, Number(levelNumber))
  }, [
    sequenceName,
    levelNumber,
    gameSession.current?.sequenceName,
    gameSession.current?.levelIndex,
  ])

  const keymap: Record<string, Message> = useMemo(() => {
    return Object.entries(SCHEME_KEYBINDS[settings.keyScheme]).reduce(
      (acc, entry) => ({
        ...acc,
        [entry[1]]: ActionMap[entry[0] as Action],
      }),
      {},
    )
  }, [settings.keyScheme])

  return (
    <>
      <Header />
      {gameSession.current === null ? null : (
        <Game
          key={gameSession.current.levelIndex}
          keybinds={keymap}
          onWon={() => gameSession.advance()}
        />
      )}
    </>
  )
}

export default Index
