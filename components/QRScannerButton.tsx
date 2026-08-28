import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { CameraIcon, XMarkIcon } from './Icons';
import { Capacitor } from '@capacitor/core';
import {
    BarcodeScanner,
    BarcodeFormat,
    LensFacing,
    BarcodeScannedEvent
} from '@capacitor-mlkit/barcode-scanning';

interface QRScannerButtonProps {
    onScan: (url: string) => void;
    disabled?: boolean;
    onScanStateChange?: (isScanning: boolean) => void;
    onStopFunctionReady?: (stopFn: () => Promise<void>) => void;
    compact?: boolean; // If true, shows only camera icon (for inline use)
}

export const QRScannerButton: React.FC<QRScannerButtonProps> = ({ onScan, disabled, onScanStateChange, onStopFunctionReady, compact = false }) => {
    const [isScanning, setIsScanning] = useState(false);
    const [permissionGranted, setPermissionGranted] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Notify parent when scanning state changes
    useEffect(() => {
        if (onScanStateChange) {
            onScanStateChange(isScanning);
        }
    }, [isScanning, onScanStateChange]);

    // Expose stop function to parent
    useEffect(() => {
        if (onStopFunctionReady) {
            onStopFunctionReady(stopScan);
        }
    }, [onStopFunctionReady]);

    // Check permissions on mount
    useEffect(() => {
        if (Capacitor.isNativePlatform()) {
            BarcodeScanner.checkPermissions().then((result) => {
                setPermissionGranted(result.camera === 'granted');
            });
        }
    }, []);

    const requestPermissions = async (): Promise<boolean> => {
        try {
            const { camera } = await BarcodeScanner.requestPermissions();
            const granted = camera === 'granted';
            setPermissionGranted(granted);
            return granted;
        } catch (e) {
            console.error('Failed to request permissions', e);
            return false;
        }
    };

    const startScan = async () => {
        // Only works on native platforms (iOS/Android) for now via MLKit
        if (!Capacitor.isNativePlatform()) {
            setError('QR scanning is only available on mobile devices');
            setTimeout(() => setError(null), 3000);
            return;
        }

        try {
            const hasPermission = permissionGranted || await requestPermissions();

            if (!hasPermission) {
                setError('Camera permission denied');
                setTimeout(() => setError(null), 3000);
                return;
            }

            setIsScanning(true);
            setError(null);

            // Hide webview background to make camera visible
            document.body.classList.add('barcode-scanner-active');
            
            // Update native interface immediately when scanner starts
            if ((window as any).LinkShieldNative && (window as any).LinkShieldNative.setQRScannerActive) {
                (window as any).LinkShieldNative.setQRScannerActive(true);
            }

            const listener = await BarcodeScanner.addListener(
                'barcodesScanned',
                async (result: any) => {
                    await stopScan();
                    if (result.barcodes.length > 0 && result.barcodes[0].rawValue) {
                        onScan(result.barcodes[0].rawValue);
                    }
                }
            );

            await BarcodeScanner.startScan({
                formats: [BarcodeFormat.QrCode],
                lensFacing: LensFacing.Back
            });

        } catch (e) {
            console.error('Failed to start scan', e);
            setError('Failed to start scanner');
            setIsScanning(false);
            document.body.classList.remove('barcode-scanner-active');
            setTimeout(() => setError(null), 3000);
        }
    };

    const stopScan = async () => {
        try {
            await BarcodeScanner.stopScan();
            await BarcodeScanner.removeAllListeners();
        } catch (e) {
            console.error('Error stopping scan', e);
        } finally {
            setIsScanning(false);
            // Update native interface when scanner stops
            if ((window as any).LinkShieldNative && (window as any).LinkShieldNative.setQRScannerActive) {
                (window as any).LinkShieldNative.setQRScannerActive(false);
            }
            document.body.classList.remove('barcode-scanner-active');
        }
    };

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (isScanning) {
                stopScan();
            }
        };
    }, [isScanning]);

    if (isScanning) {
        const scannerRoot = document.getElementById('scanner-root') || document.body;
        return ReactDOM.createPortal(
            <div className="fixed inset-0 z-[100] flex flex-col items-center justify-end pb-10 bg-transparent animate-scannerFadeIn" style={{ animation: 'scannerFadeIn 0.3s ease-out' }}>
                <div className="absolute top-10 right-6 z-50">
                    <button
                        onClick={stopScan}
                        className="bg-black/50 p-3 rounded-full text-white backdrop-blur-md"
                    >
                        <XMarkIcon className="w-8 h-8" />
                    </button>
                </div>

                {/* Visual Guide for Scanning with Animations */}
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    {/* Outer Scanning Ring - Animated */}
                    <div 
                        className="absolute w-80 h-80 border-2 border-accent/20 rounded-lg animate-scanRing"
                        style={{ 
                            animation: 'scanRing 3s ease-in-out infinite'
                        }}
                    ></div>
                    
                    {/* Scanning Frame - Main Target Area */}
                    <div className="w-64 h-64 border-2 border-accent/70 rounded-lg relative animate-fadeIn" style={{ animation: 'fadeIn 0.5s ease-out' }}>
                        {/* Animated Corner Indicators - Top Left */}
                        <div 
                            className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-accent -mt-1 -ml-1 animate-cornerPulse"
                            style={{ 
                                animation: 'cornerPulse 1.5s ease-in-out infinite',
                                animationDelay: '0s'
                            }}
                        ></div>
                        
                        {/* Animated Corner Indicators - Top Right */}
                        <div 
                            className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-accent -mt-1 -mr-1 animate-cornerPulse"
                            style={{ 
                                animation: 'cornerPulse 1.5s ease-in-out infinite',
                                animationDelay: '0.2s'
                            }}
                        ></div>
                        
                        {/* Animated Corner Indicators - Bottom Left */}
                        <div 
                            className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-accent -mb-1 -ml-1 animate-cornerPulse"
                            style={{ 
                                animation: 'cornerPulse 1.5s ease-in-out infinite',
                                animationDelay: '0.4s'
                            }}
                        ></div>
                        
                        {/* Animated Corner Indicators - Bottom Right */}
                        <div 
                            className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-accent -mb-1 -mr-1 animate-cornerPulse"
                            style={{ 
                                animation: 'cornerPulse 1.5s ease-in-out infinite',
                                animationDelay: '0.6s'
                            }}
                        ></div>
                        
                        {/* Animated Scanning Line - Moving Up and Down */}
                        <div 
                            className="absolute left-0 w-full h-1.5 bg-gradient-to-r from-transparent via-accent to-transparent animate-scanLine"
                            style={{ 
                                animation: 'scanLine 2s ease-in-out infinite',
                                boxShadow: '0 0 15px rgba(139, 92, 246, 1), 0 0 30px rgba(139, 92, 246, 0.5)',
                                zIndex: 10
                            }}
                        ></div>
                        
                        {/* Scanning Grid Overlay - Subtle Animation */}
                        <div 
                            className="absolute inset-0 opacity-10 animate-scanGridOverlay"
                            style={{ animation: 'scanGridOverlay 3s ease-in-out infinite' }}
                        >
                            <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                                <defs>
                                    <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                                        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-accent"/>
                                    </pattern>
                                </defs>
                                <rect width="100%" height="100%" fill="url(#grid)" />
                            </svg>
                        </div>
                    </div>
                </div>

                <div 
                    className="bg-black/60 backdrop-blur-md px-6 py-4 rounded-xl text-white font-medium mb-8 animate-fadeInUp"
                    style={{ animation: 'fadeInUp 0.5s ease-out 0.2s both' }}
                >
                    <div className="flex items-center gap-2">
                        <div 
                            className="w-2 h-2 bg-accent rounded-full animate-pulse"
                            style={{ animation: 'pulse 2s ease-in-out infinite' }}
                        ></div>
                        <span>Point camera at a QR code</span>
                    </div>
                </div>
            </div>,
            scannerRoot
        );
    }

    // Compact mode: just the camera icon button (for inline use in input field)
    if (compact) {
        return (
            <div className="relative">
                {error && (
                    <div className="absolute top-full right-0 mt-2 bg-red-500/20 text-red-200 border border-red-500/50 px-3 py-1 rounded-md text-xs z-50 whitespace-nowrap">
                        {error}
                    </div>
                )}
                <button
                    onClick={startScan}
                    disabled={disabled}
                    className="p-1.5 hover:bg-slate-700/50 rounded-md transition-all duration-200 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Scan QR Code"
                    type="button"
                >
                    <CameraIcon className="w-6 h-6 text-white" />
                </button>
            </div>
        );
    }

    // Full mode: original button with text
    return (
        <div className="w-full mb-8 flex flex-col items-center">
            {error && (
                <div className="mb-4 bg-red-500/20 text-red-200 border border-red-500/50 px-4 py-2 rounded-md transition-all">
                    {error}
                </div>
            )}

            <button
                onClick={startScan}
                disabled={disabled}
                className="group relative w-full sm:w-auto px-10 py-4 bg-slate-800/80 hover:bg-slate-700 border border-accent/30 rounded-xl shadow-lg transition-all duration-300 transform hover:scale-105 active:scale-95 flex items-center justify-center gap-3"
            >
                <div className="bg-accent/20 p-2 rounded-full group-hover:bg-accent/30 transition-colors">
                    <CameraIcon className="w-6 h-6 text-accent" />
                </div>
                <span className="text-lg font-bold text-white tracking-wide">Tap to Scan QR</span>

                {/* Glow effect */}
                <div className="absolute inset-0 rounded-xl ring-2 ring-accent/0 group-hover:ring-accent/50 transition-all duration-500"></div>
            </button>

            <div className="w-full flex items-center gap-4 mt-8 opacity-50">
                <div className="h-px bg-slate-500 flex-1"></div>
                <span className="text-slate-400 text-sm font-medium">or type a URL</span>
                <div className="h-px bg-slate-500 flex-1"></div>
            </div>
        </div>
    );
};
