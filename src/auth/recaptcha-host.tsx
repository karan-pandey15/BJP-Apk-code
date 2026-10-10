import type { ApplicationVerifier } from '@firebase/auth';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { getFirebaseConfig } from '@/auth/firebase';

type Pending = {
  resolve: (token: string) => void;
  reject: (error: Error) => void;
};

function recaptchaHtml() {
  const config = getFirebaseConfig();
  return `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1" />
    <script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"></script>
    <script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js"></script>
    <style>
      html, body { margin: 0; padding: 0; background: #fcfbfa; }
      #recaptcha-container { display: flex; justify-content: center; padding: 16px; }
    </style>
  </head>
  <body>
    <div id="recaptcha-container"></div>
    <script>
      function post(payload) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
      try {
        firebase.initializeApp(${JSON.stringify(config)});
        var verifier = new firebase.auth.RecaptchaVerifier('recaptcha-container', {
          size: 'normal',
          callback: function (token) { post({ type: 'token', token: token }); },
          'expired-callback': function () { post({ type: 'error', message: 'Verification expired. Try again.' }); }
        });
        verifier.render();
      } catch (error) {
        post({ type: 'error', message: String(error && error.message ? error.message : error) });
      }
    </script>
  </body>
</html>`;
}

export function RecaptchaHost({
  onReady,
}: {
  onReady: (getVerifier: () => Promise<ApplicationVerifier>) => void;
}) {
  const pendingRef = useRef<Pending | null>(null);
  const [visible, setVisible] = useState(false);
  const config = getFirebaseConfig();

  const close = useCallback((error?: Error) => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    setVisible(false);
    if (error) pending?.reject(error);
  }, []);

  const getVerifier = useCallback(async () => {
    const verifier: ApplicationVerifier = {
      type: 'recaptcha',
      verify: () =>
        new Promise<string>((resolve, reject) => {
          pendingRef.current = { resolve, reject };
          setVisible(true);
        }),
    };
    return verifier;
  }, []);

  useEffect(() => {
    onReady(getVerifier);
  }, [getVerifier, onReady]);

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as { type: string; token?: string; message?: string };
      if (payload.type === 'token' && payload.token) {
        pendingRef.current?.resolve(payload.token);
        pendingRef.current = null;
        setVisible(false);
        return;
      }
      close(new Error(payload.message || 'reCAPTCHA failed'));
    } catch {
      close(new Error('reCAPTCHA failed'));
    }
  };

  const html = useMemo(() => recaptchaHtml(), []);

  return (
    <Modal animationType="fade" onRequestClose={() => close(new Error('Verification cancelled'))} transparent visible={visible}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Verify you are human</Text>
          <Text style={styles.subtitle}>Complete the check to receive your OTP.</Text>
          <View style={styles.webWrap}>
            {config ? (
              <WebView
                javaScriptEnabled
                onMessage={onMessage}
                originWhitelist={['*']}
                source={{
                  html,
                  baseUrl: `https://${config.authDomain}`,
                }}
                startInLoadingState
                renderLoading={() => (
                  <View style={styles.loading}>
                    <ActivityIndicator color="#F58220" />
                  </View>
                )}
              />
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 16,
    backgroundColor: '#FCFBFA',
    padding: 16,
    minHeight: 280,
  },
  title: { fontFamily: 'Poppins_700Bold', fontSize: 18, color: '#01111E' },
  subtitle: { marginTop: 6, fontFamily: 'Inter_400Regular', fontSize: 13, color: '#4B5563' },
  webWrap: { height: 180, marginTop: 12, overflow: 'hidden' },
  loading: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const RecaptchaContext = createContext<(() => Promise<ApplicationVerifier>) | null>(null);

export function useRecaptchaVerifier() {
  const getVerifier = useContext(RecaptchaContext);
  if (!getVerifier) {
    throw new Error('reCAPTCHA is not ready.');
  }
  return getVerifier;
}

export function RecaptchaProvider({ children }: { children: ReactNode }) {
  const getVerifierRef = useRef<(() => Promise<ApplicationVerifier>) | null>(null);

  const getVerifier = useCallback(async () => {
    if (!getVerifierRef.current) {
      throw new Error('Security check is still loading. Try again.');
    }
    return getVerifierRef.current();
  }, []);

  return (
    <RecaptchaContext.Provider value={getVerifier}>
      {children}
      <RecaptchaHost
        onReady={(next) => {
          getVerifierRef.current = next;
        }}
      />
    </RecaptchaContext.Provider>
  );
}
