# 🌐 Domain Information Feature - IP Address & Domain Age

## ✅ **New Feature Added!**

LinkShield now checks **domain IP address** and **domain age** during web scraping to improve phishing detection accuracy!

## 🎯 **What It Checks**

### **1. IP Address Information**
- ✅ **IP Address(es)** - Gets all IP addresses for the domain
- ✅ **Geolocation** - Country where the domain is hosted
- ✅ **ISP Information** - Internet Service Provider hosting the domain
- ✅ **Multiple IPs** - Detects if domain uses CDN or multiple servers

### **2. Domain Age Information**
- ✅ **Domain Age** - How old the domain is (in days/years)
- ✅ **Registration Date** - When the domain was registered
- ✅ **Expiration Date** - When the domain expires
- ✅ **Registrar** - Who registered the domain

## 🔍 **How It Works**

### **IP Address Lookup**
1. Uses **DNS over HTTPS** (Google DNS) to resolve domain to IP
2. Uses **ip-api.com** for geolocation (country, ISP)
3. Fast and reliable - completes in 1-2 seconds

### **Domain Age Lookup**
1. Tries multiple **WHOIS APIs** (free/public):
   - whoisjsonapi.com
   - ipwhois.app
   - whoisxmlapi.com
2. Falls back gracefully if APIs are unavailable
3. Extracts registration date and calculates age

## 📊 **Risk Scoring**

The domain information affects the overall risk score:

### **High Risk Indicators**
- 🔴 **Very New Domain** (< 30 days) → +30 points
- 🔴 **New Domain** (< 90 days) → +15 points
- 🔴 **Suspicious ISP** → +15 points
- 🔴 **High-Risk Country** → +10 points
- 🔴 **No IP Resolution** → +20 points

### **Moderate Risk**
- 🟡 **Less than 1 year old** → +5 points
- 🟡 **Age unknown** → +10 points

### **Low Risk**
- 🟢 **Older domains** (1+ years) → No penalty
- 🟢 **Established domains** → Trust indicator

## 🎨 **UI Display**

The domain information appears in **Content Analysis Details**:

```
Domain Information
─────────────────
IP Address: 192.0.2.1
Domain Age: 45 days ⚠️ New domain
Registered: 2024-11-01
Hosting Country: United States
ISP: Cloudflare, Inc.
Registrar: Namecheap, Inc.

Domain Risk Score: 25/100
• Domain is relatively new (45 days old) - moderate risk
```

## 🔧 **Technical Details**

### **New Service: `domainInfoService.ts`**
- `getDomainInfo(hostname)` - Main function
- Returns comprehensive domain information
- Handles errors gracefully
- Uses multiple API fallbacks

### **Integration**
- Runs **in parallel** with content fetching (doesn't slow down analysis)
- Adds **15% weight** to overall risk score
- Displays in **Content Analysis Details** section

### **APIs Used**
1. **DNS**: `dns.google/resolve` (Google DNS over HTTPS)
2. **Geolocation**: `ip-api.com/json` (Free, no API key)
3. **WHOIS**: Multiple free APIs with fallback

## 📈 **Benefits**

### **Better Phishing Detection**
- ✅ **Catches new phishing domains** (often registered days before attack)
- ✅ **Detects suspicious hosting** (offshore, bulletproof hosting)
- ✅ **Identifies brand-new domains** used for scams
- ✅ **Geolocation analysis** (high-risk countries)

### **More Accurate Scoring**
- ✅ **Domain age** is a strong phishing indicator
- ✅ **IP information** reveals hosting patterns
- ✅ **Combined with content analysis** = better detection

## 🧪 **Example Results**

### **Suspicious Domain (New)**
```
Domain Age: 5 days ⚠️ Very new domain
IP Address: 185.220.101.45
Country: Russia
Domain Risk Score: 45/100
• Domain is very new (5 days old) - high risk for phishing
• Domain hosted in high-risk country: RU
```

### **Legitimate Domain (Old)**
```
Domain Age: 5 years
IP Address: 172.217.164.110
Country: United States
ISP: Google LLC
Domain Risk Score: 0/100
• Domain is 5 years old - established domain
```

## 🚀 **Usage**

The feature is **automatic** - no configuration needed!

When you scan a URL:
1. ✅ Content is fetched
2. ✅ Domain info is looked up (in parallel)
3. ✅ Both are analyzed together
4. ✅ Results displayed in Content Analysis Details

## ⚙️ **Configuration**

### **Risk Thresholds**
- **Very New**: < 30 days
- **New**: < 90 days
- **Suspicious Age**: < 365 days

### **High-Risk Countries** (configurable)
Currently flags: RU, CN, UA, BY, KZ

### **Suspicious ISPs** (configurable)
Flags ISPs with keywords: bulletproof, offshore, anonymous, privacy, tor, vpn, proxy

## 🐛 **Error Handling**

- ✅ **Graceful fallback** if APIs fail
- ✅ **Partial information** if some lookups fail
- ✅ **No blocking** - analysis continues even if domain info unavailable
- ✅ **Clear warnings** if information can't be retrieved

## 📝 **Summary**

✅ **IP Address Lookup** - Gets domain IP(s) and geolocation
✅ **Domain Age Check** - Determines how old the domain is
✅ **Risk Scoring** - Adds domain-based risk to overall score
✅ **UI Display** - Shows all domain information in Content Analysis
✅ **Parallel Processing** - Doesn't slow down content analysis
✅ **Multiple Fallbacks** - Uses several APIs for reliability

**Status**: ✅ **Production Ready** - Domain IP and age checking enabled!

