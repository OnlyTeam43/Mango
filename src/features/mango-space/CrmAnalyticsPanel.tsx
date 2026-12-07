"use client";

import React, { useMemo } from "react";
import type { CrmRecord } from "@/types/workspace";
import { CRM_STAGES, formatInrCompact } from "./constants";

interface CrmAnalyticsPanelProps {
  records: CrmRecord[];
}

export function CrmAnalyticsPanel({ records }: CrmAnalyticsPanelProps) {
  const stats = useMemo(() => {
    const totalPipeline = records.reduce(
      (sum, r) => sum + (r.dealValueNumeric || 0),
      0
    );
    const weightedForecast = records.reduce(
      (sum, r) =>
        sum + Math.round((r.dealValueNumeric || 0) * ((r.probability ?? 0) / 100)),
      0
    );
    const wonValue = records
      .filter((r) => r.stage === "won")
      .reduce((sum, r) => sum + (r.dealValueNumeric || 0), 0);
    const wonCount = records.filter((r) => r.stage === "won").length;
    const today = new Date().toISOString().slice(0, 10);
    const dueCount = records.filter(
      (r) =>
        r.stage !== "won" &&
        r.followUpDate &&
        r.followUpDate <= today
    ).length;

    return {
      totalPipeline,
      weightedForecast,
      wonValue,
      wonCount,
      dueCount,
      totalCount: records.length,
    };
  }, [records]);

  const stageBreakdown = useMemo(() => {
    return CRM_STAGES.map((stage) => {
      const items = records.filter((r) => r.stage === stage.id);
      const rawValue = items.reduce(
        (sum, r) => sum + (r.dealValueNumeric || 0),
        0
      );
      const weightedValue = items.reduce(
        (sum, r) =>
          sum + Math.round((r.dealValueNumeric || 0) * ((r.probability ?? 0) / 100)),
        0
      );
      return {
        ...stage,
        count: items.length,
        rawValue,
        weightedValue,
      };
    });
  }, [records]);

  const propertyBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; value: number }>();
    for (const r of records) {
      const key = r.propertyType || "Real Estate";
      const prev = map.get(key) ?? { count: 0, value: 0 };
      map.set(key, {
        count: prev.count + 1,
        value: prev.value + (r.dealValueNumeric || 0),
      });
    }
    return Array.from(map.entries())
      .map(([label, data]) => ({ label, ...data }))
      .sort((a, b) => b.value - a.value);
  }, [records]);

  return (
    <div className="space-y-4">
      {/* Compact Commercial KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Total Pipeline
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--text-primary)]">
            {formatInrCompact(stats.totalPipeline)}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Across {stats.totalCount} records
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Weighted Forecast
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[#FF9F0A]">
            {formatInrCompact(stats.weightedForecast)}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Probability-adjusted
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Closed / Won
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[#30D158]">
            {formatInrCompact(stats.wonValue)}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {stats.wonCount} active / closed deals
          </p>
        </div>

        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Follow-ups Due
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[#FF375F]">
            {stats.dueCount}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Today or overdue
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Stage Forecast Table */}
        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-7">
          <div className="grid grid-cols-12 gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <span className="col-span-4">Pipeline Stage</span>
            <span className="col-span-2 text-right">Deals</span>
            <span className="col-span-3 text-right">Pipeline</span>
            <span className="col-span-3 text-right">Weighted</span>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {stageBreakdown.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-12 items-center gap-2 px-4 py-2.5 text-xs"
              >
                <div className="col-span-4 flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: row.color }}
                  />
                  <span className="font-medium text-[var(--text-primary)]">
                    {row.label}
                  </span>
                </div>
                <span className="col-span-2 text-right tabular-nums text-[var(--text-secondary)]">
                  {row.count}
                </span>
                <span className="col-span-3 text-right tabular-nums text-[var(--text-primary)]">
                  {formatInrCompact(row.rawValue)}
                </span>
                <span className="col-span-3 text-right font-semibold tabular-nums text-[#FF9F0A]">
                  {formatInrCompact(row.weightedValue)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Property Type Breakdown */}
        <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-5">
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            By Property Type &amp; Vertical
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {propertyBreakdown.map((item) => {
              const pct =
                stats.totalPipeline > 0
                  ? Math.round((item.value / stats.totalPipeline) * 100)
                  : 0;
              return (
                <div key={item.label} className="space-y-1.5 px-4 py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-[var(--text-primary)]">
                      {item.label} ({item.count})
                    </span>
                    <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatInrCompact(item.value)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                    <div
                      className="h-full rounded-full bg-[#FF9F0A]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
