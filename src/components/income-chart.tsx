"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { MonthlyIncome } from "@/lib/analytics";

interface IncomeChartProps {
  data: MonthlyIncome[];
  currency?: string;
}

export function IncomeChart({ data, currency = "USD" }: IncomeChartProps) {
  // Format month labels (e.g., "2025-01" -> "Jan")
  const formattedData = data.map((item) => {
    const [year, month] = item.month.split("-");
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return {
      ...item,
      label: date.toLocaleDateString("en-US", { month: "short" }),
    };
  });

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  // Axis ticks stay short ($4.5K) so the bars keep the width on a phone.
  const formatTick = (value: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency, notation: "compact", maximumFractionDigits: 1 }).format(value);

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={formattedData} margin={{ top: 10, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tickFormatter={formatTick}
          tick={{ fontSize: 12, fill: "var(--muted-foreground)", fontFamily: "var(--font-outlier)" }}
          tickLine={false}
          axisLine={false}
          width={56}
        />
        <Tooltip
          formatter={(value: number) => [formatCurrency(value), "Income"]}
          cursor={{ fill: "var(--muted)" }}
          contentStyle={{
            backgroundColor: "var(--popover)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-input)",
            color: "var(--popover-foreground)",
            fontFamily: "var(--font-outlier)",
          }}
          labelStyle={{ color: "var(--foreground)", fontFamily: "var(--font-body)" }}
        />
        <Bar
          dataKey="amount"
          fill="var(--chart-1)"
          radius={[3, 3, 0, 0]}
          maxBarSize={40}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
