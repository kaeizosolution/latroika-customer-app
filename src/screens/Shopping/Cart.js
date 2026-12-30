import React from 'react';
import {Image, ScrollView, StyleSheet, Text, View} from 'react-native';
import ScreenWrapper from '../../components/screenwrapper';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import Cart from '../../components/Cart';
import {useTranslation} from 'react-i18next';
import {
  ACCOUNT_SELECTED_ICON,
  ADDRESS_BLACK_ICON,
  CONFIRM_BLACK_ICON,
  PAYMENT_BLACK_ICON,
} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';

const CartScreen = ({navigation}) => {
  const {t} = useTranslation();

  return (
    <ScreenWrapper backgroundColor={'#FFFFFF'} barStyle={'dark-content'}>
      <View style={styles.root}>
        <Header title={t('shopping.checkout')} onBack={() => navigation?.goBack?.()} />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.stepperWrap}>
            <View style={styles.stepItem}>
              <View style={[styles.stepCircle, styles.stepCircleActive]}>
                <Image source={ACCOUNT_SELECTED_ICON} style={[styles.stepIcon, styles.stepIconActive]} />
                <Text style={[styles.stepInCircleLabel, styles.stepInCircleLabelActive]}>{t('shopping.step_account')}</Text>
              </View>
            </View>

            <View style={styles.stepLine} />

            <View style={styles.stepItem}>
              <View style={styles.stepCircle}>
                <Image source={ADDRESS_BLACK_ICON} style={styles.stepIcon} />
                <Text style={styles.stepInCircleLabel}>{t('shopping.step_address')}</Text>
              </View>
            </View>

            <View style={styles.stepLine} />

            <View style={styles.stepItem}>
              <View style={styles.stepCircle}>
                <Image source={PAYMENT_BLACK_ICON} style={styles.stepIcon} />
                <Text style={styles.stepInCircleLabel}>{t('shopping.step_payment')}</Text>
              </View>
            </View>

            <View style={styles.stepLine} />

            <View style={styles.stepItem}>
              <View style={styles.stepCircle}>
                <Image source={CONFIRM_BLACK_ICON} style={styles.stepIcon} />
                <Text style={styles.stepInCircleLabel}>{t('shopping.step_confirm')}</Text>
              </View>
            </View>
          </View>

          <Cart navigation={navigation} showProceedButton />

          <View style={{height: hp(2)}} />
        </ScrollView>

        <Footer activeTab={'Cart'} />
      </View>
    </ScreenWrapper>
  );
};

export default CartScreen;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    paddingBottom: hp(3),
  },
  stepperWrap: {
    paddingHorizontal: wp(5),
    paddingTop: hp(1.6),
    paddingBottom: hp(1.4),
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
  },
  stepItem: {
    alignItems: 'center',
    width: wp(18),
  },
  stepCircle: {
    width: wp(18),
    height: wp(18),
    borderRadius: wp(9),
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#DDDDDD',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  stepCircleActive: {
    borderColor: '#F08B3A',
  },
  stepIcon: {
    width: wp(5.2),
    height: wp(5.2),
    resizeMode: 'contain',
    tintColor: '#B0B0B0',
  },
  stepIconActive: {
    tintColor: '#F08B3A',
  },
  stepInCircleLabel: {
    marginTop: hp(0.55),
    fontSize: fp(1.0),
    fontWeight: '800',
    color: '#B0B0B0',
  },
  stepInCircleLabelActive: {
    color: '#F08B3A',
  },
  stepLine: {
    flex: 1,
    height: 1,
    borderTopWidth: 1,
    borderColor: '#EFEFEF',
    marginTop: wp(9),
  },
});
