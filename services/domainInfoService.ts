/**
 * Domain Information Service for LinkShield
 * Checks domain IP address and age for phishing detection
 */

import { fetchJson } from './networkClient';

export interface DomainInfo {
  hostname: string;
  ipAddress: string | null;
  ipAddresses: string[]; // Multiple IPs if available
  country: string | null;
  countryCode: string | null;
  isp: string | null;
  domainAge: number | null; // Age in days
  ipAge: number | null; // Age in days
  registrationDate: string | null;
  ipRegistrationDate: string | null;
  expirationDate: string | null;
  registrar: string | null;
  isNewDomain: boolean; // Less than 30 days old
  isNewIp: boolean; // Less than 30 days old
  isSuspiciousAge: boolean; // Less than 90 days old
  riskScore: number; // 0-100 based on domain info
  reasons: string[];
}

/**
 * Gets IP address(es) for a domain using DNS over HTTPS
 */
async function getDomainIpAddress(hostname: string): Promise<{
  ipAddresses: string[];
  country: string | null;
  countryCode: string | null;
  isp: string | null;
}> {
  try {
    // Use Google DNS over HTTPS
    const dnsData = await fetchJsonWithTimeout(
      `https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=A`,
      5000
    );
    const aaaaData = await fetchJsonWithTimeout(
      `https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=AAAA`,
      5000
    );

    const aAnswers = Array.isArray(dnsData?.Answer) ? dnsData.Answer : [];
    const aaaaAnswers = Array.isArray(aaaaData?.Answer) ? aaaaData.Answer : [];
    const ipAddresses = [
      ...extractIpv4Answers(aAnswers),
      ...extractIpv6Answers(aaaaAnswers),
    ];

    // Get IP geolocation info (best effort, HTTPS providers only)
    let country: string | null = null;
    let countryCode: string | null = null;
    let isp: string | null = null;

    const geoTarget = ipAddresses.find((ip) => ip.includes('.')) || ipAddresses[0];
    if (geoTarget) {
      const geo = await lookupIpGeolocation(geoTarget);
      country = geo.country;
      countryCode = geo.countryCode;
      isp = geo.isp;
    }

    return { ipAddresses, country, countryCode, isp };
  } catch (error) {
    console.warn('[LinkShield] DNS lookup failed:', error);
    return { ipAddresses: [], country: null, countryCode: null, isp: null };
  }
}

async function fetchJsonWithTimeout(url: string, timeoutMs: number): Promise<any | null> {
  return fetchJson(url, timeoutMs);
}

function getBaseDomain(hostname: string): string {
  const parts = hostname.toLowerCase().split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');

  const secondLevelTlds = new Set(['co', 'com', 'org', 'net', 'gov', 'ac', 'edu', 'ne', 'or']);
  if (parts.length >= 3 && secondLevelTlds.has(parts[parts.length - 2])) {
    return parts.slice(-3).join('.');
  }

  return parts.slice(-2).join('.');
}

function getRdapEndpoints(baseDomain: string): string[] {
  const endpoints = [`https://rdap.org/domain/${encodeURIComponent(baseDomain)}`];

  if (baseDomain.endsWith('.com')) {
    endpoints.push(`https://rdap.verisign.com/com/v1/domain/${encodeURIComponent(baseDomain)}`);
  }
  if (baseDomain.endsWith('.net')) {
    endpoints.push(`https://rdap.verisign.com/net/v1/domain/${encodeURIComponent(baseDomain)}`);
  }
  if (baseDomain.endsWith('.org')) {
    endpoints.push(`https://rdap.publicinterestregistry.org/rdap/domain/${encodeURIComponent(baseDomain)}`);
  }

  return endpoints;
}

function extractRegistrarFromRdap(data: any): string | null {
  if (!data) return null;
  if (typeof data.registrarName === 'string') return data.registrarName;

  const entities = Array.isArray(data.entities) ? data.entities : [];
  for (const entity of entities) {
    const roles = Array.isArray(entity?.roles) ? entity.roles : [];
    if (roles.some((role: string) => role.toLowerCase() === 'registrar')) {
      const vcard = entity?.vcardArray?.[1];
      if (Array.isArray(vcard)) {
        for (const entry of vcard) {
          if (Array.isArray(entry) && entry[0] === 'fn' && entry[3]) {
            return String(entry[3]);
          }
        }
      }
    }
  }

  return null;
}

async function lookupIpGeolocation(ipAddress: string): Promise<{
  country: string | null;
  countryCode: string | null;
  isp: string | null;
}> {
  const providers = [
    async () => {
      const data = await fetchJsonWithTimeout(`https://ipwho.is/${encodeURIComponent(ipAddress)}`, 4000);
      if (!data || data.success === false) return null;
      return {
        country: data.country || null,
        countryCode: data.country_code || null,
        isp: data.connection?.isp || data.connection?.org || null,
      };
    },
    async () => {
      const data = await fetchJsonWithTimeout(
        `https://ipapi.co/${encodeURIComponent(ipAddress)}/json/`,
        4000
      );
      if (!data || data.error) return null;
      return {
        country: data.country_name || null,
        countryCode: data.country_code || null,
        isp: data.org || null,
      };
    },
  ];

  for (const provider of providers) {
    try {
      const result = await provider();
      if (result?.country || result?.countryCode || result?.isp) {
        return result;
      }
    } catch {
      // Try next provider
    }
  }

  return { country: null, countryCode: null, isp: null };
}

function extractIpv4Answers(answers: any[]): string[] {
  return answers
    .map((ans: any) => ans?.data)
    .filter((ip: string) => ip && /^\d{1,3}(\.\d{1,3}){3}$/.test(ip));
}

function extractIpv6Answers(answers: any[]): string[] {
  return answers
    .map((ans: any) => ans?.data)
    .filter((ip: string) => ip && ip.includes(':'));
}

function extractDateFromRdapEvents(events: any[]): string | null {
  if (!Array.isArray(events)) return null;

  const preferredActions = ['registration', 'registered', 'allocation', 'assigned', 'created'];
  for (const action of preferredActions) {
    const found = events.find((event: any) => {
      const eventAction = `${event?.eventAction || ''}`.toLowerCase();
      const eventDate = event?.eventDate;
      return eventDate && (eventAction === action || eventAction.includes(action));
    });
    if (found?.eventDate) return found.eventDate;
  }

  const firstWithDate = events.find((event: any) => event?.eventDate);
  return firstWithDate?.eventDate || null;
}

/**
 * Gets domain age and registration information
 */
async function getDomainAge(hostname: string): Promise<{
  domainAge: number | null;
  registrationDate: string | null;
  expirationDate: string | null;
  registrar: string | null;
}> {
  try {
    const baseDomain = getBaseDomain(hostname);
    const rdapEndpoints = getRdapEndpoints(baseDomain);

    for (const endpoint of rdapEndpoints) {
      try {
        const data = await fetchJsonWithTimeout(endpoint, 6000);
        const rdapDate = extractDateFromRdapEvents(data?.events);
        if (!rdapDate) continue;

        const regDate = new Date(rdapDate);
        if (Number.isNaN(regDate.getTime())) continue;

        const now = new Date();
        const ageInDays = Math.floor((now.getTime() - regDate.getTime()) / (1000 * 60 * 60 * 24));

        return {
          domainAge: ageInDays,
          registrationDate: regDate.toISOString(),
          expirationDate: null,
          registrar: extractRegistrarFromRdap(data),
        };
      } catch {
        continue;
      }
    }

    return {
      domainAge: null,
      registrationDate: null,
      expirationDate: null,
      registrar: null
    };
  } catch (error) {
    console.warn('[LinkShield] Domain age lookup failed:', error);
    return {
      domainAge: null,
      registrationDate: null,
      expirationDate: null,
      registrar: null
    };
  }
}

/**
 * Gets IP age via RDAP fallback registries
 */
async function getIpAge(ipAddress: string | null): Promise<{
  ipAge: number | null;
  ipRegistrationDate: string | null;
}> {
  if (!ipAddress) {
    return { ipAge: null, ipRegistrationDate: null };
  }

  try {
    const rdapRegistries = [
      `https://rdap.arin.net/registry/ip/${encodeURIComponent(ipAddress)}`,
      `https://rdap.db.ripe.net/ip/${encodeURIComponent(ipAddress)}`,
      `https://rdap.apnic.net/ip/${encodeURIComponent(ipAddress)}`
    ];

    for (const endpoint of rdapRegistries) {
      const data = await fetchJsonWithTimeout(endpoint, 5000);
      if (!data) continue;

      const rdapDate = extractDateFromRdapEvents(data?.events);
      if (!rdapDate) continue;

      const registeredAt = new Date(rdapDate);
      if (Number.isNaN(registeredAt.getTime())) continue;

      const now = new Date();
      const ageInDays = Math.floor((now.getTime() - registeredAt.getTime()) / (1000 * 60 * 60 * 24));

      return {
        ipAge: ageInDays,
        ipRegistrationDate: registeredAt.toISOString()
      };
    }
  } catch (error) {
    console.warn('[LinkShield] IP age lookup failed:', error);
  }

  return { ipAge: null, ipRegistrationDate: null };
}

/**
 * Calculates risk score based on domain information
 */
function calculateDomainRiskScore(
  ipAddresses: string[],
  domainAge: number | null,
  ipAge: number | null,
  country: string | null,
  countryCode: string | null,
  isp: string | null,
  hostname: string = ''
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  // IP Address checks
  if (ipAddresses.length === 0) {
    score += 20;
    reasons.push('Domain does not resolve to an IP address');
  } else if (ipAddresses.length > 1) {
    // Multiple IPs can indicate CDN (good) or suspicious setup
    // Not necessarily bad, but worth noting
  }

  // Check for suspicious hosting providers (specific terms only — avoid flagging AWS/Cloudflare)
  if (isp) {
    const lowerIsp = isp.toLowerCase();
    const trustedProviders = [
      'amazon', 'aws', 'google', 'microsoft', 'azure', 'cloudflare',
      'fastly', 'akamai', 'digitalocean', 'linode', 'ovh', 'hetzner',
    ];
    const suspiciousIsps = [
      'bulletproof', 'offshore hosting', 'anonymous hosting',
      'tor exit', 'bulletproof hosting', 'abuse hosting',
    ];

    const isTrusted = trustedProviders.some((provider) => lowerIsp.includes(provider));
    if (!isTrusted && suspiciousIsps.some((susp) => lowerIsp.includes(susp))) {
      score += 15;
      reasons.push(`Domain hosted on suspicious ISP: ${isp}`);
    }
  }

  // Domain age checks - CRITICAL: Less than 5 days = automatic block
  // Well-known domains shouldn't be penalized for missing age data
  const wellKnownDomains = ['leetcode.com', 'github.com', 'stackoverflow.com', 'reddit.com', 
                             'youtube.com', 'facebook.com', 'twitter.com', 'x.com', 'linkedin.com',
                             'amazon.com', 'microsoft.com', 'apple.com', 'google.com', 'instagram.com',
                             'netflix.com', 'spotify.com', 'discord.com', 'twitch.tv', 'vimeo.com',
                             'cloudflare.com', 'notion.so', 'figma.com', 'stripe.com', 'shopify.com'];
  const isWellKnownDomain = wellKnownDomains.some(d => hostname.toLowerCase().includes(d));
  
  if (domainAge !== null) {
    if (domainAge < 5) {
      score += 50; // Very high risk for domains < 5 days
      reasons.push(`🚫 CRITICAL: Domain is only ${domainAge} days old (less than 5 days) - extremely high phishing risk. This domain will be automatically blocked.`);
    } else if (domainAge < 30) {
      score += 30;
      reasons.push(`Domain is very new (${domainAge} days old) - high risk for phishing`);
    } else if (domainAge < 90) {
      score += 15;
      reasons.push(`Domain is relatively new (${domainAge} days old) - moderate risk`);
    } else if (domainAge < 365) {
      score += 5;
      reasons.push(`Domain is less than 1 year old (${domainAge} days)`);
    } else {
      reasons.push(`Domain is ${Math.floor(domainAge / 365)} years old - established domain`);
    }
  } else {
    // Can't determine age - but don't penalize well-known domains
    if (!isWellKnownDomain) {
      score += 5;
      reasons.push('Domain age could not be determined');
    } else {
      reasons.push('Domain age could not be determined (well-known domain)');
    }
  }

  if (ipAge !== null) {
    if (ipAge < 30) {
      score += 15;
      reasons.push('⚠️ Newly allocated IP – potential malicious usage');
    } else if (ipAge < 180) {
      score += 5;
    } else {
      reasons.push('✅ Domain/IP age indicates stability');
    }
  } else if (domainAge !== null && domainAge >= 30) {
    reasons.push('✅ Domain/IP age indicates stability');
  }

  // Country-based checks (some countries are known for hosting malicious sites)
  if (countryCode || country) {
    const highRiskCountries = ['RU', 'CN', 'UA', 'BY', 'KZ']; // Example list
    const normalizedCode = (countryCode || '').toUpperCase();
    if (highRiskCountries.includes(normalizedCode)) {
      score += 10;
      reasons.push(`Domain hosted in high-risk country: ${country || normalizedCode}`);
    }
  }

  // Cap score
  score = Math.min(100, Math.max(0, score));

  return { score, reasons };
}

/**
 * Main function to get comprehensive domain information
 */
export async function getDomainInfo(hostname: string): Promise<DomainInfo> {
  const startTime = Date.now();
  
  try {
    const { ipAddresses, country, countryCode, isp } = await getDomainIpAddress(hostname);
    const [{ domainAge, registrationDate, expirationDate, registrar }, { ipAge, ipRegistrationDate }] =
      await Promise.all([
        getDomainAge(hostname),
        getIpAge(ipAddresses.find((ip) => ip.includes('.')) || ipAddresses[0] || null),
      ]);
    
    // Calculate risk score
    const { score, reasons } = calculateDomainRiskScore(
      ipAddresses,
      domainAge,
      ipAge,
      country,
      countryCode,
      isp,
      hostname
    );

    const isNewDomain = domainAge !== null && domainAge < 30;
    const isNewIp = ipAge !== null && ipAge < 30;
    const isSuspiciousAge = domainAge !== null && domainAge < 90;

    console.log(`[LinkShield] Domain info retrieved in ${Date.now() - startTime}ms:`, {
      hostname,
      ipCount: ipAddresses.length,
      domainAge,
      ipAge,
      country
    });

    return {
      hostname,
      ipAddress: ipAddresses[0] || null,
      ipAddresses,
      country,
      countryCode,
      isp,
      domainAge,
      ipAge,
      registrationDate,
      ipRegistrationDate,
      expirationDate,
      registrar,
      isNewDomain,
      isNewIp,
      isSuspiciousAge,
      riskScore: score,
      reasons
    };
  } catch (error) {
    console.error('[LinkShield] Domain info lookup failed:', error);
    return {
      hostname,
      ipAddress: null,
      ipAddresses: [],
      country: null,
      countryCode: null,
      isp: null,
      domainAge: null,
      ipAge: null,
      registrationDate: null,
      ipRegistrationDate: null,
      expirationDate: null,
      registrar: null,
      isNewDomain: false,
      isNewIp: false,
      isSuspiciousAge: false,
      riskScore: 0,
      reasons: ['Domain information lookup failed']
    };
  }
}

