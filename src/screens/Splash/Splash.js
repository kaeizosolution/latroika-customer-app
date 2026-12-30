import React, {useEffect} from 'react';
import {Image, Pressable, StatusBar, StyleSheet, Text, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {FLAG, LOGO} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';

const Splash = ({navigation}) => {
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem('customer_session');
        if (!active) {
          return;
        }
        if (raw && String(raw).trim()) {
          navigation?.replace?.('Home');
        }
      } catch (e) {}
    })();

    return () => {
      active = false;
    };
  }, [navigation]);

  const onNext = () => {
    if (navigation?.replace) {
      navigation.replace('Login');
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar backgroundColor={styles.root.backgroundColor} barStyle="light-content" />

      <View style={styles.center}>
        <View style={styles.brandRow}>
          <Image source={LOGO} style={styles.brandLogo} />
          <Text style={styles.brandSmall}>La{`\n`}Troika{`\n`}Libanaise</Text>
        </View>

        <Text style={styles.brandBig}>LA TROÏKA{`\n`}LIBANAISE</Text>

        <Text style={styles.discover}>
          Discover{`\n`}restaurants{`\n`}that deliver near{`\n`}you
        </Text>

        <View style={styles.flagsRow}>
          <Image source={FLAG} style={[styles.flag, {transform: [{rotate: '-18deg'}]}]} />
          <Image source={FLAG} style={[styles.flag, {transform: [{rotate: '18deg'}]}]} />
        </View>

        <Pressable style={styles.nextBtn} onPress={onNext}>
          <Text style={styles.nextIcon}>{'→'}</Text>
        </Pressable>
      </View>
    </View>
  );
};

export default Splash;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#1E1A18',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp(8),
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp(4),
  },
  brandLogo: {
    width: wp(16),
    height: wp(16),
    resizeMode: 'contain',
    marginRight: wp(3),
  },
  brandSmall: {
    color: '#E7E7E7',
    fontSize: fp(1.4),
    lineHeight: fp(1.7),
    fontWeight: '600',
    textAlign: 'left',
  },
  brandBig: {
    color: '#D6A14A',
    width: wp(80),
    fontSize: fp(4.4),
    lineHeight: fp(4.9),
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.6,
    marginBottom: hp(4.5),
  },
  discover: {
    color: '#FFFFFF',
    fontSize: fp(2.5),
    lineHeight: fp(3.0),
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: hp(5),
  },
  flagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp(4),
  },
  flag: {
    width: wp(11),
    height: wp(7.2),
    resizeMode: 'contain',
    marginHorizontal: wp(2),
  },
  nextBtn: {
    width: wp(18),
    height: hp(6.2),
    borderRadius: wp(4),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextIcon: {
    color: '#FFFFFF',
    fontSize: fp(2.4),
    fontWeight: '900',
  },
});