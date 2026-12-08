"use client"

import { useState } from "react"
import { useForm, useFieldArray, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Pencil, Plus, Trash } from "lucide-react"
import { toast } from "sonner"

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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { createInvoice, updateInvoice } from "@/actions/invoices"
import { dateInputValue } from "@/lib/invoice-status"
import { formatMoney } from "@/lib/money"

const formSchema = z.object({
  clientId: z.string().min(1, "Client is required"),
  dueDate: z.string().min(1, "Due date is required"),
  items: z.array(z.object({
    description: z.string().min(1, "Description is required"),
    quantity: z.string().min(1, "Quantity is required"),
    price: z.string().min(1, "Price is required"),
  })).min(1, "At least one item is required"),
})

type FormValues = z.infer<typeof formSchema>

interface InvoiceDialogProps {
  clients: { id: string; name: string }[]
  /** The user's payment terms: a new invoice's due date starts this many days out. */
  paymentTermsDays: number
  /** The currency the total is shown in: the user's for a new invoice, the invoice's own when editing. */
  currency: string
  /** Given: edit this draft. Omitted: create a new invoice. */
  invoice?: { id: string; clientId: string; dueDate: string; items: FormValues["items"] }
}

export function InvoiceDialog({ clients, paymentTermsDays, currency, invoice }: InvoiceDialogProps) {
  const [open, setOpen] = useState(false)
  const editing = Boolean(invoice)
  const { register, handleSubmit, formState: { errors }, reset, setValue, control } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: invoice
      ? { clientId: invoice.clientId, dueDate: invoice.dueDate, items: invoice.items }
      : { clientId: "", items: [{ description: "", quantity: "1", price: "" }], dueDate: dateInputValue(paymentTermsDays) },
  })

  const { fields, append, remove } = useFieldArray({ control, name: "items" })
  const items = useWatch({ control, name: "items" })
  const clientId = useWatch({ control, name: "clientId" })

  // A preview only: the server recomputes every amount with Decimal.
  const total = (items ?? []).reduce(
    (sum, item) => sum + Math.round((parseFloat(item.quantity) || 0) * (parseFloat(item.price) || 0) * 100) / 100,
    0
  )

  const onSubmit = async (data: FormValues) => {
    const formData = new FormData()
    formData.append("clientId", data.clientId)
    formData.append("dueDate", data.dueDate)
    data.items.forEach((item, index) => {
      formData.append(`items[${index}].description`, item.description)
      formData.append(`items[${index}].quantity`, item.quantity)
      formData.append(`items[${index}].price`, item.price)
    })

    const result = invoice ? await updateInvoice(invoice.id, formData) : await createInvoice(null, formData)
    if ("success" in result && result.success) {
      setOpen(false)
      if (!invoice) reset()
      toast.success(result.message)
    } else {
      toast.error(result.message || "Failed to save invoice")
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="outline" size="sm"><Pencil className="mr-2 h-4 w-4" /> Edit</Button>
        ) : (
          <Button><Plus className="mr-2 h-4 w-4" /> Create Invoice</Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Draft" : "Create Invoice"}</DialogTitle>
          <DialogDescription>
            {editing ? "Drafts can be changed until they are sent." : "Create a new invoice for a client. It starts as a draft."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="client">Client</Label>
            <Select value={clientId} onValueChange={(value) => setValue("clientId", value, { shouldValidate: true })}>
              <SelectTrigger id="client">
                <SelectValue placeholder="Select a client" />
              </SelectTrigger>
              <SelectContent>
                {clients.map(client => (
                  <SelectItem key={client.id} value={client.id}>{client.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.clientId && <span role="alert" className="text-sm text-destructive">{errors.clientId.message}</span>}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="dueDate">Due Date</Label>
            <Input id="dueDate" type="date" {...register("dueDate")} />
            {errors.dueDate && <span role="alert" className="text-sm text-destructive">{errors.dueDate.message}</span>}
            {!editing && <p className="text-xs text-muted-foreground">The invoice number is assigned when you create it.</p>}
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Line Items</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => append({ description: "", quantity: "1", price: "" })}
              >
                <Plus className="h-4 w-4 mr-1" /> Add Item
              </Button>
            </div>

            {fields.map((field, index) => (
              <div key={field.id} className="grid gap-2 p-3 border rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Item {index + 1}</span>
                  {fields.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove item ${index + 1}`}
                      onClick={() => remove(index)}
                    >
                      <Trash className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
                <Input
                  {...register(`items.${index}.description` as const)}
                  placeholder="Description"
                  aria-label={`Item ${index + 1} description`}
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    {...register(`items.${index}.quantity` as const)}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Qty"
                    aria-label={`Item ${index + 1} quantity`}
                  />
                  <Input
                    {...register(`items.${index}.price` as const)}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Price"
                    aria-label={`Item ${index + 1} price`}
                  />
                </div>
              </div>
            ))}
            {errors.items?.message && <span role="alert" className="text-sm text-destructive">{errors.items.message}</span>}
          </div>

          <div className="flex justify-between items-center pt-4 border-t">
            <span className="font-semibold">Total:</span>
            <span className="fig text-2xl">{formatMoney(total, currency)}</span>
          </div>

          <DialogFooter>
            <Button type="submit">{editing ? "Save draft" : "Create Invoice"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
