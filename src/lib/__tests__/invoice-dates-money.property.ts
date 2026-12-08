/**
 * Tests of the real modules (not copies): due dates, effective status,
 * durations and money formatting.
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  dateInputValue,
  daysOverdue,
  daysUntilDue,
  effectiveStatus,
  formatDuration,
  startOfUtcDay,
} from "../invoice-status";
import { formatMoney, formatTotals, sortTotals } from "../money";

const due = (s: string) => new Date(`${s}T00:00:00Z`);

describe("due dates", () => {
  const today = startOfUtcDay(new Date("2026-12-08T23:30:00Z"));

  it("is not overdue on the due date itself", () => {
    expect(daysUntilDue(due("2026-12-08"), today)).toBe(0);
    expect(daysOverdue(due("2026-12-08"), today)).toBe(0);
    expect(effectiveStatus("SENT", due("2026-12-08"), today)).toBe("SENT");
  });

  it("is overdue from the day after", () => {
    expect(daysOverdue(due("2026-12-07"), today)).toBe(1);
    expect(effectiveStatus("VIEWED", due("2026-12-07"), today)).toBe("OVERDUE");
  });

  it("never turns paid, void or draft invoices overdue", () => {
    for (const status of ["PAID", "VOID", "DRAFT"] as const) {
      expect(effectiveStatus(status, due("2020-01-01"), today)).toBe(status);
    }
  });

  it("counts whole days across month and year ends", () => {
    fc.assert(
      fc.property(fc.integer({ min: -800, max: 800 }), (days) => {
        const dueDate = new Date(today.getTime() + days * 86_400_000);
        expect(daysUntilDue(dueDate, today)).toBe(days);
        expect(daysOverdue(dueDate, today)).toBe(Math.max(0, -days));
      })
    );
  });

  it("starts the dialog's due date the payment terms out", () => {
    expect(dateInputValue(30, new Date("2026-12-08T22:00:00Z"))).toBe("2027-01-07");
    expect(dateInputValue(0, new Date("2026-12-08T00:00:00Z"))).toBe("2026-12-08");
  });
});

describe("formatDuration", () => {
  it("keeps hours past 24", () => {
    expect(formatDuration(26 * 3600 + 3 * 60 + 10)).toBe("26:03:10");
    expect(formatDuration(59)).toBe("0:00:59");
  });

  it("round-trips any whole number of seconds", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10_000_000 }), (seconds) => {
        const [h, m, s] = formatDuration(seconds).split(":").map(Number);
        expect(h * 3600 + m * 60 + s).toBe(seconds);
      })
    );
  });
});

describe("money", () => {
  it("formats in the invoice's currency", () => {
    expect(formatMoney("1234.5", "USD")).toBe("$1,234.50");
    expect(formatMoney("1234.5", "EUR")).toBe("€1,234.50");
    expect(formatMoney(500, "JPY")).toBe("¥500");
  });

  it("never adds currencies together", () => {
    const totals = [
      { currency: "EUR", amount: "300" },
      { currency: "USD", amount: "1200" },
    ];
    expect(formatTotals(totals, "USD")).toBe("€300.00 + $1,200.00");
    expect(formatTotals(sortTotals(totals, "USD"), "USD")).toBe("$1,200.00 + €300.00");
    expect(formatTotals([], "GBP")).toBe("£0.00");
  });
});
