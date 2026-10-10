import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  visible: boolean;
  saving?: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
};

export function SavePostModal({ visible, saving = false, onSave, onDiscard, onCancel }: Props) {
  return (
    <Modal animationType="fade" onRequestClose={onCancel} transparent visible={visible}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconRing}>
            <View style={styles.iconInner}>
              <Text style={styles.iconGlyph}>💾</Text>
            </View>
          </View>

          <Text style={styles.title}>Save the Post?</Text>
          <Text style={styles.message}>
            You have unsaved changes. Save this post before leaving, or discard your edits.
          </Text>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={onDiscard}
              style={({ pressed }) => [styles.discardBtn, pressed && styles.pressed]}>
              <Text style={styles.discardIcon}>🗑</Text>
              <Text style={styles.discardText}>Discard</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={onSave}
              style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed, saving && styles.disabled]}>
              <Text style={styles.saveIcon}>✓</Text>
              <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save'}</Text>
            </Pressable>
          </View>

          <Pressable hitSlop={10} onPress={onCancel} style={styles.cancelLink}>
            <Text style={styles.cancelText}>Keep editing</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(1, 17, 30, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  card: {
    width: '100%',
    maxWidth: 335,
    borderRadius: 18,
    backgroundColor: '#FCFBFA',
    paddingHorizontal: 22,
    paddingTop: 26,
    paddingBottom: 18,
    alignItems: 'center',
    shadowColor: '#01111E',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  iconRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFF4EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFE0C2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlyph: {
    fontSize: 24,
  },
  title: {
    marginTop: 14,
    fontFamily: 'Poppins_700Bold',
    fontSize: 20,
    lineHeight: 28,
    color: '#01111E',
    textAlign: 'center',
  },
  message: {
    marginTop: 8,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 20,
    color: '#6B7280',
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    marginTop: 22,
    flexDirection: 'row',
    gap: 12,
  },
  discardBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#FFD0D0',
    backgroundColor: '#FFF5F5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  discardIcon: {
    fontSize: 14,
  },
  discardText: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
    color: '#FF383C',
  },
  saveBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#F58220',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#F58220',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 4,
  },
  saveIcon: {
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
  },
  saveText: {
    color: '#FFFFFF',
    fontFamily: 'Poppins_700Bold',
    fontSize: 14,
  },
  cancelLink: {
    marginTop: 14,
    paddingVertical: 4,
  },
  cancelText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    color: '#6B7280',
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.7,
  },
});
