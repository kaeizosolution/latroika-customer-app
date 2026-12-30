import React from 'react';
import { View, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const ScreenWrapper = ({ 
  children, 
  topColor = "#282421", // Default Header Purple
  bottomColor = "#F5F5F5", // Default Input Bar Gray
  barStyle = "light-content",
  backgroundColor = '#FFFFFF',
}) => {
  return (
    <View style={[styles.container, {backgroundColor}]}> 
      <StatusBar barStyle={barStyle} backgroundColor={topColor} />
      <SafeAreaView style={{flex: 0, backgroundColor: topColor}} edges={['top']} />
      <SafeAreaView style={styles.content} edges={['left', 'right']}>
        {children}
      </SafeAreaView>
      <SafeAreaView style={{flex: 0, backgroundColor: bottomColor}} edges={['bottom']} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {flex: 1}, // Chat background color
});

export default ScreenWrapper;