import { Link } from "react-router"
import { useLevels } from "../main"
import { Header } from "../components/header"

const Levels = () => {
  // const [levels, setLevels] = useState<LevelItem[]>(useLoaderData())
  const levels = useLevels()

  return (
    <dl>
      <Header />
      {levels.map((level) => (
        <>
          <dt key={`${level.name}-dt`}>
            <Link to={`/${level.name}/0`}>{level.name}</Link>
          </dt>
          <dd key={`${level.name}-dd`}>{level.description}</dd>
        </>
      ))}
    </dl>
  )
}

export default Levels
