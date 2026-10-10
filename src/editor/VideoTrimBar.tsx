import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatTimecode } from '@/utils/timecode';

type Props = {
  duration: number;
  trimStart: number;
  trimEnd: number;
  currentTime: number;
  playing: boolean;
  onChangeStart: (value: number) => void;
  onChangeEnd: (value: number) => void;
  onTogglePlay: () => void;
  onSeekStart: () => void;
};

const MIN_CLIP = 0.5;

/**
 * Clip / trim controls — set in & out points for the video segment to keep.
 */
export function VideoTrimBar({
  duration,
  trimStart,
  trimEnd,
  currentTime,
  playing,
  onChangeStart,
  onChangeEnd,
  onTogglePlay,
  onSeekStart,
}: Props) {
  const safeDuration = Math.max(duration, MIN_CLIP);
  const startPct = (trimStart / safeDuration) * 100;
  const endPct = (trimEnd / safeDuration) * 100;
  const playPct = (Math.min(Math.max(currentTime, trimStart), trimEnd) / safeDuration) * 100;

  const clipLabel = useMemo(
    () => `${formatTimecode(trimEnd - trimStart)} clip`,
    [trimEnd, trimStart],
  );

  const nudgeStart = (delta: number) => {
    const next = Math.min(Math.max(0, trimStart + delta), trimEnd - MIN_CLIP);
    onChangeStart(next);
    onSeekStart();
  };

  const nudgeEnd = (delta: number) => {
    const next = Math.max(Math.min(safeDuration, trimEnd + delta), trimStart + MIN_CLIP);
    onChangeEnd(next);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Pressable onPress={onTogglePlay} style={styles.playBtn}>
          <Text style={styles.playText}>{playing ? '❚❚' : '▶'}</Text>
        </Pressable>
        <Text style={styles.time}>
          {formatTimecode(currentTime)} / {formatTimecode(safeDuration)}
        </Text>
        <Text style={styles.clipBadge}>{clipLabel}</Text>
      </View>

      <View style={styles.track}>
        <View style={[styles.selected, { left: `${startPct}%`, width: `${Math.max(endPct - startPct, 1)}%` }]} />
        <View style={[styles.playhead, { left: `${playPct}%` }]} />
        <View style={[styles.handle, styles.handleStart, { left: `${startPct}%` }]} />
        <View style={[styles.handle, styles.handleEnd, { left: `${endPct}%` }]} />
      </View>

      <View style={styles.controls}>
        <View style={styles.controlCol}>
          <Text style={styles.controlLabel}>Start {formatTimecode(trimStart)}</Text>
          <View style={styles.nudgeRow}>
            <Pressable onPress={() => nudgeStart(-0.5)} style={styles.nudge}>
              <Text style={styles.nudgeText}>−</Text>
            </Pressable>
            <Pressable onPress={() => nudgeStart(0.5)} style={styles.nudge}>
              <Text style={styles.nudgeText}>+</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.controlCol}>
          <Text style={styles.controlLabel}>End {formatTimecode(trimEnd)}</Text>
          <View style={styles.nudgeRow}>
            <Pressable onPress={() => nudgeEnd(-0.5)} style={styles.nudge}>
              <Text style={styles.nudgeText}>−</Text>
            </Pressable>
            <Pressable onPress={() => nudgeEnd(0.5)} style={styles.nudge}>
              <Text style={styles.nudgeText}>+</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    paddingHorizontal: 4,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  playBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FF6F00',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playText: { color: '#FFF', fontSize: 12, fontFamily: 'Inter_700Bold' },
  time: { flex: 1, color: '#01111E', fontFamily: 'Inter_700Bold', fontSize: 11 },
  clipBadge: {
    color: '#FF6F00',
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
    backgroundColor: '#FFF4EB',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  track: {
    height: 18,
    borderRadius: 9,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
    position: 'relative',
  },
  selected: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,111,0,0.35)',
  },
  playhead: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    marginLeft: -1,
    backgroundColor: '#01111E',
  },
  handle: {
    position: 'absolute',
    top: 1,
    width: 8,
    height: 16,
    borderRadius: 3,
    backgroundColor: '#FF6F00',
    marginLeft: -4,
  },
  handleStart: {},
  handleEnd: {},
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  controlCol: { flex: 1 },
  controlLabel: {
    fontFamily: 'Inter_700Bold',
    fontSize: 10,
    color: '#374151',
    marginBottom: 4,
  },
  nudgeRow: { flexDirection: 'row', gap: 8 },
  nudge: {
    width: 36,
    height: 28,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#DED8E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
  },
  nudgeText: { fontFamily: 'Inter_700Bold', fontSize: 16, color: '#01111E' },
});
