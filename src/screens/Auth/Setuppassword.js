import React, {useState} from 'react';
import {
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import ScreenWrapper from '../../components/screenwrapper';
import Textbox from '../../components/Textbox';
import PrimaryButton from '../../components/PrimaryButton';
import {FLAG, LOGO} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';

const UPDATE_PROFILE_API_URL = `${APIURL}/customer/profile/update-profile`;

const Setuppassword = ({navigation}) => {
  const [password, setPassword] = useState('');
  const [confirmpassword, setConfirmpassword] = useState('');
  const [loading, setLoading] = useState(false);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
  };

  const onContinue = async () => {
    const p1 = String(password || '').trim();
    const p2 = String(confirmpassword || '').trim();
    if (!p1) {
      showToast('Please enter password');
      return;
    }
    if (!p2) {
      showToast('Please enter confirm password');
      return;
    }
    if (p1 !== p2) {
      showToast('Password and confirm password should be same');
      return;
    }

    try {
      setLoading(true);

      if (!UPDATE_PROFILE_API_URL) {
        throw new Error('API URL not configured');
      }

      const formData = new FormData();
      formData.append('api', '1');
      formData.append('password', p1);
      formData.append('new_password', p1);
      formData.append('confirm_password', p2);
      formData.append('confirm_new_password', p2);

      const res = await fetch(UPDATE_PROFILE_API_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        body: formData,
      });

      const contentType = res.headers.get('content-type') || '';
      const rawText = await res.text();
      let data;
      if (contentType.toLowerCase().includes('application/json')) {
        data = rawText ? JSON.parse(rawText) : {};
      } else {
        data = rawText ? JSON.parse(rawText) : {};
      }

      if (!res.ok) {
        throw new Error(data?.MSG || data?.message || `Request failed (${res.status})`);
      }

      const status = String(data?.STATUS ?? data?.status);
      const apiMsg = data?.MSG ?? data?.message;

      if (status === '1') {
        showToast(apiMsg || 'Password set successfully');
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
          <Text style={styles.signInTitle}>Setup Password</Text>

          <View style={styles.form}>
            <Textbox
              value={password}
              onChangeText={setPassword}
              placeholder={'Enter Password'}
              secureTextEntry
              containerStyle={styles.input}
            />

            <Textbox
              value={confirmpassword}
              onChangeText={setConfirmpassword}
              placeholder={'Enter Confirm Password'}
              secureTextEntry
              containerStyle={styles.input}
            />

            <PrimaryButton
              title={loading ? 'Please wait...' : 'Setup Password'}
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

export default Setuppassword;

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
