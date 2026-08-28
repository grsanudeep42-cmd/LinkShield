import React, { useState } from 'react';
import { ScanResultItem, ScanStatus } from '../types';
import { CheckCircleIcon, ExclamationTriangleIcon, XCircleIcon, BookmarkSquareIcon, FlagIcon, EyeIcon, DocumentTextIcon, PhotoIcon, ShieldCheckIcon, HistoryIcon } from './Icons';
import { canReportUrl, logReportingAction } from '../services/reportingService';

interface ScanResultDisplayProps {
  result: ScanResultItem;
  allowlist: string[];
  addUrlToAllowlist: (url: string) => void;
  onProceed?: (url: string) => void;
  onReport?: (url: string, reason: string) => void;
  onBlock?: (url: string) => void;
  onScanAnother?: () => void;
}

export const ScanResultDisplay: React.FC<ScanResultDisplayProps> = ({ result, allowlist, addUrlToAllowlist, onProceed, onReport, onBlock, onScanAnother }) => {
  const [isBlocked, setIsBlocked] = useState(false);
  const [showContentDetails, setShowContentDetails] = useState(false);
  const [copiedReason, setCopiedReason] = useState(false);
  const [formsExpanded, setFormsExpanded] = useState(false);
  const [imagesExpanded, setImagesExpanded] = useState(false);
  const isSafe = result.status === ScanStatus.SAFE;
  const isSuspicious = result.status === ScanStatus.SUSPICIOUS;
  const isError = result.status === ScanStatus.ERROR;
  const isAutomaticBlock = /STRICT BLOCK|🚫\s*BLOCKED/i.test(result.reason || '');
  const canViewAnalysisDetails =
    Boolean(result.contentAnalysis?.analysis?.domainInfo || result.contentAnalysis?.analysis?.title || (result.contentAnalysis?.analysis?.formFields?.length ?? 0) > 0) &&
    !isAutomaticBlock;
  
  // Normalize URL for allowlist comparison
  const normalizeUrl = (url: string): string => {
    try {
      const urlObj = new URL(url);
      let normalizedPath = urlObj.pathname.replace(/\/+$/, '') || '/';
      if (normalizedPath !== '/' && normalizedPath.endsWith('/')) {
        normalizedPath = normalizedPath.slice(0, -1);
      }
      const normalized = `https://${urlObj.hostname}${normalizedPath}${urlObj.search}${urlObj.hash}`;
      return normalized.toLowerCase();
    } catch {
      return url.toLowerCase().replace(/\/+$/, '');
    }
  };
  
  const normalizedResultUrl = normalizeUrl(result.url);
  const isAllowlisted = allowlist.some(allowedUrl => {
    const normalizedAllowed = normalizeUrl(allowedUrl);
    return normalizedAllowed === normalizedResultUrl;
  });
  const [showProceedConfirm, setShowProceedConfirm] = useState(false);

  const parseOverallScoreFromReason = (text: string): number | null => {
    const match = text.match(/overall risk score:\s*(\d{1,3})\s*\/\s*100/i);
    if (!match) return null;
    const parsed = Number(match[1]);
    return Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : null;
  };

  const effectiveRiskScore = (() => {
    const parsed = parseOverallScoreFromReason(result.reason || '');
    if (parsed !== null) return parsed;
    const contentScore = result.contentAnalysis?.score;
    if (typeof contentScore === 'number' && Number.isFinite(contentScore)) {
      return Math.min(100, Math.max(0, Math.round(contentScore)));
    }
    if (result.status === ScanStatus.SAFE) return 15;
    if (result.status === ScanStatus.SUSPICIOUS) return 75;
    return 50;
  })();

  const riskStatusLabel = result.riskCategory || (effectiveRiskScore >= 51 ? 'DANGEROUS' : effectiveRiskScore >= 21 ? 'SUSPICIOUS' : 'SAFE');
  const riskTheme = riskStatusLabel === 'DANGEROUS'
    ? {
        box: 'bg-red-500/10 border-red-500/40',
        score: 'text-red-400',
        label: 'bg-red-500/20 text-red-300 border-red-500/40'
      }
    : riskStatusLabel === 'SUSPICIOUS'
    ? {
        box: 'bg-yellow-500/10 border-yellow-500/40',
        score: 'text-yellow-300',
        label: 'bg-yellow-500/20 text-yellow-200 border-yellow-500/40'
      }
    : {
        box: 'bg-green-500/10 border-green-500/40',
        score: 'text-green-300',
        label: 'bg-green-500/20 text-green-200 border-green-500/40'
      };

  const allReasonLines = (result.reason || '')
    .split('. ')
    .map((line) => line.trim())
    .filter((line) => !!line);

  const redundantReasonPatterns = [
    /^low risk score and content analysis confirms/i,
    /^content analysis confirms/i,
    /^url pattern concerns are minimal/i,
    /^overall risk score:/i
  ];

  const keyFindingLines = allReasonLines
    .filter((line) => !redundantReasonPatterns.some((pattern) => pattern.test(line)))
    .map((line) => (line.endsWith('.') ? line : `${line}.`));

  const getFindingPriority = (line: string): number => {
    const lower = line.toLowerCase();
    if (lower.includes('phishing detected') || lower.includes('high risk') || lower.includes('blocked')) return 100;
    if (lower.includes('suspicious patterns') || lower.includes('newly allocated ip') || lower.includes('recently registered domain')) return 90;
    if (lower.includes('legitimate educational/government domain') || lower.includes('safe, legitimate website')) return 80;
    if (lower.includes('https enabled')) return 70;
    if (lower.includes('no signs of phishing')) return 60;
    return 40;
  };

  const keyFindingsTopTwo = keyFindingLines
    .slice()
    .sort((a, b) => getFindingPriority(b) - getFindingPriority(a))
    .slice(0, 2);

  const technicalDetailLines = [
    `Scan status: ${result.status}`,
    `Overall risk score: ${effectiveRiskScore}/100`
  ];

  const handleBlock = () => {
    setIsBlocked(true);
    console.log('[LinkShield] User blocked suspicious URL:', result.url);
    if (onBlock) {
      onBlock(result.url);
    }
  };

  const handleReport = () => {
    if (onReport && canReportUrl(result.url)) {
      logReportingAction(result.url);
      onReport(result.url, result.reason);
    }
  };

  const baseClasses = 'w-full flex flex-col gap-4';
  const animationClass = isSuspicious || isError ? 'animate-shake' : 'animate-popIn';

  const isHardBlock = result.status === ScanStatus.ERROR && !!result.riskCategory;

  const cardStyle = {
    [ScanStatus.SAFE]: 'bg-green-900/20 border border-success/30 shadow-[0_0_25px_rgba(16,185,129,0.15)]',
    [ScanStatus.SUSPICIOUS]: 'bg-red-900/20 border border-danger/30 shadow-[0_0_25px_rgba(239,68,68,0.15)]',
    [ScanStatus.ERROR]: isHardBlock ? 'bg-red-900/20 border border-danger/30 shadow-[0_0_25px_rgba(239,68,68,0.15)]' : 'bg-yellow-900/20 border border-yellow-500/30 shadow-[0_0_25px_rgba(234,179,8,0.15)]',
  };

  const iconStyle = {
    [ScanStatus.SAFE]: <div className="w-16 h-16 rounded-full bg-success/20 flex items-center justify-center mb-3 shadow-[0_0_15px_rgba(16,185,129,0.4)]"><CheckCircleIcon className="w-8 h-8 text-success" /></div>,
    [ScanStatus.SUSPICIOUS]: <div className="w-16 h-16 rounded-full bg-danger/20 flex items-center justify-center mb-3 shadow-[0_0_15px_rgba(239,68,68,0.4)]"><XCircleIcon className="w-8 h-8 text-danger" /></div>,
    [ScanStatus.ERROR]: isHardBlock
      ? <div className="w-16 h-16 rounded-full bg-danger/20 flex items-center justify-center mb-3 shadow-[0_0_15px_rgba(239,68,68,0.4)]"><XCircleIcon className="w-8 h-8 text-danger" /></div>
      : <div className="w-16 h-16 rounded-full bg-yellow-500/20 flex items-center justify-center mb-3 shadow-[0_0_15px_rgba(234,179,8,0.4)]"><ExclamationTriangleIcon className="w-8 h-8 text-yellow-500" /></div>,
  };
  
  const title = {
    [ScanStatus.SAFE]: "Safe Link",
    [ScanStatus.SUSPICIOUS]: "Dangerous Link",
    [ScanStatus.ERROR]: isHardBlock ? "Threat Blocked" : "Scan Error",
  };
  
  const subtitle = {
    [ScanStatus.SAFE]: "No threats detected.",
    [ScanStatus.SUSPICIOUS]: "This link is not safe to visit.",
    [ScanStatus.ERROR]: isHardBlock ? "LinkShield prevented access to this malicious site." : "Could not analyze the link.",
  };

  const renderContentAnalysisDetails = () => {
    if (!result.contentAnalysis) return null;

    const { analysis, score: contentScore, reasons, warnings } = result.contentAnalysis;

    const isUrlOnlyAnalysis =
      !analysis.title &&
      !analysis.metaDescription &&
      analysis.formFields.length === 0 &&
      analysis.images.length === 0;

    return (
      <div className="mt-4 p-5 bg-slate-800/50 rounded-lg border border-slate-600 space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-700">
          <h4 className="font-semibold text-lg flex items-center gap-2 text-slate-200">
            <EyeIcon className="w-5 h-5" />
            {isUrlOnlyAnalysis ? 'URL & Domain Analysis (Content Not Available)' : 'Content Analysis Details'}
          </h4>
          <span className={`px-3 py-1.5 rounded-md text-sm font-semibold whitespace-nowrap ${
            effectiveRiskScore >= 70 ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 
            effectiveRiskScore >= 30 ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' : 
            'bg-green-500/20 text-green-400 border border-green-500/30'
          }`}>
            Score: {effectiveRiskScore}/100
          </span>
        </div>
        <p className="text-xs text-slate-500 -mt-3">
          Content analysis score: {Math.round(contentScore)}/100
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Page Information */}
          <div className="space-y-3 p-4 bg-slate-900/30 rounded-lg border border-slate-700/50">
            <h5 className="font-semibold text-slate-200 flex items-center gap-2 mb-3">
              <DocumentTextIcon className="w-5 h-5" />
              Page Information
            </h5>
            {isUrlOnlyAnalysis ? (
              <p className="text-sm text-slate-400 italic">
                Page content could not be fetched (site blocked automated requests / CORS). Analysis is based only on the URL and domain information.
              </p>
            ) : (
              <>
                {analysis.title ? (
                  <div className="space-y-1">
                    <p className="text-sm text-slate-300 break-words">
                      <span className="font-semibold text-slate-200">Title:</span>{' '}
                      <span className="text-slate-300">{analysis.title}</span>
                    </p>
                    {analysis.security.isChallengePage && (
                      <p className="text-xs text-blue-400 flex items-center gap-1">
                        <span>✅</span>
                        <span>{analysis.security.challengeType || 'Challenge'} page - legitimate protection</span>
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 italic">
                    Title: Not available (content not fetched)
                  </p>
                )}
                {analysis.metaDescription ? (
                  <p className="text-sm text-slate-300 break-words mt-2">
                    <span className="font-semibold text-slate-200">Description:</span>{' '}
                    <span className="text-slate-300">{analysis.metaDescription}</span>
                  </p>
                ) : (
                  <p className="text-sm text-slate-500 italic mt-2">
                    Description: Not available
                  </p>
                )}
              </>
            )}
          </div>

          {/* Security Information */}
          <div className="space-y-3 p-4 bg-slate-900/30 rounded-lg border border-slate-700/50">
            <h5 className="font-semibold text-slate-200 flex items-center gap-2 mb-3">
              <ShieldCheckIcon className="w-5 h-5" />
              Security
            </h5>
            <div className="flex items-center gap-2 text-sm">
              <span className={`w-2 h-2 rounded-full ${analysis.security.hasHttps ? 'bg-green-500' : 'bg-red-500'}`}></span>
              <span className="text-slate-400">
                {analysis.security.hasHttps ? 'HTTPS Enabled' : 'No HTTPS'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              {analysis.security.isChallengePage ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                  <span className="text-slate-400">
                    Challenge Page ({analysis.security.challengeType || 'Protection'})
                  </span>
                </>
              ) : (
                <>
                  <span className={`w-2 h-2 rounded-full ${analysis.security.hasSecurityHeaders ? 'bg-green-500' : 'bg-yellow-500'}`}></span>
                  <span className="text-slate-400">
                    {analysis.security.hasSecurityHeaders ? 'Security Headers' : 'Missing Headers'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Domain Information */}
          {analysis.domainInfo && (
            <div className="space-y-3 p-4 bg-slate-900/30 rounded-lg border border-slate-700/50 col-span-1 lg:col-span-2">
              <h5 className="font-semibold text-slate-200 flex items-center gap-2 mb-3">
                <DocumentTextIcon className="w-5 h-5" />
                Domain Information
              </h5>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* IP Address */}
                {analysis.domainInfo.ipAddress && (
                  <div className="text-sm">
                    <span className="font-medium text-slate-300">IP Address:</span>{' '}
                    <span className="text-slate-400 font-mono">{analysis.domainInfo.ipAddress}</span>
                    {analysis.domainInfo.ipAddresses.length > 1 && (
                      <span className="text-xs text-slate-500 ml-1">
                        (+{analysis.domainInfo.ipAddresses.length - 1} more)
                      </span>
                    )}
                  </div>
                )}
                
                {/* Domain Age */}
                {analysis.domainInfo.domainAge !== null && (
                  <div className="text-sm">
                    <span className="font-medium text-slate-300">Domain Age:</span>{' '}
                    <span className={analysis.domainInfo.isNewDomain ? 'text-red-400 font-semibold' : 
                                     analysis.domainInfo.isSuspiciousAge ? 'text-yellow-400' : 'text-green-400'}>
                      {analysis.domainInfo.domainAge} days
                    </span>
                    {analysis.domainInfo.isNewDomain && (
                      <span className="text-xs text-red-400 ml-1">⚠️ Very new domain</span>
                    )}
                    {analysis.domainInfo.isSuspiciousAge && !analysis.domainInfo.isNewDomain && (
                      <span className="text-xs text-yellow-400 ml-1">⚠️ New domain</span>
                    )}
                  </div>
                )}

                {/* IP Age */}
                {analysis.domainInfo.ipAge !== null && (
                  <div className="text-sm">
                    <span className="font-medium text-slate-300">IP Age:</span>{' '}
                    <span className={analysis.domainInfo.isNewIp ? 'text-red-400 font-semibold' : 
                                     analysis.domainInfo.ipAge < 180 ? 'text-yellow-400' : 'text-green-400'}>
                      {analysis.domainInfo.ipAge} days
                    </span>
                    {analysis.domainInfo.isNewIp && (
                      <span className="text-xs text-red-400 ml-1">⚠️ Newly allocated IP</span>
                    )}
                  </div>
                )}
                
                {/* Registration Date */}
                {analysis.domainInfo.registrationDate && (
                  <div className="text-sm">
                    <span className="font-medium text-slate-300">Registered:</span>{' '}
                    <span className="text-slate-400">{new Date(analysis.domainInfo.registrationDate).toLocaleDateString()}</span>
                  </div>
                )}
                
                {/* Country */}
                {analysis.domainInfo.country && (
                  <div className="text-sm">
                    <span className="font-medium text-slate-300">Country:</span>{' '}
                    <span className="text-slate-400">{analysis.domainInfo.country}</span>
                  </div>
                )}
                
                {/* ISP */}
                {analysis.domainInfo.isp && (
                  <div className="text-sm">
                    <span className="font-medium text-slate-300">ISP:</span>{' '}
                    <span className="text-slate-400 break-words">{analysis.domainInfo.isp}</span>
                  </div>
                )}
                
                {/* Registrar */}
                {analysis.domainInfo.registrar && (
                  <div className="text-sm">
                    <span className="font-medium text-slate-300">Registrar:</span>{' '}
                    <span className="text-slate-400 break-words">{analysis.domainInfo.registrar}</span>
                  </div>
                )}
              </div>
              
              {/* Domain Risk Score */}
              {analysis.domainInfo.riskScore > 0 && (
                <div className="mt-2 p-2 bg-slate-900/50 rounded border border-slate-600">
                  <div className="text-xs text-slate-400 mb-1">
                    Domain Risk Score: <span className={`font-semibold ${
                      analysis.domainInfo.riskScore >= 30 ? 'text-red-400' :
                      analysis.domainInfo.riskScore >= 15 ? 'text-yellow-400' :
                      'text-green-400'
                    }`}>{analysis.domainInfo.riskScore}/100</span>
                  </div>
                  {analysis.domainInfo.reasons.length > 0 && (
                    <ul className="text-xs text-slate-500 space-y-1">
                      {analysis.domainInfo.reasons.map((reason, idx) => (
                        <li key={idx}>• {reason}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Forms Analysis */}
          <div className="space-y-3 p-4 bg-slate-900/30 rounded-lg border border-slate-700/50">
            <div className="flex items-center justify-between mb-3">
              <h5 className="font-semibold text-slate-200">Forms Detected</h5>
            </div>
            {(() => {
              // Filter out forms with 0 fields
              const formsWithFields = analysis.formFields.filter((form: any) => {
                const fieldCount = form.fields?.length || 0;
                return fieldCount > 0;
              });

              if (formsWithFields.length === 0) {
                return (
                  <p className="text-sm text-slate-400 italic">No forms detected</p>
                );
              }

              const maxVisibleForms = 5;
              const shouldShowExpand = formsWithFields.length > maxVisibleForms;
              const visibleForms = formsExpanded ? formsWithFields : formsWithFields.slice(0, maxVisibleForms);

              return (
                <>
                  <div className={`space-y-2 ${formsExpanded ? 'max-h-[300px] overflow-y-auto custom-scrollbar' : ''}`}>
                    {visibleForms.map((form: any, index: number) => {
                const fieldCount = form.fields?.length || 0;
                return (
                  <div key={index} className="text-sm text-slate-400">
                    <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${form.isLoginForm ? 'bg-orange-500' : 'bg-blue-500'}`}></span>
                            <span className="break-words">
                        {form.isLoginForm ? 'Login Form' : 'Form'} ({fieldCount} {fieldCount === 1 ? 'field' : 'fields'})
                      </span>
                    </div>
                    {form.suspiciousPatterns?.length > 0 && (
                            <div className="ml-4 text-xs text-yellow-400 break-words">
                        {form.suspiciousPatterns.join(', ')}
                      </div>
                    )}
                  </div>
                );
                    })}
                  </div>
                  {shouldShowExpand && (
                    <button
                      onClick={() => setFormsExpanded(!formsExpanded)}
                      className="mt-2 text-sm text-accent hover:text-accent/80 font-medium flex items-center gap-1 transition-colors"
                    >
                      {formsExpanded ? (
                        <>
                          <span>▲</span>
                          <span>Show Less ({formsWithFields.length - maxVisibleForms} hidden)</span>
                        </>
                      ) : (
                        <>
                          <span>▼</span>
                          <span>Show More ({formsWithFields.length - maxVisibleForms} more)</span>
                        </>
                      )}
                    </button>
                  )}
                </>
              );
            })()}
          </div>

          {/* Images Analysis */}
          {analysis.images.length > 0 && (
            <div className="space-y-3 p-4 bg-slate-900/30 rounded-lg border border-slate-700/50">
              <div className="flex items-center justify-between mb-3">
                <h5 className="font-semibold text-slate-200 flex items-center gap-2">
                <PhotoIcon className="w-5 h-5" />
                Images ({analysis.images.length})
              </h5>
              </div>
              {(() => {
                const maxVisibleImages = 10;
                const shouldShowExpand = analysis.images.length > maxVisibleImages;
                const visibleImages = imagesExpanded ? analysis.images : analysis.images.slice(0, maxVisibleImages);

                return (
                  <>
                    <div className="space-y-2 max-h-[400px] overflow-y-auto custom-scrollbar">
                      {visibleImages.map((img: any, index: number) => (
                <div key={index} className="text-sm text-slate-400">
                  <div className="flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                      img.isLogo ? 'bg-purple-500' : 
                      img.suspiciousPatterns.length > 0 ? 'bg-red-500' : 'bg-blue-500'
                    }`}></span>
                            <span className="break-words">
                      {img.isLogo && img.brandDetected ? `Brand Logo: ${img.brandDetected}` : 
                       img.suspiciousPatterns.length > 0 ? 'Suspicious Image' : 
                       img.alt ? `Image: ${img.alt}` : `Image ${index + 1}`}
                    </span>
                  </div>
                  {img.suspiciousPatterns?.length > 0 && (
                            <div className="ml-4 text-xs text-yellow-400 break-words">
                      {img.suspiciousPatterns.join(', ')}
                    </div>
                  )}
                </div>
              ))}
                    </div>
                    {shouldShowExpand && (
                      <button
                        onClick={() => setImagesExpanded(!imagesExpanded)}
                        className="mt-2 text-sm text-accent hover:text-accent/80 font-medium flex items-center gap-1 transition-colors"
                      >
                        {imagesExpanded ? (
                          <>
                            <span>▲</span>
                            <span>Show Less ({analysis.images.length - maxVisibleImages} hidden)</span>
                          </>
                        ) : (
                          <>
                            <span>▼</span>
                            <span>Show More ({analysis.images.length - maxVisibleImages} more)</span>
                          </>
                        )}
                      </button>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </div>

        {/* Content Analysis Reasons */}
        {reasons.length > 0 && (
          <div className="mt-6 pt-6 border-t border-slate-700">
            <h5 className="font-semibold text-slate-200 mb-4 flex items-center gap-2">
              <DocumentTextIcon className="w-5 h-5" />
              Analysis Findings
            </h5>
            <ul className="space-y-2.5">
              {reasons.map((reason, index) => (
                <li key={index} className="text-sm text-slate-300 flex items-start gap-3 pl-1">
                  <span className="text-yellow-400 mt-1.5 flex-shrink-0">•</span>
                  <span className="flex-1 break-words">{reason}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Warnings */}
        {warnings.length > 0 && (
          <div className="mt-6 pt-6 border-t border-slate-700">
            <h5 className="font-semibold text-yellow-400 mb-4 flex items-center gap-2">
              <ExclamationTriangleIcon className="w-5 h-5" />
              Warnings
            </h5>
            <ul className="space-y-2.5">
              {warnings.map((warning, index) => (
                <li key={index} className="text-sm text-yellow-400 flex items-start gap-3 pl-1">
                  <span className="text-yellow-500 mt-1.5 flex-shrink-0">⚠</span>
                  <span className="flex-1 break-words">{warning}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`${baseClasses} ${animationClass}`}>
      {/* Main Status Card */}
      <div className={`rounded-[24px] p-6 flex flex-col items-center justify-center text-center ${cardStyle[result.status]}`}>
        {iconStyle[result.status]}
        <h3 className={`text-2xl font-bold ${result.status === ScanStatus.SAFE ? 'text-success' : result.status === ScanStatus.SUSPICIOUS ? 'text-danger' : 'text-yellow-500'}`}>
          {title[result.status]}
        </h3>
        <p className="text-sm mt-1 text-gray-300">{subtitle[result.status]}</p>
      </div>

      {/* URL Scanned */}
      <div className="bg-panel rounded-2xl p-4 border border-white/5 flex flex-col gap-1.5 shadow-md">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">URL Scanned:</span>
        {result.expandedUrl ? (
          <div className="flex flex-col gap-1">
            <span className="text-xs text-gray-500 truncate">{result.url}</span>
            <div className="flex items-center gap-1.5">
              <span className="text-gray-500 text-xs flex-shrink-0">↳ expanded to</span>
              <span className="text-sm text-accent font-medium truncate">{result.expandedUrl}</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <span className="text-sm text-white truncate max-w-[85%] font-medium">{result.url}</span>
          </div>
        )}
      </div>

      {/* Risk Score */}
      <div className="bg-panel rounded-2xl p-4 border border-white/5 flex flex-col gap-2 shadow-md">
        <div className="flex justify-between items-center">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Risk Score</span>
          <span className="text-sm font-bold text-white"><span className={result.status === ScanStatus.SAFE ? 'text-success' : 'text-danger'}>{effectiveRiskScore}</span> / 100</span>
        </div>
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-1.5">
            <ShieldCheckIcon className={`w-4 h-4 ${result.status === ScanStatus.SAFE ? 'text-success' : 'text-danger'}`} />
            <span className={`text-xs font-medium ${result.status === ScanStatus.SAFE ? 'text-success' : 'text-danger'}`}>{riskStatusLabel}</span>
          </div>
          <span className={`text-xs font-medium ${result.status === ScanStatus.SAFE ? 'text-success' : 'text-danger'}`}>
            {result.status === ScanStatus.SAFE ? 'Low Risk' : 'High Risk'}
          </span>
        </div>
        <div className="w-full h-1 bg-gray-800 rounded-full mt-1 overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-1000 ${result.status === ScanStatus.SAFE ? 'bg-success' : 'bg-danger'}`} style={{ width: `${effectiveRiskScore}%` }}></div>
        </div>
      </div>

      {/* Conditional: Safe Details vs Dangerous Threat List */}
      {isSafe ? (
        <div className="bg-panel rounded-2xl p-4 border border-white/5 flex flex-col gap-3 shadow-md mb-2">
          <div className="flex items-center gap-3 text-sm text-gray-400">
            <HistoryIcon className="w-4 h-4 text-gray-500" />
            <span className="flex-1">Scanned At</span>
            <span className="text-white font-medium">{new Date().toLocaleString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-400">
            <ShieldCheckIcon className="w-4 h-4 text-gray-500" />
            <span className="flex-1">Scan Engine</span>
            <span className="text-white font-medium">LinkShield AI Engine</span>
          </div>
        </div>
      ) : (
        <div className="bg-panel rounded-2xl p-4 border border-white/5 flex flex-col gap-4 shadow-md mb-2">
          <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-2">
            <ExclamationTriangleIcon className="w-4 h-4 text-danger" />
            Threats Detected
          </h4>
          <div className="flex flex-col gap-3">
            {keyFindingsTopTwo.length > 0 ? (
              keyFindingsTopTwo.map((line, index) => (
                <div key={index} className="flex gap-3">
                  <ExclamationTriangleIcon className="w-4 h-4 text-danger flex-shrink-0 mt-0.5" />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-white">Security Alert</span>
                    <span className="text-xs text-gray-400">{line}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="flex gap-3">
                <ExclamationTriangleIcon className="w-4 h-4 text-danger flex-shrink-0 mt-0.5" />
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-white">Malicious Content</span>
                  <span className="text-xs text-gray-400">Known harmful patterns found</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Content Analysis Toggle */}
      {canViewAnalysisDetails && (
        <div className="flex justify-center -mt-2 mb-2">
          <button
            onClick={() => setShowContentDetails(!showContentDetails)}
            className="text-xs text-accent font-medium hover:text-accent/80 transition-colors"
          >
            {showContentDetails ? 'Hide Details' : 'View Full Analysis Details'}
          </button>
        </div>
      )}

      {canViewAnalysisDetails && showContentDetails && renderContentAnalysisDetails()}

      {/* Action Buttons */}
      <div className="flex flex-col gap-3 mt-4">
        {isSafe ? (
          <>
            <button
              onClick={() => onProceed && onProceed(result.url)}
              className="w-full py-4 font-bold text-[15px] text-white bg-gradient-to-r from-success/80 to-success rounded-2xl shadow-[0_0_15px_rgba(34,197,94,0.3)] transition-all hover:scale-[1.02] active:scale-95"
            >
              Proceed to URL
            </button>
            {!isAllowlisted && (
              <button
                onClick={() => addUrlToAllowlist(result.url)}
                className="w-full py-4 font-bold text-[15px] text-white bg-panel border border-white/10 rounded-2xl shadow-md transition-all hover:bg-white/5 active:scale-95"
              >
                Add to Allowlist
              </button>
            )}
            <button
              onClick={() => onScanAnother && onScanAnother()}
              className="w-full py-3 font-semibold text-[14px] text-gray-400 bg-transparent rounded-2xl transition-all hover:text-white"
            >
              Scan Another Link
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => onBlock && onBlock(result.url)}
              className="w-full py-4 font-bold text-[15px] text-white bg-gradient-to-r from-danger/90 to-danger rounded-2xl shadow-[0_0_15px_rgba(239,68,68,0.4)] transition-all hover:scale-[1.02] active:scale-95"
            >
              Block
            </button>
            <button
              onClick={() => onProceed && onProceed(result.url)}
              className="w-full py-4 font-bold text-[15px] text-gray-300 bg-panel border border-white/10 rounded-2xl shadow-md transition-all hover:text-white hover:bg-white/5 active:scale-95"
            >
              Open Anyway
            </button>
            <div className="flex gap-3">
              <button
                onClick={() => onReport && onReport(result.url, result.reason)}
                className="flex-1 py-4 font-bold text-[14px] text-blue-400 bg-blue-500/10 border border-blue-500/30 rounded-2xl transition-all hover:bg-blue-500/20 active:scale-95 flex items-center justify-center gap-2"
              >
                <FlagIcon className="w-4 h-4" />
                Report
              </button>
              <button
                onClick={() => onScanAnother && onScanAnother()}
                className="flex-[0.6] py-4 font-bold text-[14px] text-gray-400 bg-panel border border-white/10 rounded-2xl transition-all hover:text-white hover:bg-white/5 active:scale-95"
              >
                Back
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
