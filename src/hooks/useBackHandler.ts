import { useEffect } from 'react';
import { pushBackHandler } from '../native/backButton';

/**
 * Consumes the Android hardware back press while this component is mounted.
 * A no-op on the web.
 */
export function useBackHandler(onBack: () => void): void {
  useEffect(() => pushBackHandler(onBack), [onBack]);
}
