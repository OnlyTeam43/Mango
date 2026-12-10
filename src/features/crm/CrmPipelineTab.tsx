"use client";

import React, { useState } from "react";
import { AlertTriangle, Plus } from "lucide-react";
import { generateId } from "@/lib/utils";
import type { CrmPlatformState } from "@/types/crmPlatform";

interface CrmPipelineTabProps {
  state: CrmPlatformState;
  onChangeState: (next: CrmPlatformState) => void;
}

export function CrmPipelineTab({ state, onChangeState }: CrmPipelineTabProps) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [contactId, setContactId] = useState(state.contacts[0]?.id ?? "");
  const [value, setValue] = useState("49990");
  const [closeDate, setCloseDate] = useState("2026-12-25");

  const handleAddDeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    onChangeState({
      ...state,
      deals: [
        {
          id: generateId("deal"),
          title: title.trim(),
          contactId,
          stageId: state.stages[0]?.id ?? "new_lead",
          value: Number(value) || 0,
          probability: state.stages[0]?.probability ?? 15,
          expectedCloseDate: closeDate,
          ownerId: state.team[0]?.id ?? "tm_aarav",
          lastActivityAt: now,
          stalledAlert: false,
          createdAt: now,
          updatedAt: now,
        },
        ...state.deals,
      ],
    });
    setTitle("");
    setAdding(false);
  };

  const handleStageChange = (dealId: string, stageId: string) => {
    const stageMeta = state.stages.find((s) => s.id === stageId);
    const lostReason =
      stageId === "lost"
        ? "Pricing / competitor evaluation"
        : undefined;

    onChangeState({
      ...state,
      deals: state.deals.map((d) =>
        d.id === dealId
          ? {
              ...d,
              stageId,
              probability: stageMeta?.probability ?? d.probability,
              lostReason: stageId === "lost" ? d.lostReason || lostReason : undefined,
              lastActivityAt: new Date().toISOString(),
              stalledAlert: false,
              updatedAt: new Date().toISOString(),
            }
          : d
      ),
    });
  };

  const stalledCount = state.deals.filter((d) => d.stalledAlert).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-semibold text-[var(--text-primary)]">
            {state.deals.length} Deals
          </span>
          {stalledCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#FF375F]/15 px-2.5 py-1 text-[11px] font-semibold text-[#FF375F]">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {stalledCount} Stalled Deal Alert
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FF9F0A] px-3.5 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Deal</span>
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleAddDeal}
          className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-4"
        >
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Deal title *"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <select
            value={contactId}
            onChange={(e) => setContactId(e.target.value)}
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          >
            {state.contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Value (₹)"
            className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={closeDate}
              onChange={(e) => setCloseDate(e.target.value)}
              className="h-9 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs"
            />
            <button
              type="submit"
              className="h-9 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {/* Horizontal Kanban Board */}
      <div className="flex gap-3 overflow-x-auto pb-3">
        {state.stages.map((stage) => {
          const stageDeals = state.deals.filter((d) => d.stageId === stage.id);
          const stageTotal = stageDeals.reduce((s, d) => s + d.value, 0);
          return (
            <div
              key={stage.id}
              className="w-[265px] shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: stage.color }}
                  />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {stage.label}
                  </span>
                </div>
                <span className="text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
                  ₹{stageTotal.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="mt-2.5 space-y-2.5">
                {stageDeals.map((deal) => {
                  const contact = state.contacts.find((c) => c.id === deal.contactId);
                  return (
                    <div
                      key={deal.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                    >
                      <p className="font-semibold text-[var(--text-primary)]">
                        {deal.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        {contact?.name ?? "Lead"} · Close {deal.expectedCloseDate}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="font-semibold tabular-nums text-[#FF9F0A]">
                          ₹{deal.value.toLocaleString("en-IN")}
                        </span>
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {deal.probability}% prob
                        </span>
                      </div>

                      {deal.stalledAlert && (
                        <p className="mt-1.5 text-[10px] font-semibold text-[#FF375F]">
                          Stalled &gt; 3 days — follow up needed
                        </p>
                      )}
                      {deal.lostReason && (
                        <p className="mt-1.5 text-[10px] text-[#FF375F]">
                          Lost: {deal.lostReason}
                        </p>
                      )}

                      <select
                        value={deal.stageId}
                        onChange={(e) => handleStageChange(deal.id, e.target.value)}
                        aria-label={`Stage for ${deal.title}`}
                        className="mt-2 h-7 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] text-[var(--text-primary)]"
                      >
                        {state.stages.map((s) => (
                          <option key={s.id} value={s.id}>
                            Move to: {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
                {stageDeals.length === 0 && (
                  <p className="py-4 text-center text-[11px] text-[var(--text-secondary)]">
                    No deals
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
