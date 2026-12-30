import React from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import '../i18n';
import {fp, hp, wp} from '../helpers/Dimensions';
import {
  CART_BLACK_ICON,
  CART_SELECTED_ICON,
  HOME_BLACK_ICON,
  HOME_SELECTED_ICON,
  USER_BLACK_ICON,
  USER_SELECTED_ICON,
} from '../assets/Icon';

const Footer = ({activeTab = 'Profile', onPressHome, onPressCart, onPressProfile}) => {
  const navigation = useNavigation();
  const {t} = useTranslation();
  const isActive = label => label === activeTab;

  const handleHome = () => {
    if (onPressHome) {
      onPressHome();
      return;
    }
    navigation?.navigate?.('Home');
  };

  const handleCart = () => {
    if (onPressCart) {
      onPressCart();
      return;
    }
    navigation?.navigate?.('Cart');
  };

  const handleProfile = () => {
    if (onPressProfile) {
      onPressProfile();
      return;
    }
    navigation?.navigate?.('Profile');
  };

  return (
    <View style={styles.root}>
      <Pressable onPress={handleHome} style={styles.item}>
        <Image
          source={isActive('Home') ? HOME_SELECTED_ICON : HOME_BLACK_ICON}
          style={styles.icon}
        />
        <Text style={[styles.label, isActive('Home') && styles.active]}>{t('footer.home')}</Text>
      </Pressable>

      <Pressable onPress={handleCart} style={styles.item}>
        <Image
          source={isActive('Cart') ? CART_SELECTED_ICON : CART_BLACK_ICON}
          style={styles.icon}
        />
        <Text style={[styles.label, isActive('Cart') && styles.active]}>{t('footer.cart')}</Text>
      </Pressable>

      <Pressable onPress={handleProfile} style={styles.item}>
        <Image
          source={isActive('Profile') ? USER_SELECTED_ICON : USER_BLACK_ICON}
          style={styles.icon}
        />
        <Text style={[styles.label, isActive('Profile') && styles.active]}>{t('footer.profile')}</Text>
      </Pressable>
    </View>
  );
};

export default Footer;

const styles = StyleSheet.create({
  root: {
    height: hp(8.5),
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E9E9E9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: hp(0.6),
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    width: wp(22),
  },
  icon: {
    width: wp(6),
    height: wp(6),
    resizeMode: 'contain',
  },
  label: {
    marginTop: hp(0.2),
    fontSize: fp(1.2),
    fontWeight: '500',
    color: '#222222',
  },
  active: {
    color: '#F08B3A',
  },
});
