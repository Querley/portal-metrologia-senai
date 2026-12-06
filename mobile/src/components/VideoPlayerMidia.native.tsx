import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ResizeMode, Video } from 'expo-av';
import { resolverUrlMidia } from '../utils/midiaUrl';

export function VideoAutoPlayMudo({
  src,
  poster,
  rotulo,
}: {
  src: string;
  poster?: string;
  rotulo: string;
}) {
  const srcResolvido = resolverUrlMidia(src) ?? src;
  const posterResolvido = resolverUrlMidia(poster);

  return (
    <View style={styles.container} accessibilityLabel={rotulo}>
      <Video
        source={{ uri: srcResolvido }}
        posterSource={posterResolvido ? { uri: posterResolvido } : undefined}
        usePoster={Boolean(posterResolvido)}
        style={styles.video}
        resizeMode={ResizeMode.CONTAIN}
        shouldPlay={false}
        isLooping
        isMuted
        useNativeControls
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    backgroundColor: '#061f30',
  },
  video: {
    width: '100%',
    height: '100%',
  },
});
