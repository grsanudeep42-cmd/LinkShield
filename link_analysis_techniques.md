# LinkShield Pro — Link Analysis Techniques

Here is a complete breakdown of **all the techniques** LinkShield Pro uses to analyze links:

## 1. URL Shortener Detection & Expansion
- Detects known shortener domains: `bit.ly`, `t.co`, `tinyurl.com`, `goo.gl`, etc.
- **Expands** shortened URLs by following HTTP redirects (up to 5 hops) using HEAD/GET requests
- If expansion **fails**, it adds a +30 risk penalty ("unable to verify destination")

## 2. Blocked Domain List
A hardcoded **instant-block** list for tunneling/temporary hosting services commonly used for phishing:
- `ngrok.io`, `trycloudflare.com`, `localtunnel.me`, `serveo.net`, `iplogger.com`, `grabify`, etc.
- If matched → score is set to `100` immediately, no further analysis

## 3. Heuristic URL Analysis
Pattern-matching checks on the URL structure itself:
- **IP address in hostname** (e.g. `192.168.1.1`) → +25
- **`@` symbol in URL** (credential trick) → +30
- **HTTP (not HTTPS)** → +15
- **Excessive subdomains (5+)** → +20
- **Suspicious TLDs** (`.tk`, `.ml`, `.gq`, `.cf`, `.click`) → +15
- **Very long URL** (400+ chars) → +10
- **Punycode domains** (`xn--`) — IDN homograph attack → +25
- **Non-ASCII characters** in domain → +20
- **Suspicious keywords in path** (`login`, `verify`, `wallet`, `airdrop`, etc.) → +5 per keyword
- **Unusual ports** (not 80/443) → +10
- **Typosquatting** (`gogle.com`, `facebok.com`) → +30
- **IP-logging services** (`grabify`, `iplogger`) → +50

## 4. Levenshtein / Typosquatting Similarity
- Computes **Levenshtein edit distance** between domain tokens and known brand names (`paypal`, `google`, `amazon`, `facebook`, `sbi`, etc.)
- Also performs **leet-speak normalization** (`0→o`, `1→l`, `3→e`, `4→a`, etc.) before comparison
- Similarity > 0.9 → +40 score; similarity > 0.8 → +25 score

## 5. DNS Over HTTPS Resolution
Uses **Google's DoH API** (`dns.google/resolve`) to:
- Check if the domain resolves via **A record** (IPv4) or AAAA (IPv6)
- Detect **CNAME-only** chains (no actual IP = suspicious)
- Missing DNS → +35 score
- CNAME-only chain → +15 score

## 6. HSTS Preload Check
- Queries `hstspreload.org` API
- If domain is **not** HSTS-preloaded → +10 score
- Preloaded = trusted, HTTPS-enforced by browser

## 7. Domain Age Analysis
- Queries **RDAP** (`rdap.org`) and **WhoisJsonAPI** to find the domain registration date
- Domain < 5 days old → **auto-block** (score = 100)
- Domain < 7 days → +25+50 (combined)
- Domain < 30 days → +30+15
- Domain < 90 days → +15
- Domain < 1 year → +5

## 8. IP Age Analysis
- Queries **RDAP registries** (ARIN, RIPE, APNIC) for IP allocation date
- Newly allocated IP (< 30 days) → +15 score
- IP < 180 days → +5 score

## 9. IP Geolocation
- Uses `ip-api.com` to get **country**, **ISP**, and **country code**
- High-risk countries (RU, CN, UA, BY, KZ) → +10 score
- Suspicious ISP keywords (`bulletproof`, `offshore`, `proxy`) → +15 score

## 10. Website Content Fetching & HTML Analysis
The page is fetched via:
- Direct fetch (same origin)
- If blocked by CORS: tries 8 public CORS proxy services in sequence
- Extracts: `<title>`, `<meta description>`, Open Graph tags (`og:title`, `og:description`), Twitter Card meta tags

## 11. Form & Password Field Detection
- Scans the HTML for `<form>` tags and their input fields
- Detects: `password` fields, `email` fields, login-related names/placeholders
- **Form posts to external domain** → +40 score
- Password field on untrusted domain → +10 score

## 12. Phishing Text Analysis
Scans page text content for:
- **Phishing keywords**: `verify account`, `suspended`, `billing information`, `ssn`, `credit card`, etc.
- **Urgency indicators**: `urgent`, `expires`, `act now`, `locked`, `security alert`, `deadline`, etc.
- **Suspicious phrases**: `click here immediately`, `your account has been compromised`, etc.
- Phishing keywords + urgency together → **always marked suspicious** (overrides threshold)

## 13. Brand Impersonation Detection
- Detects when page **mentions a well-known brand** (Google, PayPal, Apple, Microsoft, etc.) but the domain does NOT belong to that brand
- If login form + brand mismatch → +50 score
- Checks images (`alt`, `src`) for embedded brand logos from external domains

## 14. AI / Gemini Analysis
- Sends the URL to **Google Gemini AI** for phishing classification
- If Gemini flags it as phishing → +35 score added to total
- Fails gracefully if API is unavailable

## 15. Security Header Analysis
Checks HTTP response headers for:
- `Strict-Transport-Security` (HSTS)
- `X-Frame-Options`
- `X-Content-Type-Options`
- Missing headers → +5 score
- No HTTPS → +15 score

## 16. Cloudflare/Challenge Page Detection
- Detects `cf-ray`, `cf-browser-verification`, `cf-challenge` markers in HTML
- If challenge page is detected, still attempts to extract real page title from OG/Twitter meta tags
- Marks it as legitimate DDoS protection (reduces false positives)

## 17. Weighted Risk Score Engine
All signals are combined into a **0–100 composite score** with three tiers:
- **≥ 80** : 🚨 HIGH RISK
- **60–79**: ⚠️ SUSPICIOUS
- **< 60** : ✅ SAFE

Trust deductions exist for HTTPS (+−5) and `.edu`/`.gov` domains (−15).

## 18. Rate Limiting
- Max **5 requests/minute per domain** to prevent abuse
- Tracked via in-memory map with 60-second rolling windows
