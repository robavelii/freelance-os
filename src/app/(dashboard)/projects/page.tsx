import { getProjects } from "@/actions/projects";
import { getClients } from "@/actions/clients";
import { ProjectDialog } from "@/components/project-dialog";
import { EditProjectDialog } from "@/components/edit-project-dialog";
import { ProjectStatusFilter } from "@/components/project-status-filter";
import { ProjectStatusBadge } from "@/components/invoice-status-badge";
import { PageHeader } from "@/components/page-header";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDistanceToNow } from "date-fns";

interface Props {
  searchParams: Promise<{ status?: string }>;
}

export default async function ProjectsPage({ searchParams }: Props) {
  const { status } = await searchParams;
  const allProjects = await getProjects();
  const clients = await getClients();

  // Filter projects by status
  const projects = status
    ? allProjects.filter((p) => p.status === status)
    : allProjects;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Projects">
        <ProjectDialog clients={clients} />
      </PageHeader>

      <ProjectStatusFilter />

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Project</TableHead>
            <TableHead className="hidden sm:table-cell">Client</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="hidden text-right lg:table-cell">Rate</TableHead>
            <TableHead className="hidden text-right md:table-cell">Time Entries</TableHead>
            <TableHead className="hidden lg:table-cell">Updated</TableHead>
            <TableHead><span className="sr-only">Edit</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {projects.map((project) => (
            <TableRow key={project.id}>
              <TableCell className="font-medium">
                {project.name}
                <span className="block text-xs font-normal text-muted-foreground sm:hidden">{project.client.name}</span>
              </TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">{project.client.name}</TableCell>
              <TableCell><ProjectStatusBadge status={project.status} /></TableCell>
              <TableCell className="fig hidden whitespace-nowrap text-right lg:table-cell">
                {project.hourlyRate ? `$${Number(project.hourlyRate)}/hr` : ""}
              </TableCell>
              <TableCell className="fig hidden text-right md:table-cell">{project._count.timeEntries}</TableCell>
              <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                {formatDistanceToNow(project.updatedAt)} ago
              </TableCell>
              <TableCell className="w-12 py-1 text-right">
                <EditProjectDialog project={project} clients={clients} />
              </TableCell>
            </TableRow>
          ))}
          {projects.length === 0 && (
            <TableEmpty colSpan={7}>No projects found. Create one to start tracking time.</TableEmpty>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
