"use client";

import * as React from "react";
import Link from "next/link";
import type { FinanceLedgerEntry } from "@/lib/finance-rollup";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  expenseCategoryLabels,
  lineDestinationLabels,
  plainLabel,
  saleSourceTypeLabels,
} from "@/lib/labels";

interface FinancesLedgerFilterProps {
  entries: FinanceLedgerEntry[];
  unitOptions: { key: string; name: string; unitType: string }[];
  currency: string;
  farmId?: string;
}

const extraCategoryLabels: Record<string, string> = {
  ...saleSourceTypeLabels,
  ...lineDestinationLabels,
  ...expenseCategoryLabels,
  applied_crop_stock: "Applied crop stock",
  applied_feed_stock: "Applied feed stock",
  labor_allocation: "Labor allocation",
  machinery_usage: "Machinery usage",
};

export function FinancesLedgerFilter({
  entries,
  unitOptions,
  currency,
  farmId,
}: FinancesLedgerFilterProps) {
  const [selectedUnit, setSelectedUnit] = React.useState<string>("all");
  const [entryFilter, setEntryFilter] = React.useState<
    "all" | "income" | "expense"
  >("all");

  const filtered = React.useMemo(() => {
    return entries.filter((e) => {
      if (selectedUnit !== "all" && e.unitKey !== selectedUnit) {
        return false;
      }
      if (entryFilter !== "all" && e.entryType !== entryFilter) {
        return false;
      }
      return true;
    });
  }, [entries, selectedUnit, entryFilter]);

  const filteredIncome = React.useMemo(
    () =>
      filtered
        .filter((e) => e.entryType === "income")
        .reduce((acc, e) => acc + e.amountNet, 0),
    [filtered]
  );

  const filteredExpenses = React.useMemo(
    () =>
      filtered
        .filter((e) => e.entryType === "expense")
        .reduce((acc, e) => acc + e.amountNet, 0),
    [filtered]
  );

  const filteredNet = filteredIncome - filteredExpenses;

  return (
    <Card>
      <CardHeader className="border-b border-line">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <CardTitle>Income &amp; expense ledger</CardTitle>
            <CardDescription>
              Inspect every sale, direct purchase, general expense, and applied
              stock cost by crop or animal enterprise (net of tax).
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={selectedUnit} onValueChange={setSelectedUnit}>
              <SelectTrigger
                aria-label="Filter by crop or animal enterprise"
                className="h-8 w-56 text-xs"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All crops &amp; animals</SelectItem>
                {unitOptions.map((u) => (
                  <SelectItem key={u.key} value={u.key}>
                    {u.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={entryFilter}
              onValueChange={(val) =>
                setEntryFilter(val as "all" | "income" | "expense")
              }
            >
              <SelectTrigger
                aria-label="Filter by entry type"
                className="h-8 w-36 text-xs"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All entries</SelectItem>
                <SelectItem value="income">Income only</SelectItem>
                <SelectItem value="expense">Expenses only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        <div className="grid grid-cols-1 gap-3 border border-line bg-surface p-3 text-xs sm:grid-cols-3">
          <div>
            <p className="text-muted">Filtered income</p>
            <p className="text-sm font-semibold tabular-nums text-ink-strong">
              {formatCurrency(filteredIncome, currency)}
            </p>
          </div>
          <div>
            <p className="text-muted">Filtered expenses</p>
            <p className="text-sm font-semibold tabular-nums text-ink-strong">
              {formatCurrency(filteredExpenses, currency)}
            </p>
          </div>
          <div>
            <p className="text-muted">Filtered net</p>
            <p className="text-sm font-semibold tabular-nums text-ink-strong">
              {formatCurrency(filteredNet, currency)}
            </p>
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="py-4 text-sm text-muted">
            No income or expense entries match this filter yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line-strong text-xs font-medium text-muted">
                  <th scope="col" className="py-2 pe-4 text-start">
                    Date
                  </th>
                  <th scope="col" className="py-2 pe-4 text-start">
                    Crop / Animal
                  </th>
                  <th scope="col" className="py-2 pe-4 text-start">
                    Type
                  </th>
                  <th scope="col" className="py-2 pe-4 text-start">
                    Description
                  </th>
                  <th scope="col" className="py-2 pe-4 text-start">
                    Counterparty
                  </th>
                  <th scope="col" className="py-2 text-end">
                    Net amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry) => (
                  <tr
                    key={entry.id}
                    className="border-b border-line last:border-b-0"
                  >
                    <td className="whitespace-nowrap py-3 pe-4 text-xs text-muted">
                      {formatDate(entry.date)}
                    </td>
                    <td className="py-3 pe-4 text-xs font-medium text-ink-strong">
                      {entry.unitName}
                    </td>
                    <td className="py-3 pe-4 text-xs text-muted">
                      {plainLabel(extraCategoryLabels, entry.category)}
                    </td>
                    <td className="py-3 pe-4">
                      <span className="font-medium text-ink-strong">
                        {entry.description}
                      </span>
                      {entry.linkedTarget && (
                        farmId && entry.cropPlantingId ? (
                          <Link
                            href={`/dashboard/${farmId}/crops/${entry.cropPlantingId}`}
                            className="block text-xs text-muted underline-offset-4 hover:text-ink-strong hover:underline"
                          >
                            {entry.linkedTarget}
                          </Link>
                        ) : farmId && entry.livestockGroupId ? (
                          <Link
                            href={`/dashboard/${farmId}/livestock/${entry.livestockGroupId}`}
                            className="block text-xs text-muted underline-offset-4 hover:text-ink-strong hover:underline"
                          >
                            {entry.linkedTarget}
                          </Link>
                        ) : (
                          <span className="block text-xs text-muted">
                            {entry.linkedTarget}
                          </span>
                        )
                      )}
                    </td>
                    <td className="py-3 pe-4 text-xs text-muted">
                      {entry.counterparty}
                    </td>
                    <td className="whitespace-nowrap py-3 text-end font-medium tabular-nums text-ink-strong">
                      {entry.entryType === "income" ? "+" : "-"}
                      {formatCurrency(entry.amountNet, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
