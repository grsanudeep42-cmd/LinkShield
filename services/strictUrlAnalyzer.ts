/**
 * Strict URL Pattern Analysis Layer
 * This service implements 14 mandatory security rules to catch obviously
 * malicious or malformed URLs before any advanced analysis happens.
 */

export enum UrIResultStatus {
  SAFE = 'SAFE',
  SUSPICIOUS = 'SUSPICIOUS',
  DANGEROUS = 'DANGEROUS'
}

export interface StrictAnalysisResult {
  status: UrIResultStatus;
  triggerRule: string | null;
  reason: string | null;
  isHighRisk: boolean;
}

const POPULAR_BRANDS = [
  'paypal', 'google', 'amazon', 'facebook', 'instagram', 'bankofindia', 'sbi', 
  'microsoft', 'apple', 'netflix', 'spotify', 'dropbox', 'adobe', 'stripe', 
  'shopify', 'cloudflare', 'office', 'outlook', 'gmail', 'yahoo', 'bing'
];

const RISKY_TLDS = new Set([
  'xyz', 'tk', 'ml', 'ga', 'cf', 'ru', 'click', 'link', 'zip', 'mov', 'top', 'work', 'bid'
]);

const PHISHING_KEYWORDS = [
  'login', 'signin', 'verify', 'update', 'confirm', 'secure', 'security', 'account', 
  'bank', 'wallet', 'reset', 'unlock', 'appeal', 'support', 'invoice', 'payment', 
  'gift', 'bonus', 'airdrop', 'credential', 'validate'
];

export const StrictUrlAnalyzer = {
  /**
   * Performs an initial strict pass on the URL to catch high-risk patterns.
   */
  analyze: (url: string): StrictAnalysisResult => {
    const result: StrictAnalysisResult = {
      status: UrIResultStatus.SAFE,
      triggerRule: null,
      reason: null,
      isHighRisk: false
    };

    // 1. Validate Structure (http/https)
    if (!/^https?:\/\//i.test(url)) {
      return {
        status: UrIResultStatus.DANGEROUS,
        triggerRule: 'Malformed/Missing Protocol',
        reason: 'The URL does not use a valid secure protocol (http/https).',
        isHighRisk: true
      };
    }

    try {
      const urlObj = new URL(url);
      const hostname = urlObj.hostname.toLowerCase();
      const protocol = urlObj.protocol.replace(':', '');
      const path = urlObj.pathname.toLowerCase();
      const query = urlObj.search.toLowerCase();
      const pathAndQuery = `${path}${query}`;

      // 2. Detect '@' Symbol (HIGH RISK)
      // This is a classic trick: http://google.com@malicious.com
      if (url.includes('@')) {
        return {
          status: UrIResultStatus.DANGEROUS,
          triggerRule: '@ Symbol Abuse',
          reason: 'This URL contains an "@" symbol in the domain portion, a common trick used to mislead users about the real destination.',
          isHighRisk: true
        };
      }

      // 3. Punycode Detection (xn--)
      if (hostname.includes('xn--')) {
        return {
          status: UrIResultStatus.DANGEROUS,
          triggerRule: 'Punycode Obfuscation',
          reason: 'Detected Punycode (xn--) in the domain. This technique is frequently used in "Homograph Attacks" to create look-alike domains using international characters.',
          isHighRisk: true
        };
      }

      // 4. Repeated Special Characters (e.g., --, .., __)
      const repeatedCharPattern = /(--|__|\.\.)/;
      if (repeatedCharPattern.test(url)) {
        result.status = UrIResultStatus.SUSPICIOUS;
        result.triggerRule = 'Repeated Special Characters';
        result.reason = 'URL contains repeated special symbols (like ".." or "--") which are often used in directory traversal or domain obfuscation.';
      }

      // 5. Excessive Dots / Unusual Subdomain Structure
      const hostParts = hostname.split('.');
      if (hostParts.length > 5) {
        result.status = UrIResultStatus.SUSPICIOUS;
        result.triggerRule = 'Suspicious Subdomain Structure';
        result.reason = 'This URL has an excessively high number of subdomains, a technique often used to hide the actual registered domain name.';
      }

      // 6. IP Address usage
      const ipPattern = /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/;
      if (ipPattern.test(hostname)) {
        return {
          status: UrIResultStatus.DANGEROUS,
          triggerRule: 'IP Address Usage',
          reason: 'This URL uses a raw IP address instead of a domain name, which is highly characteristic of phishing and malware sites.',
          isHighRisk: true
        };
      }

      // 7. Brand Impersonation in Subdomains
      const mainDomain = hostParts.length >= 2 ? hostParts.slice(-2).join('.') : hostname;
      const subdomains = hostParts.length > 2 ? hostParts.slice(0, -2) : [];

      for (const brand of POPULAR_BRANDS) {
        const brandInSubdomain = subdomains.some(s => s.includes(brand));
        const brandInMainDomain = mainDomain.includes(brand);
        
        if (brandInSubdomain && !brandInMainDomain) {
          return {
            status: UrIResultStatus.DANGEROUS,
            triggerRule: 'Brand Impersonation',
            reason: `Detected a popular brand (${brand}) in the subdomain while the main domain is unrelated (${mainDomain}).`,
            isHighRisk: true
          };
        }
      }

      // 8. Encoded/Obfuscated Characters (e.g., %20, %2F)
      if (/%[0-9a-fA-F]{2}/.test(url)) {
        try {
          const decoded = decodeURIComponent(url);
          // Check if encoding is used to hide dangerous symbols
          if (decoded !== url) {
             if (decoded.includes('@') || decoded.includes('<') || decoded.includes('>') || decoded.includes('"')) {
                return {
                  status: UrIResultStatus.DANGEROUS,
                  triggerRule: 'Malicious Character Encoding',
                  reason: 'Usage of URL encoding to hide symbols like "@" or script-related characters to bypass detection.',
                  isHighRisk: true
                };
             }
             
             result.status = UrIResultStatus.SUSPICIOUS;
             if (!result.triggerRule) {
               result.triggerRule = 'Encoded Content Detected';
               result.reason = 'Uses encoded characters which can be used to obfuscate the actual link or hide malicious parameters.';
             }
          }
        } catch {
          return {
            status: UrIResultStatus.DANGEROUS,
            triggerRule: 'Malformed URL Encoding',
            reason: 'This URL contains invalid percent-encoding sequences intended to cause parsing errors in security filters.',
            isHighRisk: true
          };
        }
      }

      // 9. Homograph Detection (simple version)
      const homographs = ['0', '1', '3', '4', '5', '7', '8'];
      const homographMatch = hostParts.some(part => {
         const hasHomograph = homographs.some(h => part.includes(h));
         const isJustNumbers = /^\d+$/.test(part);
         return hasHomograph && !isJustNumbers && POPULAR_BRANDS.some(b => part.includes(b.substring(0, 3)));
      });
      if (homographMatch) {
          result.status = UrIResultStatus.SUSPICIOUS;
          result.triggerRule = 'Likely Homograph Attack';
          result.reason = 'This domain uses lookalike characters (like 0 for o) to impersonate a trusted website.';
      }

      // 10. Suspicious Keywords in Path/Query
      const foundKeywords = PHISHING_KEYWORDS.filter(k => pathAndQuery.includes(k));
      if (foundKeywords.length > 0 && result.status !== UrIResultStatus.DANGEROUS) {
          result.status = UrIResultStatus.SUSPICIOUS;
          result.triggerRule = 'Phishing Keywords Detected';
          result.reason = `Found suspicious keywords: ${foundKeywords.join(', ')} in the link path.`;
      }

      // 11. Misleading Symbol Placement (&, =, %) in Hostname
      // Normally these shouldn't be in a valid hostname unless encoded
      if (/[&=%]/.test(hostname)) {
        return {
          status: UrIResultStatus.DANGEROUS,
          triggerRule: 'Misleading Hostname Symbols',
          reason: 'The domain portion contain symbols related to programming logic, which is an advanced trick used to confuse security filters.',
          isHighRisk: true
        };
      }

      // 12. Risky Domain Extensions (TLDs)
      const tld = hostParts[hostParts.length - 1];
      if (RISKY_TLDS.has(tld)) {
          result.status = UrIResultStatus.SUSPICIOUS;
          result.triggerRule = 'Risky Domain Extension';
          result.reason = `This site uses a top-level domain (.${tld}) that is frequently used for spam and malicious links.`;
      }

      // 13. Unusual Redirection Logic
      if (/[?&](redirect|url|next|dest|target|r)=/i.test(query)) {
          result.status = result.status === UrIResultStatus.SAFE ? UrIResultStatus.SUSPICIOUS : result.status;
          if (!result.triggerRule) {
              result.triggerRule = 'Potential Redirection Link';
              result.reason = 'This URL contains parameters typically used for redirection, which can be misused to mask the final destination.';
          }
      }

      // 14. Nested Domain Patterns
      const embeddedTldMatches = hostname.match(/\.(com|org|net|gov|edu|co|io|xyz|app|online|site|info)\./gi);
      if (embeddedTldMatches && embeddedTldMatches.length >= 1) {
          return {
            status: UrIResultStatus.DANGEROUS,
            triggerRule: 'Nested Domain Patterns',
            reason: 'This URL contains embedded domain extensions in its subdomains (e.g. ".com."), a common obfuscation technique for phishing.',
            isHighRisk: true
          };
      }

      // Extra: Excessive URL Length
      if (url.length > 150) {
        result.status = UrIResultStatus.SUSPICIOUS;
        if (!result.triggerRule) {
          result.triggerRule = 'Excessive URL Length';
          result.reason = 'This URL is unusually long, which may be intended to push the actual domain out of view on mobile screens.';
        }
      }

    } catch (e) {
      return {
        status: UrIResultStatus.DANGEROUS,
        triggerRule: 'Syntactically Invalid URL',
        reason: 'The URL structure cannot be safely parsed and does not adhere to official web standards.',
        isHighRisk: true
      };
    }

    return result;
  }
};
