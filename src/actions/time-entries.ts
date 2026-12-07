"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dateInput, id as idSchema, text } from "@/lib/validation";

/** Longest single entry: a week. Anything longer is a timer left running. */
const MAX_ENTRY_MS = 7 * 24 * 60 * 60 * 1000;
/** Clock skew allowed between the browser and the server. */
const FUTURE_SLACK_MS = 5 * 60 * 1000;

const entryFields = z
  .object({
    projectId: idSchema,
    description: text(1000),
    startTime: dateInput,
    endTime: dateInput,
  })
  .refine((e) => e.endTime > e.startTime, { path: ["endTime"], message: "End must be after start" })
  .refine((e) => e.endTime.getTime() - e.startTime.getTime() <= MAX_ENTRY_MS, { path: ["endTime"], message: "An entry can be at most 7 days" })
  .refine((e) => e.endTime.getTime() <= Date.now() + FUTURE_SLACK_MS, { path: ["endTime"], message: "End can't be in the future" });

const timeEntrySchema = entryFields;

const updateTimeEntrySchema = z.intersection(entryFields, z.object({ id: idSchema }));

export async function getTimeEntries() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const entries = await prisma.timeEntry.findMany({
    where: { project: { client: { userId } } },
    orderBy: { startTime: "desc" },
    include: { project: { include: { client: true } } }
  });

  // Convert Decimal to number for client component serialization
  return entries.map(entry => ({
    ...entry,
    project: {
      ...entry.project,
      hourlyRate: entry.project.hourlyRate ? Number(entry.project.hourlyRate) : null,
    }
  }));
}

export async function createTimeEntry(data: z.infer<typeof timeEntrySchema>) {
    const { userId } = await auth();
    if (!userId) return { message: "Unauthorized" };

    const parsed = timeEntrySchema.safeParse(data);
    if (!parsed.success) {
        return { message: "Invalid data", errors: parsed.error.flatten().fieldErrors };
    }

    // Verify project belongs to user
    const project = await prisma.project.findFirst({
        where: { id: parsed.data.projectId, client: { userId } }
    });

    if (!project) return { message: "Invalid project" };

    try {
        await prisma.timeEntry.create({
            data: {
                projectId: parsed.data.projectId,
                description: parsed.data.description,
                startTime: parsed.data.startTime,
                endTime: parsed.data.endTime,
                duration: Math.round((parsed.data.endTime.getTime() - parsed.data.startTime.getTime()) / 1000)
            }
        });
        revalidatePath("/timer");
        return { success: true, message: "Time entry saved" };
    } catch (e) {
        return { message: "Failed to save time entry" };
    }
}

export async function updateTimeEntry(data: z.infer<typeof updateTimeEntrySchema>) {
    const { userId } = await auth();
    if (!userId) return { message: "Unauthorized" };

    const parsed = updateTimeEntrySchema.safeParse(data);
    if (!parsed.success) {
        return { message: "Invalid data", errors: parsed.error.flatten().fieldErrors };
    }

    // Verify time entry belongs to user
    const existingEntry = await prisma.timeEntry.findFirst({
        where: { 
            id: parsed.data.id, 
            project: { client: { userId } } 
        }
    });

    if (!existingEntry) return { message: "Time entry not found" };

    // Verify new project belongs to user
    const project = await prisma.project.findFirst({
        where: { id: parsed.data.projectId, client: { userId } }
    });

    if (!project) return { message: "Invalid project" };

    try {
        await prisma.timeEntry.update({
            where: { id: parsed.data.id },
            data: {
                projectId: parsed.data.projectId,
                description: parsed.data.description,
                startTime: parsed.data.startTime,
                endTime: parsed.data.endTime,
                duration: Math.round((parsed.data.endTime.getTime() - parsed.data.startTime.getTime()) / 1000)
            }
        });
        revalidatePath("/timer");
        return { success: true, message: "Time entry updated" };
    } catch (e) {
        return { message: "Failed to update time entry" };
    }
}

export async function deleteTimeEntry(id: string) {
    const { userId } = await auth();
    if (!userId) return { message: "Unauthorized" };
    if (!idSchema.safeParse(id).success) return { message: "Time entry not found" };

    // Verify time entry belongs to user
    const existingEntry = await prisma.timeEntry.findFirst({
        where: { 
            id, 
            project: { client: { userId } } 
        }
    });

    if (!existingEntry) return { message: "Time entry not found" };

    try {
        await prisma.timeEntry.delete({
            where: { id }
        });
        revalidatePath("/timer");
        return { success: true, message: "Time entry deleted" };
    } catch (e) {
        return { message: "Failed to delete time entry" };
    }
}
