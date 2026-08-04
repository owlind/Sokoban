import { useState } from "react"
import Game from "./game/Game.tsx"
import { parseCampaign } from "./util/xsb"
import "./App.css"

import microban from "./util/fixtures/Microban_155.xsb?raw"
import { Link } from "react-router"

const campaign = parseCampaign(microban)

const App = () => {
  const [userId, _] = useState(null)
  const [levelIndex, setLevelIndex] = useState(0)

  return (
    <>
      <nav>
        <span id="logo">Sokoban</span>
        <Link to="/levels">[ Level Select ]</Link>
        <Link to="/settings/">[ Settings ]</Link>
        {userId === null ? (
          <Link to="/">[ Sign In ]</Link>
        ) : (
          <Link to="/">[ Sign Out ]</Link>
        )}
      </nav>
      <Game
        key={levelIndex}
        level={campaign[levelIndex]}
        onWon={() => setLevelIndex((i) => i + 1)}
      />
    </>
  )
}

export default App
