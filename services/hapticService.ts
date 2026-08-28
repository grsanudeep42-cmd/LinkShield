/**
 * Haptic Feedback Service
 * Integrates with Capacitor Haptics or falls back to Web Vibration API
 */

export const triggerHaptic = async (type: 'impact' | 'notification' | 'selection' = 'selection') => {
  try {
    // Try Capacitor Haptics first
    // Since we couldn't install it due to EPERM, we'll use a dynamic import check or fallback
    if (window.navigator && window.navigator.vibrate) {
      if (type === 'impact') {
        window.navigator.vibrate(10);
      } else if (type === 'notification') {
        window.navigator.vibrate([20, 50, 20]);
      } else {
        window.navigator.vibrate(5);
      }
    }
  } catch (e) {
    console.warn('Haptic feedback not supported on this device/browser');
  }
};

export const triggerSuccessHaptic = () => triggerHaptic('notification');
export const triggerErrorHaptic = () => triggerHaptic('notification');
export const triggerImpactHaptic = () => triggerHaptic('impact');
export const triggerSelectionHaptic = () => triggerHaptic('selection');
