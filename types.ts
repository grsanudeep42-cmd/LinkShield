export enum ScanStatus {
  SAFE = 'Safe',
  SUSPICIOUS = 'Suspicious',
  ERROR = 'Error',
}

export interface ScanResultItem {
  id: string;
  url: string;
  status: ScanStatus;
  reason: string;
  timestamp: string;
  riskCategory?: 'DANGEROUS' | 'SUSPICIOUS' | 'SAFE';
  expandedUrl?: string;
  contentAnalysis?: {
    score: number;
    isSuspicious: boolean;
    reasons: string[];
    warnings: string[];
    analysis: {
      title: string | null;
      metaDescription: string | null;
      formFields: any[];
      images: any[];
      textContent: any;
      layout: any;
      security: any;
    };
  };
}

export enum View {
  SCANNER = 'scanner',
  HISTORY = 'history',
  ALLOWLIST = 'allowlist',
  GAMING = 'gaming',
  SETTINGS = 'settings',
}