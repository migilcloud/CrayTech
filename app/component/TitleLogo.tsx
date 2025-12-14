import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';

export default function LogoTitle() {
  return (
    <View style={styles.container}>
      <Image
        source={require('@/assets/images/CrayTech.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.text}>Dashboard</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 50,
    height: 50,
    marginRight: 8,
  },
  text: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4B4C4C',
  },
});
