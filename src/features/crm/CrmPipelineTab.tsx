"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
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
    onChangeState({
      ...state,
      deals: state.deals.map((d) =>
        d.id === dealId
          ? {
              ...d,
              stageId,
              probability: stageMeta?.probability ?? d.probability,
              lostReason:
                stageId === "lost"
                  ? d.lostReason || "Pricing / timing"
                  : undefined,
              lastActivityAt: new Date().toISOString(),
              stalledAlert: false,
              updatedAt: new Date().toISOString(),
            }
          : d
      ),
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--text-secondary)]">
          {state.deals.length} deals
        </span>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New Deal</span>
        </button>
      </div>

      {adding && (
        <form
          onSubmit={handleAddDeal}
          className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:grid-cols-4"
        >
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Deal name *"
            className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
          />
          <select
            value={contactId}
            onChange={(e) => setContactId(e.target.value)}
            className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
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
            placeholder="₹ Value"
            className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={closeDate}
              onChange={(e) => setCloseDate(e.target.value)}
              className="h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs"
            />
            <button
              type="submit"
              className="h-8 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
            >
              Add
            </button>
          </div>
        </form>
      )}

      <div className="flex gap-3 overflow-x-auto pb-2">
        {state.stages.map((stage) => {
          const stageDeals = state.deals.filter((d) => d.stageId === stage.id);
          const stageTotal = stageDeals.reduce((s, d) => s + d.value, 0);
          return (
            <div
              key={stage.id}
              className="w-[245px] shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
            >
              <div className="flex items-center justify-between pb-2 text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: stage.color }}
                  />
                  {stage.label}
                </span>
                <span className="tabular-nums text-[11px] text-[var(--text-secondary)]">
                  ₹{stageTotal.toLocaleString("en-IN")}
                </span>
              </div>

              <div className="space-y-2">
                {stageDeals.map((deal) => {
                  const contact = state.contacts.find((c) => c.id === deal.contactId);
                  return (
                    <div
                      key={deal.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium text-[var(--text-primary)]">
                          {deal.title}
                        </p>
                        {deal.stalledAlert && (
                          <span
                            title="Stalled"
                            className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#FF375F]"
                          />
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                        {contact?.name ?? "Lead"} · ₹{deal.value.toLocaleString("en-IN")}
                      </p>
                      <select
                        value={deal.stageId}
                        onChange={(e) => handleStageChange(deal.id, e.target.value)}
                        aria-label={`Stage for ${deal.title}`}
                        className="mt-2 h-7 w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
                      >
                        {state.stages.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
