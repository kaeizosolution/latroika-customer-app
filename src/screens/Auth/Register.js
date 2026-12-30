import React, {useState} from 'react';
import {Image, ScrollView, StyleSheet, Text, View} from 'react-native';
import ScreenWrapper from '../../components/screenwrapper';
import Textbox from '../../components/Textbox';
import PrimaryButton from '../../components/PrimaryButton';
import {FLAG, LOGO} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';

const Register = () => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  return (
    <ScreenWrapper backgroundColor={'#FFFFFF'} barStyle={'light-content'} statusBarBackgroundColor={'#1E1A18'}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        bounces={false}
        showsVerticalScrollIndicator={false}>
        <View style={styles.top}>
          <View style={styles.logoRow}>
            <Image source={LOGO} style={styles.logo} />
            <Text style={styles.brandSmall}>La{`\n`}Troika{`\n`}Libanaise</Text>
          </View>

          <Text style={styles.brandBig}>LA TROÏKA{`\n`}LIBANAISE</Text>
          <Text style={styles.tagline}>Discover restaurants that deliver near you</Text>

          <View style={styles.flagsRow}>
            <Image source={FLAG} style={[styles.flag, {transform: [{rotate: '-18deg'}]}]} />
            <Image source={FLAG} style={[styles.flag, {transform: [{rotate: '18deg'}]}]} />
          </View>
        </View>

        <View style={styles.bottomCard}>
          <Text style={styles.title}>Sign up</Text>
          <Text style={styles.subtitle}>
            or <Text style={styles.link}>login to your account</Text>
          </Text>

          <View style={styles.form}>
            <Textbox
              value={name}
              onChangeText={setName}
              placeholder={'Enter your name'}
              containerStyle={styles.input}
            />
            <Textbox
              value={phone}
              onChangeText={setPhone}
              placeholder={'Enter your number'}
              keyboardType={'phone-pad'}
              containerStyle={styles.input}
            />
            <Textbox
              value={password}
              onChangeText={setPassword}
              placeholder={'Enter Password'}
              secureTextEntry
              containerStyle={styles.input}
            />

            <PrimaryButton title={'Continue'} onPress={() => {}} style={styles.btn} />

            <Text style={styles.termsText}>
              By creating an account, I accept the{`\n`}
              <Text style={styles.termsBold}>Terms & Conditions</Text>
              <Text style={styles.termsBold}> & </Text>
              <Text style={styles.termsBold}>Privacy Policy</Text>
            </Text>
          </View>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
};

export default Register;

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    flexGrow: 1,
  },
  top: {
    backgroundColor: '#1E1A18',
    paddingTop: hp(2),
    paddingHorizontal: wp(6),
    paddingBottom: hp(4),
    alignItems: 'center',
  },
  logoRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: hp(1),
    marginBottom: hp(2.2),
  },
  logo: {
    width: wp(13),
    height: wp(13),
    resizeMode: 'contain',
    marginRight: wp(2.5),
  },
  brandSmall: {
    color: '#E7E7E7',
    fontSize: fp(1.25),
    lineHeight: fp(1.5),
    fontWeight: '600',
    textAlign: 'left',
  },
  brandBig: {
    color: '#D6A14A',
    fontSize: fp(3.4),
    lineHeight: fp(3.9),
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.6,
    marginTop: hp(0.5),
  },
  tagline: {
    color: '#FFFFFF',
    opacity: 0.92,
    fontSize: fp(1.45),
    fontWeight: '500',
    textAlign: 'center',
    marginTop: hp(1.8),
  },
  flagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: hp(2.3),
  },
  flag: {
    width: wp(12),
    height: wp(8),
    resizeMode: 'contain',
    marginHorizontal: wp(2),
  },
  bottomCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp(7),
    paddingTop: hp(3.2),
    paddingBottom: hp(4),
  },
  title: {
    fontSize: fp(3.2),
    fontWeight: '900',
    color: '#111111',
  },
  subtitle: {
    marginTop: hp(0.4),
    fontSize: fp(1.55),
    fontWeight: '500',
    color: '#111111',
  },
  link: {
    color: '#F08B3A',
    fontWeight: '800',
  },
  form: {
    marginTop: hp(3),
  },
  input: {
    marginBottom: hp(1.6),
  },
  btn: {
    marginTop: hp(0.6),
  },
  termsText: {
    marginTop: hp(2.2),
    textAlign: 'center',
    color: '#333333',
    fontSize: fp(1.35),
    fontWeight: '500',
    lineHeight: fp(2.0),
  },
  termsBold: {
    fontWeight: '900',
    color: '#111111',
  },
});
