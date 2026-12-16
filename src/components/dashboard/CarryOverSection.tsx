"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import {
  PAYMENT_HISTORY_STARTS,
  carryOverFor,
  totalPastDue,
  type CarryOver,
  type CarryOverItem,
  type CarryOverKind,
  type CarryOverTotal,
  type CarryOverYear,
} from "@/lib/dashboard/carryover";
import { fmtUsd, MONTH_LABELS } from "@/lib/dashboard/format";
import type { PendingQuotes } from "@/lib/quotes/pipeline";
import { kpiCardClass } from "./kpiCard";

const KIND_LABEL: Record<CarryOverKind, string> = {
  pushed: "Rescheduled",
  paid_late: "Collected late",
  past_due: "Past due",
};

const historyStartYear = Number(PAYMENT_HISTORY_STARTS.slice(0, 4));

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTH_LABELS[m - 1]} ${d}, ${y}`;
}

function Inline({ label, total, warn }: { label: string; total: CarryOverTotal; warn?: boolean }) {
  return (
    <span className="whitespace-nowrap">
      <span className={`tabular-nums ${warn && total.count > 0 ? "text-warning" : "text-ink"}`}>{fmtUsd(total.amount)}</span>{" "}
      <span className="text-ink/60">
        {label}
        {total.count > 0 ? ` (${total.count})` : ""}
      </span>
    </span>
  );
}

function Cell({ total, untracked }: { total: CarryOverTotal; untracked?: boolean }) {
  if (untracked && total.count === 0) {
    return (
      <span className="text-ink/40" title={`Date moves before ${fmtDate(PAYMENT_HISTORY_STARTS)} were never recorded`}>
        Not tracked
      </span>
    );
  }
  if (total.count === 0) return <span className="text-ink/30">—</span>;
  return (
    <span>
      <span className="tabular-nums text-ink">{fmtUsd(total.amount)}</span> <span className="text-ink/50">({total.count})</span>
    </span>
  );
}

function Details({ items }: { items: CarryOverItem[] }) {
  return (
    <table className="w-full border-collapse text-[12.5px]">
      <thead>
        <tr className="border-b border-line">
          <th className="px-2 py-1.5 text-left font-mono text-[10px] uppercase tracking-wide text-ink/50">Project</th>
          <th className="px-2 py-1.5 text-left font-mono text-[10px] uppercase tracking-wide text-ink/50">Payment</th>
          <th className="px-2 py-1.5 text-left font-mono text-[10px] uppercase tracking-wide text-ink/50">What happened</th>
          <th className="px-2 py-1.5 text-right font-mono text-[10px] uppercase tracking-wide text-ink/50">Was due</th>
          <th className="px-2 py-1.5 text-right font-mono text-[10px] uppercase tracking-wide text-ink/50">Now</th>
          <th className="px-2 py-1.5 text-right font-mono text-[10px] uppercase tracking-wide text-ink/50">Amount</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={`${item.milestoneId}:${item.kind}`} className="border-b border-line/60">
            <td className="px-2 py-1.5">
              <Link
                href={`/projects/${item.projectId}`}
                className="text-brand-primary underline decoration-brand-primary/30 underline-offset-2 hover:decoration-brand-primary"
              >
                {item.projectName}
              </Link>
            </td>
            <td className="px-2 py-1.5 text-ink/70">{item.paymentName}</td>
            <td className="px-2 py-1.5">
              <span className={item.kind === "past_due" ? "text-warning" : "text-ink/70"}>{KIND_LABEL[item.kind]}</span>
            </td>
            <td className="px-2 py-1.5 text-right tabular-nums text-ink/70">{fmtDate(item.originalDue)}</td>
            <td className="px-2 py-1.5 text-right tabular-nums text-ink/70">
              {item.kind === "paid_late" ? `paid ${fmtDate(item.paidDate)}` : item.kind === "past_due" ? "unpaid" : fmtDate(item.currentDue)}
            </td>
            <td className="px-2 py-1.5 text-right tabular-nums text-ink">{fmtUsd(item.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * One line: how much revenue is sliding between years and, for the owners, what is still quoted.
 * The carry-over part expands into the full breakdown by year.
 */
export function CarryOverSection({
  carryOver,
  currentYear,
  pendingQuotes,
}: {
  carryOver: CarryOver;
  currentYear: number;
  /** Owners only (Amy + Mariano); never passed for anyone else. */
  pendingQuotes: PendingQuotes | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const now = carryOverFor(carryOver, currentYear);
  const prior = carryOverFor(carryOver, currentYear - 1);
  const rows = carryOver.years.filter((y) => y.items.length > 0 || y.fromYear === currentYear);

  const priorCarried: CarryOverTotal = prior
    ? { amount: prior.pushed.amount + prior.paidLate.amount, count: prior.pushed.count + prior.paidLate.count }
    : { amount: 0, count: 0 };

  return (
    <div className={kpiCardClass(false)}>
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="font-mono text-[10.5px] uppercase tracking-wide text-ink/50">Carry-Over</span>
          <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs">
            <Inline label={`moved into ${currentYear + 1}`} total={now?.pushed ?? { amount: 0, count: 0 }} warn />
            <Inline label="past due" total={totalPastDue(carryOver)} warn />
            <Inline label={`carried into ${currentYear}`} total={priorCarried} />
          </div>
        </div>

        {pendingQuotes && (
          <Link
            href="/?tab=leads"
            className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-l border-line pl-6 hover:bg-canvas"
          >
            <span className="font-mono text-[10.5px] uppercase tracking-wide text-ink/50">Pending Quotes</span>
            <span className="font-mono text-xs">
              <span className="tabular-nums text-ink">{fmtUsd(pendingQuotes.total)}</span>{" "}
              <span className="text-ink/60">
                {plural(pendingQuotes.count, "project")}
                {pendingQuotes.contractOut.count > 0 && ` · ${pendingQuotes.contractOut.count} with contract out`}
              </span>
            </span>
          </Link>
        )}

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="ml-auto font-mono text-[10.5px] uppercase tracking-wide text-brand-primary underline underline-offset-2"
        >
          {expanded ? "Hide" : "Details"}
        </button>
      </div>

      {expanded && (
        <div className="mt-3">
          <div className="overflow-x-auto border border-line bg-surface">
            <table className="w-full min-w-[640px] border-collapse text-[13px]">
              <thead>
                <tr className="border-b-2 border-ink">
                  <th className="px-3 py-2 text-left font-mono text-[10.5px] uppercase tracking-wide text-ink/50">Year → Next</th>
                  <th className="px-3 py-2 text-right font-mono text-[10.5px] uppercase tracking-wide text-ink/50">Rescheduled out</th>
                  <th className="px-3 py-2 text-right font-mono text-[10.5px] uppercase tracking-wide text-ink/50">Collected late</th>
                  <th className="px-3 py-2 text-right font-mono text-[10.5px] uppercase tracking-wide text-ink/50">Past due now</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((y: CarryOverYear) => (
                  <Fragment key={y.fromYear}>
                    <tr className="border-b border-line hover:bg-canvas">
                      <td className="px-3 py-2 font-mono">
                        {y.fromYear} → {y.toYear}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[12.5px]">
                        <Cell total={y.pushed} untracked={y.fromYear < historyStartYear} />
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[12.5px]">
                        <Cell total={y.paidLate} />
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[12.5px]">
                        <Cell total={y.pastDue} />
                      </td>
                      <td className="px-3 py-2 text-right">
                        {y.items.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setOpen(open === y.fromYear ? null : y.fromYear)}
                            className="font-mono text-[10.5px] uppercase tracking-wide text-brand-primary underline underline-offset-2"
                          >
                            {open === y.fromYear ? "Hide" : "Payments"}
                          </button>
                        )}
                      </td>
                    </tr>
                    {open === y.fromYear && (
                      <tr className="border-b border-line bg-canvas">
                        <td colSpan={5} className="px-3 py-3">
                          <Details items={y.items} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11.5px] text-ink/50">
            Date moves are recorded automatically from now on. Moves before {fmtDate(PAYMENT_HISTORY_STARTS)} (the first backup) were
            never recorded, so earlier years only show payments that were actually collected a year after they were due.
          </p>
        </div>
      )}
    </div>
  );
}
