/**
 * Content Analysis Service for LinkShield
 * Safely analyzes website content for phishing detection
 */

import { getDomainInfo, DomainInfo } from './domainInfoService';
import { checkTrustedDomain } from './phishingDetector';
import { getEnhancedPageInsights } from './enhancedHtmlParser';
import { fetchJson, fetchText } from './networkClient';
import { getProxyBaseUrl } from './proxyConfig';

export interface ContentAnalysisResult {
  isSuspicious: boolean;
  score: number; // 0-100, higher means more suspicious
  reasons: string[];
  analysis: {
    title: string | null;
    metaDescription: string | null;
    formFields: ParsedForm[];
    images: ImageAnalysis[];
    textContent: TextAnalysis;
    layout: LayoutAnalysis;
    security: SecurityAnalysis;
    domainInfo?: DomainInfo;
  };
  warnings: string[];
}

export interface FormFieldAnalysis {
  type: string;
  name: string;
  placeholder: string | null;
  isPassword: boolean;
  isLoginForm: boolean;
  suspiciousPatterns: string[];
}

// Form structure for content analysis (groups fields by form)
export interface ParsedForm {
  fields: FormFieldAnalysis[];
  isLoginForm: boolean;
  suspiciousPatterns: string[];
  action?: string;
  method?: string;
}

export interface ImageAnalysis {
  src: string;
  alt: string | null;
  isLogo: boolean;
  brandDetected: string | null;
  suspiciousPatterns: string[];
}

export interface TextAnalysis {
  phishingKeywords: string[];
  urgencyIndicators: string[];
  brandMentions: string[];
  suspiciousPhrases: string[];
}

export interface LayoutAnalysis {
  hasLoginForm: boolean;
  hasUrgencyElements: boolean;
  hasSuspiciousLayout: boolean;
  patterns: string[];
}

export interface SecurityAnalysis {
  hasHttps: boolean;
  hasSecurityHeaders: boolean;
  certificateValid: boolean;
  redirects: string[];
  isChallengePage?: boolean;
  challengeType?: string | null;
}

// Security configuration
const SECURITY_CONFIG = {
  maxContentSize: 30 * 1024, // Optimized: Only scan first 30KB of HTML for speed
  timeout: 5000, // 5 seconds timeout for fast responses
  maxRedirects: 3,
  userAgent: 'LinkShield-Security-Scanner/1.0',
  allowedProtocols: ['http:', 'https:'],
  blockedDomains: [
    'localhost', '127.0.0.1', '0.0.0.0',
    'file:', 'data:', 'javascript:', 'vbscript:'
  ]
};

// Enhanced phishing detection patterns
const PHISHING_PATTERNS = {
  urgencyKeywords: [
    'urgent', 'immediate', 'expires', 'limited time', 'act now',
    'verify now', 'confirm immediately', 'suspended', 'locked',
    'security alert', 'fraud detected', 'account compromised',
    'deadline', 'expired', 'critical', 'emergency', 'asap',
    'hurry', 'quick', 'instant', 'now', 'today', 'today only'
  ],
  phishingKeywords: [
    'verify account', 'update information', 'confirm identity',
    'security check', 'suspended account', 'fraud prevention',
    'unusual activity', 'login required', 'password expired',
    'account verification', 'identity verification', 'security verification',
    'update your account', 'confirm your account', 'validate account',
    'account security', 'security update', 'account maintenance',
    'billing information', 'payment information', 'credit card',
    'bank account', 'social security', 'ssn', 'personal information'
  ],
  suspiciousPhrases: [
    'click here immediately', 'verify your account now',
    'urgent action required', 'account will be closed',
    'security breach detected', 'unusual login attempt',
    'your account has been compromised', 'immediate action required',
    'verify your identity now', 'update your information immediately',
    'confirm your details', 'validate your account',
    'security alert for your account', 'fraudulent activity detected'
  ],
  brandKeywords: [
    'google', 'microsoft', 'apple', 'paypal', 'amazon', 'facebook',
    'instagram', 'whatsapp', 'netflix', 'steam', 'tiktok', 'snapchat',
    'binance', 'coinbase', 'metamask', 'discord', 'github', 'dropbox',
    'adobe', 'office', 'outlook', 'onedrive', 'aws', 'gcp',
    'bank', 'chase', 'wells fargo', 'bank of america', 'citibank',
    'visa', 'mastercard', 'american express', 'discover',
    'ebay', 'craigslist', 'linkedin', 'twitter', 'x.com'
  ]
};

/**
 * Safely fetches website content with security measures.
 * Native: CapacitorHttp direct fetch (no CORS). Web: proxy chain fallback.
 */
async function fetchWebsiteContent(url: string): Promise<{
  content: string;
  headers: Record<string, string>;
  finalUrl: string;
  security: SecurityAnalysis;
}> {
  const startTime = Date.now();

  const urlObj = new URL(url);
  if (!SECURITY_CONFIG.allowedProtocols.includes(urlObj.protocol)) {
    throw new Error(`Unsafe protocol: ${urlObj.protocol}`);
  }
  if (SECURITY_CONFIG.blockedDomains.some((domain) =>
    urlObj.hostname.includes(domain) || urlObj.protocol.includes(domain)
  )) {
    throw new Error('Blocked domain or protocol');
  }

  type FetchAttempt = {
    name: string;
    run: () => Promise<{ content: string; finalUrl: string; headers: Record<string, string> } | null>;
  };

  const proxyBase = getProxyBaseUrl();
  const attempts: FetchAttempt[] = [
    {
      name: 'Native/Web Direct',
      run: async () => {
        const response = await fetchText(url, { timeoutMs: SECURITY_CONFIG.timeout });
        if (!response?.data?.trim()) return null;
        return {
          content: response.data,
          finalUrl: response.url,
          headers: response.headers,
        };
      },
    },
    {
      name: 'Backend Proxy',
      run: async () => {
        const proxyUrl = `${proxyBase}/proxy?url=${encodeURIComponent(url)}`;
        const json = await fetchJson<{
          content?: string;
          contents?: string;
          finalUrl?: string;
          headers?: Record<string, string>;
        }>(proxyUrl, SECURITY_CONFIG.timeout);

        const content = json?.content || json?.contents || '';
        if (!content.trim()) return null;

        return {
          content,
          finalUrl: json?.finalUrl || url,
          headers: json?.headers || {},
        };
      },
    },
    {
      name: 'AllOrigins',
      run: async () => {
        const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;
        const response = await fetchText(proxyUrl, { timeoutMs: 8000 });
        if (!response?.data?.trim()) return null;
        return {
          content: response.data,
          finalUrl: url,
          headers: response.headers,
        };
      },
    },
    {
      name: 'CORS Proxy',
      run: async () => {
        const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(url)}`;
        const response = await fetchText(proxyUrl, { timeoutMs: 8000 });
        if (!response?.data?.trim()) return null;
        return {
          content: response.data,
          finalUrl: url,
          headers: response.headers,
        };
      },
    },
    {
      name: 'CodeTabs Proxy',
      run: async () => {
        const proxyUrl = `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`;
        const response = await fetchText(proxyUrl, { timeoutMs: 8000 });
        if (!response?.data?.trim()) return null;
        return {
          content: response.data,
          finalUrl: url,
          headers: response.headers,
        };
      },
    },
  ];

  let lastError: Error | null = null;

  for (const attempt of attempts) {
    try {
      console.log(`[LinkShield] Content fetch attempt: ${attempt.name}`);
      const result = await attempt.run();
      if (!result) continue;

      let content = result.content;
      if (content.length > SECURITY_CONFIG.maxContentSize) {
        content = content.substring(0, SECURITY_CONFIG.maxContentSize);
      }

      const security: SecurityAnalysis = {
        hasHttps: urlObj.protocol === 'https:',
        hasSecurityHeaders: !!(
          result.headers['strict-transport-security'] ||
          result.headers['x-frame-options'] ||
          result.headers['x-content-type-options']
        ),
        certificateValid: urlObj.protocol === 'https:',
        redirects: [],
      };

      console.log(`[LinkShield] Content fetched via ${attempt.name} (${content.length} bytes) in ${Date.now() - startTime}ms`);

      return {
        content,
        headers: result.headers,
        finalUrl: result.finalUrl,
        security,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Content fetch failed');
      console.warn(`[LinkShield] ${attempt.name} failed:`, lastError.message);
    }
  }

  const errorMessage = lastError?.message || 'All fetch methods failed';
  throw new Error(`Failed to fetch content: ${errorMessage}`);
}

/**
 * Parses HTML content safely
 */
function parseHtmlContent(html: string): {
  title: string | null;
  metaDescription: string | null;
  forms: ParsedForm[];
  images: ImageAnalysis[];
  textContent: string;
  isChallengePage: boolean;
  challengeInfo: { type: string | null; message: string | null };
} {
  try {
    // Simple HTML parsing (in production, use a proper HTML parser)
    // Try multiple title extraction methods for better accuracy
    let title: string | null = null;

    // Helper function to decode HTML entities (more comprehensive)
    const decodeHtml = (str: string): string => {
      if (!str) return '';
      // Create a temporary DOM element to decode HTML entities properly
      try {
        // Use browser's built-in decoder if available
        const txt = document.createElement('textarea');
        txt.innerHTML = str;
        let decoded = txt.value;
        // Fallback manual decoding for common entities
        decoded = decoded
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/&apos;/g, "'")
          .replace(/&nbsp;/g, ' ')
          .replace(/&#x27;/g, "'")
          .replace(/&#x2F;/g, '/')
          .replace(/&#x2f;/g, '/')
          .replace(/&#8217;/g, "'")
          .replace(/&#8216;/g, "'")
          .replace(/&#8220;/g, '"')
          .replace(/&#8221;/g, '"')
          .replace(/&ndash;/g, '–')
          .replace(/&mdash;/g, '—')
          .replace(/&hellip;/g, '…')
          .replace(/&copy;/g, '©')
          .replace(/&reg;/g, '®')
          .replace(/&trade;/g, '™');
        return decoded;
      } catch {
        // Fallback if DOM is not available (e.g., in Node.js)
        return str
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/&apos;/g, "'")
          .replace(/&nbsp;/g, ' ')
          .replace(/&#x27;/g, "'")
          .replace(/&#x2F;/g, '/')
          .replace(/&#x2f;/g, '/');
      }
    };

    // Method 1: Standard <title> tag (improved regex to handle multiline, attributes, and whitespace)
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch && titleMatch[1]) {
      let rawTitle = titleMatch[1]
        .replace(/<!--[\s\S]*?-->/g, '') // Remove HTML comments
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '') // Remove script tags
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '') // Remove style tags
        .replace(/<[^>]*>/g, '') // Remove any remaining HTML tags
        .trim();
      title = decodeHtml(rawTitle);
    }

    // Check if current title is a challenge page title (used later)
    const isCurrentTitleChallenge = title && (
      title.toLowerCase().includes('just a moment') ||
      title.toLowerCase().includes('checking your browser') ||
      title.toLowerCase().includes('please wait') ||
      title.toLowerCase().includes('verifying') ||
      title.toLowerCase().includes('enable javascript')
    );

    // Method 2: Try og:title (Open Graph) - improved regex with better attribute matching
    // Also try this even if we have a title, in case the title is a challenge page title
    const ogTitlePatterns = [
      /<meta[^>]*property\s*=\s*["']og:title["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i,
      /<meta[^>]*content\s*=\s*["']([^"']*)["'][^>]*property\s*=\s*["']og:title["'][^>]*>/i,
      /<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']*)["']/i,
      /<meta[^>]*content=["']([^"']*)["'][^>]*property=["']og:title["']/i
    ];

    // Try og:title if no title or if current title is a challenge page
    if (!title || title.length === 0 || isCurrentTitleChallenge) {
      for (const pattern of ogTitlePatterns) {
        const ogTitleMatch = html.match(pattern);
        if (ogTitleMatch && ogTitleMatch[1]) {
          const ogTitle = decodeHtml(ogTitleMatch[1].trim());
          if (ogTitle && ogTitle.length > 0 &&
            !ogTitle.toLowerCase().includes('just a moment') &&
            !ogTitle.toLowerCase().includes('checking your browser')) {
            title = ogTitle;
            break;
          }
        }
      }
    }

    // Method 3: Try twitter:title (also if current title is challenge page)
    if (!title || title.length === 0 || isCurrentTitleChallenge) {
      const twitterTitlePatterns = [
        /<meta[^>]*name\s*=\s*["']twitter:title["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i,
        /<meta[^>]*content\s*=\s*["']([^"']*)["'][^>]*name\s*=\s*["']twitter:title["'][^>]*>/i,
        /<meta[^>]*name=["']twitter:title["'][^>]*content=["']([^"']*)["']/i,
        /<meta[^>]*content=["']([^"']*)["'][^>]*name=["']twitter:title["']/i
      ];

      for (const pattern of twitterTitlePatterns) {
        const twitterTitleMatch = html.match(pattern);
        if (twitterTitleMatch && twitterTitleMatch[1]) {
          const twitterTitle = decodeHtml(twitterTitleMatch[1].trim());
          if (twitterTitle && twitterTitle.length > 0 &&
            !twitterTitle.toLowerCase().includes('just a moment') &&
            !twitterTitle.toLowerCase().includes('checking your browser')) {
            title = twitterTitle;
            break;
          }
        }
      }
    }

    // Method 4: Try h1 tag as fallback (get first meaningful h1)
    if (!title || title.length === 0) {
      const h1Matches = html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi);
      for (const h1Match of h1Matches) {
        if (h1Match[1]) {
          const h1Text = decodeHtml(h1Match[1].replace(/<[^>]*>/g, '').trim());
          if (h1Text.length > 3 && h1Text.length < 150) { // Meaningful length
            title = h1Text.substring(0, 100);
            break;
          }
        }
      }
    }

    // Method 5: Try to extract from body text (first meaningful text)
    if (!title || title.length === 0) {
      const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
      if (bodyMatch) {
        const bodyText = bodyMatch[1]
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
          .replace(/<[^>]*>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        const firstWords = bodyText.substring(0, 100).split(' ').slice(0, 10).join(' ');
        if (firstWords.length > 10) {
          title = firstWords;
        }
      }
    }

    // Clean up title
    if (title) {
      title = title.replace(/\s+/g, ' ').trim();
      // Remove common challenge page titles
      const challengeTitles = ['just a moment', 'checking your browser', 'please wait', 'verifying'];
      if (challengeTitles.some(ct => title!.toLowerCase().includes(ct))) {
        // Keep it but we'll mark it as challenge page later
      }
      if (title.length === 0) title = null;
    }

    // Meta description - try multiple methods with improved regex
    let metaDescription: string | null = null;

    // Method 1: Standard meta description - try multiple patterns
    const metaDescPatterns = [
      /<meta[^>]*name\s*=\s*["']description["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i,
      /<meta[^>]*content\s*=\s*["']([^"']*)["'][^>]*name\s*=\s*["']description["'][^>]*>/i,
      /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i,
      /<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["']/i
    ];

    for (const pattern of metaDescPatterns) {
      const metaMatch = html.match(pattern);
      if (metaMatch && metaMatch[1]) {
        metaDescription = decodeHtml(metaMatch[1].trim());
        if (metaDescription && metaDescription.length > 0) break;
      }
    }

    // Method 2: Try og:description as fallback
    if (!metaDescription || metaDescription.length === 0) {
      const ogDescMatch = html.match(/<meta[^>]*property\s*=\s*["']og:description["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i) ||
        html.match(/<meta[^>]*content\s*=\s*["']([^"']*)["'][^>]*property\s*=\s*["']og:description["'][^>]*>/i);
      if (ogDescMatch && ogDescMatch[1]) {
        metaDescription = decodeHtml(ogDescMatch[1].trim());
      }
    }

    // Method 3: Try twitter:description
    if (!metaDescription || metaDescription.length === 0) {
      const twitterDescMatch = html.match(/<meta[^>]*name\s*=\s*["']twitter:description["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i) ||
        html.match(/<meta[^>]*content\s*=\s*["']([^"']*)["'][^>]*name\s*=\s*["']twitter:description["'][^>]*>/i);
      if (twitterDescMatch && twitterDescMatch[1]) {
        metaDescription = decodeHtml(twitterDescMatch[1].trim());
      }
    }

    // Method 4: Extract from body text if no meta description (first paragraph)
    if (!metaDescription || metaDescription.length === 0) {
      const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
      if (bodyMatch) {
        // Try to find first paragraph
        const pMatch = bodyMatch[1].match(/<p[^>]*>([\s\S]*?)<\/p>/i);
        if (pMatch && pMatch[1]) {
          const pText = decodeHtml(pMatch[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
          if (pText.length > 20 && pText.length < 300) {
            metaDescription = pText.substring(0, 200);
          }
        }

        // If no paragraph, get first meaningful text block
        if (!metaDescription || metaDescription.length === 0) {
          const bodyText = bodyMatch[1]
            .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
            .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
            .replace(/<[^>]*>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          const firstSentence = bodyText.split(/[.!?]/)[0];
          if (firstSentence && firstSentence.length > 30 && firstSentence.length < 300) {
            metaDescription = firstSentence.substring(0, 200);
          }
        }
      }
    }

    // Clean up description
    if (metaDescription) {
      metaDescription = metaDescription.replace(/\s+/g, ' ').trim();
      if (metaDescription.length === 0) metaDescription = null;
    }

    // Extract forms with better parsing
    // Group fields by form, not individual fields
    const parsedForms: ParsedForm[] = [];
    const formRegex = /<form[^>]*>([\s\S]*?)<\/form>/gi;
    let formMatch;

    while ((formMatch = formRegex.exec(html)) !== null) {
      const formTag = formMatch[0];
      const formContent = formMatch[1];

      // Extract form action and method
      const actionMatch = formTag.match(/action=["']([^"']*)["']/i);
      const methodMatch = formTag.match(/method=["']([^"']*)["']/i);
      const formAction = actionMatch ? actionMatch[1] : '';
      const formMethod = methodMatch ? methodMatch[1].toLowerCase() : 'get';

      const inputRegex = /<(input|select|textarea)[^>]*>/gi;
      let inputMatch;
      const formFields: FormFieldAnalysis[] = [];
      let hasLoginForm = false;
      const formSuspiciousPatterns: string[] = [];

      while ((inputMatch = inputRegex.exec(formContent)) !== null) {
        const inputTag = inputMatch[0];
        const typeMatch = inputTag.match(/type=["']([^"']*)["']/i);
        const nameMatch = inputTag.match(/name=["']([^"']*)["']/i);
        const placeholderMatch = inputTag.match(/placeholder=["']([^"']*)["']/i);
        const idMatch = inputTag.match(/id=["']([^"']*)["']/i);

        const type = typeMatch ? typeMatch[1].toLowerCase() : 'text';
        const name = nameMatch ? nameMatch[1] : (idMatch ? idMatch[1] : '');
        const placeholder = placeholderMatch ? placeholderMatch[1] : null;

        const isPassword = type === 'password';
        const isEmail = type === 'email' || name.toLowerCase().includes('email') || name.toLowerCase().includes('mail');
        const isLoginFormField = isPassword ||
          name.toLowerCase().includes('password') ||
          name.toLowerCase().includes('login') ||
          name.toLowerCase().includes('username') ||
          name.toLowerCase().includes('user') ||
          placeholder?.toLowerCase().includes('password') ||
          placeholder?.toLowerCase().includes('username');

        if (isLoginFormField) {
          hasLoginForm = true;
        }

        const suspiciousPatterns: string[] = [];

        // Check for suspicious form patterns
        if (formAction && (formAction.includes('verify') || formAction.includes('confirm') || formAction.includes('update'))) {
          suspiciousPatterns.push('Form action contains verification keywords');
          if (!formSuspiciousPatterns.includes('Form action contains verification keywords')) {
            formSuspiciousPatterns.push('Form action contains verification keywords');
          }
        }

        formFields.push({
          type,
          name,
          placeholder,
          isPassword,
          isLoginForm: isLoginFormField,
          suspiciousPatterns
        });
      }

      // Only add form if it has fields
      if (formFields.length > 0) {
        parsedForms.push({
          fields: formFields,
          isLoginForm: hasLoginForm,
          suspiciousPatterns: formSuspiciousPatterns,
          action: formAction,
          method: formMethod
        });
      }
    }

    // Return forms grouped by form (each form has its fields array)
    const forms: ParsedForm[] = parsedForms;

    // Extract images
    const images: ImageAnalysis[] = [];
    const imgRegex = /<img[^>]*>/gi;
    let imgMatch;

    while ((imgMatch = imgRegex.exec(html)) !== null) {
      const imgTag = imgMatch[0];
      const srcMatch = imgTag.match(/src=["']([^"']*)["']/i);
      const altMatch = imgTag.match(/alt=["']([^"']*)["']/i);

      const src = srcMatch ? srcMatch[1] : '';
      const alt = altMatch ? altMatch[1] : null;

      const isLogo = alt?.toLowerCase().includes('logo') ||
        src.toLowerCase().includes('logo') ||
        alt?.toLowerCase().includes('brand');

      const brandDetected = PHISHING_PATTERNS.brandKeywords.find(brand =>
        alt?.toLowerCase().includes(brand) || src.toLowerCase().includes(brand)
      ) || null;

      const suspiciousPatterns: string[] = [];
      if (brandDetected && !src.includes(brandDetected)) {
        suspiciousPatterns.push(`Brand ${brandDetected} mentioned but not in URL`);
      }

      images.push({
        src,
        alt,
        isLogo,
        brandDetected,
        suspiciousPatterns
      });
    }

    // Extract text content (remove HTML tags and decode entities)
    let textContent = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, '')
      .replace(/<iframe[^>]*>[\s\S]*?<\/iframe>/gi, '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&[a-z]+;/gi, ' ') // Remove other HTML entities
      .replace(/\s+/g, ' ')
      .trim();

    // Extract visible text from common content areas
    const contentSelectors = [
      /<main[^>]*>([\s\S]*?)<\/main>/gi,
      /<article[^>]*>([\s\S]*?)<\/article>/gi,
      /<section[^>]*>([\s\S]*?)<\/section>/gi,
      /<div[^>]*class=["'][^"']*content[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi,
      /<div[^>]*id=["']content["'][^>]*>([\s\S]*?)<\/div>/gi,
      /<body[^>]*>([\s\S]*?)<\/body>/gi
    ];

    let extractedContent = '';
    for (const selector of contentSelectors) {
      const matches = html.match(selector);
      if (matches) {
        for (const match of matches) {
          const cleanMatch = match
            .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
            .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
            .replace(/<[^>]*>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          if (cleanMatch.length > 50) { // Only use substantial content
            extractedContent += ' ' + cleanMatch;
          }
        }
      }
    }

    // Use extracted content if available and substantial, otherwise use full text
    if (extractedContent.trim().length > 100) {
      textContent = extractedContent.trim();
    }

    // Detect challenge pages - but try to preserve actual page title if found
    const lowerHtml = html.toLowerCase();
    const lowerTitle = title?.toLowerCase() || '';

    let isChallengePage = false;
    let challengeType: string | null = null;
    let challengeMessage: string | null = null;
    let actualPageTitle: string | null = null;
    let actualPageDescription: string | null = null;

    // Check if title is a challenge page title
    const isChallengeTitle = lowerTitle.includes('just a moment') ||
      lowerTitle.includes('checking your browser') ||
      lowerTitle.includes('please wait') ||
      lowerTitle.includes('verifying') ||
      lowerTitle.includes('ddos protection') ||
      lowerTitle.includes('enable javascript') ||
      lowerTitle.includes('loading');

    // Cloudflare challenge detection
    if (isChallengeTitle ||
      lowerHtml.includes('cf-browser-verification') ||
      lowerHtml.includes('cf-ray') ||
      lowerHtml.includes('challenge-platform') ||
      lowerHtml.includes('cf-challenge') ||
      lowerHtml.includes('cf-chl') ||
      (lowerHtml.includes('cloudflare') && (lowerHtml.includes('checking') || lowerHtml.includes('verifying')))) {
      isChallengePage = true;
      challengeType = 'Cloudflare';
      challengeMessage = 'Cloudflare protection page detected. The actual website content requires JavaScript execution which cannot be analyzed for security reasons.';

      // Try to find actual page title in meta tags or other places even if challenge page
      // Look for og:title, twitter:title, or other meta tags that might have the real title
      const realTitlePatterns = [
        /<meta[^>]*property\s*=\s*["']og:title["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i,
        /<meta[^>]*content\s*=\s*["']([^"']*)["'][^>]*property\s*=\s*["']og:title["'][^>]*>/i,
        /<meta[^>]*name\s*=\s*["']twitter:title["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i,
        /<meta[^>]*content\s*=\s*["']([^"']*)["'][^>]*name\s*=\s*["']twitter:title["'][^>]*>/i,
        /<meta[^>]*name\s*=\s*["']application-name["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i,
        /<meta[^>]*content\s*=\s*["']([^"']*)["'][^>]*name\s*=\s*["']application-name["'][^>]*>/i
      ];

      for (const pattern of realTitlePatterns) {
        const realTitleMatch = html.match(pattern);
        if (realTitleMatch && realTitleMatch[1]) {
          const realTitle = decodeHtml(realTitleMatch[1].trim());
          if (realTitle &&
            !realTitle.toLowerCase().includes('just a moment') &&
            !realTitle.toLowerCase().includes('checking your browser') &&
            !realTitle.toLowerCase().includes('please wait') &&
            !realTitle.toLowerCase().includes('verifying') &&
            realTitle.length > 3) {
            actualPageTitle = realTitle;
            break;
          }
        }
      }

      // Try to find actual page description even from challenge page
      const realDescPatterns = [
        /<meta[^>]*property\s*=\s*["']og:description["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i,
        /<meta[^>]*content\s*=\s*["']([^"']*)["'][^>]*property\s*=\s*["']og:description["'][^>]*>/i,
        /<meta[^>]*name\s*=\s*["']twitter:description["'][^>]*content\s*=\s*["']([^"']*)["'][^>]*>/i,
        /<meta[^>]*content\s*=\s*["']([^"']*)["'][^>]*name\s*=\s*["']twitter:description["'][^>]*>/i
      ];

      for (const pattern of realDescPatterns) {
        const realDescMatch = html.match(pattern);
        if (realDescMatch && realDescMatch[1]) {
          const realDesc = decodeHtml(realDescMatch[1].trim());
          if (realDesc &&
            !realDesc.toLowerCase().includes('enable javascript') &&
            !realDesc.toLowerCase().includes('just a moment') &&
            realDesc.length > 10) {
            actualPageDescription = realDesc;
            break;
          }
        }
      }
    }
    // Other challenge pages
    else if (lowerTitle.includes('please wait') ||
      lowerTitle.includes('verifying') ||
      lowerHtml.includes('ddos protection') ||
      lowerHtml.includes('browser verification')) {
      isChallengePage = true;
      challengeType = 'Generic';
      challengeMessage = 'Browser verification page detected. The website uses protection that requires JavaScript execution.';
    }
    // JavaScript-required pages
    else if (lowerHtml.includes('javascript is required') ||
      lowerHtml.includes('enable javascript') ||
      (html.length < 1000 && lowerHtml.includes('script'))) {
      isChallengePage = true;
      challengeType = 'JavaScript Required';
      challengeMessage = 'This website requires JavaScript to load content. Static HTML analysis cannot access JavaScript-rendered content.';
    }

    // Use actual page title if we found one (for challenge pages)
    const finalTitle = actualPageTitle || title;
    // Use actual page description if we found one (for challenge pages)
    const finalDescription = actualPageDescription || metaDescription;

    return {
      title: finalTitle,
      metaDescription: finalDescription,
      forms,
      images,
      textContent,
      isChallengePage,
      challengeInfo: {
        type: challengeType,
        message: challengeMessage
      }
    };

  } catch (error) {
    console.error('[LinkShield] HTML parsing failed:', error);
    throw new Error('Failed to parse HTML content');
  }
}

/**
 * Analyzes text content for phishing indicators
 * Improved to analyze actual content more accurately
 */
function analyzeTextContent(text: string): TextAnalysis {
  // Only analyze if we have substantial content
  if (!text || text.trim().length < 50) {
    return {
      phishingKeywords: [],
      urgencyIndicators: [],
      brandMentions: [],
      suspiciousPhrases: []
    };
  }

  const lowerText = text.toLowerCase();

  // Extract first 2000 characters for analysis (most important content is usually at the top)
  const analysisText = lowerText.substring(0, 2000);

  // More accurate keyword matching - require word boundaries for better precision
  const phishingKeywords = PHISHING_PATTERNS.phishingKeywords.filter(keyword => {
    const keywordLower = keyword.toLowerCase();
    // Check for word boundaries to avoid false matches
    const regex = new RegExp(`\\b${keywordLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    return regex.test(analysisText);
  });

  const urgencyIndicators = PHISHING_PATTERNS.urgencyKeywords.filter(keyword => {
    const keywordLower = keyword.toLowerCase();
    const regex = new RegExp(`\\b${keywordLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    return regex.test(analysisText);
  });

  // Brand mentions - check for actual brand names (case-insensitive)
  const brandMentions = PHISHING_PATTERNS.brandKeywords.filter(brand => {
    const brandLower = brand.toLowerCase();
    // More precise brand matching
    const regex = new RegExp(`\\b${brandLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    return regex.test(analysisText);
  });

  // Suspicious phrases - require exact phrase match
  const suspiciousPhrases = PHISHING_PATTERNS.suspiciousPhrases.filter(phrase => {
    const phraseLower = phrase.toLowerCase();
    return analysisText.includes(phraseLower);
  });

  return {
    phishingKeywords,
    urgencyIndicators,
    brandMentions,
    suspiciousPhrases
  };
}

/**
 * Analyzes layout for phishing patterns
 */
function analyzeLayout(forms: ParsedForm[], images: ImageAnalysis[]): LayoutAnalysis {
  const hasLoginForm = forms.some(form => form.isLoginForm);
  const hasUrgencyElements = false; // Would need more sophisticated analysis

  const patterns: string[] = [];
  // Don't mark login forms as suspicious by default - only flag if combined with other suspicious indicators
  // hasLoginForm alone doesn't make a layout suspicious

  const suspiciousLayout = patterns.length > 0;

  return {
    hasLoginForm,
    hasUrgencyElements,
    hasSuspiciousLayout: suspiciousLayout,
    patterns
  };
}

/**
 * Main content analysis function
 */
export async function analyzeWebsiteContent(url: string): Promise<ContentAnalysisResult> {
  const startTime = Date.now();
  const warnings: string[] = [];
  const reasons: string[] = [];
  // Baseline non-zero risk to avoid always returning 0 for benign pages.
  let score = 5;
  let urlObj: URL; // Declare urlObj here

  try {
    urlObj = new URL(url); // Initialize urlObj here
  } catch (parseError) {
    console.error('[LinkShield] Invalid URL for content analysis:', parseError);
    warnings.push(`Invalid URL provided: ${url}`);
    // Fallback immediately if URL is invalid
    return {
      isSuspicious: true, // Mark as suspicious due to invalid URL
      score: 50, // Assign a moderate risk score
      reasons: ['Invalid URL format prevents full content analysis.'],
      analysis: {
        title: null,
        metaDescription: null,
        formFields: [],
        images: [],
        textContent: {
          phishingKeywords: [], urgencyIndicators: [], brandMentions: [], suspiciousPhrases: []
        },
        layout: {
          hasLoginForm: false, hasUrgencyElements: false, hasSuspiciousLayout: false, patterns: []
        },
        security: {
          hasHttps: false, hasSecurityHeaders: false, certificateValid: false, redirects: []
        }
      },
      warnings
    };
  }

  let domainInfo: DomainInfo | undefined;
  const domainInfoPromise = getDomainInfo(urlObj.hostname)
    .then((info) => {
      domainInfo = info;
      console.log('[LinkShield] Domain info retrieved:', {
        ip: info.ipAddress,
        age: info.domainAge,
        country: info.country,
      });
    })
    .catch((err) => {
      console.warn('[LinkShield] Domain info lookup failed:', err);
    });

  try {
    console.log(`[LinkShield] Starting content analysis for: ${url}`);

    const { content, headers, finalUrl, security } = await fetchWebsiteContent(url);
    await domainInfoPromise;

    // Parse HTML
    const { title, metaDescription, forms, images, textContent, isChallengePage, challengeInfo } = parseHtmlContent(content);
    const enhancedInsights = getEnhancedPageInsights(content, finalUrl || url);

    // Update security analysis with challenge page info
    security.isChallengePage = isChallengePage;
    security.challengeType = challengeInfo.type;

    // Log content extraction for debugging
    console.log('[LinkShield] Content extracted:', {
      title: title?.substring(0, 50),
      textLength: textContent.length,
      formsCount: forms.length,
      imagesCount: images.length
    });

    // Analyze text content - use actual scraped content
    const textAnalysis = analyzeTextContent(textContent);

    // Log analysis results
    console.log('[LinkShield] Text analysis results:', {
      phishingKeywords: textAnalysis.phishingKeywords.length,
      urgencyIndicators: textAnalysis.urgencyIndicators.length,
      brandMentions: textAnalysis.brandMentions.length,
      suspiciousPhrases: textAnalysis.suspiciousPhrases.length
    });

    // Analyze layout
    const layoutAnalysis = analyzeLayout(forms, images);

    // Context-based scoring extension (additive, does not replace existing rules)
    const totalInputFields = forms.reduce((sum, form) => sum + (form.fields?.length || 0), 0);
    const hasPasswordField = forms.some(form => form.fields?.some(field => field.isPassword));
    const pageHost = (() => {
      try {
        return new URL(finalUrl || url).hostname.toLowerCase();
      } catch {
        return urlObj.hostname.toLowerCase();
      }
    })();
    const hasExternalPostAction = forms.some(form => {
      if (!form.action) return false;
      if ((form.method || 'get').toLowerCase() !== 'post') return false;
      try {
        const actionHost = new URL(form.action, finalUrl || url).hostname.toLowerCase();
        return !!actionHost && actionHost !== pageHost;
      } catch {
        return false;
      }
    });

    if (layoutAnalysis.hasLoginForm) {
      reasons.push('Login form detected (context signal).');
    }
    if (hasPasswordField) {
      reasons.push('Password field detected (context signal).');
    }
    if (totalInputFields >= 3) {
      reasons.push('Multiple input fields detected (context signal).');
    }
    if (hasExternalPostAction) {
      score += 15; // Still keeping this as positive signal as it's highly suspicious
      reasons.push('Form posts to an external domain (high-risk context).');
    }

    const enhancedWarnings = [
      ...enhancedInsights.formWarnings,
      ...enhancedInsights.imageWarnings,
      ...enhancedInsights.structureWarnings,
    ];
    if (enhancedWarnings.length > 0) {
      reasons.push(...enhancedWarnings.slice(0, 5));
      if (enhancedInsights.formWarnings.some((warning) => warning.includes('Mixed content'))) {
        score += 10;
      }
    }

    // Debug logging for analysis
    console.log('[LinkShield] Content analysis debug:', {
      title: title?.substring(0, 50) + '...',
      phishingKeywords: textAnalysis.phishingKeywords,
      urgencyIndicators: textAnalysis.urgencyIndicators,
      suspiciousPhrases: textAnalysis.suspiciousPhrases,
      brandMentions: textAnalysis.brandMentions,
      formsCount: forms.length,
      loginForms: forms.filter(f => f.isLoginForm).length,
      imagesCount: images.length,
      brandLogos: images.filter(img => img.isLogo).length,
      hasHttps: security.hasHttps,
      hasSecurityHeaders: security.hasSecurityHeaders
    });

    // Add domain info risk score to total score (15% weight)
    if (domainInfo) {
      score += domainInfo.riskScore * 0.15;
      if (domainInfo.reasons.length > 0) {
        // Filter out "Domain age could not be determined" if it's a well-known domain
        const wellKnownDomains = ['leetcode.com', 'github.com', 'stackoverflow.com', 'reddit.com',
          'youtube.com', 'facebook.com', 'twitter.com', 'linkedin.com',
          'amazon.com', 'microsoft.com', 'apple.com', 'google.com'];
        const isWellKnown = wellKnownDomains.some(d => urlObj.hostname.toLowerCase().includes(d));

        if (isWellKnown && domainInfo.reasons.some(r => r.includes('Domain age could not be determined'))) {
          // Don't penalize well-known domains for missing age data
          reasons.push(...domainInfo.reasons.filter(r => !r.includes('Domain age could not be determined')));
        } else {
          reasons.push(...domainInfo.reasons);
        }
      }

      // High risk indicators from domain info
      if (domainInfo.isNewDomain) {
        score += 10; // Additional penalty for very new domains
        reasons.push(`⚠️ Very new domain (${domainInfo.domainAge} days old) - high phishing risk`);
      } else if (domainInfo.isSuspiciousAge) {
        score += 5; // Moderate penalty for new domains
        reasons.push(`⚠️ New domain (${domainInfo.domainAge} days old) - moderate risk`);
      } else if (domainInfo.domainAge && domainInfo.domainAge > 365) {
        reasons.push(`✅ Established domain (${Math.floor(domainInfo.domainAge / 365)} years old)`);
      }

      // Additional IP/domain age analysis module (additive only, does not replace existing score)
      if (domainInfo.domainAge !== null) {
        if (domainInfo.domainAge < 7) {
          score += 25;
        } else if (domainInfo.domainAge < 30) {
          score += 15;
        } else if (domainInfo.domainAge < 180) {
          score += 5;
        }
      }

      if (domainInfo.ipAge !== null) {
        if (domainInfo.ipAge < 30) {
          score += 15;
        } else if (domainInfo.ipAge < 180) {
          score += 5;
        }
      }

      // Required finding messages for recent domain/IP ages
      if (domainInfo.domainAge !== null && domainInfo.domainAge < 30) {
        reasons.push('⚠️ Recently registered domain – higher phishing risk');
      }
      if (domainInfo.ipAge !== null && domainInfo.ipAge < 30) {
        reasons.push('⚠️ Newly allocated IP – potential malicious usage');
      } else if (
        domainInfo.domainAge !== null &&
        domainInfo.domainAge >= 30 &&
        domainInfo.ipAge !== null &&
        domainInfo.ipAge >= 30
      ) {
        reasons.push('✅ Domain/IP age indicates stability');
      }
    }

    // Calculate suspicion score based on actual content analysis
    // Only flag if there are multiple indicators or strong signals
    const hasPhishingKeywords = textAnalysis.phishingKeywords.length > 0;
    const hasUrgencyIndicators = textAnalysis.urgencyIndicators.length > 0;
    const hasSuspiciousPhrases = textAnalysis.suspiciousPhrases.length > 0;

    // CRITICAL: Phishing keywords + urgency indicators = high risk
    // This combination is a strong phishing signal
    if (hasPhishingKeywords && hasUrgencyIndicators) {
      // High score for this dangerous combination
      const keywordScore = textAnalysis.phishingKeywords.length * 15; // Increased from 8
      const urgencyScore = textAnalysis.urgencyIndicators.length * 12; // Increased from 8
      score += keywordScore + urgencyScore;
      reasons.push(`🚨 HIGH RISK: Contains phishing keywords (${textAnalysis.phishingKeywords.slice(0, 3).join(', ')}${textAnalysis.phishingKeywords.length > 3 ? '...' : ''}) combined with urgency indicators (${textAnalysis.urgencyIndicators.slice(0, 3).join(', ')}${textAnalysis.urgencyIndicators.length > 3 ? '...' : ''}) - strong phishing signal`);
    } else if (hasPhishingKeywords) {
      // Phishing keywords alone are still significant
      const keywordScore = textAnalysis.phishingKeywords.length * 12; // Increased from 8
      if (hasSuspiciousPhrases) {
        score += keywordScore;
        reasons.push(`Contains phishing keywords: ${textAnalysis.phishingKeywords.slice(0, 3).join(', ')}${textAnalysis.phishingKeywords.length > 3 ? '...' : ''}`);
      } else if (textAnalysis.phishingKeywords.length >= 2) {
        // Flag if 2+ keywords (reduced from 3)
        score += keywordScore * 0.7; // Increased from 0.5
        reasons.push(`Contains phishing keywords: ${textAnalysis.phishingKeywords.slice(0, 3).join(', ')}${textAnalysis.phishingKeywords.length > 3 ? '...' : ''}`);
      }
    }

    if (hasUrgencyIndicators && !hasPhishingKeywords) {
      // Urgency indicators alone are less significant but still important
      const urgencyScore = textAnalysis.urgencyIndicators.length * 10; // Increased from 8
      if (hasSuspiciousPhrases) {
        score += urgencyScore;
        reasons.push(`Contains urgency indicators: ${textAnalysis.urgencyIndicators.slice(0, 3).join(', ')}${textAnalysis.urgencyIndicators.length > 3 ? '...' : ''}`);
      } else if (textAnalysis.urgencyIndicators.length >= 3) {
        score += urgencyScore * 0.6; // Increased from 0.5
        reasons.push(`Contains urgency indicators: ${textAnalysis.urgencyIndicators.slice(0, 3).join(', ')}${textAnalysis.urgencyIndicators.length > 3 ? '...' : ''}`);
      }
    }

    if (hasSuspiciousPhrases) {
      // Suspicious phrases are strong indicators
      score += textAnalysis.suspiciousPhrases.length * 15; // Reduced from 20
      reasons.push(`Contains suspicious phrases: ${textAnalysis.suspiciousPhrases.slice(0, 2).join(', ')}${textAnalysis.suspiciousPhrases.length > 2 ? '...' : ''}`);
    }

    // Brand impersonation detection (more accurate) - but skip for trusted domains
    const isTrustedDomain = checkTrustedDomain(urlObj.hostname);

    // Special handling for Google redirect URLs (www.google.com/url?q=...)
    const isGoogleRedirectUrl = urlObj.hostname.toLowerCase().includes('google.com') &&
      (urlObj.pathname === '/url' || urlObj.pathname.startsWith('/url'));

    // If it's a trusted domain, significantly reduce brand-related penalties
    if (isTrustedDomain || isGoogleRedirectUrl) {
      if (isGoogleRedirectUrl) {
        reasons.push('✅ Google redirect URL detected - legitimate service');
      } else {
        reasons.push('✅ Trusted domain detected');
      }
    }

    if (textAnalysis.brandMentions.length > 0 && !isTrustedDomain && !isGoogleRedirectUrl) {
      const domainLower = urlObj.hostname.toLowerCase();

      // Strong signal: well-known brand login on unrelated domain (phishing indicator)
      const wellKnownLoginBrands = ['google', 'microsoft', 'apple', 'paypal', 'facebook', 'amazon', 'netflix', 'spotify', 'github', 'twitter', 'instagram', 'linkedin'];
      const looksLikeLogin = layoutAnalysis.hasLoginForm ||
        (title && /sign\s*in|log\s*in|account|authenticate/i.test(title)) ||
        (metaDescription && /sign\s*in|log\s*in|account|authenticate/i.test(metaDescription)) ||
        (textContent && /sign\s*in|log\s*in|account|authenticate/i.test(textContent.substring(0, 500))); // Check first 500 chars of content

      const mentionedLoginBrand = textAnalysis.brandMentions.find(b => wellKnownLoginBrands.includes(b.toLowerCase()));

      // Check if domain matches the brand (legitimate) or not (suspicious)
      // More comprehensive domain matching
      const brandLower = mentionedLoginBrand?.toLowerCase() || '';
      const isLegitimateBrandDomain = mentionedLoginBrand && (
        domainLower === `${brandLower}.com` ||
        domainLower === `${brandLower}.org` ||
        domainLower === `${brandLower}.net` ||
        domainLower.endsWith(`.${brandLower}.com`) ||
        domainLower.endsWith(`.${brandLower}.org`) ||
        domainLower.includes(`login.${brandLower}`) ||
        domainLower.includes(`accounts.${brandLower}`) ||
        domainLower.includes(`auth.${brandLower}`) ||
        domainLower.includes(`signin.${brandLower}`) ||
        domainLower.includes(`myaccount.${brandLower}`) ||
        // Subdomain patterns for legitimate services
        domainLower.match(new RegExp(`^[a-z0-9-]+\\.${brandLower.replace('.', '\\.')}\\.(com|org|net)$`, 'i'))
      );

      if (looksLikeLogin && mentionedLoginBrand && !isLegitimateBrandDomain) {
        // Brand impersonation - high risk, but verify it's actually a login page
        const hasLoginForm = layoutAnalysis.hasLoginForm;
        const hasPasswordField = forms.some(f => f.fields.some(field => field.isPassword));

        if (hasLoginForm && hasPasswordField) {
          // Strong phishing indicator
          score += 50;
          reasons.push(`🚨 PHISHING RISK: Login page mentions ${mentionedLoginBrand} but domain doesn't match (${urlObj.hostname})`);
        } else {
          // Weaker signal - might just be mentioning the brand
          score += 20;
          reasons.push(`⚠️ Brand ${mentionedLoginBrand} mentioned on unrelated domain`);
        }
      } else if (looksLikeLogin && mentionedLoginBrand && isLegitimateBrandDomain) {
        reasons.push(`✅ Legitimate ${mentionedLoginBrand} login page detected`);
      } else if (mentionedLoginBrand && !isLegitimateBrandDomain) {
        // General brand mentions (not login-related) - only flag if multiple brands or suspicious context
        const brandCount = textAnalysis.brandMentions.filter(b => wellKnownLoginBrands.includes(b.toLowerCase())).length;
        if (brandCount >= 2) {
          score += brandCount * 5; // Reduced penalty
          reasons.push(`Multiple brand mentions on unrelated domain: ${textAnalysis.brandMentions.slice(0, 3).join(', ')}`);
        }
      }
    }

    // Form analysis - only flag if there are actual suspicious patterns
    // Don't penalize legitimate login pages (they're normal on official sites)
    if (layoutAnalysis.hasLoginForm) {
      // Check if this is a legitimate login page by domain
      const domainLower = urlObj.hostname.toLowerCase();
      const isLegitimateDomain = checkTrustedDomain(domainLower);

      // Only add penalty if there are actual malicious patterns, otherwise just note it
      const suspiciousForms = forms.filter(form => form.suspiciousPatterns.length > 0);
      if (suspiciousForms.length > 0 && !isLegitimateDomain) {
        score += suspiciousForms.length * 8; // Penalty for specifically MALICIOUS patterns
        reasons.push(`Suspicious form patterns detected on untrusted domain`);
      } else if (isLegitimateDomain) {
        reasons.push('✅ Contains login form on trusted domain');
      } else {
        // Login form on unknown domain - neutral context
        reasons.push('Contains login form (context signal)');
      }
    }

    // Image analysis (more sensitive) - but skip for trusted domains
    // Note: isTrustedDomain is already declared above, reusing it here
    const suspiciousImages = images.filter(img =>
      img.brandDetected && img.suspiciousPatterns.length > 0
    );
    if (suspiciousImages.length > 0 && !isTrustedDomain) {
      score += suspiciousImages.length * 18; // Increased from 15
      reasons.push('Contains suspicious brand imagery');
    } else if (suspiciousImages.length > 0 && isTrustedDomain) {
      // Trusted domain with brand logos is normal - don't penalize
      reasons.push('Contains brand logos (trusted domain)');
    }

    // Security analysis (more detailed)
    // Don't penalize challenge pages for missing headers - they're legitimate protection
    if (!security.hasHttps) {
      score += 15; // Increased from 10
      reasons.push('Site does not use HTTPS');
    }

    // Only check security headers if not a challenge page
    // Challenge pages (Cloudflare, etc.) are legitimate protection mechanisms
    if (!security.hasSecurityHeaders && !isChallengePage) {
      score += 5; // Reduced from 8 - many legitimate sites don't have all headers
      reasons.push('Missing some security headers');
    } else if (isChallengePage) {
      // Challenge pages are actually a good sign - legitimate protection
      reasons.push('✅ Challenge page detected - legitimate DDoS protection');
    }

    // Additional suspicious patterns - but skip for challenge pages
    if (!isChallengePage) {
      if (title && title.toLowerCase().includes('verify')) {
        score += 10;
        reasons.push('Page title contains verification language');
      }

      if (metaDescription && metaDescription.toLowerCase().includes('urgent')) {
        score += 8;
        reasons.push('Meta description contains urgency language');
      }
    } else {
      // Challenge pages are legitimate.
    }

    // Long URL with many parameters (suspicious)
    if (url.length > 200) {
      score += 5;
      reasons.push('Unusually long URL');
    }

    // Multiple subdomains (suspicious)
    const subdomainCount = urlObj.hostname.split('.').length - 2;
    if (subdomainCount > 3) {
      score += 8;
      reasons.push(`Excessive subdomains (${subdomainCount})`);
    }

    // No negative score deductions are applied.

    // Normalize final score
    score = Math.max(0, Math.min(100, score));

    // CRITICAL: If phishing keywords + urgency indicators are present, always mark as suspicious
    // This is a strong phishing signal that should override other considerations
    const hasPhishingSignals = hasPhishingKeywords && hasUrgencyIndicators;

    // Increased threshold to reduce false positives - only flag if score is 50 or higher
    // But for trusted domains, require even higher threshold (70)
    // EXCEPTION: If phishing keywords + urgency indicators are present, always flag (even for trusted domains)
    const isSuspicious = hasPhishingSignals ? true : ((isTrustedDomain || isGoogleRedirectUrl) ? score >= 70 : score >= 50);

    console.log(`[LinkShield] Content analysis completed in ${Date.now() - startTime}ms. Score: ${score}`);

    return {
      isSuspicious,
      score,
      reasons,
      analysis: {
        title,
        metaDescription,
        formFields: forms,
        images,
        textContent: textAnalysis,
        layout: layoutAnalysis,
        security,
        domainInfo
      },
      warnings
    };

  } catch (error) {
    console.error('[LinkShield] Content analysis failed:', error);
    await domainInfoPromise;

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Provide more detailed error information
    let detailedError = errorMessage;
    if (errorMessage.includes('Proxy failed: 400')) {
      detailedError = 'Content analysis failed: CORS proxy rejected the request (400 Bad Request). This may be due to the target site blocking automated requests or proxy limitations.';
    } else if (errorMessage.includes('timeout')) {
      detailedError = 'Content analysis failed: Request timed out. The target site may be slow or unresponsive.';
    } else if (errorMessage.includes('CORS')) {
      detailedError = 'Content analysis failed: CORS restrictions prevent content fetching. This is normal for many websites.';
    }

    warnings.push(detailedError);

    // Provide enhanced URL-based analysis as fallback
    // urlObj is guaranteed to be defined here due to the initial try-catch block
    const basicSecurity: SecurityAnalysis = {
      hasHttps: urlObj.protocol === 'https:',
      hasSecurityHeaders: false, // Can't check without content
      certificateValid: urlObj.protocol === 'https:',
      redirects: []
    };

    // Enhanced URL-based scoring for fallback
    // Start with a small baseline because full content could not be fetched
    let fallbackScore = 10;
    const fallbackReasons: string[] = [
      'Page content could not be safely fetched; analysis is based only on URL and domain metadata.'
    ];

    // Check URL patterns for phishing indicators
    const hostname = urlObj.hostname.toLowerCase();
    const pathname = urlObj.pathname.toLowerCase();

    // Check for suspicious domain patterns
    if (hostname.includes('fake') || hostname.includes('phishing') || hostname.includes('scam')) {
      fallbackScore += 30;
      fallbackReasons.push('Domain name contains suspicious keywords');
    }

    // Treat known IP-logging / tracking services as high risk
    const loggingKeywords = [
      'iplogger',
      'ip-logger',
      'grabify',
      'ipgrab',
      'ip-grabber',
    ];
    const matchedLogging = loggingKeywords.filter(kw =>
      hostname.includes(kw) || pathname.includes(kw)
    );
    if (matchedLogging.length > 0) {
      fallbackScore += 60;
      fallbackReasons.push(
        `Domain or path matches known IP-logging / tracking service pattern: ${matchedLogging.join(', ')}.`
      );
    }

    // Check for suspicious TLDs
    const suspiciousTlds = ['.tk', '.ml', '.cf', '.gq', '.click', '.link'];
    if (suspiciousTlds.some(tld => hostname.endsWith(tld))) {
      fallbackScore += 20;
      fallbackReasons.push('Domain uses suspicious top-level domain');
    }

    // Check for phishing keywords in URL path
    const phishingKeywords = ['secure', 'verify', 'login', 'account', 'bank', 'paypal', 'update'];
    const foundKeywords = phishingKeywords.filter(keyword =>
      pathname.includes(keyword) || hostname.includes(keyword)
    );
    if (foundKeywords.length > 0) {
      fallbackScore += foundKeywords.length * 8;
      fallbackReasons.push(`URL contains phishing-related keywords: ${foundKeywords.join(', ')}`);
    }

    // Check for brand impersonation in URL
    const brandKeywords = ['google', 'microsoft', 'apple', 'paypal', 'amazon', 'facebook', 'github'];
    const impersonatedBrands = brandKeywords.filter(brand =>
      hostname.includes(brand) && !hostname.includes(brand + '.com')
    );
    if (impersonatedBrands.length > 0) {
      fallbackScore += impersonatedBrands.length * 15;
      fallbackReasons.push(`Potential brand impersonation: ${impersonatedBrands.join(', ')}`);
    }

    // HTTPS check
    if (!basicSecurity.hasHttps) {
      fallbackScore += 15;
      fallbackReasons.push('Site does not use HTTPS');
    }

    // Long URL check
    if (url.length > 200) {
      fallbackScore += 5;
      fallbackReasons.push('Unusually long URL');
    }

    // Multiple subdomains check
    const subdomainCount = hostname.split('.').length - 2;
    if (subdomainCount > 3) {
      fallbackScore += 8;
      fallbackReasons.push(`Excessive subdomains (${subdomainCount})`);
    }

    // Cap score at 100
    fallbackScore = Math.min(100, fallbackScore);

    if (domainInfo) {
      fallbackScore += domainInfo.riskScore * 0.15;
      if (domainInfo.reasons.length > 0) {
        fallbackReasons.push(...domainInfo.reasons);
      }
      if (domainInfo.country) {
        fallbackReasons.push(`Hosted in ${domainInfo.country}`);
      }
      if (domainInfo.domainAge !== null) {
        fallbackReasons.push(`Domain age: ${domainInfo.domainAge} days`);
      }
    }

    return {
      isSuspicious: fallbackScore >= 50, // Increased threshold to reduce false positives
      score: fallbackScore,
      reasons: fallbackReasons.length > 0 ? fallbackReasons : ['Content analysis could not be completed - using URL-only analysis'],
      analysis: {
        title: null,
        metaDescription: null,
        formFields: [],
        images: [],
        textContent: {
          phishingKeywords: [],
          urgencyIndicators: [],
          brandMentions: [],
          suspiciousPhrases: []
        },
        layout: {
          hasLoginForm: false,
          hasUrgencyElements: false,
          hasSuspiciousLayout: false,
          patterns: []
        },
        security: basicSecurity,
        domainInfo
      },
      warnings
    };
  }
}

/**
 * Rate limiting for content analysis
 */
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

export function checkRateLimit(domain: string): boolean {
  const now = Date.now();
  const limit = rateLimitMap.get(domain);

  if (!limit || now > limit.resetTime) {
    rateLimitMap.set(domain, { count: 1, resetTime: now + 60000 }); // 1 minute window
    return true;
  }

  if (limit.count >= 5) { // Max 5 requests per minute per domain
    return false;
  }

  limit.count++;
  return true;
}
