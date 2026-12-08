"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Pencil, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient, updateClient } from "@/actions/clients"
import { toast } from "sonner"

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email().optional().or(z.literal("")),
  company: z.string().optional(),
  address: z.string().optional(),
})

interface ClientDialogProps {
  /** Given: edit this client. Omitted: add a new one. */
  client?: { id: string; name: string; email: string | null; company: string | null; address: string | null }
}

export function ClientDialog({ client }: ClientDialogProps) {
  const [open, setOpen] = useState(false)
  const editing = Boolean(client)
  const { register, handleSubmit, formState: { errors }, reset } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: client
      ? { name: client.name, email: client.email ?? "", company: client.company ?? "", address: client.address ?? "" }
      : undefined,
  })

  const onSubmit = async (data: z.infer<typeof formSchema>) => {
    const formData = new FormData()
    // Every field, empty ones too: on edit an empty field clears the stored value.
    Object.entries(data).forEach(([key, value]) => formData.append(key, value ?? ""))

    const result = client ? await updateClient(client.id, formData) : await createClient(null, formData)
    if (result.success) {
      setOpen(false)
      if (!client) reset()
      toast.success(result.message)
    } else {
      toast.error(result.message || "Failed to save client")
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="outline"><Pencil className="mr-2 h-4 w-4" /> Edit</Button>
        ) : (
          <Button><Plus className="mr-2 h-4 w-4" /> Add Client</Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Client" : "Add Client"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Invoices show the client's current details, so changes also appear on existing invoices and their PDFs."
              : "Add a new client to manage projects and invoices."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" {...register("name")} />
            {errors.name && <span role="alert" className="text-sm text-destructive">{errors.name.message}</span>}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" {...register("email")} />
            {errors.email && <span role="alert" className="text-sm text-destructive">{errors.email.message}</span>}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="company">Company</Label>
            <Input id="company" {...register("company")} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="address">Address</Label>
            <Input id="address" {...register("address")} />
          </div>
          <DialogFooter>
            <Button type="submit">{editing ? "Save changes" : "Add client"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
