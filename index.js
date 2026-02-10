const WIDGET_JS = `(function () {
  "use strict";

  var CSS = \`
    .ln-boost-btn {
      all: initial;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 20px;
      border: none;
      border-radius: 24px;
      background: linear-gradient(135deg, #f7931a 0%, #ffb347 100%);
      color: #fff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      user-select: none;
      -webkit-user-select: none;
      transition: transform 0.15s ease, box-shadow 0.15s ease;
      box-shadow: 0 2px 8px rgba(247, 147, 26, 0.3);
      position: relative;
      overflow: hidden;
    }
    .ln-boost-btn:hover {
      transform: scale(1.05);
      box-shadow: 0 4px 16px rgba(247, 147, 26, 0.4);
    }
    .ln-boost-btn:active, .ln-boost-btn.holding {
      transform: scale(0.97);
    }
    .ln-boost-btn .ln-boost-icon {
      font-size: 20px;
      line-height: 1;
    }
    .ln-boost-btn .ln-boost-count {
      font-variant-numeric: tabular-nums;
      min-width: 2ch;
    }
    .ln-boost-btn .ln-boost-fill {
      position: absolute;
      left: 0; top: 0; bottom: 0;
      width: 0%;
      background: rgba(255,255,255,0.2);
      transition: width 0.1s linear;
      pointer-events: none;
    }
    .ln-boost-btn.sent {
      background: linear-gradient(135deg, #4caf50 0%, #66bb6a 100%);
    }
    .ln-boost-btn.error {
      background: linear-gradient(135deg, #e53935 0%, #ef5350 100%);
    }
    .ln-boost-btn[disabled] {
      opacity: 0.6;
      cursor: not-allowed;
    }
    @keyframes ln-boost-pulse {
      0% { box-shadow: 0 0 0 0 rgba(247,147,26,0.5); }
      70% { box-shadow: 0 0 0 12px rgba(247,147,26,0); }
      100% { box-shadow: 0 0 0 0 rgba(247,147,26,0); }
    }
    .ln-boost-btn.holding {
      animation: ln-boost-pulse 0.6s ease infinite;
    }
  \`;

  function injectStyles() {
    if (document.getElementById("ln-boost-styles")) return;
    var s = document.createElement("style");
    s.id = "ln-boost-styles";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function createWidget(el) {
    var lnAddress = el.getAttribute("data-ln-address") || "";
    var maxSats = parseInt(el.getAttribute("data-max") || "1000", 10);
    var rateMs = parseInt(el.getAttribute("data-rate") || "200", 10);
    var startAmount = parseInt(el.getAttribute("data-start") || "1", 10);

    var btn = document.createElement("button");
    btn.className = "ln-boost-btn";
    btn.innerHTML = '<span class="ln-boost-fill"></span><span class="ln-boost-icon">&#9889;</span><span class="ln-boost-label">Boost</span> <span class="ln-boost-count">0 sats</span>';
    el.appendChild(btn);

    var fill = btn.querySelector(".ln-boost-fill");
    var countEl = btn.querySelector(".ln-boost-count");
    var labelEl = btn.querySelector(".ln-boost-label");
    var sats = 0;
    var timer = null;
    var sending = false;

    function updateDisplay() {
      countEl.textContent = sats + " sat" + (sats !== 1 ? "s" : "");
      fill.style.width = Math.min(100, (sats / maxSats) * 100) + "%";
    }

    function startHold() {
      if (sending) return;
      sats = startAmount;
      updateDisplay();
      btn.classList.add("holding");
      timer = setInterval(function () {
        if (sats < maxSats) {
          sats++;
          updateDisplay();
        }
      }, rateMs);
    }

    function endHold() {
      if (timer) clearInterval(timer);
      timer = null;
      btn.classList.remove("holding");
      if (sats > 0 && !sending) {
        sendPayment(sats);
      }
    }

    async function sendPayment(amount) {
      sending = true;
      btn.disabled = true;
      labelEl.textContent = "Sending...";

      try {
        if (!window.webln) {
          throw new Error("No WebLN provider found. Install Alby or another Lightning wallet extension.");
        }
        await window.webln.enable();

        if (lnAddress) {
          var invoice = await getInvoice(lnAddress, amount);
          await window.webln.sendPayment(invoice);
        } else {
          await window.webln.keysend({
            destination: el.getAttribute("data-pubkey") || "",
            amount: String(amount),
          });
        }

        btn.classList.add("sent");
        labelEl.textContent = "Sent!";
        countEl.textContent = amount + " sat" + (amount !== 1 ? "s" : "");

        setTimeout(function () {
          btn.classList.remove("sent");
          labelEl.textContent = "Boost";
          sats = 0;
          updateDisplay();
          sending = false;
          btn.disabled = false;
        }, 2000);
      } catch (err) {
        btn.classList.add("error");
        labelEl.textContent = err.message.substring(0, 30);

        setTimeout(function () {
          btn.classList.remove("error");
          labelEl.textContent = "Boost";
          sats = 0;
          updateDisplay();
          sending = false;
          btn.disabled = false;
        }, 3000);
      }
    }

    async function getInvoice(addr, amount) {
      var parts = addr.split("@");
      if (parts.length !== 2) throw new Error("Invalid Lightning Address");
      var user = parts[0];
      var domain = parts[1];
      var url = "https://" + domain + "/.well-known/lnurlp/" + user;
      var res = await fetch(url);
      if (!res.ok) throw new Error("Could not reach Lightning Address");
      var data = await res.json();
      if (!data.callback) throw new Error("Invalid LNURL response");
      var amountMsat = amount * 1000;
      var sep = data.callback.includes("?") ? "&" : "?";
      var cbRes = await fetch(data.callback + sep + "amount=" + amountMsat);
      if (!cbRes.ok) throw new Error("Invoice request failed");
      var cbData = await cbRes.json();
      if (!cbData.pr) throw new Error("No invoice returned");
      return cbData.pr;
    }

    btn.addEventListener("mousedown", startHold);
    btn.addEventListener("mouseup", endHold);
    btn.addEventListener("mouseleave", endHold);
    btn.addEventListener("touchstart", function (e) {
      e.preventDefault();
      startHold();
    });
    btn.addEventListener("touchend", endHold);
    btn.addEventListener("touchcancel", endHold);
  }

  function init() {
    injectStyles();
    var elements = document.querySelectorAll("[data-boost]");
    for (var i = 0; i < elements.length; i++) {
      if (!elements[i].hasAttribute("data-boost-init")) {
        elements[i].setAttribute("data-boost-init", "1");
        createWidget(elements[i]);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.LnBoost = { init: init };
})();`;

function getDemoHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Lightning Boost Widget - Embeddable WebLN Boost Button</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0a0a0a;
      color: #e0e0e0;
      min-height: 100vh;
    }
    .hero {
      text-align: center;
      padding: 80px 20px 60px;
      background: linear-gradient(180deg, #1a1000 0%, #0a0a0a 100%);
    }
    .hero h1 { font-size: 48px; font-weight: 700; color: #f7931a; margin-bottom: 12px; }
    .hero p { font-size: 20px; color: #999; max-width: 600px; margin: 0 auto 40px; }
    .demo-section { max-width: 800px; margin: 0 auto; padding: 40px 20px; }
    .demo-card {
      background: #161616; border: 1px solid #2a2a2a;
      border-radius: 12px; padding: 32px; margin-bottom: 32px;
    }
    .demo-card h2 { font-size: 24px; color: #f7931a; margin-bottom: 8px; }
    .demo-card p { color: #888; margin-bottom: 24px; line-height: 1.6; }
    .demo-card .boost-container { display: flex; justify-content: center; padding: 20px 0; }
    .code-block {
      background: #111; border: 1px solid #333;
      border-radius: 8px; padding: 20px; overflow-x: auto; margin: 16px 0;
    }
    .code-block code {
      font-family: "JetBrains Mono", "Fira Code", monospace;
      font-size: 14px; color: #a5d6a7; white-space: pre;
    }
    .features {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 20px; margin: 32px 0;
    }
    .feature {
      background: #161616; border: 1px solid #2a2a2a;
      border-radius: 12px; padding: 24px;
    }
    .feature h3 { color: #f7931a; font-size: 18px; margin-bottom: 8px; }
    .feature p { color: #888; font-size: 14px; line-height: 1.5; }
    h2.section-title { font-size: 32px; text-align: center; margin-bottom: 24px; color: #fff; }
    .footer { text-align: center; padding: 40px 20px; color: #555; font-size: 14px; }
    .footer a { color: #f7931a; text-decoration: none; }
    .footer a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <div class="hero">
    <h1>Lightning Boost Widget</h1>
    <p>A press-and-hold button that sends sats. Embeddable on any website with one script tag.</p>
    <div data-boost data-ln-address="max@klabo.world" data-name="Max" data-max="100" data-rate="150"></div>
  </div>

  <div class="demo-section">
    <h2 class="section-title">Try It</h2>

    <div class="demo-card">
      <h2>Lightning Address</h2>
      <p>Press and hold to charge up sats. Release to send via Lightning Address.</p>
      <div class="boost-container">
        <div data-boost data-ln-address="hello@getalby.com" data-name="Alby" data-max="500" data-rate="100"></div>
      </div>
      <div class="code-block"><code>&lt;div data-boost
     data-ln-address="hello@getalby.com"
     data-name="Alby"
     data-max="500"
     data-rate="100"&gt;&lt;/div&gt;
&lt;script src="https://boost.maximumsats.com/boost-widget.js"&gt;&lt;/script&gt;</code></div>
    </div>

    <div class="demo-card">
      <h2>Keysend (Pubkey)</h2>
      <p>Send directly to a node pubkey via keysend. No invoice needed.</p>
      <div class="boost-container">
        <div data-boost data-pubkey="030a58b8653d32b99200a2334cfe913e51dc7d155aa0116c176657a4f1722677a3" data-name="Alby" data-max="200"></div>
      </div>
      <div class="code-block"><code>&lt;div data-boost
     data-pubkey="030a58b8..."
     data-name="Alby"
     data-max="200"&gt;&lt;/div&gt;
&lt;script src="https://boost.maximumsats.com/boost-widget.js"&gt;&lt;/script&gt;</code></div>
    </div>

    <h2 class="section-title">Features</h2>
    <div class="features">
      <div class="feature">
        <h3>Press &amp; Hold</h3>
        <p>Sats count up the longer you hold. Release to send. Visual fill bar shows progress.</p>
      </div>
      <div class="feature">
        <h3>Lightning Address</h3>
        <p>Pay any Lightning Address. Fetches LNURL invoice automatically.</p>
      </div>
      <div class="feature">
        <h3>Keysend</h3>
        <p>Send directly to a node pubkey. No invoice needed.</p>
      </div>
      <div class="feature">
        <h3>WebLN Native</h3>
        <p>Works with Alby, Zeus, and any WebLN-compatible wallet.</p>
      </div>
      <div class="feature">
        <h3>One Script Tag</h3>
        <p>Add one &lt;script&gt; tag. Configure via data attributes. No build step.</p>
      </div>
      <div class="feature">
        <h3>Zero Dependencies</h3>
        <p>Vanilla JavaScript. No frameworks. Under 4KB.</p>
      </div>
    </div>

    <h2 class="section-title">Quick Start</h2>
    <div class="demo-card">
      <h2>1. Add the script</h2>
      <div class="code-block"><code>&lt;script src="https://boost.maximumsats.com/boost-widget.js"&gt;&lt;/script&gt;</code></div>
      <h2>2. Add a boost button</h2>
      <div class="code-block"><code>&lt;div data-boost data-ln-address="you@getalby.com"&gt;&lt;/div&gt;</code></div>
      <h2>3. Configuration</h2>
      <div class="code-block"><code>data-ln-address  Lightning Address to pay
data-pubkey      Node pubkey for keysend
data-name        Recipient name (display only)
data-max         Maximum sats (default: 1000)
data-rate        Milliseconds per sat (default: 200)
data-start       Starting sats on press (default: 1)</code></div>
    </div>
  </div>

  <div class="footer">
    <p>Built by <a href="https://maximumsats.com">MaximumSats</a> | <a href="https://github.com/joelklabo/lightning-boost-widget">Source on GitHub</a></p>
  </div>

  <script src="/boost-widget.js"></script>
</body>
</html>`;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/boost-widget.js") {
      return new Response(WIDGET_JS, {
        headers: {
          "content-type": "application/javascript; charset=utf-8",
          "access-control-allow-origin": "*",
          "cache-control": "public, max-age=3600",
        },
      });
    }

    return new Response(getDemoHtml(), {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-cache",
      },
    });
  },
};
