import { Link } from "react-router"
import { useAuth } from "../main"

export const Header = () => {
  const auth = useAuth()

  return (
    <nav>
      <span id="logo">Oliviban</span>
      <Link to="/levels">[ Level Select ]</Link>
      <Link to="/settings">[ Settings ]</Link>
      {auth === "unauthorized" ? (
        <a href="/auth/github">[ Sign In ]</a>
      ) : (
        <a href="/auth/signout">[ Sign Out ]</a>
      )}
    </nav>
  )
}
