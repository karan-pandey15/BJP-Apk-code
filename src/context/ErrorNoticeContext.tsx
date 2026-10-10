import React, { createContext, useCallback, useContext, useState } from 'react';
import { ErrorModal, type ErrorModalProps } from '@/components/ui/ErrorModal';

export type AppNoticePayload = {
  title?: string;
  message: string;
  tip?: string;
  fallbackNote?: string;
  confirmText?: string;
  secondaryText?: string;
  onConfirm?: () => void;
  onSecondary?: () => void;
};

type ErrorNoticeContextType = {
  showNotice: (payload: AppNoticePayload) => void;
  hideNotice: () => void;
};

const ErrorNoticeContext = createContext<ErrorNoticeContextType | undefined>(undefined);

// Global dispatcher ref so non-React utility functions can trigger the styled modal
let globalNoticeDispatcher: ((payload: AppNoticePayload) => void) | null = null;

export function showAppNotice(payload: AppNoticePayload) {
  if (globalNoticeDispatcher) {
    globalNoticeDispatcher(payload);
  } else {
    console.warn('showAppNotice called before ErrorNoticeProvider was mounted');
  }
}

export function ErrorNoticeProvider({ children }: { children: React.ReactNode }) {
  const [currentNotice, setCurrentNotice] = useState<AppNoticePayload | null>(null);

  const showNotice = useCallback((payload: AppNoticePayload) => {
    setCurrentNotice(payload);
  }, []);

  const hideNotice = useCallback(() => {
    setCurrentNotice(null);
  }, []);

  // Register the global dispatcher
  globalNoticeDispatcher = showNotice;

  const handleConfirm = () => {
    if (currentNotice?.onConfirm) {
      currentNotice.onConfirm();
    }
    hideNotice();
  };

  const handleSecondary = () => {
    if (currentNotice?.onSecondary) {
      currentNotice.onSecondary();
    }
    hideNotice();
  };

  return (
    <ErrorNoticeContext.Provider value={{ showNotice, hideNotice }}>
      {children}
      {currentNotice && (
        <ErrorModal
          visible={Boolean(currentNotice)}
          title={currentNotice.title}
          message={currentNotice.message}
          tip={currentNotice.tip}
          fallbackNote={currentNotice.fallbackNote}
          confirmText={currentNotice.confirmText || 'Got It'}
          secondaryText={currentNotice.secondaryText}
          onConfirm={handleConfirm}
          onSecondary={handleSecondary}
        />
      )}
    </ErrorNoticeContext.Provider>
  );
}

export function useErrorNotice(): ErrorNoticeContextType {
  const context = useContext(ErrorNoticeContext);
  if (!context) {
    return {
      showNotice: showAppNotice,
      hideNotice: () => {},
    };
  }
  return context;
}
