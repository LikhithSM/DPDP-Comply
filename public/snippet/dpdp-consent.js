(function () {
  "use strict";

  var BASE_URL = "https://app.yourtool.com";
  var SCRIPT_PATH = "/snippet/dpdp-consent.js";
  var STORAGE_KEY = "dpdp_comply_consent_v1";
  var VISITOR_KEY = "dpdp_comply_visitor_id_v1";
  var BANNER_ID = "dpdp-comply-host";
  var ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

  var state = {
    scriptKey: "",
    companyName: "This website",
    dataTypes: ["Usage data", "Device information", "Contact information"],
    host: null,
    root: null,
  };

  function safeJsonParse(value) {
    try {
      return JSON.parse(value);
    } catch (_err) {
      return null;
    }
  }

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_err) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_err) {
      return;
    }
  }

  function safeStorageRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (_err) {
      return;
    }
  }

  function makeUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      var v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function getVisitorId() {
    var existing = safeStorageGet(VISITOR_KEY);
    if (existing) return existing;
    var id = makeUuid();
    safeStorageSet(VISITOR_KEY, id);
    return id;
  }

  function getCurrentScript() {
    if (document.currentScript && document.currentScript.getAttribute) {
      return document.currentScript;
    }
    var scripts = document.getElementsByTagName("script");
    for (var i = scripts.length - 1; i >= 0; i -= 1) {
      var s = scripts[i];
      var src = s.getAttribute("src") || "";
      if (src.indexOf(SCRIPT_PATH) !== -1 && s.getAttribute("data-key")) {
        return s;
      }
    }
    return null;
  }

  function getStoredConsent() {
    var raw = safeStorageGet(STORAGE_KEY);
    if (!raw) return null;
    var data = safeJsonParse(raw);
    if (!data || !data.expiresAt || Date.now() > data.expiresAt) {
      safeStorageRemove(STORAGE_KEY);
      return null;
    }
    return data;
  }

  function saveConsent(consentTypes) {
    var payload = {
      consentTypes: consentTypes,
      createdAt: Date.now(),
      expiresAt: Date.now() + ONE_YEAR_MS,
    };
    safeStorageSet(STORAGE_KEY, JSON.stringify(payload));
  }

  function fetchJson(url) {
    return fetch(url, { method: "GET", credentials: "omit" }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    });
  }

  function fetchSnippetConfig() {
    var url = BASE_URL + "/api/snippet-config?scriptKey=" + encodeURIComponent(state.scriptKey);
    return fetchJson(url)
      .then(function (data) {
        if (data && typeof data.companyName === "string" && data.companyName.trim()) {
          state.companyName = data.companyName.trim();
        }
        if (data && Array.isArray(data.dataTypesCollected) && data.dataTypesCollected.length) {
          state.dataTypes = data.dataTypesCollected.slice(0, 8);
        }
      })
      .catch(function () {
        return;
      });
  }

  function fetchIpAddress() {
    return fetchJson("https://ipapi.co/json/")
      .then(function (data) {
        if (data && typeof data.ip === "string") return data.ip;
        return "";
      })
      .catch(function () {
        return "";
      });
  }

  function postConsent(consentTypes) {
    return fetchIpAddress().then(function (ipAddress) {
      var payload = {
        scriptKey: state.scriptKey,
        visitorId: getVisitorId(),
        consentTypes: consentTypes,
        ipAddress: ipAddress,
        pageUrl: window.location.href,
        userAgent: navigator.userAgent,
        timestamp: new Date().toISOString(),
      };

      return fetch(BASE_URL + "/api/collect-consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(function () {
        return;
      });
    });
  }

  function createHostIfNeeded() {
    if (state.host && state.root) return;

    var existing = document.getElementById(BANNER_ID);
    if (existing && existing.shadowRoot) {
      state.host = existing;
      state.root = existing.shadowRoot;
      return;
    }

    var host = document.createElement("div");
    host.id = BANNER_ID;
    host.style.position = "fixed";
    host.style.left = "0";
    host.style.right = "0";
    host.style.bottom = "0";
    host.style.zIndex = "2147483647";
    host.style.fontFamily = "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";

    document.documentElement.appendChild(host);
    state.host = host;
    state.root = host.attachShadow({ mode: "open" });
  }

  function injectUi() {
    createHostIfNeeded();

    var root = state.root;
    root.innerHTML = "";

    var style = document.createElement("style");
    style.textContent = ""
      + "*{box-sizing:border-box}"
      + ".wrap{margin:0 auto;max-width:1024px;padding:12px}"
      + ".card{background:#fff;border:1px solid #d8dde6;border-radius:14px;box-shadow:0 12px 34px rgba(16,24,40,.18);color:#111827}"
      + ".head{padding:14px 16px;border-bottom:1px solid #eef2f7}"
      + ".title{margin:0;font-size:17px;font-weight:700;line-height:1.3}"
      + ".sub{margin:6px 0 0;color:#4b5563;font-size:13px;line-height:1.5}"
      + ".body{padding:12px 16px}"
      + ".listLabel{font-size:12px;color:#4b5563;font-weight:600;margin:0 0 6px}"
      + ".list{display:flex;flex-wrap:wrap;gap:6px;list-style:none;padding:0;margin:0 0 10px}"
      + ".list li{background:#eef2ff;color:#1f2937;padding:5px 8px;border-radius:999px;font-size:12px}"
      + ".checks{display:grid;gap:8px;margin:10px 0}"
      + ".row{display:flex;align-items:center;gap:9px;background:#f8fafc;border:1px solid #e5e7eb;border-radius:10px;padding:8px 10px}"
      + ".row label{font-size:13px;font-weight:600;flex:1}"
      + ".lock{font-size:11px;color:#6b7280}"
      + ".actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}"
      + ".btn{appearance:none;border:1px solid transparent;border-radius:10px;padding:9px 12px;font-size:13px;font-weight:700;cursor:pointer}"
      + ".primary{background:#0f766e;color:#fff}"
      + ".secondary{background:#fff;color:#0f172a;border-color:#cbd5e1}"
      + ".prefs{display:none;margin-top:8px;padding-top:8px;border-top:1px dashed #e2e8f0}"
      + ".prefs.open{display:block}"
      + ".disclaimer{margin-top:8px;font-size:11px;color:#6b7280;line-height:1.4}"
      + "@media (max-width:640px){.wrap{padding:8px}.title{font-size:16px}.actions{display:grid;grid-template-columns:1fr}.btn{width:100%}}";

    var wrap = document.createElement("div");
    wrap.className = "wrap";

    var card = document.createElement("section");
    card.className = "card";
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", "DPDP consent preferences");

    var head = document.createElement("div");
    head.className = "head";

    var title = document.createElement("h2");
    title.className = "title";
    title.textContent = "We value your privacy";

    var sub = document.createElement("p");
    sub.className = "sub";
    sub.textContent = state.companyName + " collects limited data to provide services and improve your experience.";

    head.appendChild(title);
    head.appendChild(sub);

    var body = document.createElement("div");
    body.className = "body";

    var listLabel = document.createElement("p");
    listLabel.className = "listLabel";
    listLabel.textContent = "Data types collected";

    var list = document.createElement("ul");
    list.className = "list";
    for (var i = 0; i < state.dataTypes.length; i += 1) {
      var li = document.createElement("li");
      li.textContent = String(state.dataTypes[i]);
      list.appendChild(li);
    }

    var checks = document.createElement("div");
    checks.className = "checks";

    function checkboxRow(id, labelText, checked, disabled, lockText) {
      var row = document.createElement("div");
      row.className = "row";
      var input = document.createElement("input");
      input.type = "checkbox";
      input.id = id;
      input.checked = checked;
      input.disabled = !!disabled;
      var label = document.createElement("label");
      label.setAttribute("for", id);
      label.textContent = labelText;
      row.appendChild(input);
      row.appendChild(label);
      if (lockText) {
        var lock = document.createElement("span");
        lock.className = "lock";
        lock.textContent = lockText;
        row.appendChild(lock);
      }
      return row;
    }

    checks.appendChild(checkboxRow("dpdp-essential", "Essential", true, true, "Always on"));
    checks.appendChild(checkboxRow("dpdp-analytics", "Analytics", false, false, ""));
    checks.appendChild(checkboxRow("dpdp-marketing", "Marketing", false, false, ""));

    var actions = document.createElement("div");
    actions.className = "actions";

    var acceptBtn = document.createElement("button");
    acceptBtn.className = "btn primary";
    acceptBtn.type = "button";
    acceptBtn.textContent = "Accept All";

    var manageBtn = document.createElement("button");
    manageBtn.className = "btn secondary";
    manageBtn.type = "button";
    manageBtn.textContent = "Manage Preferences";

    actions.appendChild(acceptBtn);
    actions.appendChild(manageBtn);

    var prefs = document.createElement("div");
    prefs.className = "prefs";

    var saveBtn = document.createElement("button");
    saveBtn.className = "btn secondary";
    saveBtn.type = "button";
    saveBtn.textContent = "Save Preferences";

    prefs.appendChild(saveBtn);

    var disclaimer = document.createElement("p");
    disclaimer.className = "disclaimer";
    disclaimer.textContent = "You can update or withdraw consent anytime through DPDPComply controls.";

    body.appendChild(listLabel);
    body.appendChild(list);
    body.appendChild(checks);
    body.appendChild(actions);
    body.appendChild(prefs);
    body.appendChild(disclaimer);

    card.appendChild(head);
    card.appendChild(body);
    wrap.appendChild(card);

    root.appendChild(style);
    root.appendChild(wrap);

    function getConsentTypesFromUi() {
      var analytics = root.getElementById("dpdp-analytics");
      var marketing = root.getElementById("dpdp-marketing");
      return {
        essential: true,
        analytics: !!(analytics && analytics.checked),
        marketing: !!(marketing && marketing.checked),
      };
    }

    function setUiFromConsent(consentTypes) {
      var analytics = root.getElementById("dpdp-analytics");
      var marketing = root.getElementById("dpdp-marketing");
      if (analytics) analytics.checked = !!(consentTypes && consentTypes.analytics);
      if (marketing) marketing.checked = !!(consentTypes && consentTypes.marketing);
    }

    function hideBanner() {
      if (state.host) state.host.style.display = "none";
    }

    function showBanner() {
      if (state.host) state.host.style.display = "block";
    }

    function applyConsent(consentTypes) {
      saveConsent(consentTypes);
      hideBanner();
      postConsent(consentTypes);
    }

    var existingConsent = getStoredConsent();
    if (existingConsent && existingConsent.consentTypes) {
      setUiFromConsent(existingConsent.consentTypes);
    }

    acceptBtn.addEventListener("click", function () {
      setUiFromConsent({ essential: true, analytics: true, marketing: true });
      applyConsent({ essential: true, analytics: true, marketing: true });
    });

    manageBtn.addEventListener("click", function () {
      prefs.classList.toggle("open");
    });

    saveBtn.addEventListener("click", function () {
      applyConsent(getConsentTypesFromUi());
    });

    state.openPreferences = function () {
      showBanner();
      prefs.classList.add("open");
    };

    state.withdrawConsent = function () {
      safeStorageRemove(STORAGE_KEY);
      setUiFromConsent({ essential: true, analytics: false, marketing: false });
      showBanner();
      postConsent({ essential: true, analytics: false, marketing: false });
    };

    var stored = getStoredConsent();
    if (stored && stored.consentTypes) {
      hideBanner();
    } else {
      showBanner();
    }
  }

  function init() {
    try {
      var scriptTag = getCurrentScript();
      var key = scriptTag && scriptTag.getAttribute("data-key");
      if (!key) return;

      state.scriptKey = key;

      var globalApi = {
        withdrawConsent: function () {
          try {
            if (typeof state.withdrawConsent === "function") state.withdrawConsent();
          } catch (_err) {
            return;
          }
        },
        openPreferences: function () {
          try {
            if (typeof state.openPreferences === "function") state.openPreferences();
          } catch (_err) {
            return;
          }
        },
      };

      window.DPDPComply = globalApi;

      fetchSnippetConfig().finally(function () {
        injectUi();
      });
    } catch (_err) {
      return;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
