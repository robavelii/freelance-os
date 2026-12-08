"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { pageArgs, parsePage } from "@/lib/pagination";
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

export async function getTimeEntries(page = 1) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  // Finished entries only: the running one belongs to the timer.
  const where = { project: { client: { userId } }, endTime: { not: null } };
  const [entries, total] = await Promise.all([
    prisma.timeEntry.findMany({
      where,
      orderBy: [{ startTime: "desc" }, { id: "desc" }],
      include: { project: { include: { client: true } } },
      ...pageArgs(parsePage(String(page)), 50),
    }),
    prisma.timeEntry.count({ where }),
  ]);

  // Convert Decimal to number for client component serialization
  const rows = entries.map(entry => ({
    ...entry,
    project: {
      ...entry.project,
      hourlyRate: entry.project.hourlyRate ? Number(entry.project.hourlyRate) : null,
    }
  }));
  return { entries: rows, total };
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

/*
 * The timer lives on the server: a running timer is a time entry with no
 * end time. It survives a reload, and a second device sees the same one.
 * At most one runs per user.
 */

const timerFields = z.object({
  projectId: idSchema,
  description: text(1000),
});

export interface RunningTimer {
  id: string;
  projectId: string;
  description: string;
  startTime: Date;
}

/** The user's running timer, if any. */
export async function getRunningTimer(): Promise<RunningTimer | null> {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const entry = await prisma.timeEntry.findFirst({
    where: { endTime: null, project: { client: { userId } } },
    orderBy: { startTime: "desc" },
    select: { id: true, projectId: true, description: true, startTime: true },
  });
  return entry && { ...entry, description: entry.description ?? "" };
}

/**
 * Starts the timer now. `startedAt` carries over a timer the old browser-only
 * version left in localStorage; it may be up to 7 days back, never ahead.
 */
export async function startTimer(input: { projectId: string; description?: string; startedAt?: Date }) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };

  const parsed = timerFields.safeParse(input);
  if (!parsed.success) return { message: "Pick a project first" };

  const now = Date.now();
  let startTime = new Date(now);
  if (input.startedAt !== undefined) {
    const started = dateInput.safeParse(input.startedAt);
    if (!started.success || started.data.getTime() > now || now - started.data.getTime() > MAX_ENTRY_MS) {
      return { message: "Invalid start time" };
    }
    startTime = started.data;
  }

  const project = await prisma.project.findFirst({
    where: { id: parsed.data.projectId, client: { userId } },
    select: { id: true },
  });
  if (!project) return { message: "Invalid project" };

  // A per-user lock, so two starts at once (two tabs, two devices) can't
  // both see "nothing running" and start two timers.
  const started = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"timer:" + userId}))`;
    const running = await tx.timeEntry.findFirst({
      where: { endTime: null, project: { client: { userId } } },
      select: { id: true },
    });
    if (running) return null;
    return tx.timeEntry.create({
      data: { projectId: project.id, description: parsed.data.description, startTime },
      select: { id: true, projectId: true, description: true, startTime: true },
    });
  });

  revalidatePath("/timer");
  if (!started) return { message: "A timer is already running. Reload to see it." };
  return { success: true, message: "Timer started", timer: { ...started, description: started.description ?? "" } };
}

/** Changes what the running timer is for, without stopping it. */
export async function updateTimer(id: string, input: { projectId: string; description?: string }) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };

  const parsed = timerFields.safeParse(input);
  if (!idSchema.safeParse(id).success || !parsed.success) return { message: "Invalid data" };

  const project = await prisma.project.findFirst({
    where: { id: parsed.data.projectId, client: { userId } },
    select: { id: true },
  });
  if (!project) return { message: "Invalid project" };

  const { count } = await prisma.timeEntry.updateMany({
    where: { id, endTime: null, project: { client: { userId } } },
    data: { projectId: project.id, description: parsed.data.description ?? null },
  });
  if (count === 0) return { message: "This timer isn't running any more." };
  return { success: true, message: "Timer updated" };
}

/** Stops the running timer and saves it as a time entry. */
export async function stopTimer(id: string) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };
  if (!idSchema.safeParse(id).success) return { message: "Timer not found" };

  const entry = await prisma.timeEntry.findFirst({
    where: { id, endTime: null, project: { client: { userId } } },
    select: { startTime: true },
  });
  if (!entry) return { message: "This timer was already stopped." };

  const endTime = new Date();
  const duration = Math.max(0, Math.round((endTime.getTime() - entry.startTime.getTime()) / 1000));
  // Conditional on still running: of two stops at once, one saves it.
  const { count } = await prisma.timeEntry.updateMany({
    where: { id, endTime: null },
    data: { endTime, duration },
  });
  if (count === 0) return { message: "This timer was already stopped." };

  revalidatePath("/timer");
  revalidatePath("/dashboard");
  const long = duration > 24 * 60 * 60;
  return {
    success: true,
    message: long ? "Saved. It ran for over a day: check the entry and edit it if needed." : "Time entry saved",
  };
}

/** Throws the running timer away without saving. */
export async function discardTimer(id: string) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };
  if (!idSchema.safeParse(id).success) return { message: "Timer not found" };

  const { count } = await prisma.timeEntry.deleteMany({
    where: { id, endTime: null, project: { client: { userId } } },
  });
  revalidatePath("/timer");
  if (count === 0) return { message: "This timer was already stopped." };
  return { success: true, message: "Timer discarded" };
}
