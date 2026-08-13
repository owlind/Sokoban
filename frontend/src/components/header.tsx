import { Link } from "react-router"
import { useAuth } from "../main"

import type { ReactElement } from "react"
import type { Auth } from "../main"

const LoginButton = ({ auth }: { auth: Auth }): ReactElement | null => {
  switch (auth) {
    case "loading":
      return null
    case "unauthorized":
      return <a href="/auth/github">[ Sign In ]</a>
    default:
      return <a href="/auth/signout">[ Sign Out ]</a>
  }
}

export const Header = () => {
  const auth = useAuth()

  return (
    <nav>
      <Link to="/">
        <span id="logo">Oliviban</span>
      </Link>
      <Link to="/levels">[ Level Select ]</Link>
      <Link to="/settings">[ Settings ]</Link>
      <LoginButton auth={auth} />
    </nav>
  )
}
