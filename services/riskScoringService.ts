// Lightweight risk scoring via public APIs. All network calls are optional best-effort.
// - DNS over HTTPS (Google) to confirm domain resolves and gather A/AAAA/CNAME presence
// - HSTS preload check via hstspreload.org (informational only — not a risk penalty)

export interface RiskSignals {
  dnsResolved: boolean;
  hasOnlyCnameChain: boolean;
  hasIpv6Only: boolean;
  hstsPreloaded: boolean;
  notes: string[];
}

export interface RiskScoreResult {
  score: number; // 0-100 higher means riskier
  reasons: string[];
  signals: RiskSignals;
}

async function fetchJsonWithTimeout(url: string, ms = 5000): Promise<any | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), ms);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function checkDnsOverHttps(hostname: string): Promise<{ resolved: boolean; hasOnlyCname: boolean; hasIpv6Only: boolean; note?: string }> {
  const a = await fetchJsonWithTimeout(`https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=A`);
  const aaaa = await fetchJsonWithTimeout(`https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=AAAA`);
  const cname = await fetchJsonWithTimeout(`https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=CNAME`);

  const aAnswers = Array.isArray(a?.Answer) ? a.Answer : [];
  const aaaaAnswers = Array.isArray(aaaa?.Answer) ? aaaa.Answer : [];
  const cnameAnswers = Array.isArray(cname?.Answer) ? cname.Answer : [];

  const hasA = aAnswers.some((ans: any) => ans?.data);
  const hasAAAA = aaaaAnswers.some((ans: any) => ans?.data);
  const hasCNAME = cnameAnswers.some((ans: any) => ans?.data);

  const resolved = hasA || hasAAAA;
  const hasOnlyCname = hasCNAME && !resolved;
  const hasIpv6Only = !hasA && hasAAAA;

  return { resolved, hasOnlyCname, hasIpv6Only };
}

async function checkHstsPreload(hostname: string): Promise<{ preloaded: boolean; note?: string }> {
  const api = await fetchJsonWithTimeout(`https://hstspreload.org/api/v2/status/${encodeURIComponent(hostname)}`);
  const preloaded = api?.status === 'preloaded' || api?.status === 'pending';
  return { preloaded };
}

export async function getRiskScoreForHostname(hostname: string): Promise<RiskScoreResult> {
  const reasons: string[] = [];
  const notes: string[] = [];

  const [dns, hsts] = await Promise.all([
    checkDnsOverHttps(hostname).catch(() => ({ resolved: false, hasOnlyCname: false, hasIpv6Only: false })),
    checkHstsPreload(hostname).catch(() => ({ preloaded: false })),
  ]);

  let score = 0;

  if (!dns.resolved) {
    score += 35;
    reasons.push('Domain did not resolve via DNS over HTTPS.');
  }
  if (dns.hasOnlyCname) {
    score += 15;
    reasons.push('Domain returns only CNAME without A/AAAA.');
  }
  if (dns.hasIpv6Only) {
    notes.push('Domain has only AAAA records (IPv6).');
  }

  // HSTS preload is informational only — most legitimate sites are not preloaded.
  if (hsts.preloaded) {
    notes.push('Domain is HSTS-preloaded.');
  } else {
    notes.push('Domain is not HSTS-preloaded (common for most sites).');
  }

  if (score < 0) score = 0;
  if (score > 100) score = 100;

  return {
    score,
    reasons,
    signals: {
      dnsResolved: dns.resolved,
      hasOnlyCnameChain: dns.hasOnlyCname,
      hasIpv6Only: dns.hasIpv6Only,
      hstsPreloaded: hsts.preloaded,
      notes,
    },
  };
}
