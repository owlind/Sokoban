import { useState } from "react"
import Game from "./game/Game.tsx"
import { parseCampaign } from "./util/xsb"
import "./App.css"

import microban from "./util/fixtures/Microban_155.xsb?raw"

const campaign = parseCampaign(microban)

const App = () => {
  const [levelIndex, setLevelIndex] = useState(0)

  return (
    <>
      <h1>Sokoban</h1>
      <Game
        key={levelIndex}
        level={campaign[levelIndex]}
        onWon={() => setLevelIndex((i) => i + 1)}
      />
    </>
  )
}

export default App
