"use client";

import React, { useState } from "react";
import { Plus, Shield, Trash2, Users, Zap } from "lucide-react";
import { generateId } from "@/lib/utils";
import type {
  CrmAutomationRule,
  CrmTeamMember,
  CrmTeamRole,
} from "@/types/workspace";
import { CRM_STAGES, CRM_TEAM_ROLES } from "./constants";

interface CrmTeamAutomationsPanelProps {
  teamMembers: CrmTeamMember[];
  automations: CrmAutomationRule[];
  onChangeTeam: (next: CrmTeamMember[]) => void;
  onChangeAutomations: (next: CrmAutomationRule[]) => void;
}

export function CrmTeamAutomationsPanel({
  teamMembers,
  automations,
  onChangeTeam,
  onChangeAutomations,
}: CrmTeamAutomationsPanelProps) {
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<CrmTeamRole>("broker");

  const [ruleName, setRuleName] = useState("");
  const [triggerEvent, setTriggerEvent] =
    useState<CrmAutomationRule["triggerEvent"]>("stage_changed");
  const [triggerValue, setTriggerValue] = useState("proposal");
  const [actionType, setActionType] =
    useState<CrmAutomationRule["actionType"]>("schedule_followup");
  const [actionValue, setActionValue] = useState("+2 days");

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!email || teamMembers.some((m) => m.memberEmail === email)) return;
    const created: CrmTeamMember = {
      id: generateId("tm"),
      memberEmail: email,
      memberName: inviteName.trim() || email.split("@")[0],
      role: inviteRole,
      status: "invited",
      createdAt: new Date().toISOString(),
    };
    onChangeTeam([...teamMembers, created]);
    setInviteEmail("");
    setInviteName("");
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    const name = ruleName.trim();
    if (!name) return;
    const created: CrmAutomationRule = {
      id: generateId("auto"),
      name,
      triggerEvent,
      triggerValue: triggerValue.trim(),
      actionType,
      actionValue: actionValue.trim(),
      enabled: true,
      runsCount: 0,
      createdAt: new Date().toISOString(),
    };
    onChangeAutomations([created, ...automations]);
    setRuleName("");
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Multi-Tenant Team & RBAC Roles */}
      <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <Users className="h-3.5 w-3.5 text-[#FF9F0A]" aria-hidden="true" />
            Team &amp; Multi-Tenant Roles ({teamMembers.length})
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
            <Shield className="h-3 w-3" aria-hidden="true" />
            RBAC
          </span>
        </div>

        <form
          onSubmit={handleAddMember}
          className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] p-3"
        >
          <input
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="teammate@company.com"
            className="h-8 min-w-[160px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
          />
          <input
            value={inviteName}
            onChange={(e) => setInviteName(e.target.value)}
            placeholder="Name"
            className="h-8 w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
          />
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as CrmTeamRole)}
            aria-label="Member role"
            className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--text-primary)]"
          >
            {CRM_TEAM_ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Invite</span>
          </button>
        </form>

        <div className="divide-y divide-[var(--border-subtle)]">
          {teamMembers.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-[var(--text-primary)]">
                  {member.memberName || member.memberEmail}
                </p>
                <p className="truncate text-[11px] text-[var(--text-secondary)]">
                  {member.memberEmail} · {member.status}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <select
                  value={member.role}
                  onChange={(e) =>
                    onChangeTeam(
                      teamMembers.map((m) =>
                        m.id === member.id
                          ? { ...m, role: e.target.value as CrmTeamRole }
                          : m
                      )
                    )
                  }
                  aria-label={`Role for ${member.memberEmail}`}
                  className="h-7 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-[11px] font-medium text-[var(--text-primary)]"
                >
                  {CRM_TEAM_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
                {member.role !== "owner" && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeTeam(teamMembers.filter((m) => m.id !== member.id))
                    }
                    aria-label={`Remove ${member.memberEmail}`}
                    className="text-[var(--text-secondary)] hover:text-[#FF375F]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* CRM Workflow Automations */}
      <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <Zap className="h-3.5 w-3.5 text-[#FF9F0A]" aria-hidden="true" />
            Workflow Automations ({automations.filter((a) => a.enabled).length} active)
          </span>
        </div>

        <form
          onSubmit={handleAddRule}
          className="grid grid-cols-1 gap-2 border-b border-[var(--border-subtle)] p-3 sm:grid-cols-2"
        >
          <input
            required
            value={ruleName}
            onChange={(e) => setRuleName(e.target.value)}
            placeholder="Rule name (e.g. Auto-tag Qualified builders)"
            className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)] sm:col-span-2"
          />
          <select
            value={triggerEvent}
            onChange={(e) => {
              const next = e.target.value as CrmAutomationRule["triggerEvent"];
              setTriggerEvent(next);
              setTriggerValue(next === "stage_changed" ? "proposal" : "empire");
            }}
            className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--text-primary)]"
          >
            <option value="stage_changed">When Stage Changes</option>
            <option value="lead_created">When Lead Created</option>
          </select>

          {triggerEvent === "stage_changed" ? (
            <select
              value={triggerValue}
              onChange={(e) => setTriggerValue(e.target.value)}
              className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--text-primary)]"
            >
              {CRM_STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  Stage = {s.label}
                </option>
              ))}
            </select>
          ) : (
            <select
              value={triggerValue}
              onChange={(e) => setTriggerValue(e.target.value)}
              className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--text-primary)]"
            >
              <option value="empire">Track = Long-Term Empire</option>
              <option value="cashflow">Track = Short-Term Freedom</option>
            </select>
          )}

          <select
            value={actionType}
            onChange={(e) =>
              setActionType(e.target.value as CrmAutomationRule["actionType"])
            }
            className="h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--text-primary)]"
          >
            <option value="schedule_followup">Set Follow-up (+2 days)</option>
            <option value="tag_vip">Auto-add Tag</option>
            <option value="log_reminder">Log Activity Reminder</option>
          </select>

          <div className="flex gap-1.5">
            <input
              value={actionValue}
              onChange={(e) => setActionValue(e.target.value)}
              placeholder="Tag or note text"
              className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FF9F0A] px-3 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
        </form>

        <div className="divide-y divide-[var(--border-subtle)]">
          {automations.map((rule) => (
            <div
              key={rule.id}
              className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-[var(--text-primary)]">
                  {rule.name}
                </p>
                <p className="truncate text-[11px] text-[var(--text-secondary)]">
                  {rule.triggerEvent} ({rule.triggerValue || "any"}) -&gt;{" "}
                  {rule.actionType} · {rule.runsCount} runs
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChangeAutomations(
                      automations.map((r) =>
                        r.id === rule.id ? { ...r, enabled: !r.enabled } : r
                      )
                    )
                  }
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    rule.enabled
                      ? "bg-[#30D158]/15 text-[#248A3D] dark:text-[#30D158]"
                      : "bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
                  }`}
                >
                  {rule.enabled ? "Active" : "Paused"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeAutomations(
                      automations.filter((r) => r.id !== rule.id)
                    )
                  }
                  aria-label={`Delete ${rule.name}`}
                  className="text-[var(--text-secondary)] hover:text-[#FF375F]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
