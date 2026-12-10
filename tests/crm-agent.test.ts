import assert from "node:assert/strict";
import test from "node:test";
import { getAgentFeatureFlags } from "../src/lib/crm/agents/flags";
import {
  enforceBannedWords,
  generateGroundedHumanReply,
  refreshLeadMemoryFromMessage,
  retrieveKnowledge,
} from "../src/lib/crm/agents/memoryGuardrail";
import { runMainAgentCommand } from "../src/lib/crm/agents/mainAgent";
import { getNodeAgentStatuses, NODE_AGENTS } from "../src/lib/crm/agents/nodes/index";
import {
  answerNaturalLanguageReport,
  captureInboundLead,
  findDuplicatePairs,
  mergeTwoContacts,
  redactPii,
} from "../src/lib/crm/agents/tools";
import { cloneStarterCrmState } from "../src/lib/crm/seedData";

test("Phase 1 node agents default to locked via feature flags", async () => {
  const flags = getAgentFeatureFlags();
  assert.equal(flags.ENABLE_SALES_AGENT, false);
  assert.equal(flags.ENABLE_MARKETING_AGENT, false);
  assert.equal(flags.ENABLE_SUPPORT_AGENT, false);

  const statuses = getNodeAgentStatuses();
  assert.equal(statuses.length, 3);
  assert.ok(statuses.every((s) => s.status === "locked" && !s.enabled));

  const state = cloneStarterCrmState();
  const res = await NODE_AGENTS.sales_node.execute(
    { action: "qualify_lead" },
    {
      workspaceId: "ws_1",
      userId: "u_1",
      userRole: "admin",
      sessionId: "s_1",
      state,
      brandMemory: state.brandProfile,
    }
  );
  assert.equal(res.status, "locked");
});

test("Brand Memory RAG retrieval, banned words, and human reply grounding", async () => {
  const state = cloneStarterCrmState();
  const hits = retrieveKnowledge("Instagram webhook verify token pricing", state.knowledgeDocs, 2);
  assert.ok(hits.length >= 1);

  const scrubbed = enforceBannedWords(
    "This is a revolutionary synergy offer for you.",
    state.brandProfile.voice.bannedWords
  );
  assert.equal(scrubbed.stripped.length, 2);
  assert.ok(!scrubbed.sanitized.toLowerCase().includes("synergy"));

  const contact = state.contacts[0];
  const drafted = await generateGroundedHumanReply({
    brand: state.brandProfile,
    contact,
    docs: state.knowledgeDocs,
    channel: "instagram_dm",
    instruction: "Answer their pricing question naturally",
  });
  assert.ok(drafted.reply.length > 20);
  assert.ok(!drafted.reply.toLowerCase().includes("synergy"));
});

test("Omnichannel lead capture deduplicates by IG handle / email and updates memory", () => {
  const state = cloneStarterCrmState();
  const first = captureInboundLead(state, {
    name: "Kiran Patel",
    instagramHandle: "@kiran.d2c",
    source: "instagram_dm",
    message: "What is your pricing for WhatsApp automation?",
  });
  assert.equal(first.deduplicated, false);
  assert.equal(first.nextState.contacts.length, state.contacts.length + 1);

  const second = captureInboundLead(first.nextState, {
    name: "Kiran Patel",
    instagramHandle: "@kiran.d2c",
    source: "instagram_dm",
    message: "Actually we want an urgent demo tomorrow",
  });
  assert.equal(second.deduplicated, true);
  assert.equal(second.nextState.contacts.length, first.nextState.contacts.length);
  assert.equal(second.contact.memory.sentiment, "urgent");

  const updatedMem = refreshLeadMemoryFromMessage(
    second.contact.memory,
    "Prefers WhatsApp for demo links",
    "whatsapp"
  );
  assert.ok(updatedMem.preferences.includes("Prefers WhatsApp updates"));
});

test("Duplicate detection + merge, PII redaction, Main Agent command & NL report", async () => {
  const state = cloneStarterCrmState();
  const dupAdded = {
    ...state,
    contacts: [
      ...state.contacts,
      {
        ...state.contacts[0],
        id: "con_dup_test",
        name: "Ananya Duplicate",
      },
    ],
  };

  const pairs = findDuplicatePairs(dupAdded.contacts);
  assert.ok(pairs.length >= 1);
  const merged = mergeTwoContacts(
    dupAdded.contacts,
    pairs[0].primaryId,
    pairs[0].duplicateId
  );
  assert.equal(merged.length, state.contacts.length);

  const redacted = redactPii("Contact test@example.com or +91 98201 44120");
  assert.ok(redacted.includes("[REDACTED_EMAIL]"));
  assert.ok(redacted.includes("[REDACTED_PHONE]"));

  const out = await runMainAgentCommand({
    prompt: "Follow up with all leads who haven't replied in 3 days",
    state,
  });
  assert.ok(out.nextState.approvals.length > state.approvals.length);
  assert.ok(out.assistantMessage.steps && out.assistantMessage.steps.length >= 1);

  const nl = answerNaturalLanguageReport(state, "show me lost deals by reason");
  assert.ok(nl.headline.toLowerCase().includes("lost deals"));
});
