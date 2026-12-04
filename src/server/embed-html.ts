import { escapeHtml } from "@/lib/html";

// Aman untuk disisipkan ke dalam <script>: karakter yang bisa menutup tag
// atau memecah konteks di-escape.
function safeJson(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

type EmbedHtmlInput = {
  key: string;
  name: string;
  nonce: string;
};

// Seluruh CSS dan JS ada di satu file HTML dan memakai nonce, jadi CSP bisa
// sangat ketat (default-src 'none'). Tidak ada atribut style inline.
export function renderEmbedHtml({ key, name, nonce }: EmbedHtmlInput) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Send feedback</title>
<style nonce="${nonce}">
  :root { color-scheme: light; --navy: #0f1b3d; --pink: #fe3d8b; --border: #d5dbea; --muted: #5b6785; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 20px; font: 14px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--navy); background: #fff; }
  header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
  h1 { font-size: 18px; margin: 0; }
  .sub { margin: 2px 0 0; color: var(--muted); font-size: 13px; }
  .close { border: 0; background: transparent; cursor: pointer; font-size: 22px; line-height: 1; color: var(--muted); padding: 4px; }
  .field { margin-bottom: 12px; }
  label { display: block; font-weight: 600; margin-bottom: 4px; }
  .opt { font-weight: 400; color: var(--muted); }
  input, textarea { width: 100%; border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px; font: inherit; color: inherit; background: #fff; }
  textarea { min-height: 96px; resize: vertical; }
  input:focus, textarea:focus, button:focus-visible { outline: 2px solid var(--pink); outline-offset: 1px; }
  .btn { width: 100%; border: 0; border-radius: 8px; padding: 10px 14px; font: inherit; font-weight: 600; background: var(--pink); color: var(--navy); cursor: pointer; }
  .btn[disabled] { opacity: 0.6; cursor: not-allowed; }
  .msg { margin: 12px 0 0; min-height: 20px; font-size: 13px; }
  .msg.err { color: #c81e1e; }
  .hp { position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden; }
  .done { text-align: center; padding: 32px 8px; }
  .done h2 { margin: 0 0 6px; font-size: 18px; }
  [hidden] { display: none !important; }
</style>
</head>
<body>
<header>
  <div>
    <h1>Send feedback</h1>
    <p class="sub">to ${escapeHtml(name)}</p>
  </div>
  <button type="button" class="close" id="close" aria-label="Close">&times;</button>
</header>

<form id="form" novalidate>
  <div class="field">
    <label for="title">Title</label>
    <input id="title" name="title" maxlength="120" autocomplete="off">
  </div>
  <div class="field">
    <label for="body">Details <span class="opt">(optional)</span></label>
    <textarea id="body" name="body" maxlength="5000"></textarea>
  </div>
  <div class="field">
    <label for="name">Name <span class="opt">(optional)</span></label>
    <input id="name" name="name" maxlength="80" autocomplete="name">
  </div>
  <div class="field">
    <label for="email">Email <span class="opt">(optional)</span></label>
    <input id="email" name="email" type="email" maxlength="254" autocomplete="email">
  </div>
  <div class="hp" aria-hidden="true">
    <label for="website">Website</label>
    <input id="website" name="website" tabindex="-1" autocomplete="off">
  </div>
  <button class="btn" id="submit" type="submit">Send feedback</button>
  <p class="msg" id="msg" role="status" aria-live="polite"></p>
</form>

<div class="done" id="done" hidden>
  <h2>Thank you!</h2>
  <p class="sub">Your feedback has been sent.</p>
</div>

<script nonce="${nonce}">
(function () {
  var KEY = ${safeJson(key)};
  var form = document.getElementById("form");
  var submit = document.getElementById("submit");
  var msg = document.getElementById("msg");
  var done = document.getElementById("done");

  function val(name) {
    return form.elements.namedItem(name).value;
  }

  function notify(type) {
    // Payload tidak sensitif, jadi targetOrigin "*" aman. Pihak penerima
    // (widget.js) yang memverifikasi pengirimnya.
    window.parent.postMessage({ source: "feedbackhub", type: type }, "*");
  }

  function fail(text) {
    msg.textContent = text;
    msg.className = "msg err";
    submit.disabled = false;
    submit.textContent = "Send feedback";
  }

  document.getElementById("close").addEventListener("click", function () {
    notify("close");
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    msg.textContent = "";
    msg.className = "msg";

    var data = {
      title: val("title"),
      body: val("body"),
      name: val("name"),
      email: val("email"),
      website: val("website")
    };

    if (data.title.trim().length < 3) {
      fail("Please enter a title (at least 3 characters).");
      return;
    }

    submit.disabled = true;
    submit.textContent = "Sending...";

    fetch("/api/widget/" + KEY + "/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    })
      .then(function (res) {
        return res
          .json()
          .catch(function () { return {}; })
          .then(function (body) { return { ok: res.ok, status: res.status, body: body }; });
      })
      .then(function (r) {
        if (r.ok) {
          form.hidden = true;
          done.hidden = false;
          notify("submitted");
          return;
        }
        if (r.status === 429) {
          fail("Too many submissions. Please try again later.");
        } else {
          fail((r.body && r.body.error) || "Something went wrong.");
        }
      })
      .catch(function () {
        fail("Network error. Please try again.");
      });
  });
})();
</script>
</body>
</html>`;
}