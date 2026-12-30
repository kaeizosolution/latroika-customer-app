import React from 'react';
import {Pressable, StyleSheet, Text} from 'react-native';
import {useTranslation} from 'react-i18next';
import '../i18n';
import {fp, hp, wp} from '../helpers/Dimensions';

const PrimaryButton = ({title, titleKey, onPress, disabled, style, textStyle}) => {
  const {t} = useTranslation();
  const resolvedTitle = titleKey ? t(String(titleKey)) : title;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({pressed}) => [
        styles.button,
        disabled ? styles.disabled : null,
        pressed && !disabled ? styles.pressed : null,
        style,
      ]}>
      <Text style={[styles.title, textStyle]}>{resolvedTitle}</Text>
    </Pressable>
  );
};

export default PrimaryButton;

const styles = StyleSheet.create({
  button: {
    width: '100%',
    height: hp(5.9),
    borderRadius: wp(10),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F08B3A',
  },
  pressed: {
    opacity: 0.9,
  },
  disabled: {
    opacity: 0.6,
  },
  title: {
    color: '#FFFFFF',
    fontSize: fp(1.8),
    fontWeight: '700',
  },
});
