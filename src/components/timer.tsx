"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Play, Square, X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { discardTimer, startTimer, stopTimer, updateTimer, type RunningTimer } from "@/actions/time-entries"
import { formatDuration } from "@/lib/invoice-status"

interface TimerProps {
  projects: { id: string; name: string; client: { name: string } }[]
  /** The timer running on the server when the page rendered, if any. */
  running: RunningTimer | null
  /** The server's clock at render, to correct for a browser clock that is off. */
  serverNow: number
}

const TITLE = "FreelanceOS"
/** Keys the browser-only timer used before the timer moved to the server. */
const LEGACY_KEYS = ["timerStartTime", "timerProject", "timerDescription"] as const

/**
 * The timer runs on the server (a time entry with no end time), so it
 * survives a reload and shows on every device. This only displays it.
 */
export function Timer({ projects, running, serverNow }: TimerProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [timer, setTimer] = useState<RunningTimer | null>(running)
  const [projectId, setProjectId] = useState(running?.projectId ?? "")
  const [description, setDescription] = useState(running?.description ?? "")
  const [skew] = useState(() => serverNow - Date.now())
  const [now, setNow] = useState(() => Date.now() + skew)
  const migrated = useRef(false)

  const elapsed = timer ? Math.max(0, Math.floor((now - new Date(timer.startTime).getTime()) / 1000)) : 0

  // Tick while running, and show the time in the tab title.
  useEffect(() => {
    if (!timer) {
      document.title = TITLE
      return
    }
    const tick = () => setNow(Date.now() + skew)
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [timer, skew])

  useEffect(() => {
    document.title = timer ? `⏱ ${formatDuration(elapsed)} - ${TITLE}` : TITLE
  }, [timer, elapsed])

  useEffect(() => () => { document.title = TITLE }, [])

  // A timer the old browser-only version left running: carry it over once.
  useEffect(() => {
    if (migrated.current) return
    migrated.current = true
    const start = Number(localStorage.getItem("timerStartTime"))
    const legacyProject = localStorage.getItem("timerProject")
    const legacyDescription = localStorage.getItem("timerDescription") ?? ""
    LEGACY_KEYS.forEach((key) => localStorage.removeItem(key))
    if (running || !start || !legacyProject) return
    startTimer({ projectId: legacyProject, description: legacyDescription, startedAt: new Date(start) }).then((result) => {
      if (result.success) {
        toast.success("Your running timer now lives on the server, so it shows on all your devices.")
        router.refresh()
      }
    })
  }, [running, router])

  const handleStart = () => {
    if (!projectId) {
      toast.error("Pick a project first")
      return
    }
    startTransition(async () => {
      const result = await startTimer({ projectId, description })
      if (result.success && result.timer) {
        setTimer(result.timer)
        setNow(Date.now() + skew)
      } else {
        toast.error(result.message)
        router.refresh()
      }
    })
  }

  const finish = (action: (id: string) => Promise<{ success?: boolean; message?: string }>) => {
    if (!timer) return
    startTransition(async () => {
      const result = await action(timer.id)
      if (result.success) {
        toast.success(result.message)
        setTimer(null)
        setDescription("")
      } else {
        // Stopped elsewhere (another tab or device): show what the server has.
        toast.error(result.message)
        setTimer(null)
      }
      router.refresh()
    })
  }

  /** While running, a change of project or description is saved to the running entry. */
  const save = (next: { projectId: string; description: string }) => {
    if (!timer) return
    updateTimer(timer.id, next).then((result) => {
      if (!result.success) {
        toast.error(result.message)
        router.refresh()
      }
    })
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-[length:var(--text-md)]">Time Tracker</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col md:flex-row gap-4 items-center">
          <div className="flex-1 w-full">
            <Input
              placeholder="What are you working on?"
              aria-label="What are you working on?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => {
                if (timer && description !== timer.description) {
                  setTimer({ ...timer, description })
                  save({ projectId, description })
                }
              }}
            />
          </div>
          <div className="w-full md:w-[220px]">
            <Select
              value={projectId}
              onValueChange={(value) => {
                setProjectId(value)
                if (timer) {
                  setTimer({ ...timer, projectId: value })
                  save({ projectId: value, description })
                }
              }}
            >
              <SelectTrigger aria-label="Project">
                <SelectValue placeholder="Select Project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name} ({p.client.name})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="fig min-w-[110px] text-center text-2xl" aria-live="off">
            {formatDuration(elapsed)}
          </div>
          <div className="flex gap-2">
            <Button
              size="icon"
              variant={timer ? "destructive" : "default"}
              onClick={timer ? () => finish(stopTimer) : handleStart}
              disabled={pending}
              aria-label={timer ? "Stop and save" : "Start timer"}
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : timer ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            {timer && (
              <Button size="icon" variant="ghost" onClick={() => finish(discardTimer)} disabled={pending} aria-label="Discard without saving">
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
