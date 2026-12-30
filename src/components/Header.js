import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import '../i18n';
import {fp, hp, wp} from '../helpers/Dimensions';

const Header = ({title, titleKey, onBack}) => {
  const {t} = useTranslation();
  const displayTitle = titleKey ? t(String(titleKey)) : title;
  return (
    <View style={styles.root}>
      <Pressable onPress={onBack} hitSlop={10} style={styles.backWrap}>
        <Text style={styles.back}>{'←'}</Text>
      </Pressable>
      <Text style={styles.title}>{displayTitle}</Text>
      <View style={styles.rightSpacer} />
    </View>
  );
};

export default Header;

const styles = StyleSheet.create({
  root: {
    height: hp(6.2),
    backgroundColor: '#1E1A18',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp(4),
  },
  backWrap: {
    width: wp(10),
    height: '100%',
    justifyContent: 'center',
  },
  back: {
    color: '#FFFFFF',
    fontSize: fp(2.2),
    fontWeight: '700',
  },
  title: {
    flex: 1,
    color: '#DDA853',
    fontSize: fp(1.85),
    fontWeight: '700',
  },
  rightSpacer: {
    width: wp(10),
  },
});
