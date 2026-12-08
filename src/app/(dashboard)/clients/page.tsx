import { getClients } from "@/actions/clients";
import { ClientDialog } from "@/components/client-dialog";
import { ExportCSVButton } from "@/components/export-csv-button";
import { PageHeader } from "@/components/page-header";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";

export default async function ClientsPage() {
  const clients = await getClients();

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Clients">
        <ExportCSVButton endpoint="clients" />
        <ClientDialog />
      </PageHeader>

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Name</TableHead>
            <TableHead className="hidden md:table-cell">Company</TableHead>
            <TableHead className="hidden lg:table-cell">Email</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Projects</TableHead>
            <TableHead className="text-right">Invoices</TableHead>
            <TableHead className="hidden md:table-cell">Added</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {clients.map((client) => (
            <TableRow key={client.id}>
              <TableCell className="font-medium">
                <Link href={`/clients/${client.id}`} className="underline-offset-4 hover:underline">
                  {client.name}
                </Link>
                {client.company && <span className="block text-xs font-normal text-muted-foreground md:hidden">{client.company}</span>}
              </TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">{client.company || "No company"}</TableCell>
              <TableCell className="hidden text-muted-foreground lg:table-cell">{client.email}</TableCell>
              <TableCell className="fig hidden text-right sm:table-cell">{client._count.projects}</TableCell>
              <TableCell className="fig text-right">{client._count.invoices}</TableCell>
              <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">
                {formatDistanceToNow(client.createdAt)} ago
              </TableCell>
            </TableRow>
          ))}
          {clients.length === 0 && <TableEmpty colSpan={6}>No clients found. Add one to get started.</TableEmpty>}
        </TableBody>
      </Table>
    </div>
  );
}
