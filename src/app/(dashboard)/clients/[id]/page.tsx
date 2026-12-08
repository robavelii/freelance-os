import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { formatDistanceToNow } from "date-fns";
import { Trash2 } from "lucide-react";
import { deleteClient, getClientById } from "@/actions/clients";
import { ClientDialog } from "@/components/client-dialog";
import { ConfirmAction } from "@/components/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
          <h1 className="text-3xl font-bold tracking-tight">{client.name}</h1>
          <div className="text-muted-foreground">
            {client.company && <span>{client.company}</span>}
            {client.company && client.email && <span> • </span>}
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
                <Trash2 className="mr-2 h-4 w-4" /> Delete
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

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Paid</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatTotals(paid, settings.currency)}</div>
            <p className="text-xs text-muted-foreground">All invoices paid by this client</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Outstanding</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatTotals(outstanding, settings.currency)}</div>
            <p className="text-xs text-muted-foreground">Sent and not yet paid</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Projects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{client.projects.length}</div>
            <p className="text-xs text-muted-foreground">{invoiceCount} invoice{invoiceCount === 1 ? "" : "s"}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="projects" className="w-full">
        <TabsList>
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
        </TabsList>
        <TabsContent value="projects" className="space-y-4">
          {client.projects.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">No projects yet.</div>
          ) : (
            <div className="grid gap-4">
              {client.projects.map((project) => (
                <Card key={project.id}>
                  <CardHeader>
                    <CardTitle>{project.name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">Updated {formatDistanceToNow(project.updatedAt)} ago</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="invoices" className="space-y-4">
          {invoiceCount === 0 ? (
            <div className="text-center py-10 text-muted-foreground">No invoices yet.</div>
          ) : (
            <div className="grid gap-4">
              {client.invoices.map((invoice) => {
                const status = effectiveStatus(invoice.status, invoice.dueDate, today);
                return (
                  <Link key={invoice.id} href={`/invoices/${invoice.id}`}>
                    <Card className="hover:border-primary transition-colors">
                      <CardContent className="flex items-center justify-between p-4">
                        <div>
                          <p className="font-medium">{invoice.invoiceNumber}</p>
                          <p className="text-sm text-muted-foreground">Due {formatDueDate(invoice.dueDate)}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span className="font-bold">{formatMoney(invoice.totalAmount, invoice.currency)}</span>
                          <Badge variant={status === "OVERDUE" ? "destructive" : "secondary"}>{status}</Badge>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
