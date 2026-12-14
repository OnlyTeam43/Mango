document.addEventListener("DOMContentLoaded", () => {
  const botEnabledEl = document.getElementById("botEnabled");
  const serverUrlEl = document.getElementById("serverUrl");
  const pairingTokenEl = document.getElementById("pairingToken");
  const saveBtn = document.getElementById("saveBtn");
  const statusEl = document.getElementById("status");

  chrome.storage.local.get(["botEnabled", "serverUrl", "pairingToken"], (cfg) => {
    botEnabledEl.checked = cfg.botEnabled !== false;
    serverUrlEl.value = cfg.serverUrl || "https://mangoleads.vercel.app";
    pairingTokenEl.value = cfg.pairingToken || "";
  });

  saveBtn.addEventListener("click", () => {
    chrome.storage.local.set(
      {
        botEnabled: botEnabledEl.checked,
        serverUrl: serverUrlEl.value.trim() || "https://mangoleads.vercel.app",
        pairingToken: pairingTokenEl.value.trim(),
      },
      () => {
        statusEl.textContent = "Saved! Reload WhatsApp/Instagram tab to apply.";
      }
    );
  });
});
