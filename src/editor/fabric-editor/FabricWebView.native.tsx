import { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import {
  parseFabricBridgeMessage,
  type FabricWebViewHandle,
  type FabricWebViewProps,
} from './FabricBridge';
import { buildFabricEditorHtml } from './fabric-html';

export type { FabricBridgeState, FabricWebViewHandle } from './FabricBridge';

/** Native iOS/Android Fabric host via react-native-webview. */
export const FabricWebView = forwardRef<FabricWebViewHandle, FabricWebViewProps>(
  function FabricWebViewNative({ onReady, onState, onExported, onError, onLoaded }, ref) {
    const webRef = useRef<WebView>(null);
    const htmlRef = useRef(buildFabricEditorHtml());

    const send = (payload: Record<string, unknown>) => {
      const raw = JSON.stringify(payload);
      webRef.current?.postMessage(raw);
      webRef.current?.injectJavaScript(
        `window.dispatchEvent(new MessageEvent('message',{data:${JSON.stringify(raw)}}));true;`,
      );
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

    const onMessage = (event: WebViewMessageEvent) => {
      parseFabricBridgeMessage(event.nativeEvent.data, {
        onReady,
        onLoaded,
        onState,
        onExported,
        onError,
      });
    };

    return (
      <View style={styles.wrap}>
        <WebView
          ref={webRef}
          originWhitelist={['*']}
          source={{ html: htmlRef.current }}
          onMessage={onMessage}
          javaScriptEnabled
          domStorageEnabled
          allowFileAccess
          allowUniversalAccessFromFileURLs
          mixedContentMode="always"
          setSupportMultipleWindows={false}
          style={styles.web}
        />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#E8E0D8', overflow: 'hidden' },
  web: { flex: 1, backgroundColor: 'transparent' },
});
