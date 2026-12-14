(function initMangoLeadsBot() {
  if (document.getElementById("mangoleads-bot-root")) return;

  const isWhatsApp = location.hostname.includes("whatsapp.com");
  const channel = isWhatsApp ? "whatsapp" : "instagram_dm";

  let botEnabled = true;
  let panelOpen = false;
  let serverUrl = "https://mangoleads.vercel.app";
  let pairingToken = "";
  let lastAnalyzedHeader = "";
  let busy = false;

  chrome.storage.local.get(
    ["botEnabled", "serverUrl", "pairingToken"],
    (cfg) => {
      if (typeof cfg.botEnabled === "boolean") botEnabled = cfg.botEnabled;
      if (cfg.serverUrl) serverUrl = cfg.serverUrl;
      if (cfg.pairingToken) pairingToken = cfg.pairingToken;
      render();
    }
  );

  const root = document.createElement("div");
  root.id = "mangoleads-bot-root";
  document.body.appendChild(root);

  function countUnreadChats() {
    if (isWhatsApp) {
      const badges = document.querySelectorAll(
        '[aria-label*="unread message"], [data-testid="icon-unread-count"]'
      );
      return badges.length;
    }
    const igUnread = document.querySelectorAll(
      'div[role="listitem"] span[aria-label*="unread"]'
    );
    return igUnread.length;
  }

  function extractOpenChat() {
    if (isWhatsApp) {
      const headerEl =
        document.querySelector('header span[dir="auto"][title]') ||
        document.querySelector('#main header span[dir="auto"]');
      const contactName = headerEl?.textContent?.trim() || "";
      const messageEls = Array.from(
        document.querySelectorAll("#main div.message-in, #main div.message-out")
      ).slice(-10);

      const visibleMessages = messageEls
        .map((el) => {
          const isMe = el.classList.contains("message-out");
          const textNode = el.querySelector("span.selectable-text");
          const text = textNode?.textContent?.trim() || "";
          return text ? { sender: isMe ? "me" : "lead", text } : null;
        })
        .filter(Boolean);

      return { contactName, visibleMessages };
    }

    // Instagram Web Direct
    const igHeader =
      document.querySelector('section main header a[href*="/"]') ||
      document.querySelector("section main header h2");
    const contactName = igHeader?.textContent?.trim() || "";
    const msgNodes = Array.from(
      document.querySelectorAll('div[role="row"] div[dir="auto"]')
    ).slice(-10);
    const visibleMessages = msgNodes
      .map((el) => {
        const text = el.textContent?.trim() || "";
        if (!text || text.length < 2) return null;
        return { sender: "lead", text };
      })
      .filter(Boolean);

    return { contactName, visibleMessages };
  }

  function insertDraftIntoBox(text) {
    const box = isWhatsApp
      ? document.querySelector('#main footer div[contenteditable="true"]')
      : document.querySelector('div[role="textbox"][contenteditable="true"]') ||
        document.querySelector("textarea");

    if (!box) return false;
    box.focus();
    if (box.tagName === "TEXTAREA") {
      box.value = text;
      box.dispatchEvent(new Event("input", { bubbles: true }));
    } else {
      document.execCommand("selectAll", false, null);
      document.execCommand("insertText", false, text);
      box.dispatchEvent(new InputEvent("input", { bubbles: true }));
    }
    return true;
  }

  let currentAnalysis = null;

  async function analyzeCurrentChat() {
    if (!botEnabled || busy) return;
    const { contactName, visibleMessages } = extractOpenChat();
    if (!contactName) {
      currentAnalysis = {
        status: "Open a WhatsApp or Instagram chat first, then click Sync & Draft.",
      };
      render();
      return;
    }

    busy = true;
    render();
    try {
      const headers = { "Content-Type": "application/json" };
      if (pairingToken) headers.Authorization = `Bearer ${pairingToken}`;

      const res = await fetch(`${serverUrl.replace(/\/$/, "")}/api/crm/copilot/analyze`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          contactName,
          instagramHandle: !isWhatsApp ? `@${contactName.replace(/^@/, "")}` : undefined,
          phone: isWhatsApp && /^\+?\d[\d\s-]+$/.test(contactName) ? contactName : undefined,
          channel,
          unreadCount: countUnreadChats(),
          visibleMessages,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        lastAnalyzedHeader = contactName;
        currentAnalysis = {
          name: data.contact.name,
          score: data.contact.aiScore,
          sentiment: data.contact.sentiment,
          persisted: data.persistedToCloud,
          draft: data.draftedReply,
          status: data.persistedToCloud
            ? "Synced to Website DB"
            : "Analyzed (Add pairing token to save to DB)",
        };
      } else {
        currentAnalysis = { status: `API returned ${res.status}` };
      }
    } catch (err) {
      currentAnalysis = { status: `Sync error: ${String(err)}` };
    } finally {
      busy = false;
      render();
    }
  }

  function render() {
    const unread = countUnreadChats();
    root.innerHTML = "";

    if (panelOpen) {
      const panel = document.createElement("div");
      panel.className = "ml-panel";
      panel.innerHTML = `
        <div class="ml-row">
          <div>
            <div class="ml-title">${currentAnalysis?.name || "MangoLeads Bot"}</div>
            <div class="ml-meta">${
              currentAnalysis?.score
                ? `Score ${currentAnalysis.score}/100 · ${currentAnalysis.sentiment} · ${currentAnalysis.status}`
                : currentAnalysis?.status || "Reads open chat & drafts Brand-Memory reply"
            }</div>
          </div>
          <button id="ml-close-panel" class="ml-btn-secondary" style="height:26px;padding:0 8px;">✕</button>
        </div>
        <textarea id="ml-draft-box" class="ml-textarea" placeholder="Drafted human reply will appear here for review...">${
          currentAnalysis?.draft || ""
        }</textarea>
        <div class="ml-actions">
          <button id="ml-sync-btn" class="ml-btn-secondary">${busy ? "Analyzing..." : "Read & Draft"}</button>
          <button id="ml-insert-btn" class="ml-btn-primary">Paste into Chat</button>
        </div>
      `;
      root.appendChild(panel);

      panel.querySelector("#ml-close-panel").onclick = () => {
        panelOpen = false;
        render();
      };
      panel.querySelector("#ml-sync-btn").onclick = () => {
        void analyzeCurrentChat();
      };
      panel.querySelector("#ml-insert-btn").onclick = () => {
        const draftVal = panel.querySelector("#ml-draft-box").value.trim();
        if (draftVal) {
          insertDraftIntoBox(draftVal);
        }
      };
    }

    const btn = document.createElement("button");
    btn.className = `ml-bubble-btn ${botEnabled ? "" : "ml-off"}`;
    btn.innerHTML = `
      <span>Bot</span>
      <span class="ml-unread-pill">${unread}</span>
    `;
    btn.onclick = () => {
      panelOpen = !panelOpen;
      if (panelOpen && botEnabled) {
        const { contactName } = extractOpenChat();
        if (contactName && contactName !== lastAnalyzedHeader) {
          void analyzeCurrentChat();
          return;
        }
      }
      render();
    };
    root.appendChild(btn);
  }

  // Refresh unread count cleanly every 4 seconds
  setInterval(() => {
    if (!panelOpen) render();
  }, 4000);

  render();
})();
