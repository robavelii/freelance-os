"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

type Result = { success?: boolean; message?: string }

interface ConfirmActionProps {
  /** The button that opens the dialog. */
  trigger: React.ReactNode
  title: string
  description: React.ReactNode
  confirmLabel: string
  /** Red confirm button, for deletes. */
  destructive?: boolean
  action: () => Promise<Result>
  /** Where to go after it succeeds, e.g. back to the list after a delete. */
  redirectTo?: string
}

/**
 * Asks before doing something that can't be undone (delete, void) and shows
 * the server's message either way.
 */
export function ConfirmAction({ trigger, title, description, confirmLabel, destructive, action, redirectTo }: ConfirmActionProps) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  const run = () =>
    startTransition(async () => {
      const result = await action()
      if (result.success) {
        toast.success(result.message || "Done")
        setOpen(false)
        if (redirectTo) router.push(redirectTo)
      } else {
        toast.error(result.message || "Something went wrong")
      }
    })

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          {/* A plain button, not AlertDialogAction: that one closes the dialog before the result is known. */}
          <Button variant={destructive ? "destructive" : "default"} onClick={run} disabled={pending}>
            {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
