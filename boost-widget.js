(function () {
  "use strict";

  var CSS = `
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
  `;

  function injectStyles() {
    if (document.getElementById("ln-boost-styles")) return;
    var s = document.createElement("style");
    s.id = "ln-boost-styles";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function createWidget(el) {
    var lnAddress = el.getAttribute("data-ln-address") || "";
    var recipientName = el.getAttribute("data-name") || "creator";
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
})();
