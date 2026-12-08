import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { formatDistanceToNow } from "date-fns";
import { Trash2 } from "lucide-react";
import { deleteClient, getClientById } from "@/actions/clients";
import { ClientDialog } from "@/components/client-dialog";
import { ConfirmAction } from "@/components/confirm-action";
import { Button } from "@/components/ui/button";
import { Figures } from "@/components/figures";
import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { sumByCurrency } from "@/lib/analytics";
import { AWAITING_PAYMENT, effectiveStatus, formatDueDate, startOfUtcDay } from "@/lib/invoice-status";
import { formatMoney, formatTotals } from "@/lib/money";
import { getUserSettings } from "@/lib/settings";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const client = await getClientById(id);
  if (!client) {
    notFound();
  }

  const settings = await getUserSettings(userId);
  const [paid, outstanding] = await Promise.all([
    sumByCurrency({ userId, clientId: client.id, status: "PAID" }, settings.currency),
    sumByCurrency({ userId, clientId: client.id, status: { in: AWAITING_PAYMENT } }, settings.currency),
  ]);
  const today = startOfUtcDay();
  const invoiceCount = client.invoices.length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl">{client.name}</h1>
          <div className="text-muted-foreground">
            {client.company && <span>{client.company}</span>}
            {client.company && client.email && <span> · </span>}
            {client.email && <span>{client.email}</span>}
          </div>
          {client.address && <p className="text-sm text-muted-foreground whitespace-pre-line">{client.address}</p>}
        </div>
        <div className="flex gap-2">
          <ClientDialog
            client={{ id: client.id, name: client.name, email: client.email, company: client.company, address: client.address }}
          />
          <ConfirmAction
            trigger={
              <Button variant="outline">
                <Trash2 aria-hidden="true" className="mr-2 h-4 w-4" /> Delete
              </Button>
            }
            title={`Delete ${client.name}?`}
            description={
              invoiceCount > 0 ? (
                <p>
                  This client has {invoiceCount} invoice{invoiceCount === 1 ? "" : "s"}. Invoices are kept as records,
                  so a client with invoices can&apos;t be deleted.
                </p>
              ) : (
                <p>
                  This also deletes their {client.projects.length} project{client.projects.length === 1 ? "" : "s"} and
                  all time tracked on them. It can&apos;t be undone.
                </p>
              )
            }
            confirmLabel="Delete client"
            destructive
            action={deleteClient.bind(null, client.id)}
            redirectTo="/clients"
          />
        </div>
      </div>

      <Figures
        items={[
          { label: "Paid", value: formatTotals(paid, settings.currency), note: "All invoices paid by this client" },
          { label: "Outstanding", value: formatTotals(outstanding, settings.currency), note: "Sent and not yet paid" },
          {
            label: "Projects",
            value: client.projects.length,
            note: `${invoiceCount} invoice${invoiceCount === 1 ? "" : "s"}`,
          },
        ]}
      />

      <Tabs defaultValue="projects" className="w-full">
        <TabsList>
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
        </TabsList>
        <TabsContent value="projects">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Project</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {client.projects.map((project) => (
                <TableRow key={project.id}>
                  <TableCell className="font-medium">{project.name}</TableCell>
                  <TableCell className="text-muted-foreground">Updated {formatDistanceToNow(project.updatedAt)} ago</TableCell>
                </TableRow>
              ))}
              {client.projects.length === 0 && <TableEmpty colSpan={2}>No projects yet.</TableEmpty>}
            </TableBody>
          </Table>
        </TabsContent>
        <TabsContent value="invoices">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Invoice</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {client.invoices.map((invoice) => (
                <TableRow key={invoice.id}>
                  <TableCell className="whitespace-nowrap font-medium">
                    <Link href={`/invoices/${invoice.id}`} className="underline-offset-4 hover:underline">{invoice.invoiceNumber}</Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">Due {formatDueDate(invoice.dueDate)}</TableCell>
                  <TableCell className="fig whitespace-nowrap text-right">{formatMoney(invoice.totalAmount, invoice.currency)}</TableCell>
                  <TableCell><InvoiceStatusBadge status={effectiveStatus(invoice.status, invoice.dueDate, today)} /></TableCell>
                </TableRow>
              ))}
              {invoiceCount === 0 && <TableEmpty colSpan={4}>No invoices yet.</TableEmpty>}
            </TableBody>
          </Table>
        </TabsContent>
      </Tabs>
    </div>
  );
}
