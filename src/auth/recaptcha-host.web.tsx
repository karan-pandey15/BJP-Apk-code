import { RecaptchaVerifier, type ApplicationVerifier } from '@firebase/auth';
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
// @ts-ignore
import { createPortal } from 'react-dom';

import { getFirebaseAuth, isFirebaseConfigured } from '@/auth/firebase';

const CONTAINER_ID = 'bjp-firebase-recaptcha';

const RecaptchaContext = createContext<(() => Promise<ApplicationVerifier>) | null>(null);

export function useRecaptchaVerifier() {
  const getVerifier = useContext(RecaptchaContext);
  if (!getVerifier) {
    throw new Error('reCAPTCHA is not ready.');
  }
  return getVerifier;
}

export function RecaptchaProvider({ children }: { children: ReactNode }) {
  const verifierRef = useRef<RecaptchaVerifier | null>(null);
  const pendingRef = useRef<Promise<RecaptchaVerifier> | null>(null);

  const createVerifier = useCallback(async () => {
    if (!isFirebaseConfigured()) {
      throw new Error('Firebase is not configured.');
    }
    const auth = getFirebaseAuth();
    const verifier = new RecaptchaVerifier(auth, CONTAINER_ID, { size: 'invisible' });
    await verifier.render();
    verifierRef.current = verifier;
    return verifier;
  }, []);

  const getVerifier = useCallback(async () => {
    if (verifierRef.current) return verifierRef.current;
    if (pendingRef.current) return pendingRef.current;
    const pending = createVerifier().finally(() => {
      pendingRef.current = null;
    });
    pendingRef.current = pending;
    return pending;
  }, [createVerifier]);

  useEffect(() => {
    return () => {
      verifierRef.current = null;
      pendingRef.current = null;
    };
  }, []);

  const portal =
    typeof document !== 'undefined'
      ? createPortal(
          createElement('div', {
            id: CONTAINER_ID,
            style: {
              position: 'fixed',
              left: 8,
              bottom: 8,
              zIndex: 2147483000,
            },
          }),
          document.body,
        )
      : null;

  return (
    <RecaptchaContext.Provider value={getVerifier}>
      {portal}
      {children}
    </RecaptchaContext.Provider>
  );
}

export function RecaptchaHost(_props: { onReady: (getVerifier: () => Promise<ApplicationVerifier>) => void }) {
  return null;
}
