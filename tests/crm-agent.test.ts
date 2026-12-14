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
import {
  extractPhoneNumbersFromText,
  mergeGroupScrape,
} from "../src/lib/crm/scrapperUtils";
import type { CrmPlatformState } from "../src/types/crmPlatform";

function createTestCrmState(): CrmPlatformState {
  const base = cloneStarterCrmState();
  const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString();
  const nowIso = new Date().toISOString();
  return {
    ...base,
    brandProfile: {
      ...base.brandProfile,
      companyName: "TestCo",
      industry: "SaaS",
      pricingRules: "Starter plan is ₹1,999/mo.",
      voice: {
        ...base.brandProfile.voice,
        bannedWords: ["synergy", "revolutionary"],
      },
    },
    knowledgeDocs: [
      {
        id: "kdoc_test",
        title: "Onboarding Guide",
        sourceType: "upload",
        sourceRef: "test.md",
        content:
          "Instagram webhook verify token setup takes 5 minutes. Starter plan pricing is ₹1,999/mo.",
        chunkCount: 1,
        updatedAt: nowIso,
      },
    ],
    contacts: [
      {
        id: "con_test_1",
        name: "Test Lead",
        email: "lead@example.com",
        phone: "+91 98201 44120",
        instagramHandle: "@test.lead",
        whatsappHandle: "+91 98201 44120",
        company: "Acme Co",
        role: "Founder",
        location: "Mumbai",
        source: "instagram_dm",
        campaignName: "Test Campaign",
        tags: ["Test"],
        customFields: {},
        aiScore: 80,
        aiScoreBreakdown: { fit: 28, engagement: 26, intent: 26, explanation: "High fit" },
        assignedToId: "owner_1",
        consentMarketing: true,
        consentUpdatedAt: fiveDaysAgo,
        autoReplyEnabled: true,
        memory: {
          summary: "Asked about pricing.",
          preferences: ["Engaged via Instagram"],
          objections: [],
          pastPurchases: [],
          sentiment: "positive",
          lastUpdatedAt: fiveDaysAgo,
        },
        messages: [
          {
            id: "msg_t1",
            sender: "lead",
            channel: "instagram_dm",
            text: "Hi, what is the monthly pricing?",
            createdAt: fiveDaysAgo,
          },
        ],
        timeline: [],
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
    ],
    deals: [
      {
        id: "deal_lost_1",
        title: "Lost Deal Test",
        contactId: "con_test_1",
        stageId: "lost",
        value: 1999,
        probability: 0,
        expectedCloseDate: "2026-12-01",
        lostReason: "Budget freeze",
        ownerId: "owner_1",
        lastActivityAt: fiveDaysAgo,
        stalledAlert: false,
        createdAt: fiveDaysAgo,
        updatedAt: fiveDaysAgo,
      },
    ],
  };
}

test("Phase 1 node agents default to locked via feature flags", async () => {
  const flags = getAgentFeatureFlags();
  assert.equal(flags.ENABLE_SALES_AGENT, false);
  assert.equal(flags.ENABLE_MARKETING_AGENT, false);
  assert.equal(flags.ENABLE_SUPPORT_AGENT, false);

  const statuses = getNodeAgentStatuses();
  assert.equal(statuses.length, 3);
  assert.ok(statuses.every((s) => s.status === "locked" && !s.enabled));

  const state = createTestCrmState();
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
  const state = createTestCrmState();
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
  const state = createTestCrmState();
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
  const state = createTestCrmState();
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

test("WhatsApp group scrapper extracts unique numbers and merges by group name", () => {
  const extracted = extractPhoneNumbersFromText(
    "~Rahul +91 98201 11223\n9811122233\n2026-12-15\n~Rahul Duplicate +919820111223"
  );
  assert.equal(extracted.length, 2);
  assert.equal(extracted[0].phone, "+919820111223");
  assert.equal(extracted[1].phone, "+919811122233");

  const first = mergeGroupScrape([], {
    groupName: "Real Estate Leads",
    source: "whatsapp_group",
    members: extracted,
  });
  assert.equal(first.addedCount, 2);
  assert.equal(first.group.members.length, 2);

  const second = mergeGroupScrape(first.nextGroups, {
    groupName: "real estate leads",
    source: "whatsapp_group",
    members: [
      { phone: "+919820111223" },
      { phone: "+91 99001 44556", displayName: "Amit" },
    ],
  });
  assert.equal(second.addedCount, 1);
  assert.equal(second.group.members.length, 3);
});
