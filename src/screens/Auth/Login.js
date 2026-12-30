import React, {useState} from 'react';
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ScreenWrapper from '../../components/screenwrapper';
import Textbox from '../../components/Textbox';
import PrimaryButton from '../../components/PrimaryButton';
import {FLAG, LOGO} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {registerForPushNotifications} from '../../helpers/PushNotifications';

const AUTH_API_URL = `${APIURL}/customer/login/signin_signup`;

const Login = ({navigation}) => {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
  };

  const postAuth = async body => {
    if (!AUTH_API_URL) {
      throw new Error('API URL not configured');
    }

    const formBody = new URLSearchParams();
    Object.keys(body || {}).forEach(k => {
      const v = body?.[k];
      if (v !== undefined && v !== null) {
        formBody.append(k, String(v));
      }
    });

    const res = await fetch(AUTH_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formBody.toString(),
    });

    const contentType = res.headers.get('content-type') || '';
    const rawText = await res.text();

    let data;
    if (contentType.toLowerCase().includes('application/json')) {
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch (e) {
        throw new Error('Invalid JSON response from server');
      }
    } else {
      throw new Error(
        'Server returned non-JSON response. Please verify API endpoint URL.',
      );
    }

    if (!res.ok) {
      throw new Error(data?.MSG || data?.message || `Request failed (${res.status})`);
    }

    return data;
  };

  const onContinue = async () => {
    const email_mobile = phone?.trim();
    if (!email_mobile) {
      showToast('Please enter your number');
      return;
    }

    if (showPassword && !password?.trim()) {
      showToast('Please enter password');
      return;
    }

    try {
      setLoading(true);

      const payload = showPassword
        ? {email_mobile, password: password}
        : {email_mobile};

      const data = await postAuth(payload);
      const status = String(data?.STATUS ?? data?.status);
      const apiMsg = data?.MSG ?? data?.message;

      if (status === '1') {
        showToast(apiMsg || 'Enter the password');
        setShowPassword(true);
        return;
      }

      if (status === '2') {
        showToast(apiMsg || 'Registration successful');
        try {
          await AsyncStorage.setItem('customer_session', JSON.stringify(data || {}));
        } catch (e) {}
        registerForPushNotifications();
        navigation?.replace?.('Language', {from: 'login'});
        return;
      }

      if (status === '3') {
        showToast(apiMsg || 'Login successful');
        try {
          await AsyncStorage.setItem('customer_session', JSON.stringify(data || {}));
        } catch (e) {}
        registerForPushNotifications();
        navigation?.replace?.('Home');
        return;
      }

      showToast(apiMsg || 'Something went wrong');
    } catch (e) {
      showToast(e?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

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
          <Text style={styles.signInTitle}>Sign In/Up</Text>

          <View style={styles.form}>
            <Textbox
              value={phone}
              onChangeText={setPhone}
              placeholder={'Enter Your Email/Mobile'}
              keyboardType={'default'}
              autoCapitalize={'none'}
              containerStyle={styles.input}
            />
            {showPassword ? (
              <Textbox
                value={password}
                onChangeText={setPassword}
                placeholder={'Enter Password'}
                secureTextEntry
                containerStyle={styles.input}
              />
            ) : null}

            <View style={styles.forgotRow}>
              <Pressable onPress={() => navigation?.navigate?.('Forgotpassword')}>
                <Text style={styles.forgot}>Forgot Password</Text>
              </Pressable>
            </View>

            <PrimaryButton
              title={loading ? 'Please wait...' : 'Continue'}
              onPress={onContinue}
              disabled={loading}
              style={styles.btn}
            />
          </View>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
};

export default Login;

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
  signInTitle: {
    fontSize: fp(3.2),
    fontWeight: '900',
    color: '#111111',
  },
  form: {
    marginTop: hp(3),
  },
  input: {
    marginBottom: hp(1.6),
  },
  forgotRow: {
    width: '100%',
    alignItems: 'flex-end',
    marginTop: hp(0.4),
    marginBottom: hp(2.4),
  },
  forgot: {
    color: '#111111',
    fontSize: fp(1.7),
    fontWeight: '500',
  },
  btn: {
    marginTop: hp(0.5),
  },
});
