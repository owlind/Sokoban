import {
  StrictMode,
  createContext,
  useState,
  useEffect,
  useContext,
} from "react"
import { createRoot } from "react-dom/client"
import Index from "./pages/Index"
import Levels from "./pages/Levels"
import Settings from "./pages/Settings"
import { createBrowserRouter, Navigate, RouterProvider } from "react-router"

import type { ReactNode } from "react"

type Auth =
  | "unauthorized"
  | {
      userId: string
      userName: string
    }

const AuthContext = createContext<Auth>("unauthorized")

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [auth, setAuth] = useState<Auth>("unauthorized")

  useEffect(() => {
    fetch("/api/me", { credentials: "include" })
      .then((r) => {
        if (r.status === 204) {
          return "unauthorized"
        }
        return r.json()
      })
      .then(setAuth)
  })

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

type Levels = {
  name: string
  description: string
  levelCount: number
  xsb: string
}[]

const LevelsContext = createContext<Levels>([])

export const LevelsProvider = ({ children }: { children: ReactNode }) => {
  const [levels, setLevels] = useState([])

  useEffect(() => {
    fetch("/api/levels")
      .then((r) => r.json())
      .then(setLevels)
  }, [])

  return (
    <LevelsContext.Provider value={levels}>{children}</LevelsContext.Provider>
  )
}

export const useLevels = () => useContext(LevelsContext)

export const THEMES = ["oliviban", "gruvbox"] as const
export type Theme = (typeof THEMES)[number]

export const ACTIONS = ["moveLeft", "moveUp", "moveDown", "moveRight"] as const
export type Action = (typeof ACTIONS)[number]

type Settings = {
  theme: Theme
  keybinds: Record<Action, string>
}

const defaultSettings: Settings = {
  theme: "oliviban",
  keybinds: {
    // moveLeft: "ArrowLeft",
    // moveUp: "ArrowUp",
    // moveDown: "ArrowDown",
    // moveRight: "ArrowRight",
    moveLeft: "h",
    moveUp: "k",
    moveDown: "j",
    moveRight: "l",
  },
}

export const SettingsContext = createContext<{
  settings: Settings
  setTheme: (theme: Theme) => void
}>({
  settings: defaultSettings,
  setTheme: (_) => null,
})

export const SettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<Settings>(defaultSettings)
  const setTheme = (theme: Theme) =>
    setSettings({
      ...settings,
      theme,
    })

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", settings.theme)
  }, [settings.theme])

  return (
    <SettingsContext.Provider value={{ settings, setTheme }}>
      {children}
    </SettingsContext.Provider>
  )
}

export const useSettings = () => useContext(SettingsContext)

const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/Microban_155/0" replace /> },
  { path: "/:sequenceName/:levelNumber?", Component: Index },
  {
    path: "/levels",
    element: <Levels />,
  },
  { path: "/settings", element: <Settings /> },
])

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <SettingsProvider>
        <LevelsProvider>
          <RouterProvider router={router} />
        </LevelsProvider>
      </SettingsProvider>
    </AuthProvider>
  </StrictMode>,
)
