import { Link } from "react-router"
import { useProgress, useSequences } from "../main"
import { Header } from "../components/header"

import "./Levels.css"

const Levels = () => {
  const sequences = useSequences()
  const progress = useProgress()

  return (
    <dl>
      <Header />
      {sequences.map((seq) => (
        <>
          <dt key={`${seq.name}-dt`}>{seq.name}</dt>
          <dd key={`${seq.name}-dd`}>
            {seq.description}
            <br />
            <ol>
              {[...Array(progress[seq.name]).keys()].map((lvl) => (
                <li>
                  <Link to={`/${seq.name}/${lvl}`}>{lvl}</Link>
                </li>
              ))}
            </ol>
          </dd>
        </>
      ))}
    </dl>
  )
}

export default Levels
