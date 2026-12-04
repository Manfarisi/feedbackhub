(function () {
  "use strict";

  var script = document.currentScript;
  if (!script) return;

  var key = script.getAttribute("data-key") || "";
  if (!/^fh_pk_[A-Za-z0-9_-]{24}$/.test(key)) {
    console.warn("[FeedbackHub] Missing or invalid data-key on the widget script.");
    return;
  }

  // Origin aplikasi diambil dari URL skrip ini, jadi tidak perlu di-hardcode.
  var appOrigin = new URL(script.src, window.location.href).origin;
  var labelText = script.getAttribute("data-label") || "Feedback";

  var panel = null;
  var frame = null;
  var isOpen = false;

  // Pakai properti style (CSSOM), bukan atribut style inline,
  // supaya tetap jalan di situs pelanggan yang CSP-nya ketat.
  function css(el, styles) {
    for (var name in styles) {
      if (Object.prototype.hasOwnProperty.call(styles, name)) {
        el.style[name] = styles[name];
      }
    }
  }

  var button = document.createElement("button");
  button.type = "button";
  button.textContent = labelText;
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-expanded", "false");
  css(button, {
    position: "fixed",
    right: "20px",
    bottom: "20px",
    zIndex: "2147483000",
    background: "#0f1b3d",
    color: "#ffffff",
    border: "2px solid #fe3d8b",
    borderRadius: "999px",
    padding: "10px 18px",
    font: "600 14px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    cursor: "pointer",
    boxShadow: "0 4px 14px rgba(15, 27, 61, 0.35)"
  });

  function createPanel() {
    panel = document.createElement("div");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Send feedback");
    css(panel, {
      position: "fixed",
      right: "20px",
      bottom: "76px",
      zIndex: "2147483000",
      width: "380px",
      maxWidth: "calc(100vw - 40px)",
      height: "560px",
      maxHeight: "calc(100vh - 100px)",
      background: "#ffffff",
      border: "1px solid #d5dbea",
      borderRadius: "12px",
      overflow: "hidden",
      boxShadow: "0 12px 40px rgba(15, 27, 61, 0.25)"
    });

    frame = document.createElement("iframe");
    frame.src = appOrigin + "/embed/" + key;
    frame.title = "Send feedback";
    // allow-same-origin dibutuhkan agar request dari iframe membawa Origin aplikasi
    // (tanpa itu Origin menjadi "null" dan API menolaknya).
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
    css(frame, { width: "100%", height: "100%", border: "0", display: "block" });

    panel.appendChild(frame);
    document.body.appendChild(panel);
  }

  function show() {
    if (!panel) createPanel();
    panel.style.display = "block";
    isOpen = true;
    button.setAttribute("aria-expanded", "true");
  }

  function hide() {
    if (panel) panel.style.display = "none";
    isOpen = false;
    button.setAttribute("aria-expanded", "false");
  }

  // Setelah berhasil kirim, buang panel supaya pembukaan berikutnya menampilkan form baru
  function reset() {
    hide();
    if (panel) panel.remove();
    panel = null;
    frame = null;
  }

  button.addEventListener("click", function () {
    if (isOpen) hide();
    else show();
  });

  window.addEventListener("message", function (event) {
    // Terima pesan HANYA dari iframe milik kita sendiri
    if (event.origin !== appOrigin) return;
    if (!frame || event.source !== frame.contentWindow) return;

    var data = event.data;
    if (!data || data.source !== "feedbackhub") return;

    if (data.type === "close") {
      hide();
      button.focus();
    } else if (data.type === "submitted") {
      setTimeout(reset, 2500);
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && isOpen) {
      hide();
      button.focus();
    }
  });

  function mount() {
    document.body.appendChild(button);
  }

  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();