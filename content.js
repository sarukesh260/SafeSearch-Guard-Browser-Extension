// SafeSearch Guard - Content Script
// Runs on search engine pages and intercepts search queries

(function () {
  "use strict";

  const SEARCH_PARAMS = {
    "google.com": "q",
    "bing.com": "q",
    "yahoo.com": "p",
    "duckduckgo.com": "q",
  };

  function getSearchEngine() {
    const host = window.location.hostname;
    for (const engine of Object.keys(SEARCH_PARAMS)) {
      if (host.includes(engine)) return engine;
    }
    return null;
  }

  function getQueryParam() {
    const engine = getSearchEngine();
    if (!engine) return null;
    const param = SEARCH_PARAMS[engine];
    const url = new URL(window.location.href);
    return url.searchParams.get(param);
  }

  async function checkAndBlock(query) {
    if (!query) return;
    try {
      const response = await chrome.runtime.sendMessage({
        type: "CHECK_QUERY",
        query: query,
      });

      if (response && response.blocked) {
        chrome.runtime.sendMessage({ type: "BLOCKED" });
        showBlockPage(query, response.keyword);
      }
    } catch (e) {
      // Extension context may be invalidated, silently ignore
    }
  }

  function showBlockPage(query, keyword) {
    document.documentElement.innerHTML = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Search Blocked — SafeSearch Guard</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            background: #0f0f13;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #fff;
          }
          .container {
            text-align: center;
            padding: 48px 32px;
            max-width: 520px;
          }
          .shield {
            font-size: 72px;
            margin-bottom: 24px;
            display: block;
            animation: pulse 2s ease-in-out infinite;
          }
          @keyframes pulse {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.08); }
          }
          h1 {
            font-size: 28px;
            font-weight: 700;
            color: #ff4d4d;
            margin-bottom: 12px;
            letter-spacing: -0.5px;
          }
          .subtitle {
            font-size: 15px;
            color: #888;
            line-height: 1.6;
            margin-bottom: 32px;
          }
          .blocked-query {
            background: #1a1a22;
            border: 1px solid #2a2a35;
            border-left: 3px solid #ff4d4d;
            border-radius: 8px;
            padding: 16px 20px;
            margin-bottom: 32px;
            text-align: left;
          }
          .blocked-query label {
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 1px;
            color: #555;
            display: block;
            margin-bottom: 6px;
          }
          .blocked-query .query-text {
            font-size: 15px;
            color: #ccc;
            font-style: italic;
          }
          .btn {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 12px 24px;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            border: none;
            text-decoration: none;
            transition: all 0.2s;
          }
          .btn-primary {
            background: #2563eb;
            color: white;
          }
          .btn-primary:hover { background: #1d4ed8; transform: translateY(-1px); }
          .btn-ghost {
            background: transparent;
            color: #555;
            border: 1px solid #2a2a35;
            margin-left: 12px;
          }
          .btn-ghost:hover { color: #888; border-color: #444; }
          .footer {
            margin-top: 40px;
            font-size: 12px;
            color: #333;
          }
          .tag {
            display: inline-block;
            background: #ff4d4d22;
            color: #ff6b6b;
            border: 1px solid #ff4d4d44;
            border-radius: 4px;
            padding: 2px 8px;
            font-size: 11px;
            font-weight: 600;
            margin-bottom: 16px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <span class="shield">🛡️</span>
          <div class="tag">BLOCKED BY SAFESEARCH GUARD</div>
          <h1>Search Blocked</h1>
          <p class="subtitle">
            This search was blocked because it matches a restricted keyword pattern.
            If you believe this is a mistake, you can go back or adjust the extension settings.
          </p>
          <div class="blocked-query">
            <label>Blocked Search Query</label>
            <span class="query-text">"${escapeHtml(query)}"</span>
          </div>
          <div>
            <button class="btn btn-primary" onclick="history.back()">← Go Back</button>
            <a href="https://www.google.com" class="btn btn-ghost">Safe Homepage</a>
          </div>
          <div class="footer">SafeSearch Guard is protecting this browser • Manage keywords in the extension popup</div>
        </div>
      </body>
      </html>
    `;
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Intercept form submissions (before navigation)
  document.addEventListener(
    "submit",
    function (e) {
      const form = e.target;
      const input = form.querySelector('input[name="q"], input[name="p"]');
      if (input && input.value) {
        // We'll let navigation happen but check on load too
        // For real-time: check async but can't easily block navigation pre-check
      }
    },
    true
  );

  // Check current URL query on page load
  const query = getQueryParam();
  if (query) {
    checkAndBlock(query);
  }

  // Watch for URL changes (SPA-style navigation on some engines)
  let lastQuery = query;
  const observer = new MutationObserver(() => {
    const currentQuery = getQueryParam();
    if (currentQuery && currentQuery !== lastQuery) {
      lastQuery = currentQuery;
      checkAndBlock(currentQuery);
    }
  });
  observer.observe(document, { subtree: true, childList: true });
})();
