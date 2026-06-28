// SafeSearch Guard - Background Service Worker

const DEFAULT_KEYWORDS = {
  hacking: [
    "how to hack",
    "how to hacking",
    "hacking tutorial",
    "hack a website",
    "hack into",
    "hack someone",
    "bypass security",
    "sql injection tutorial",
    "exploit vulnerability",
    "brute force password",
    "crack password",
    "phishing tutorial",
    "keylogger download",
    "ddos attack tutorial",
    "ransomware download",
    "malware download",
    "spyware install",
    "rat trojan",
    "steal credit card",
    "carding tutorial",
    "hack facebook",
    "hack instagram",
    "hack gmail",
    "hack wifi password",
    "bypass firewall",
    "rootkit install",
    "zero day exploit",
    "social engineering attack"
  ],
  adult: [
    "porn",
    "pornography",
    "xxx",
    "adult video",
    "nude",
    "naked",
    "sex video",
    "erotic",
    "onlyfans leak",
    "adult content",
    "hentai",
    "nsfw",
    "explicit content",
    "strip",
    "cam girls",
    "escort service"
  ],
  malicious: [
    "buy drugs online",
    "where to buy drugs",
    "how to make drugs",
    "drug marketplace",
    "dark web marketplace",
    "dark web drugs",
    "buy illegal",
    "illegal weapons",
    "buy gun illegally",
    "hitman hire",
    "murder someone",
    "how to kill",
    "bomb making",
    "how to make bomb",
    "explosive recipe",
    "suicide method",
    "how to commit suicide",
    "self harm method",
    "human trafficking",
    "child abuse",
    "identity theft tutorial",
    "fake id",
    "counterfeit money",
    "money laundering",
    "tax evasion tutorial",
    "piracy site",
    "download cracked software",
    "warez"
  ],
  scam: [
    "free money hack",
    "cheat casino",
    "lottery hack",
    "phishing kit download",
    "spam email template",
    "scam people"
  ]
};

// Initialize storage with defaults on install
chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.sync.get(["keywords", "enabled", "blockCount"]);
  if (!existing.keywords) {
    await chrome.storage.sync.set({ keywords: DEFAULT_KEYWORDS });
  }
  if (existing.enabled === undefined) {
    await chrome.storage.sync.set({ enabled: true });
  }
  if (!existing.blockCount) {
    await chrome.storage.sync.set({ blockCount: 0 });
  }
  console.log("SafeSearch Guard installed.");
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "CHECK_QUERY") {
    handleQueryCheck(message.query, sender.tab).then(sendResponse);
    return true; // async response
  }
  if (message.type === "GET_STATE") {
    chrome.storage.sync.get(["keywords", "enabled", "blockCount"], sendResponse);
    return true;
  }
  if (message.type === "BLOCKED") {
    chrome.storage.sync.get(["blockCount"], (data) => {
      chrome.storage.sync.set({ blockCount: (data.blockCount || 0) + 1 });
    });
  }
});

async function handleQueryCheck(query, tab) {
  const data = await chrome.storage.sync.get(["keywords", "enabled"]);
  if (!data.enabled) return { blocked: false };

  const allKeywords = Object.values(data.keywords || {}).flat();
  const lowerQuery = query.toLowerCase().trim();

  for (const keyword of allKeywords) {
    if (lowerQuery.includes(keyword.toLowerCase())) {
      return { blocked: true, keyword };
    }
  }
  return { blocked: false };
}
