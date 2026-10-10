import {
  createElement,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type CSSProperties,
} from 'react';
import { StyleSheet, View } from 'react-native';

import {
  parseFabricBridgeMessage,
  type FabricWebViewHandle,
  type FabricWebViewProps,
} from './FabricBridge';
import { buildFabricEditorHtml } from './fabric-html';

export type { FabricBridgeState, FabricWebViewHandle } from './FabricBridge';

/**
 * Default / web Fabric host.
 * IMPORTANT: must NOT import react-native-webview (unsupported on Expo web).
 */
export const FabricWebView = forwardRef<FabricWebViewHandle, FabricWebViewProps>(
  function FabricWebViewIframe({ onReady, onState, onExported, onError, onLoaded }, ref) {
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const htmlRef = useRef(buildFabricEditorHtml());
    const handlersRef = useRef({ onReady, onState, onExported, onError, onLoaded });
    handlersRef.current = { onReady, onState, onExported, onError, onLoaded };

    const send = (payload: Record<string, unknown>) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      win.postMessage(JSON.stringify(payload), '*');
    };

    useImperativeHandle(ref, () => ({
      init: (opts) => send({ type: 'init', ...opts }),
      addImage: (url) => send({ type: 'addImage', url }),
      addText: (opts) => send({ type: 'addText', ...opts }),
      addShape: (opts) => send({ type: 'addShape', ...opts }),
      setZoom: (zoom) => send({ type: 'setZoom', zoom }),
      undo: () => send({ type: 'undo' }),
      redo: () => send({ type: 'redo' }),
      selectLayer: (id) => send({ type: 'selectLayer', id }),
      reorderLayers: (ids) => send({ type: 'reorderLayers', ids }),
      setVisible: (id, visible) => send({ type: 'setVisible', id, visible }),
      setLocked: (id, locked) => send({ type: 'setLocked', id, locked }),
      deleteLayer: (id) => send({ type: 'deleteLayer', id }),
      updateSelected: (props) => send({ type: 'updateSelected', props }),
      bring: (dir) => send({ type: 'bring', dir }),
      exportCanvas: () => send({ type: 'export' }),
    }));

    useEffect(() => {
      const onWindowMessage = (event: MessageEvent) => {
        const data = event.data;
        if (!data || typeof data !== 'object') return;
        if ((data as { source?: string }).source !== 'lotus-fabric') return;
        parseFabricBridgeMessage((data as { payload?: unknown }).payload, handlersRef.current);
      };
      window.addEventListener('message', onWindowMessage);
      return () => window.removeEventListener('message', onWindowMessage);
    }, []);

    return (
      <View style={styles.wrap}>
        {createElement('iframe', {
          ref: iframeRef,
          title: 'Lotus Fabric Editor',
          srcDoc: htmlRef.current,
          style: iframeStyle,
          sandbox: 'allow-scripts allow-same-origin allow-downloads',
          onLoad: () => {
            handlersRef.current.onReady?.();
          },
        })}
      </View>
    );
  },
);

const iframeStyle: CSSProperties = {
  width: '100%',
  height: '100%',
  border: '0',
  background: 'transparent',
  display: 'block',
};

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#E8E0D8', overflow: 'hidden' },
});
