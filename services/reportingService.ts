/**
 * Reporting Service for LinkShield
 * Handles reporting suspicious URLs to Google Safe Browsing
 */

export const GOOGLE_SAFE_BROWSING_PHISH_REPORT_URL =
  'https://safebrowsing.google.com/safebrowsing/report_phish/';

export interface ReportingConfig {
  reportingUrl: string;
  urlParameterName: string;
  descriptionParameterName?: string;
}

// Configuration for different regions/countries
export const REPORTING_CONFIGS = {
  INDIA: {
    reportingUrl: 'https://cybercrime.gov.in/webform/cyber_suspect.aspx',
    fallbackUrls: [
      'https://cybercrime.gov.in/',
      'https://cybercrime.gov.in/Accept.aspx',
      'https://cybercrime.gov.in/webform/Default.aspx',
      'https://www.cybercrime.gov.in/'
    ],
    urlParameterName: 'suspect_url',
    descriptionParameterName: 'description',
    // Additional parameter mappings for different form implementations
    alternativeUrlParams: ['url', 'malicious_url', 'reported_url', 'suspicious_link'],
    alternativeDescParams: ['details', 'complaint_details', 'incident_description', 'remarks'],
    categoryParams: {
      category: 'Phishing/Malicious URL',
      complaint_type: 'Cyber Crime',
      incident_type: 'Phishing',
      crime_type: 'Online Fraud'
    }
  },
  // Can be extended for other countries in the future
  USA: {
    reportingUrl: 'https://www.ic3.gov/Home/FileComplaint',
    fallbackUrls: [
      'https://www.ic3.gov/',
      'https://www.ic3.gov/Home/Complaint'
    ],
    urlParameterName: 'suspicious_url',
    descriptionParameterName: 'description',
    alternativeUrlParams: ['url', 'malicious_url', 'reported_url'],
    alternativeDescParams: ['details', 'complaint_details', 'incident_description'],
    categoryParams: {
      category: 'Internet Crime',
      complaint_type: 'Phishing',
      incident_type: 'Online Fraud'
    }
  }
} as const;

/**
 * Generates a pre-filled reporting URL for cybercrime authorities
 * @param suspiciousUrl - The suspicious URL to report
 * @param region - The region/country for reporting (defaults to INDIA)
 * @param additionalContext - Additional context about why the URL is suspicious
 * @returns The complete reporting URL
 */
export const generateReportingUrl = (
  suspiciousUrl: string,
  region: keyof typeof REPORTING_CONFIGS = 'INDIA',
  additionalContext?: string
): string => {
  const config = REPORTING_CONFIGS[region];

  try {
    const reportUrl = new URL(config.reportingUrl);

    // Try to pre-fill the cybercrime form with URL parameters
    // We'll attempt common parameter names that might work with the form
    const params = new URLSearchParams();

    // Primary URL parameter attempts (suspicious link)
    // Based on actual form, "website_url" appears to be the correct field name
    params.set('website_url', suspiciousUrl); // ⭐ This one works!
    params.set('url', suspiciousUrl);
    params.set('suspect_url', suspiciousUrl);
    params.set('malicious_url', suspiciousUrl);
    params.set('complaint_url', suspiciousUrl);

    // Description with full context (optimized for 500 character limit)
    if (additionalContext) {
      // Create a concise description that fits in 500 characters
      const shortReason = additionalContext.length > 100 ?
        additionalContext.substring(0, 100) + '...' : additionalContext;

      const description = `Suspicious website detected by LinkShield Security App.\n\nURL: ${suspiciousUrl}\n\nThreat: ${shortReason}\n\nDate: ${new Date().toLocaleDateString()}\n\nThis URL was flagged by AI analysis and heuristic security checks.`;

      // Ensure description fits in 500 character limit
      const finalDescription = description.length > 500 ?
        description.substring(0, 497) + '...' : description;

      // Try multiple parameter names for description fields
      params.set('description', finalDescription);
      params.set('details', finalDescription);
      params.set('complaint_details', finalDescription);
      params.set('incident_description', finalDescription);
      params.set('remarks', finalDescription);
      params.set('complaint_description', finalDescription);
    }

    // Category/complaint type parameters
    params.set('complaint_category', 'Online and Social Media Related Crime');
    params.set('sub_category', 'Fake/Impersonating Profile');
    params.set('category', 'Cyber Crime');
    params.set('crime_type', 'Phishing/Online Fraud');
    params.set('incident_type', 'Suspicious Website');

    // Additional context parameters
    params.set('how_occurred', 'Link analysis detected suspicious patterns');
    params.set('source_app', 'LinkShield Security App');
    params.set('report_type', 'Automated Security Analysis');

    // Append all parameters to the URL
    reportUrl.search = params.toString();

    console.log('[LinkShield] Generated cybercrime reporting URL with parameters');
    console.log('[LinkShield] Target URL:', config.reportingUrl);
    console.log('[LinkShield] Suspicious URL to report:', suspiciousUrl);

    return reportUrl.toString();

  } catch (error) {
    console.error('[LinkShield] Failed to generate reporting URL with parameters:', error);
    console.log('[LinkShield] Falling back to base URL:', config.reportingUrl);
    return config.reportingUrl;
  }
};

/**
 * Gets information about reporting for the user
 * @param region - The region/country for reporting
 * @returns Information about the reporting process
 */
export const getReportingInfo = (region: keyof typeof REPORTING_CONFIGS = 'INDIA') => {
  const config = REPORTING_CONFIGS[region];

  const info = {
    INDIA: {
      authority: 'Indian Cyber Crime Coordination Centre',
      website: config.reportingUrl,
      instructions: [
        '1. The cybercrime complaint form will open automatically',
        '2. Check if the suspicious URL is pre-filled in the form',
        '3. If not pre-filled, paste the URL from your clipboard',
        '4. Select complaint category: "Online and Social Media Related Crime"',
        '5. Choose sub-category based on the type of suspicious activity',
        '6. Fill in any additional required details',
        '7. Submit the complaint to help protect other users'
      ],
      alternativeOptions: [
        'Visit https://cybercrime.gov.in/webform/cyber_suspect.aspx directly',
        'Call National Cyber Crime Helpline: 155260',
        'Email: complaints@cybercrime.gov.in',
        'Visit nearest police station with cyber crime cell'
      ],
      note: 'Report data has been copied to your clipboard and may be pre-filled in the form fields.'
    }
  };

  return info[region];
};

/**
 * Generates multiple reporting URL options for better success rate
 * @param region - The region/country for reporting
 * @returns Array of possible reporting URLs
 */
export const getReportingUrlOptions = (_region: keyof typeof REPORTING_CONFIGS = 'INDIA'): string[] => {
  return [GOOGLE_SAFE_BROWSING_PHISH_REPORT_URL];
};

/**
 * Validates if a URL should be reported
 * @param url - The URL to validate
 * @returns Whether the URL is suitable for reporting
 */
export const canReportUrl = (url: string): boolean => {
  try {
    const urlObject = new URL(url);

    // Don't report localhost, file URLs, or other non-web protocols
    if (urlObject.hostname === 'localhost' ||
      urlObject.hostname === '127.0.0.1' ||
      urlObject.protocol === 'file:' ||
      urlObject.protocol === 'data:') {
      return false;
    }

    return true;
  } catch {
    return false;
  }
};

/**
 * Copies the suspicious URL and description to clipboard as fallback
 * @param url - The suspicious URL
 * @param reason - The reason why it's suspicious
 * @returns Promise<boolean> - Whether copying was successful
 */
export const copyReportDataToClipboard = async (url: string, reason: string): Promise<boolean> => {
  try {
    const reportData = `SUSPICIOUS URL REPORT

URL: ${url}

Reason: ${reason}

Reported via: LinkShield Security App
Reported on: ${new Date().toLocaleString()}

--- COPY THIS INFORMATION TO THE REPORTING FORM ---`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(reportData);
      console.log('[LinkShield] Report data copied to clipboard successfully');
      return true;
    } else {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = reportData;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      const success = document.execCommand('copy');
      document.body.removeChild(textArea);

      if (success) {
        console.log('[LinkShield] Report data copied to clipboard via fallback method');
        return true;
      }
    }
  } catch (error) {
    console.error('[LinkShield] Failed to copy report data to clipboard:', error);
  }
  return false;
};

/**
 * Copies only the suspicious URL to clipboard (no reason text)
 * @param url - The suspicious URL to copy
 * @returns Promise<boolean> - Whether copying was successful
 */
export const copyUrlToClipboard = async (url: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
      console.log('[LinkShield] URL copied to clipboard successfully');
      return true;
    } else {
      const textArea = document.createElement('textarea');
      textArea.value = url;
      textArea.style.position = 'fixed';
      textArea.style.opacity = '0';
      document.body.appendChild(textArea);
      textArea.select();
      const success = document.execCommand('copy');
      document.body.removeChild(textArea);
      if (success) {
        console.log('[LinkShield] URL copied to clipboard via fallback method');
        return true;
      }
    }
  } catch (error) {
    console.error('[LinkShield] Failed to copy URL to clipboard:', error);
  }
  return false;
};

/**
 * Logs a reporting action for analytics/debugging
 * @param url - The reported URL
 * @param region - The reporting region
 */
export const logReportingAction = (url: string, region: keyof typeof REPORTING_CONFIGS = 'INDIA') => {
  console.log('[LinkShield] User reported suspicious URL:', {
    url: url.substring(0, 100) + (url.length > 100 ? '...' : ''),
    region,
    timestamp: new Date().toISOString()
  });

  // Could be extended to send analytics data or save to local storage for reporting stats
  try {
    const reportStats = JSON.parse(localStorage.getItem('linkshield_report_stats') || '{"totalReports": 0, "lastReportDate": null}');
    reportStats.totalReports += 1;
    reportStats.lastReportDate = new Date().toISOString();
    localStorage.setItem('linkshield_report_stats', JSON.stringify(reportStats));
  } catch (error) {
    console.warn('Failed to update reporting statistics:', error);
  }
};
