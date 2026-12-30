import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ScreenWrapper from '../../components/screenwrapper';
import PrimaryButton from '../../components/PrimaryButton';
import {FLAG, LOGO} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';
import { useTranslation } from 'react-i18next';
import '../../i18n'; // Import the i18n configuration

const LANG_STORAGE_KEY = 'app_language';

const Language = ({navigation, route}) => {
  const [selected, setSelected] = useState('en');

  const { t, i18n } = useTranslation();

  const isEnglish = useMemo(() => (selected || '').startsWith('en'), [selected]);

  useEffect(() => {
    const current = String(i18n?.language || 'en');
    const normalized = current.startsWith('fr') ? 'fr' : 'en';
    setSelected(normalized);
  }, [i18n]);

  const onSelectLanguage = useCallback(
    async lang => {
      const next = String(lang || '').startsWith('fr') ? 'fr' : 'en';
      setSelected(next);
      try {
        try {
          await AsyncStorage.setItem(LANG_STORAGE_KEY, next);
        } catch (e) {}
        await i18n.changeLanguage(next);
      } catch (e) {
        const fallback = 'en';
        setSelected(fallback);
        try {
          try {
            await AsyncStorage.setItem(LANG_STORAGE_KEY, fallback);
          } catch (err) {}
          await i18n.changeLanguage(fallback);
        } catch (err) {}
      }
    },
    [i18n],
  );

  const onContinue = () => {
    const from = String(route?.params?.from || '').toLowerCase();

    if (from === 'profile') {
      if (navigation?.canGoBack?.() && navigation?.goBack) {
        navigation.goBack();
      } else {
        navigation?.replace?.('Profile');
      }
      return;
    }

    navigation?.replace?.('Setuppassword');
  };

  return (
    <ScreenWrapper backgroundColor={'#FFFFFF'} barStyle={'light-content'} topColor={'#1E1A18'} bottomColor={'#FFFFFF'}>
      <View style={styles.root}>
        <View style={styles.hero}>
          <View style={styles.brandRow}>
            <Image source={LOGO} style={styles.brandLogo} />
            <Text style={styles.brandSmall}>La{`\n`}Troika{`\n`}Libanaise</Text>
          </View>

          <Text style={styles.brandBig}>LA TROÏKA{`\n`}LIBANAISE</Text>
          <Text style={styles.tagline}>{t('language.tagline')}</Text>

          <View style={styles.flagsRow}>
            <Image source={FLAG} style={[styles.flag, {transform: [{rotate: '-18deg'}]}]} />
            <Image source={FLAG} style={[styles.flag, {transform: [{rotate: '18deg'}]}]} />
          </View>
        </View>

        <View style={styles.panel}>
          <Text style={styles.title}>{t('language.choose_language')}</Text>

          <View style={styles.segment}>
            <Pressable
              style={[styles.segBtn, isEnglish ? styles.segBtnActive : null]}
              onPress={async () => {
                await onSelectLanguage('en');
              }}
            >
              <Text style={[styles.segText, isEnglish ? styles.segTextActive : null]}>{t('language.english')}</Text>
            </Pressable>

            <Pressable
              style={[styles.segBtn, !isEnglish ? styles.segBtnActiveRight : null]}
              onPress={async () => {
                await onSelectLanguage('fr');
              }}
            >
              <Text style={[styles.segText, !isEnglish ? styles.segTextActive : null]}>{t('language.french')}</Text>
            </Pressable>
          </View>

          <PrimaryButton title={t('continue')} onPress={onContinue} style={styles.continueBtn} />
        </View>
      </View>
    </ScreenWrapper>
  );
};

export default Language;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  hero: {
    backgroundColor: '#1E1A18',
    alignItems: 'center',
    paddingTop: hp(4),
    paddingHorizontal: wp(6),
    paddingBottom: hp(4.2),
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp(3.2),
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
    width: wp(85),
    color: '#D6A14A',
    fontSize: fp(4.2),
    lineHeight: fp(4.7),
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.6,
    marginBottom: hp(2.4),
  },
  tagline: {
    width: wp(80),
    color: '#FFFFFF',
    opacity: 0.92,
    fontSize: fp(1.35),
    fontWeight: '700',
    textAlign: 'center',
  },
  flagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: hp(2.2),
  },
  flag: {
    width: wp(12),
    height: wp(8),
    resizeMode: 'contain',
    marginHorizontal: wp(2.4),
  },
  panel: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp(7),
    paddingTop: hp(4),
    alignItems: 'center',
  },
  title: {
    fontSize: fp(2.2),
    fontWeight: '900',
    color: '#111111',
    marginBottom: hp(3),
  },
  segment: {
    width: '100%',
    height: hp(5.2),
    borderRadius: wp(9),
    borderWidth: 1,
    borderColor: '#AFAFAF',
    overflow: 'hidden',
    flexDirection: 'row',
    marginBottom: hp(2.2),
  },
  segBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  segBtnActive: {
    backgroundColor: '#F2A33A',
    borderRightWidth: 1,
    borderRightColor: '#AFAFAF',
  },
  segBtnActiveRight: {
    backgroundColor: '#F2A33A',
    borderLeftWidth: 1,
    borderLeftColor: '#AFAFAF',
  },
  segText: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#8E8E8E',
  },
  segTextActive: {
    color: '#FFFFFF',
  },
  continueBtn: {
    height: hp(5.8),
    borderRadius: wp(10),
    width: '100%',
    backgroundColor: '#F08B3A',
  },
});
