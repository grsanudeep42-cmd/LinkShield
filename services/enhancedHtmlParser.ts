/**
 * Enhanced HTML Parser and Form Analysis Service
 * Provides detailed analysis of HTML content for phishing detection
 */

export interface DetailedFormAnalysis {
  formId: string | null;
  action: string | null;
  method: string;
  fields: FormFieldDetail[];
  isLoginForm: boolean;
  isPaymentForm: boolean;
  isSuspicious: boolean;
  suspiciousPatterns: string[];
  riskScore: number;
}

export interface FormFieldDetail {
  name: string;
  type: string;
  placeholder: string | null;
  value: string | null;
  required: boolean;
  autocomplete: string | null;
  isPassword: boolean;
  isEmail: boolean;
  isCreditCard: boolean;
  isSensitive: boolean;
  suspiciousPatterns: string[];
}

export interface EnhancedImageAnalysis {
  src: string;
  alt: string | null;
  title: string | null;
  width: number | null;
  height: number | null;
  isLogo: boolean;
  isBrandLogo: boolean;
  detectedBrand: string | null;
  isSuspicious: boolean;
  suspiciousPatterns: string[];
  confidence: number; // 0-100
}

export interface PageStructureAnalysis {
  hasHeader: boolean;
  hasFooter: boolean;
  hasNavigation: boolean;
  hasSidebar: boolean;
  hasMainContent: boolean;
  layoutType: 'single-column' | 'multi-column' | 'complex' | 'unknown';
  isResponsive: boolean;
  suspiciousElements: string[];
}

// Enhanced phishing detection patterns
const ENHANCED_PATTERNS = {
  // Login form indicators
  loginIndicators: [
    'password', 'login', 'signin', 'sign-in', 'log-in', 'authenticate',
    'username', 'email', 'user', 'account', 'credentials'
  ],
  
  // Payment form indicators
  paymentIndicators: [
    'card', 'credit', 'debit', 'payment', 'billing', 'checkout',
    'cvv', 'cvc', 'expiry', 'expire', 'holder', 'number'
  ],
  
  // Suspicious form patterns
  suspiciousFormPatterns: [
    'verify', 'confirm', 'update', 'validate', 'secure',
    'urgent', 'immediate', 'expired', 'suspended'
  ],
  
  // Brand logo patterns
  brandLogoPatterns: {
    'google': ['google', 'gmail', 'youtube', 'drive', 'docs'],
    'microsoft': ['microsoft', 'outlook', 'office', 'azure', 'teams'],
    'apple': ['apple', 'icloud', 'itunes', 'appstore'],
    'paypal': ['paypal', 'pay-pal'],
    'amazon': ['amazon', 'aws'],
    'facebook': ['facebook', 'meta', 'instagram', 'whatsapp'],
    'netflix': ['netflix'],
    'spotify': ['spotify'],
    'github': ['github'],
    'discord': ['discord']
  },
  
  // Suspicious image patterns
  suspiciousImagePatterns: [
    'fake', 'copy', 'clone', 'imitation', 'replica',
    'unofficial', 'scam', 'phishing'
  ]
};

/**
 * Enhanced HTML parser with better form detection
 */
export class EnhancedHtmlParser {
  private html: string;
  private dom: Document | null = null;
  private pageProtocol: string;
  
  constructor(html: string, pageUrl?: string) {
    this.html = html;
    this.pageProtocol = (() => {
      if (!pageUrl) return 'https:';
      try {
        return new URL(pageUrl).protocol;
      } catch {
        return 'https:';
      }
    })();
    this.parseHtml();
  }
  
  private parseHtml(): void {
    try {
      // Create a temporary DOM parser
      const parser = new DOMParser();
      this.dom = parser.parseFromString(this.html, 'text/html');
    } catch (error) {
      console.warn('[LinkShield] HTML parsing failed, using regex fallback');
      this.dom = null;
    }
  }
  
  /**
   * Extract all forms with detailed analysis
   */
  public extractForms(): DetailedFormAnalysis[] {
    const forms: DetailedFormAnalysis[] = [];
    
    if (this.dom) {
      // Use DOM parsing
      const formElements = this.dom.querySelectorAll('form');
      formElements.forEach((form, index) => {
        forms.push(this.analyzeFormElement(form, index));
      });
    } else {
      // Fallback to regex parsing
      forms.push(...this.extractFormsRegex());
    }
    
    return forms;
  }
  
  private analyzeFormElement(form: HTMLFormElement, index: number): DetailedFormAnalysis {
    const formId = form.id || `form-${index}`;
    const action = form.action || '';
    const method = form.method?.toLowerCase() || 'get';
    
    const fields: FormFieldDetail[] = [];
    const inputs = form.querySelectorAll('input, select, textarea');
    
    inputs.forEach((input) => {
      const field = this.analyzeFormField(input as HTMLInputElement);
      if (field) fields.push(field);
    });
    
    return this.evaluateForm(formId, action, method, fields);
  }
  
  private analyzeFormField(input: HTMLInputElement): FormFieldDetail | null {
    const name = input.name || '';
    const type = input.type?.toLowerCase() || 'text';
    const placeholder = input.placeholder || null;
    const value = input.value || null;
    const required = input.required;
    const autocomplete = input.autocomplete || null;
    
    const isPassword = type === 'password';
    const isEmail = type === 'email' || name.toLowerCase().includes('email');
    const isCreditCard = this.isCreditCardField(name, placeholder);
    const isSensitive = isPassword || isEmail || isCreditCard;
    
    const suspiciousPatterns = this.detectSuspiciousFieldPatterns(
      name, placeholder, value, type
    );
    
    return {
      name,
      type,
      placeholder,
      value,
      required,
      autocomplete,
      isPassword,
      isEmail,
      isCreditCard,
      isSensitive,
      suspiciousPatterns
    };
  }
  
  private isCreditCardField(name: string, placeholder: string | null): boolean {
    const ccPatterns = ['card', 'credit', 'debit', 'cvv', 'cvc', 'expiry', 'expire'];
    const nameLower = name.toLowerCase();
    const placeholderLower = placeholder?.toLowerCase() || '';
    
    return ccPatterns.some(pattern => 
      nameLower.includes(pattern) || placeholderLower.includes(pattern)
    );
  }
  
  private detectSuspiciousFieldPatterns(
    name: string, 
    placeholder: string | null, 
    value: string | null,
    type: string
  ): string[] {
    const patterns: string[] = [];
    const nameLower = name.toLowerCase();
    const placeholderLower = placeholder?.toLowerCase() || '';
    const valueLower = value?.toLowerCase() || '';
    
    // Check for suspicious keywords
    ENHANCED_PATTERNS.suspiciousFormPatterns.forEach(pattern => {
      if (nameLower.includes(pattern) || placeholderLower.includes(pattern)) {
        patterns.push(`Contains suspicious keyword: ${pattern}`);
      }
    });
    
    // Check for urgency indicators
    if (nameLower.includes('urgent') || placeholderLower.includes('urgent')) {
      patterns.push('Contains urgency indicators');
    }
    
    // Check for verification patterns
    if (nameLower.includes('verify') || placeholderLower.includes('verify')) {
      patterns.push('Contains verification request');
    }
    
    return patterns;
  }
  
  private evaluateForm(
    formId: string, 
    action: string, 
    method: string, 
    fields: FormFieldDetail[]
  ): DetailedFormAnalysis {
    const isLoginForm = this.detectLoginForm(fields);
    const isPaymentForm = this.detectPaymentForm(fields);
    const suspiciousPatterns: string[] = [];
    let riskScore = 0;
    
    // Analyze fields for suspicious patterns
    fields.forEach(field => {
      if (field.suspiciousPatterns.length > 0) {
        suspiciousPatterns.push(...field.suspiciousPatterns);
        riskScore += field.suspiciousPatterns.length * 5;
      }
    });
    
    // Check for login form characteristics
    if (isLoginForm) {
      riskScore += 10;
      suspiciousPatterns.push('Contains login form');
    }
    
    // Check for payment form characteristics
    if (isPaymentForm) {
      riskScore += 15;
      suspiciousPatterns.push('Contains payment form');
    }
    
    // Check for suspicious action URLs
    if (action && this.isSuspiciousAction(action)) {
      riskScore += 20;
      suspiciousPatterns.push(`Suspicious form action: ${action}`);
    }
    
    // Check for mixed content (HTTP form on HTTPS page)
    if (action.startsWith('http://') && this.pageProtocol === 'https:') {
      riskScore += 25;
      suspiciousPatterns.push('Mixed content: HTTP form on HTTPS page');
    }
    
    const isSuspicious = riskScore >= 20;
    
    return {
      formId,
      action,
      method,
      fields,
      isLoginForm,
      isPaymentForm,
      isSuspicious,
      suspiciousPatterns,
      riskScore: Math.min(100, riskScore)
    };
  }
  
  private detectLoginForm(fields: FormFieldDetail[]): boolean {
    const hasPassword = fields.some(field => field.isPassword);
    const hasUsername = fields.some(field => 
      field.name.toLowerCase().includes('username') ||
      field.name.toLowerCase().includes('email') ||
      field.name.toLowerCase().includes('user')
    );
    
    return hasPassword && hasUsername;
  }
  
  private detectPaymentForm(fields: FormFieldDetail[]): boolean {
    return fields.some(field => field.isCreditCard);
  }
  
  private isSuspiciousAction(action: string): boolean {
    const suspiciousActions = [
      'verify', 'confirm', 'update', 'validate',
      'secure', 'urgent', 'immediate'
    ];
    
    return suspiciousActions.some(pattern => 
      action.toLowerCase().includes(pattern)
    );
  }
  
  /**
   * Extract forms using regex (fallback method)
   */
  private extractFormsRegex(): DetailedFormAnalysis[] {
    const forms: DetailedFormAnalysis[] = [];
    const formRegex = /<form[^>]*>([\s\S]*?)<\/form>/gi;
    let formMatch;
    let formIndex = 0;
    
    while ((formMatch = formRegex.exec(this.html)) !== null) {
      const formTag = formMatch[0];
      const formContent = formMatch[1];
      
      const formId = this.extractAttribute(formTag, 'id') || `form-${formIndex}`;
      const action = this.extractAttribute(formTag, 'action') || '';
      const method = this.extractAttribute(formTag, 'method')?.toLowerCase() || 'get';
      
      const fields = this.extractFieldsRegex(formContent);
      const formAnalysis = this.evaluateForm(formId, action, method, fields);
      
      forms.push(formAnalysis);
      formIndex++;
    }
    
    return forms;
  }
  
  private extractFieldsRegex(formContent: string): FormFieldDetail[] {
    const fields: FormFieldDetail[] = [];
    const inputRegex = /<input[^>]*>/gi;
    let inputMatch;
    
    while ((inputMatch = inputRegex.exec(formContent)) !== null) {
      const inputTag = inputMatch[0];
      const field = this.parseInputTag(inputTag);
      if (field) fields.push(field);
    }
    
    return fields;
  }
  
  private parseInputTag(inputTag: string): FormFieldDetail | null {
    const name = this.extractAttribute(inputTag, 'name') || '';
    const type = this.extractAttribute(inputTag, 'type')?.toLowerCase() || 'text';
    const placeholder = this.extractAttribute(inputTag, 'placeholder');
    const value = this.extractAttribute(inputTag, 'value');
    const required = inputTag.includes('required');
    const autocomplete = this.extractAttribute(inputTag, 'autocomplete');
    
    const isPassword = type === 'password';
    const isEmail = type === 'email' || name.toLowerCase().includes('email');
    const isCreditCard = this.isCreditCardField(name, placeholder);
    const isSensitive = isPassword || isEmail || isCreditCard;
    
    const suspiciousPatterns = this.detectSuspiciousFieldPatterns(
      name, placeholder, value, type
    );
    
    return {
      name,
      type,
      placeholder,
      value,
      required,
      autocomplete,
      isPassword,
      isEmail,
      isCreditCard,
      isSensitive,
      suspiciousPatterns
    };
  }
  
  private extractAttribute(tag: string, attribute: string): string | null {
    const regex = new RegExp(`${attribute}=["']([^"']*)["']`, 'i');
    const match = tag.match(regex);
    return match ? match[1] : null;
  }
  
  /**
   * Extract and analyze images
   */
  public extractImages(): EnhancedImageAnalysis[] {
    const images: EnhancedImageAnalysis[] = [];
    
    if (this.dom) {
      const imgElements = this.dom.querySelectorAll('img');
      imgElements.forEach((img, index) => {
        images.push(this.analyzeImageElement(img, index));
      });
    } else {
      images.push(...this.extractImagesRegex());
    }
    
    return images;
  }
  
  private analyzeImageElement(img: HTMLImageElement, index: number): EnhancedImageAnalysis {
    const src = img.src || '';
    const alt = img.alt || null;
    const title = img.title || null;
    const width = img.width || null;
    const height = img.height || null;
    
    const analysis = this.analyzeImageContent(src, alt, title);
    
    return {
      src,
      alt,
      title,
      width,
      height,
      isLogo: analysis.isLogo,
      isBrandLogo: analysis.isBrandLogo,
      detectedBrand: analysis.detectedBrand,
      isSuspicious: analysis.isSuspicious,
      suspiciousPatterns: analysis.suspiciousPatterns,
      confidence: analysis.confidence
    };
  }
  
  private analyzeImageContent(src: string, alt: string | null, title: string | null): {
    isLogo: boolean;
    isBrandLogo: boolean;
    detectedBrand: string | null;
    isSuspicious: boolean;
    suspiciousPatterns: string[];
    confidence: number;
  } {
    const srcLower = src.toLowerCase();
    const altLower = alt?.toLowerCase() || '';
    const titleLower = title?.toLowerCase() || '';
    
    let isLogo = false;
    let isBrandLogo = false;
    let detectedBrand: string | null = null;
    let confidence = 0;
    const suspiciousPatterns: string[] = [];
    
    // Check for logo indicators
    if (altLower.includes('logo') || srcLower.includes('logo') || titleLower.includes('logo')) {
      isLogo = true;
      confidence += 30;
    }
    
    // Check for brand detection
    for (const [brand, patterns] of Object.entries(ENHANCED_PATTERNS.brandLogoPatterns)) {
      const brandDetected = patterns.some(pattern => 
        srcLower.includes(pattern) || altLower.includes(pattern) || titleLower.includes(pattern)
      );
      
      if (brandDetected) {
        detectedBrand = brand;
        isBrandLogo = true;
        confidence += 40;
        break;
      }
    }
    
    // Check for suspicious patterns
    ENHANCED_PATTERNS.suspiciousImagePatterns.forEach(pattern => {
      if (srcLower.includes(pattern) || altLower.includes(pattern)) {
        suspiciousPatterns.push(`Contains suspicious pattern: ${pattern}`);
      }
    });
    
    // Check for brand mismatch
    if (detectedBrand && !srcLower.includes(detectedBrand.toLowerCase())) {
      suspiciousPatterns.push(`Brand ${detectedBrand} mentioned but not in image URL`);
    }
    
    const isSuspicious = suspiciousPatterns.length > 0;
    
    return {
      isLogo,
      isBrandLogo,
      detectedBrand,
      isSuspicious,
      suspiciousPatterns,
      confidence: Math.min(100, confidence)
    };
  }
  
  private extractImagesRegex(): EnhancedImageAnalysis[] {
    const images: EnhancedImageAnalysis[] = [];
    const imgRegex = /<img[^>]*>/gi;
    let imgMatch;
    let imgIndex = 0;
    
    while ((imgMatch = imgRegex.exec(this.html)) !== null) {
      const imgTag = imgMatch[0];
      const src = this.extractAttribute(imgTag, 'src') || '';
      const alt = this.extractAttribute(imgTag, 'alt');
      const title = this.extractAttribute(imgTag, 'title');
      const width = this.extractAttribute(imgTag, 'width');
      const height = this.extractAttribute(imgTag, 'height');
      
      const analysis = this.analyzeImageContent(src, alt, title);
      
      images.push({
        src,
        alt,
        title,
        width: width ? parseInt(width) : null,
        height: height ? parseInt(height) : null,
        isLogo: analysis.isLogo,
        isBrandLogo: analysis.isBrandLogo,
        detectedBrand: analysis.detectedBrand,
        isSuspicious: analysis.isSuspicious,
        suspiciousPatterns: analysis.suspiciousPatterns,
        confidence: analysis.confidence
      });
      
      imgIndex++;
    }
    
    return images;
  }
  
  /**
   * Analyze page structure
   */
  public analyzePageStructure(): PageStructureAnalysis {
    if (!this.dom) {
      return this.analyzePageStructureRegex();
    }
    
    const hasHeader = !!this.dom.querySelector('header, .header, #header');
    const hasFooter = !!this.dom.querySelector('footer, .footer, #footer');
    const hasNavigation = !!this.dom.querySelector('nav, .nav, .navigation, .navbar');
    const hasSidebar = !!this.dom.querySelector('.sidebar, .side-bar, aside');
    const hasMainContent = !!this.dom.querySelector('main, .main, .content, #content');
    
    // Determine layout type
    let layoutType: 'single-column' | 'multi-column' | 'complex' | 'unknown' = 'unknown';
    const columns = this.dom.querySelectorAll('.col, .column, [class*="col-"]').length;
    
    if (columns === 0) {
      layoutType = 'single-column';
    } else if (columns <= 3) {
      layoutType = 'multi-column';
    } else {
      layoutType = 'complex';
    }
    
    // Check for responsive design
    const isResponsive = !!this.dom.querySelector('meta[name="viewport"]') ||
                       !!this.dom.querySelector('[class*="responsive"]') ||
                       !!this.dom.querySelector('[class*="mobile"]');
    
    const suspiciousElements: string[] = [];
    
    // Check for suspicious elements
    if (this.dom.querySelector('[style*="display: none"]')) {
      suspiciousElements.push('Hidden elements detected');
    }
    
    if (this.dom.querySelector('iframe[src*="http://"]')) {
      suspiciousElements.push('Mixed content iframe detected');
    }
    
    return {
      hasHeader,
      hasFooter,
      hasNavigation,
      hasSidebar,
      hasMainContent,
      layoutType,
      isResponsive,
      suspiciousElements
    };
  }
  
  private analyzePageStructureRegex(): PageStructureAnalysis {
    const hasHeader = /<header[^>]*>|<div[^>]*class=["'][^"']*header[^"']*["']/i.test(this.html);
    const hasFooter = /<footer[^>]*>|<div[^>]*class=["'][^"']*footer[^"']*["']/i.test(this.html);
    const hasNavigation = /<nav[^>]*>|<div[^>]*class=["'][^"']*nav[^"']*["']/i.test(this.html);
    const hasSidebar = /<aside[^>]*>|<div[^>]*class=["'][^"']*sidebar[^"']*["']/i.test(this.html);
    const hasMainContent = /<main[^>]*>|<div[^>]*class=["'][^"']*content[^"']*["']/i.test(this.html);
    
    const suspiciousElements: string[] = [];
    
    if (/style=["'][^"']*display:\s*none[^"']*["']/i.test(this.html)) {
      suspiciousElements.push('Hidden elements detected');
    }
    
    if (/<iframe[^>]*src=["']http:\/\/[^"']*["']/i.test(this.html)) {
      suspiciousElements.push('Mixed content iframe detected');
    }
    
    return {
      hasHeader,
      hasFooter,
      hasNavigation,
      hasSidebar,
      hasMainContent,
      layoutType: 'unknown',
      isResponsive: /<meta[^>]*name=["']viewport["']/i.test(this.html),
      suspiciousElements
    };
  }
}

export interface EnhancedPageInsights {
  formWarnings: string[];
  imageWarnings: string[];
  structureWarnings: string[];
}

/**
 * Supplementary DOM-based analysis used by contentAnalysisService.
 */
export function getEnhancedPageInsights(html: string, pageUrl: string): EnhancedPageInsights {
  const parser = new EnhancedHtmlParser(html, pageUrl);
  const formWarnings: string[] = [];
  const imageWarnings: string[] = [];

  parser.extractForms().forEach((form) => {
    if (form.isSuspicious) {
      formWarnings.push(...form.suspiciousPatterns);
    }
    if (form.isPaymentForm) {
      formWarnings.push('Enhanced parser detected payment form fields');
    }
  });

  parser.extractImages().forEach((image) => {
    if (image.isSuspicious) {
      imageWarnings.push(...image.suspiciousPatterns);
    }
    if (image.isBrandLogo && image.detectedBrand) {
      imageWarnings.push(`Brand logo detected: ${image.detectedBrand}`);
    }
  });

  const structure = parser.analyzePageStructure();

  return {
    formWarnings: Array.from(new Set(formWarnings)),
    imageWarnings: Array.from(new Set(imageWarnings)),
    structureWarnings: structure.suspiciousElements,
  };
}
