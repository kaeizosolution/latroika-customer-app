import React, {useState} from 'react';
import {
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import ScreenWrapper from '../../components/screenwrapper';
import {FLAG, LOGO} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';

const FORGOT_PASSWORD_API_URL = `${APIURL}/customer/forgot-password/send-link`;

const Forgotpassword = ({navigation}) => {
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
  };

  const postSendLink = async email => {
    if (!FORGOT_PASSWORD_API_URL) {
      throw new Error('API URL not configured');
    }

    const formData = new FormData();
    formData.append('email', String(email));

    const res = await fetch(FORGOT_PASSWORD_API_URL, {
      method: 'POST',
      body: formData,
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
      throw new Error('Server returned non-JSON response. Please verify API endpoint URL.');
    }

    if (!res.ok) {
      throw new Error(data?.MSG || data?.message || `Request failed (${res.status})`);
    }

    return data;
  };

  const onSubmit = async () => {
    const v = String(value || '').trim();
    if (!v) {
      showToast('Email Address is required');
      return;
    }

    try {
      setLoading(true);
      const data = await postSendLink(v);
      const statusStr = String(data?.STATUS ?? data?.status);

      if (statusStr === '1') {
        showToast('Password sent to your email address');
        navigation?.replace?.('Login');
        return;
      }

      showToast('Email Address not found');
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
          <Text style={styles.title}>Forgot Password</Text>

          <View style={styles.form}>
            <View style={styles.inputWrap}>
              <TextInput
                value={value}
                onChangeText={setValue}
                placeholder={'Enter your Email'}
                placeholderTextColor={'#9A9A9A'}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />
            </View>

            <Pressable style={styles.submitBtn} onPress={onSubmit} disabled={loading}>
              <Text style={styles.submitText}>{loading ? 'Please wait...' : 'Submit'}</Text>
            </Pressable>

            <View style={styles.backRow}>
              <Text style={styles.backText}>Back to </Text>
              <Pressable onPress={() => navigation?.replace?.('Login')}>
                <Text style={styles.backLink}>Sign In</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
};

export default Forgotpassword;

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
    paddingBottom: hp(6),
  },
  title: {
    fontSize: fp(3.2),
    fontWeight: '900',
    color: '#111111',
  },
  form: {
    marginTop: hp(3),
  },
  inputWrap: {
    borderWidth: 1,
    borderColor: '#CFCFCF',
    borderRadius: wp(10),
    height: hp(5.8),
    paddingHorizontal: wp(4.5),
    justifyContent: 'center',
  },
  input: {
    paddingVertical: 0,
    fontSize: fp(1.3),
    fontWeight: '600',
    color: '#111111',
  },
  submitBtn: {
    marginTop: hp(2.2),
    height: hp(6.2),
    borderRadius: wp(10),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: fp(1.45),
    fontWeight: '900',
  },
  backRow: {
    marginTop: hp(2.2),
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backText: {
    color: '#111111',
    fontSize: fp(1.6),
    fontWeight: '500',
  },
  backLink: {
    color: '#F08B3A',
    fontSize: fp(1.6),
    fontWeight: '700',
  },
});
