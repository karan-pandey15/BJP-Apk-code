import * as Network from 'expo-network';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus, Platform } from 'react-native';

export type NetworkContextType = {
  isConnected: boolean;
  isInternetReachable: boolean | null;
  isOffline: boolean;
  isOnline: boolean;
  connectionType: Network.NetworkStateType | string;
  isChecking: boolean;
  checkConnection: () => Promise<boolean>;
};

const NetworkContext = createContext<NetworkContextType | undefined>(undefined);

// Lightweight internet probe to confirm actual packet reachability
async function probeInternetReachability(timeoutMs = 3000): Promise<boolean> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // 204 No Content endpoints are industry standard for captive portal / connectivity checks
    const res = await fetch('https://clients3.google.com/generate_204', {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal,
    });
    return res.status === 204 || res.status === 200;
  } catch {
    // Fallback secondary probe to ensure high reliability
    try {
      const res2 = await fetch('https://api.pracharpost.in/api/categories', {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });
      return res2.status < 500;
    } catch {
      return false;
    }
  } finally {
    clearTimeout(timer);
  }
}

export const NetworkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isConnected, setIsConnected] = useState<boolean>(true);
  const [isInternetReachable, setIsInternetReachable] = useState<boolean | null>(true);
  const [connectionType, setConnectionType] = useState<Network.NetworkStateType | string>(
    Network.NetworkStateType.UNKNOWN,
  );
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const isCheckingRef = useRef<boolean>(false);

  const evaluateState = useCallback(async (state?: Network.NetworkState): Promise<boolean> => {
    try {
      const current = state ?? (await Network.getNetworkStateAsync());
      const connected = current.isConnected ?? true;
      let reachable = current.isInternetReachable;

      // If device says not connected, definitely offline
      if (!connected) {
        setIsConnected(false);
        setIsInternetReachable(false);
        setConnectionType(current.type ?? Network.NetworkStateType.NONE);
        return false;
      }

      // If isInternetReachable is explicitly false, offline
      if (reachable === false) {
        setIsConnected(true);
        setIsInternetReachable(false);
        setConnectionType(current.type ?? Network.NetworkStateType.UNKNOWN);
        return false;
      }

      // If isInternetReachable is null/undefined (common on Web or Android initialization),
      // perform a fast probe to verify real connectivity
      if (reachable === null || reachable === undefined) {
        const probed = await probeInternetReachability(2500);
        reachable = probed;
      }

      setIsConnected(connected);
      setIsInternetReachable(reachable);
      setConnectionType(current.type ?? Network.NetworkStateType.UNKNOWN);
      return Boolean(connected && reachable);
    } catch {
      // If network API fails, check via probe
      const probed = await probeInternetReachability(2500);
      setIsConnected(probed);
      setIsInternetReachable(probed);
      return probed;
    }
  }, []);

  const checkConnection = useCallback(async (): Promise<boolean> => {
    if (isCheckingRef.current) return !(!isConnected || isInternetReachable === false);
    isCheckingRef.current = true;
    setIsChecking(true);
    try {
      const online = await evaluateState();
      return online;
    } finally {
      isCheckingRef.current = false;
      setIsChecking(false);
    }
  }, [evaluateState, isConnected, isInternetReachable]);

  // Initial check and live event listeners
  useEffect(() => {
    let isMounted = true;
    void evaluateState();

    let subscription: { remove: () => void } | null = null;
    try {
      subscription = Network.addNetworkStateListener((state) => {
        if (!isMounted) return;
        void evaluateState(state);
      });
    } catch (e) {
      console.warn('Network state listener error:', e);
    }

    // Web-specific event listeners
    const handleOnline = () => {
      if (isMounted) void evaluateState();
    };
    const handleOffline = () => {
      if (isMounted) {
        setIsConnected(false);
        setIsInternetReachable(false);
      }
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    // Re-check when app returns from background to foreground
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active' && isMounted) {
        void evaluateState();
      }
    };
    const appStateSub = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      isMounted = false;
      subscription?.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      }
      appStateSub.remove();
    };
  }, [evaluateState]);

  const isOffline = !isConnected || isInternetReachable === false;
  const isOnline = !isOffline;

  return (
    <NetworkContext.Provider
      value={{
        isConnected,
        isInternetReachable,
        isOffline,
        isOnline,
        connectionType,
        isChecking,
        checkConnection,
      }}>
      {children}
    </NetworkContext.Provider>
  );
};

export function useNetwork(): NetworkContextType {
  const context = useContext(NetworkContext);
  if (!context) {
    // Graceful fallback outside of provider
    return {
      isConnected: true,
      isInternetReachable: true,
      isOffline: false,
      isOnline: true,
      connectionType: Network.NetworkStateType.UNKNOWN,
      isChecking: false,
      checkConnection: async () => true,
    };
  }
  return context;
}
