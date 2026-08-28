
interface HeuristicResult {
  isSuspicious: boolean;
  reasons: string[];
  score: number; // 0-100, higher means more suspicious
  classification: 'Safe' | 'Suspicious' | 'Dangerous';
}

// BLOCKED DOMAINS - Temporary hosting/tunneling services and IP tracking services commonly used by hackers for phishing
// These domains are automatically blocked without analysis
const blockedDomains = new Set([
  'ngrok.io',
  'trycloudflare.com',
  'cloudflarestorage.com',
  'loca.lt',
  'localtunnel.me',
  'serveo.net',
  'tunnelto.dev',
  'expose.dev',
  'packetriot.net',
  'inlets.dev',
  'iplogger.com',
  'iplogger.org',
  'iplogger.ru',
  '2no.co',
  'iplogger.info'
]);

// Blocked domain patterns (for subdomains)
const blockedDomainPatterns = [
  /\.ngrok\.io$/i,
  /\.trycloudflare\.com$/i,
  /\.cloudflarestorage\.com$/i,
  /\.loca\.lt$/i,
  /\.localtunnel\.me$/i,
  /\.serveo\.net$/i,
  /\.tunnelto\.dev$/i,
  /\.expose\.dev$/i,
  /\.packetriot\.net$/i,
  /\.inlets\.dev$/i,
  /\.iplogger\.com$/i,
  /\.iplogger\.org$/i,
  /\.iplogger\.ru$/i,
  /\.2no\.co$/i,
  /\.iplogger\.info$/i
];

// Trusted domains that should rarely be flagged
const trustedDomains = new Set([
  'google.com', 'youtube.com', 'facebook.com', 'instagram.com', 'twitter.com', 'x.com',
  'linkedin.com', 'github.com', 'stackoverflow.com', 'reddit.com', 'wikipedia.org',
  'amazon.com', 'microsoft.com', 'apple.com', 'netflix.com', 'spotify.com',
  'dropbox.com', 'adobe.com', 'paypal.com', 'stripe.com', 'shopify.com',
  'cloudflare.com', 'aws.amazon.com', 'googleapis.com', 'googleusercontent.com',
  'youtube.com', 'youtu.be',
  // NOTE: bit.ly, goo.gl, tinyurl.com, t.co are intentionally NOT here —
  // they are URL shorteners and must receive the shortener penalty, not a trust bonus.
  'medium.com', 'dev.to', 'hashnode.com', 'substack.com', 'notion.so',
  'figma.com', 'canva.com', 'zoom.us', 'slack.com', 'discord.com',
  'twitch.tv', 'vimeo.com', 'dailymotion.com', 'soundcloud.com',
  // Google services (comprehensive list)
  'docs.google.com', 'forms.gle', 'drive.google.com', 'sheets.google.com',
  'slides.google.com', 'sites.google.com', 'calendar.google.com',
  'mail.google.com', 'gmail.com', 'maps.google.com', 'translate.google.com',
  'photos.google.com', 'play.google.com', 'myaccount.google.com',
  'accounts.google.com', 'support.google.com', 'workspace.google.com',
  // Microsoft services
  'office.com', 'outlook.com', 'onedrive.com', 'sharepoint.com', 'teams.microsoft.com',
  'login.microsoftonline.com', 'portal.azure.com', 'office365.com',
  // Other legitimate services that often have long URLs
  'salesforce.com', 'atlassian.net', 'zendesk.com', 'surveymonkey.com',
  'typeform.com', 'mailchimp.com', 'constantcontact.com', 'eventbrite.com',
  'meetup.com', 'zoom.us', 'gotomeeting.com', 'webex.com'
]);

// Trusted domain patterns (for subdomains)
const trustedDomainPatterns = [
  /\.google\.com$/i,
  /\.googleapis\.com$/i,
  /\.googleusercontent\.com$/i,
  /\.googledrive\.com$/i,
  /\.gstatic\.com$/i,
  /\.youtube\.com$/i,
  /\.microsoft\.com$/i,
  /\.office\.com$/i,
  /\.sharepoint\.com$/i,
  /\.onedrive\.com$/i,
  /\.outlook\.com$/i,
  /\.live\.com$/i,
  /\.amazon\.com$/i,
  /\.amazonaws\.com$/i,
  /\.facebook\.com$/i,
  /\.github\.com$/i,
  /\.stackoverflow\.com$/i,
  /\.atlassian\.net$/i,
  /\.salesforce\.com$/i
];

const patterns = {
  ipAddress: /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/,
  multipleSubdomains: /^(?:[a-z0-9-]+\.){5,}/i, // Increased from 4 to 5 subdomains
  atSymbolInDomain: /:\/\/([^/]+@)/i,
  // Reduced suspicious TLDs - removed common legitimate ones
  suspiciousTlds: /\.(gq|cf|tk|ml|click|link|zip|mov)$/i,
  longUrl: /^.{400,}$/i, // Increased to 400 characters to reduce false positives
  punycode: /^xn--/i,
  nonAscii: /[^\x00-\x7F]/,
};

// Check if domain is in the blocked list (temporary hosting/tunneling services)
export const checkBlockedDomain = (hostname: string): boolean => {
  const lowerHostname = hostname.toLowerCase();

  // Remove www. prefix for matching
  const hostnameWithoutWww = lowerHostname.replace(/^www\./, '');

  // Check exact matches
  if (blockedDomains.has(lowerHostname) || blockedDomains.has(hostnameWithoutWww)) {
    return true;
  }

  // Check blocked domain patterns (for subdomains)
  if (blockedDomainPatterns.some(pattern => pattern.test(lowerHostname))) {
    return true;
  }

  // Check for subdomain of blocked domains
  const parts = lowerHostname.split('.');
  if (parts.length > 2) {
    const mainDomain = parts.slice(-2).join('.');
    if (blockedDomains.has(mainDomain)) {
      return true;
    }
  }

  return false;
};

// Enhanced trusted domain checker
export const checkTrustedDomain = (hostname: string): boolean => {
  const lowerHostname = hostname.toLowerCase();

  // Remove www. prefix for matching
  const hostnameWithoutWww = lowerHostname.replace(/^www\./, '');

  // Check exact matches
  if (trustedDomains.has(lowerHostname) || trustedDomains.has(hostnameWithoutWww)) {
    return true;
  }

  // Check trusted domain patterns
  if (trustedDomainPatterns.some(pattern => pattern.test(lowerHostname))) {
    return true;
  }

  // Special handling for Google services
  if (lowerHostname === 'docs.google.com' ||
    lowerHostname === 'www.google.com' ||
    hostnameWithoutWww === 'google.com') {
    return true;
  }

  // Check for subdomain of trusted domains
  const parts = lowerHostname.split('.');
  if (parts.length > 2) {
    const mainDomain = parts.slice(-2).join('.');
    if (trustedDomains.has(mainDomain)) {
      return true;
    }
  }

  // Check if it's a subdomain of google.com (e.g., www.google.com, accounts.google.com)
  if (lowerHostname.endsWith('.google.com') || hostnameWithoutWww === 'google.com') {
    return true;
  }

  return false;
};

export const analyzeUrlHeuristically = (url: string): HeuristicResult => {
  const reasons: string[] = [];
  let score = 0;

  try {
    const urlObject = new URL(url);
    const hostname = urlObject.hostname.toLowerCase();
    const protocol = urlObject.protocol.replace(':', '');
    const pathAndQuery = `${urlObject.pathname}${urlObject.search}`;

    // CRITICAL: Check for blocked domains (temporary hosting/tunneling services)
    // This is a backup check in case the early block in App.tsx fails
    const isBlockedDomain = checkBlockedDomain(hostname);
    if (isBlockedDomain) {
      reasons.push(`🚫 BLOCKED: Uses temporary hosting/tunneling service (${hostname}) commonly used by hackers for phishing`);
      score = 100; // Maximum score - automatic dangerous
      return {
        isSuspicious: true,
        reasons: reasons,
        score: score,
        classification: 'Dangerous',
      };
    }

    // Domain Trust Factor - Negative scores
    const isTrustedDomain = checkTrustedDomain(hostname);
    if (hostname.endsWith('.edu')) {
      score -= 30;
      reasons.push('-30 .edu domain (trusted)');
    } else if (hostname.endsWith('.gov')) {
      score -= 40;
      reasons.push('-40 .gov domain (trusted)');
    } else if (isTrustedDomain) {
      score -= 50;
      reasons.push('-50 known trusted domain');
    }

    // High Risk Indicators
    // +80 '@' symbol misuse
    if (patterns.atSymbolInDomain.test(url)) {
      score += 80;
      reasons.push('+80 @ symbol in domain (high risk)');
    }

    // +70 IP address used instead of domain
    if (patterns.ipAddress.test(hostname)) {
      score += 70;
      reasons.push('+70 IP address instead of domain (high risk)');
    }

    // +70 fake or misleading domain structure
    const labels = hostname.split('.');
    if (labels.some(label => patterns.punycode.test(label))) {
      score += 70;
      reasons.push('+70 punycode domain (fake structure, high risk)');
    }
    if (patterns.nonAscii.test(hostname)) {
      score += 70;
      reasons.push('+70 non-ASCII characters (fake structure, high risk)');
    }

    // Medium Risk Indicators
    // +40 suspicious TLDs
    if (patterns.suspiciousTlds.test(hostname)) {
      score += 40;
      reasons.push('+40 suspicious TLD (.xyz, .tk, .ml, etc.)');
    }

    // +30 excessive special characters or obfuscation
    const specialChars = (url.match(/[^a-zA-Z0-9\-._~:/?#[\]@!$&'()*+,;=]/g) || []).length;
    if (specialChars > 10) {
      score += 30;
      reasons.push('+30 excessive special characters');
    }

    // +30 encoded characters (%xx)
    const encodedChars = (url.match(/%[0-9A-Fa-f]{2}/g) || []).length;
    if (encodedChars > 5) {
      score += 30;
      reasons.push('+30 encoded characters (%xx)');
    }

    // +25 too many subdomains
    const subdomainCount = hostname.split('.').length - 2;
    if (subdomainCount > 4) {
      score += 25;
      reasons.push('+25 too many subdomains');
    }

    // Low Risk Indicators
    // +10 phishing keywords
    const suspiciousKeywords = [
      'login', 'verify', 'secure', 'account', 'bank', 'wallet', 'reset', 'unlock', 'appeal', 'support', 'invoice', 'payment', 'gift', 'bonus', 'airdrop', 'credential'
    ];
    const loweredPath = pathAndQuery.toLowerCase();
    const foundKeywords = suspiciousKeywords.filter(k => loweredPath.includes(k));
    if (foundKeywords.length > 0) {
      score += foundKeywords.length * 10;
      reasons.push(`+${foundKeywords.length * 10} phishing keywords (${foundKeywords.join(', ')})`);
    }

    // +10 long URL length
    if (url.length > 400) {
      score += 10;
      reasons.push('+10 long URL length');
    }

    // +10 HTTP instead of HTTPS
    if (protocol !== 'https') {
      score += 10;
      reasons.push('+10 HTTP instead of HTTPS');
    }

    // Additional checks for fake domain structure (typosquatting)
    const commonTypos = [
      'gogle.com', 'gooogle.com', 'facebok.com', 'twiter.com', 'youtbe.com',
      'amazom.com', 'microsft.com', 'appel.com', 'paypall.com'
    ];
    if (commonTypos.some(typo => hostname.includes(typo))) {
      score += 70;
      reasons.push('+70 typosquatting detected (fake structure, high risk)');
    }

    // Brand impersonation
    const baseDomain = hostname.split('.').slice(-2).join('.');
    const brandKeywords = [
      'google', 'microsoft', 'apple', 'paypal', 'amazon', 'facebook', 'instagram', 'whatsapp', 'netflix', 'steam', 'tiktok', 'snapchat', 'binance', 'coinbase', 'metamask', 'discord', 'github', 'dropbox', 'adobe', 'office', 'outlook', 'onedrive', 'aws', 'gcp'
    ];
    const lowerBase = baseDomain.toLowerCase();
    const impersonatedBrands = brandKeywords.filter(brand => {
      const inPath = pathAndQuery.toLowerCase().includes(brand);
      const notInBase = !lowerBase.includes(brand);
      return inPath && notInBase;
    });
    if (impersonatedBrands.length > 0) {
      score += 70;
      reasons.push('+70 brand impersonation (fake structure, high risk)');
    }

    // URL shorteners
    const shortenerHosts = new Set([
      'bit.ly', 't.co', 'goo.gl', 'tinyurl.com', 'is.gd', 'buff.ly', 'ow.ly', 'cutt.ly', 'rb.gy', 'rebrand.ly', 't.ly', 's.id', 'shorturl.at'
    ]);
    if (shortenerHosts.has(hostname)) {
      score += 30;
      reasons.push('+30 URL shortener');
    }

    // Unusual ports
    const port = urlObject.port;
    if (port && port !== '443' && port !== '80') {
      score += 20;
      reasons.push('+20 unusual port');
    }

    // Known logging / tracking domains
    const lowerHost = hostname.toLowerCase();
    const loggingKeywords = [
      'iplogger', 'ip-logger', 'grabify', 'ipgrab', 'webhook.site', 'ip-grabber',
    ];
    const matchedLoggingKeywords = loggingKeywords.filter(kw =>
      lowerHost.includes(kw) || pathAndQuery.toLowerCase().includes(kw)
    );
    if (matchedLoggingKeywords.length > 0) {
      score += 70;
      reasons.push('+70 known logging/tracking service (high risk)');
    }

  } catch (error) {
    // URL parsing failed
    reasons.push("Invalid URL format");
    score += 50;
  }

  // Cap score between 0 and 100
  score = Math.max(0, Math.min(100, score));

  // Classification
  let classification: 'Safe' | 'Suspicious' | 'Dangerous';
  if (score <= 20) {
    classification = 'Safe';
  } else if (score <= 50) {
    classification = 'Suspicious';
  } else {
    classification = 'Dangerous';
  }

  return {
    isSuspicious: classification === 'Dangerous',
    reasons: reasons,
    score: score,
    classification: classification,
  };
};
