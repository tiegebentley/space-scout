/* Soccer IQ Lab help chat for the marketing site.
   <script src="https://app.thesocceriqlab.com/help-widget.js" defer></script>
   Adds a chat bubble (bottom right) that opens the assistant in an iframe. */
(function () {
  if (window.__siqHelp) return; window.__siqHelp = true;
  var APP = "https://app.thesocceriqlab.com";
  var css = document.createElement("style");
  css.textContent =
    ".siqh-btn{position:fixed;overflow:visible;right:20px;bottom:20px;z-index:2147483000;width:58px;height:58px;border-radius:50%;border:0;background:#1F6E3D;color:#fff;cursor:pointer;box-shadow:0 8px 24px rgba(10,22,40,.3);display:flex;align-items:center;justify-content:center}" +
    ".siqh-btn:hover{background:#1a5e34}" +
    ".siqh-frame{position:fixed;right:20px;bottom:92px;z-index:2147483001;width:390px;height:min(620px,calc(100vh - 120px));border:0;border-radius:16px;box-shadow:0 18px 50px rgba(10,22,40,.35);background:#fff;display:none}" +
    ".siqh-open .siqh-frame{display:block}" +
    ".siqh-badge{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#E0463B;color:#fff;font:800 11px/20px Arial,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff;display:none}" +
    "@media (max-width:640px){.siqh-frame{inset:0;width:100%;height:100%;border-radius:0}.siqh-open .siqh-btn{display:none}}";
  document.head.appendChild(css);
  var wrap = document.createElement("div");
  var btn = document.createElement("button");
  btn.className = "siqh-btn"; btn.setAttribute("aria-label", "Open help chat");
  btn.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var badge = document.createElement("span");
  badge.className = "siqh-badge"; btn.appendChild(badge);
  function setBadge(n) {
    badge.textContent = n > 9 ? "9+" : String(n || "");
    badge.style.display = n ? "block" : "none";
    btn.setAttribute("aria-label", n ? "Open help chat, " + n + " new message" + (n > 1 ? "s" : "") : "Open help chat");
  }
  // Hidden checker for unread replies from support.
  var probe = document.createElement("iframe");
  probe.src = APP + "/help/badge"; probe.title = "Help notifications"; probe.setAttribute("aria-hidden", "true"); probe.tabIndex = -1;
  probe.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";
  var frame = null;
  function toggle(open) {
    if (open && !frame) {
      frame = document.createElement("iframe");
      frame.className = "siqh-frame"; frame.title = "Soccer IQ Lab help chat";
      frame.src = APP + "/help/chat";
      wrap.appendChild(frame);
    }
    wrap.classList.toggle("siqh-open", open);
    btn.setAttribute("aria-label", open ? "Close help chat" : "Open help chat");
  }
  btn.addEventListener("click", function () { toggle(!wrap.classList.contains("siqh-open")); });
  window.addEventListener("message", function (e) {
    if (e.origin !== APP || !e.data) return;
    if (e.data.type === "siq-help-close") toggle(false);
    if (e.data.type === "siq-help-unread") setBadge(Number(e.data.count) || 0);
  });
  wrap.appendChild(btn);
  wrap.appendChild(probe);
  document.body.appendChild(wrap);
})();
