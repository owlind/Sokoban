import {
  StrictMode,
  createContext,
  useState,
  useEffect,
  useContext,
} from "react"
import invariant from "tiny-invariant"
import { createRoot } from "react-dom/client"
import Index from "./pages/Index"
import Levels from "./pages/Levels"
import Settings from "./pages/Settings"
import { createBrowserRouter, Navigate, RouterProvider } from "react-router"
import { dispatch, parseCampaign } from "./util/xsb"

import type { ReactNode } from "react"
import type { GameState, Message } from "./util/xsb"

export type Auth =
  | "loading"
  | "unauthorized"
  | {
      userId: string
      userName: string
    }

const AuthContext = createContext<Auth>("loading")

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [auth, setAuth] = useState<Auth>("loading")

  useEffect(() => {
    fetch("/api/me", { credentials: "include" })
      .then((r) => {
        if (r.status === 204) {
          return "unauthorized"
        }
        return r.json()
      })
      .then(setAuth)
  }, [])

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

type ProgressApi = {
  sequences: { name: string; highestCompleted: number }[]
}

// sequence name -> highest completed level index
type Progress = Record<string, number>

const ProgressContext = createContext<Progress>({})

export const ProgressProvider = ({ children }: { children: ReactNode }) => {
  const auth = useAuth()
  const [progress, setProgress] = useState<Progress>({})

  useEffect(() => {
    if (auth === "loading" || auth === "unauthorized") {
      setProgress({})
      return
    }

    fetch("/api/progress", { credentials: "include" })
      .then((r) => r.json())
      .then((body: ProgressApi) => {
        setProgress(
          Object.fromEntries(
            body.sequences.map((s) => [s.name, s.highestCompleted]),
          ),
        )
      })
  }, [auth])

  return (
    <ProgressContext.Provider value={progress}>
      {children}
    </ProgressContext.Provider>
  )
}

export const useProgress = () => useContext(ProgressContext)

type LevelsApi = {
  name: string
  description: string
  levelCount: number
  xsb: string
}[]

type Sequences = {
  name: string
  description: string
  levels: GameState[]
}[]

const SequencesContext = createContext<Sequences>([])

export const SequencesProvider = ({ children }: { children: ReactNode }) => {
  const [sequences, setSequences] = useState<Sequences>([])

  useEffect(() => {
    fetch("/api/levels")
      .then((r) => r.json())
      .then((body: LevelsApi) => {
        setSequences(
          body.map((l) => ({
            name: l.name,
            description: l.description,
            levels: parseCampaign(l.xsb),
          })),
        )
      })
  }, [])

  return (
    <SequencesContext.Provider value={sequences}>
      {children}
    </SequencesContext.Provider>
  )
}

export const useSequences = () => useContext(SequencesContext)

export const COLOR_THEMES = ["oliviban", "gruvbox", "solarized"] as const
export type ColorTheme = (typeof COLOR_THEMES)[number]

export const ACTIONS = [
  "moveLeft",
  "moveUp",
  "moveDown",
  "moveRight",
  "reset",
] as const
export type Action = (typeof ACTIONS)[number]

export const KEY_SCHEMES = ["arrows", "wasd", "hjkl"] as const
export type KeyScheme = (typeof KEY_SCHEMES)[number]

export const SCHEME_KEYBINDS: Record<KeyScheme, Record<Action, string>> = {
  arrows: {
    moveLeft: "ArrowLeft",
    moveUp: "ArrowUp",
    moveDown: "ArrowDown",
    moveRight: "ArrowRight",
    reset: "r",
  },
  wasd: {
    moveLeft: "a",
    moveUp: "w",
    moveDown: "s",
    moveRight: "d",
    reset: "r",
  },
  hjkl: {
    moveLeft: "h",
    moveUp: "k",
    moveDown: "j",
    moveRight: "l",
    reset: "r",
  },
}

type GameSession = {
  current: {
    sequenceName: string
    levelIndex: number
    state: GameState
  } | null
  // FIXME: Better name/abstraction than startLevel?
  // FIXME: it'd be ideal if startLevel and advance could both go through dispatch actions
  startLevel: (sequenceName: string, levelIndex: number) => void
  dispatch: (msg: Message) => void
  advance: () => void
}

const defaultGameSession: GameSession = {
  current: null,
  startLevel: (_, _1) => null,
  dispatch: (_) => null,
  advance: () => null,
}

export const GameSessionContext = createContext<GameSession>(defaultGameSession)

export const GameSessionProvider = ({ children }: { children: ReactNode }) => {
  const sequences = useSequences()

  const [current, setCurrent] = useState<GameSession["current"]>(null)
  const [pending, setPending] = useState<{
    sequenceName: string
    levelIndex: number
  } | null>(null)

  const startLevel = (sequenceName: string, levelIndex: number) => {
    if (sequences.length === 0) {
      // We received this request before the GET /levels call finished
      setPending({ sequenceName, levelIndex })
      return
    }

    const sequence = sequences.find((s) => s.name === sequenceName)
    invariant(sequence !== undefined, `Unknown sequence: ${sequenceName}`)
    invariant(
      levelIndex in sequence.levels,
      `Level index out of range: ${levelIndex} for sequence ${sequenceName}`,
    )

    setPending(null)
    setCurrent({
      sequenceName,
      levelIndex,
      state: {
        ...sequence.levels[levelIndex],
      },
    })
  }

  useEffect(() => {
    if (pending && sequences.length > 0) {
      startLevel(pending.sequenceName, pending.levelIndex)
    }
  }, [sequences])

  return (
    <GameSessionContext.Provider
      value={{
        current,
        startLevel,
        dispatch: (msg: Message) =>
          setCurrent((current) => {
            if (current === null) {
              return null
            }

            switch (msg.action) {
              case "reset":
                const ind = current.levelIndex
                const sequence = sequences.find(
                  (s) => s.name === current.sequenceName,
                )
                invariant(sequence)
                return {
                  ...current,
                  state: { ...sequence.levels[ind] },
                }
              case "move":
                return {
                  ...current,
                  state: dispatch(current.state, msg),
                }
            }
          }),
        advance: () =>
          setCurrent((current) => {
            if (current === null) {
              return current
            }

            const ind = current.levelIndex
            const sequence = sequences.find(
              (s) => s.name === current.sequenceName,
            )
            invariant(sequence)

            fetch("/api/progress", {
              method: "PUT",
              credentials: "include",
              body: JSON.stringify({
                sequences: [{ name: "Microban_155", highestCompleted: ind }],
              }),
            })

            return {
              ...current,
              levelIndex: ind + 1,
              state: { ...sequence.levels[ind + 1] },
            }
          }),
      }}
    >
      {children}
    </GameSessionContext.Provider>
  )
}

export const useGameSession = () => useContext(GameSessionContext)

type Settings = {
  colorTheme: ColorTheme
  keyScheme: KeyScheme
}

const defaultSettings: Settings = {
  colorTheme: "oliviban",
  keyScheme: "hjkl",
}

const isColorTheme = (v: string): v is ColorTheme =>
  (COLOR_THEMES as readonly string[]).includes(v)
const isKeyScheme = (v: string): v is KeyScheme =>
  (KEY_SCHEMES as readonly string[]).includes(v)

type SettingsApi = {
  colorTheme: string
  keyScheme: string
}

export const SettingsContext = createContext<{
  settings: Settings
  setColorTheme: (theme: ColorTheme) => void
  setKeyScheme: (scheme: KeyScheme) => void
}>({
  settings: defaultSettings,
  setColorTheme: (_) => null,
  setKeyScheme: (_) => null,
})

export const SettingsProvider = ({ children }: { children: ReactNode }) => {
  const auth = useAuth()
  const [settings, setSettings] = useState<Settings>(defaultSettings)

  useEffect(() => {
    if (auth === "loading" || auth === "unauthorized") return

    fetch("/api/settings", { credentials: "include" })
      .then((r) => r.json())
      .then((body: SettingsApi) => {
        setSettings((s) => ({
          colorTheme: isColorTheme(body.colorTheme) ? body.colorTheme : s.colorTheme,
          keyScheme: isKeyScheme(body.keyScheme) ? body.keyScheme : s.keyScheme,
        }))
      })
  }, [auth])

  // Persists on every change - there's nothing to confirm/cancel here, it's
  // an explicit overwrite of the user's own settings.
  const updateSettings = (patch: Partial<Settings>) =>
    setSettings((s) => {
      const next = { ...s, ...patch }

      if (auth !== "loading" && auth !== "unauthorized") {
        fetch("/api/settings", {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(next),
        })
      }

      return next
    })

  const setColorTheme = (colorTheme: ColorTheme) => updateSettings({ colorTheme })
  const setKeyScheme = (keyScheme: KeyScheme) => updateSettings({ keyScheme })

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", settings.colorTheme)
  }, [settings.colorTheme])

  return (
    <SettingsContext.Provider value={{ settings, setColorTheme, setKeyScheme }}>
      {children}
    </SettingsContext.Provider>
  )
}

export const useSettings = () => useContext(SettingsContext)

const Home = () => {
  const { current } = useGameSession()

  return (
    <Navigate
      to={
        current
          ? `/${current.sequenceName}/${current.levelIndex}`
          : "/Microban_155/0"
      }
      replace
    />
  )
}

const router = createBrowserRouter([
  { path: "/", Component: Home },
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
      <ProgressProvider>
        <SettingsProvider>
          <SequencesProvider>
            <GameSessionProvider>
              <RouterProvider router={router} />
            </GameSessionProvider>
          </SequencesProvider>
        </SettingsProvider>
      </ProgressProvider>
    </AuthProvider>
  </StrictMode>,
)
