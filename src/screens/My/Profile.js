import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {launchImageLibrary} from 'react-native-image-picker';
import {useTranslation} from 'react-i18next';
import '../../i18n';
import ScreenWrapper from '../../components/screenwrapper';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {EDIT_ICON, LOGOUT_ICON} from '../../assets/Icon';

const PROFILE_API_URL = `${APIURL}/customer/profile/get-profile`;
const UPDATE_PROFILE_API_URL = `${APIURL}/customer/profile/update-profile`;
const LOGOUT_API_URL = `${APIURL}/customer/login/logout`;

const ALLOWED_PHOTO_MIME_TYPES = ['image/png', 'image/jpeg', 'image/jpg'];

const isAllowedPhotoType = asset => {
  const mime = String(asset?.type || '').trim().toLowerCase();
  if (mime) {
    return ALLOWED_PHOTO_MIME_TYPES.includes(mime);
  }
  const name = String(asset?.fileName || asset?.uri || '').trim().toLowerCase();
  return /\.(png|jpe?g)$/.test(name);
};

const Profile = ({navigation, route}) => {
  const {t, i18n} = useTranslation();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [editNameVisible, setEditNameVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [editEmailVisible, setEditEmailVisible] = useState(false);
  const [editEmail, setEditEmail] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [editMobileVisible, setEditMobileVisible] = useState(false);
  const [editMobile, setEditMobile] = useState('');
  const [savingMobile, setSavingMobile] = useState(false);
  const [editPasswordVisible, setEditPasswordVisible] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [newPasswordVisible, setNewPasswordVisible] = useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [localAvatarUri, setLocalAvatarUri] = useState('');

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
  };

  const selectedLanguageLabel = useMemo(() => {
    const current = String(i18n?.language || 'en');
    return current.startsWith('fr') ? t('profile.french') : t('profile.english');
  }, [i18n?.language, t]);

  const resetPasswordForm = () => {
    setNewPassword('');
    setConfirmPassword('');
  };

  const openEditPassword = () => {
    resetPasswordForm();
    setEditPasswordVisible(true);
  };

  const onSavePassword = async () => {
    const p1 = String(newPassword || '').trim();
    const p2 = String(confirmPassword || '').trim();
    if (!p1) {
      showToast(t('profile.enter_new_password'));
      return;
    }
    if (!p2) {
      showToast(t('profile.confirm_password'));
      return;
    }
    if (p1 !== p2) {
      showToast(t('profile.password_not_match'));
      return;
    }

    try {
      setSavingPassword(true);
      setEditPasswordVisible(false);
      resetPasswordForm();
    } finally {
      setSavingPassword(false);
    }
  };

  const onSaveEmail = async () => {
    const nextEmail = String(editEmail ?? '').trim();
    if (!nextEmail) {
      showToast(t('profile.enter_email'));
      return;
    }

    try {
      setSavingEmail(true);
      const data = await postUpdateEmail(nextEmail);
      const statusStr = String(data?.STATUS ?? data?.status);
      const msg = data?.MSG ?? data?.message;

      if (statusStr === '1') {
        showToast(msg || t('profile.profile_updated_successfully'));
        setEditEmailVisible(false);
        setProfile(prev => {
          const current = prev && typeof prev === 'object' ? prev : {};
          return {...current, email: nextEmail, customer_email: nextEmail};
        });
        return;
      }

      showToast(msg || t('profile.profile_update_failed'));
    } catch (e) {
      showToast(e?.message || t('profile.profile_update_failed'));
    } finally {
      setSavingEmail(false);
    }
  };

  const onSaveMobile = async () => {
    const nextMobile = String(editMobile ?? '').trim();
    if (!nextMobile) {
      showToast(t('profile.enter_mobile_number'));
      return;
    }

    try {
      setSavingMobile(true);
      const data = await postUpdateMobile(nextMobile);
      const statusStr = String(data?.STATUS ?? data?.status);
      const msg = data?.MSG ?? data?.message;

      if (statusStr === '1') {
        showToast(msg || t('profile.profile_updated_successfully'));
        setEditMobileVisible(false);
        setProfile(prev => {
          const current = prev && typeof prev === 'object' ? prev : {};
          return {...current, mobile: nextMobile, phone: nextMobile, customer_mobile: nextMobile};
        });
        return;
      }

      showToast(msg || t('profile.profile_update_failed'));
    } catch (e) {
      showToast(e?.message || t('profile.profile_update_failed'));
    } finally {
      setSavingMobile(false);
    }
  };

  const postGetProfile = async () => {
    if (!PROFILE_API_URL) {
      throw new Error('API URL not configured');
    }

    const customerId = route?.params?.customer_id ?? route?.params?.customerId;
    const token = route?.params?.token;

    const formData = new FormData();
    formData.append('api', '1');
    if (customerId !== undefined && customerId !== null && String(customerId).trim() !== '') {
      formData.append('customer_id', String(customerId));
    }

    const res = await fetch(PROFILE_API_URL, {
      method: 'POST',
      headers: {
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
      },
      body: formData,
    });

    const contentType = res.headers.get('content-type') || '';
    const rawText = await res.text();

    let data;
    try {
      const cleaned = String(rawText || '')
        .replace(/^\uFEFF/, '')
        .trim();
      if (!cleaned) {
        data = {};
      } else {
        try {
          data = JSON.parse(cleaned);
        } catch (e1) {
          const firstObj = cleaned.indexOf('{');
          const lastObj = cleaned.lastIndexOf('}');
          const firstArr = cleaned.indexOf('[');
          const lastArr = cleaned.lastIndexOf(']');
          const looksLikeArray = firstArr >= 0 && (firstObj < 0 || firstArr < firstObj);
          const start = looksLikeArray ? firstArr : firstObj;
          const end = looksLikeArray ? lastArr : lastObj;
          if (start >= 0 && end > start) {
            data = JSON.parse(cleaned.slice(start, end + 1));
          } else {
            throw e1;
          }
        }
      }
    } catch (e) {
      if (contentType.toLowerCase().includes('application/json')) {
        throw new Error('Invalid JSON response from server');
      }
      throw new Error('Server returned non-JSON response. Please verify API endpoint URL.');
    }

    const status = data?.STATUS ?? data?.status;
    if (!res.ok) {
      throw new Error(data?.MSG || data?.message || `Request failed (${res.status})`);
    }

    if (status !== undefined && status !== null) {
      const statusStr = String(status);
      if (statusStr !== '1' && statusStr !== 'true') {
        throw new Error(data?.MSG || data?.message || 'Failed to load profile');
      }
    }

    return data;
  };

  const postUpdateEmail = async nextEmail => {
    if (!UPDATE_PROFILE_API_URL) {
      throw new Error('API URL not configured');
    }

    const token = route?.params?.token;

    const formData = new FormData();
    formData.append('api', '1');
    formData.append('email', String(nextEmail ?? ''));

    const res = await fetch(UPDATE_PROFILE_API_URL, {
      method: 'POST',
      headers: {
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
      },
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

  const postUpdatePhoto = async asset => {
    if (!UPDATE_PROFILE_API_URL) {
      throw new Error('API URL not configured');
    }

    const token = route?.params?.token;

    const formData = new FormData();
    formData.append('api', '1');
    formData.append('uploadPhoto', {
      uri: asset?.uri,
      type: asset?.type || 'image/jpeg',
      name: asset?.fileName || `photo_${Date.now()}.jpg`,
    });

    const res = await fetch(UPDATE_PROFILE_API_URL, {
      method: 'POST',
      headers: {
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
      },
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

  const postUpdateMobile = async nextMobile => {
    if (!UPDATE_PROFILE_API_URL) {
      throw new Error('API URL not configured');
    }

    const token = route?.params?.token;

    const formData = new FormData();
    formData.append('api', '1');
    formData.append('mobile', String(nextMobile ?? ''));

    const res = await fetch(UPDATE_PROFILE_API_URL, {
      method: 'POST',
      headers: {
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
      },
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

  const postLogout = async () => {
    if (!LOGOUT_API_URL) {
      throw new Error('API URL not configured');
    }

    const token = route?.params?.token;

    const formData = new FormData();
    formData.append('api', '1');

    const res = await fetch(LOGOUT_API_URL, {
      method: 'POST',
      headers: {
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
      },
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

  const postUpdateName = async nextName => {
    if (!UPDATE_PROFILE_API_URL) {
      throw new Error('API URL not configured');
    }

    const token = route?.params?.token;

    const formData = new FormData();
    formData.append('api', '1');
    formData.append('name', String(nextName ?? ''));

    const res = await fetch(UPDATE_PROFILE_API_URL, {
      method: 'POST',
      headers: {
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
      },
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

  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      try {
        setLoading(true);
        setError('');

        const data = await postGetProfile();
        const payload = data?.DATA ?? data?.data ?? data?.profile ?? data;
        const normalized = Array.isArray(payload) ? payload?.[0] : payload;
        if (isMounted) {
          setProfile(normalized);
        }
      } catch (e) {
        if (isMounted) {
          setError(e?.message || 'Failed to load profile');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      isMounted = false;
    };
  }, [route?.params?.customer_id, route?.params?.customerId, route?.params?.token]);

  const displayName =
    profile?.fname ||
    profile?.name ||
    profile?.full_name ||
    profile?.customer_name ||
    profile?.username ||
    '—';
  const displayEmail = profile?.email || profile?.customer_email || '—';
  const displayPhone =
    profile?.mobile ||
    profile?.phone ||
    profile?.phone_number ||
    profile?.customer_mobile ||
    '—';
  const displayAddress =
    profile?.address ||
    profile?.full_address ||
    profile?.customer_address ||
    '';

  const avatarSource = useMemo(() => {
    const uri = localAvatarUri || profile?.avatar || profile?.image || profile?.profile_image;
    return {
      uri: uri || 'https://i.pravatar.cc/200',
    };
  }, [localAvatarUri, profile]);

  const onPressEditAvatar = () => {
    if (uploadingPhoto) {
      return;
    }
    launchImageLibrary({mediaType: 'photo', selectionLimit: 1, includeBase64: false}, async response => {
      if (response?.didCancel) {
        return;
      }
      if (response?.errorCode) {
        showToast(response?.errorMessage || t('profile.photo_upload_failed'));
        return;
      }

      const asset = response?.assets?.[0];
      if (!asset?.uri) {
        return;
      }

      if (!isAllowedPhotoType(asset)) {
        showToast(t('profile.photo_invalid_type'));
        return;
      }

      try {
        setUploadingPhoto(true);
        const data = await postUpdatePhoto(asset);
        const statusStr = String(data?.STATUS ?? data?.status);
        const msg = data?.MSG ?? data?.message;

        if (statusStr === '1') {
          showToast(msg || t('profile.profile_updated_successfully'));
          setLocalAvatarUri(asset.uri);
          return;
        }

        showToast(msg || t('profile.photo_upload_failed'));
      } catch (e) {
        showToast(e?.message || t('profile.photo_upload_failed'));
      } finally {
        setUploadingPhoto(false);
      }
    });
  };

  const openEditName = () => {
    setEditName(String(displayName === '—' ? '' : displayName));
    setEditNameVisible(true);
  };

  const openEditEmail = () => {
    setEditEmail(String(displayEmail === '—' ? '' : displayEmail));
    setEditEmailVisible(true);
  };

  const openEditMobile = () => {
    setEditMobile(String(displayPhone === '—' ? '' : displayPhone));
    setEditMobileVisible(true);
  };

  const onSaveName = async () => {
    const nextName = editName?.trim();
    if (!nextName) {
      showToast(t('profile.please_enter_name'));
      return;
    }

    try {
      setSavingName(true);
      const data = await postUpdateName(nextName);
      const statusStr = String(data?.STATUS ?? data?.status);
      const msg = data?.MSG ?? data?.message;

      if (statusStr === '1') {
        showToast(t('profile.name_updated_successfully'));
        setEditNameVisible(false);
        setProfile(prev => {
          const current = prev && typeof prev === 'object' ? prev : {};
          return {...current, fname: nextName, name: nextName};
        });
        return;
      }

      showToast(msg || t('profile.failed_to_update_name'));
    } catch (e) {
      showToast(e?.message || t('profile.failed_to_update_name'));
    } finally {
      setSavingName(false);
    }
  };

  return (
    <ScreenWrapper backgroundColor={'#F5F5F5'} barStyle={'light-content'} statusBarBackgroundColor={'#1E1A18'}>
      <View style={styles.root}>
        <Header title={t('profile.title')} onBack={() => navigation?.goBack?.()} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}>
          <View style={styles.card}>
            <Pressable
              style={styles.logoutBtn}
              disabled={loggingOut}
              onPress={async () => {
                try {
                  setLoggingOut(true);
                  const data = await postLogout();
                  const statusStr = String(data?.STATUS ?? data?.status);
                  const msg = data?.MSG ?? data?.message;

                  if (statusStr === '1') {
                    showToast(msg || t('profile.successfully_logout'));
                  } else {
                    showToast(msg || t('profile.logout_failed'));
                  }
                } catch (e) {
                  showToast(e?.message || t('profile.logout_failed'));
                } finally {
                  setLoggingOut(false);
                  try {
                    await AsyncStorage.removeItem('customer_session');
                  } catch (e) {}
                  navigation?.replace?.('Login');
                }
              }}>
              <Image source={LOGOUT_ICON} style={styles.logoutIcon} />
            </Pressable>

            <View style={styles.avatarWrap}>
              <Image source={avatarSource} style={styles.avatar} />

              {uploadingPhoto ? (
                <View style={styles.avatarLoaderOverlay}>
                  <ActivityIndicator color={'#FFFFFF'} size={'small'} />
                </View>
              ) : null}

              <Pressable style={styles.avatarEditBtn} onPress={onPressEditAvatar} disabled={uploadingPhoto}>
                <Image source={EDIT_ICON} style={styles.avatarEditIcon} />
              </Pressable>
            </View>

            <Text style={styles.name}>{displayName}</Text>
            <Text style={styles.email}>{displayEmail}</Text>

            {loading ? (
              <View style={styles.loaderRow}>
                <ActivityIndicator />
              </View>
            ) : null}

            {!loading && error ? <Text style={styles.errorText}>{error}</Text> : null}

            <View style={styles.tabs}>
              <Pressable onPress={() => navigation?.navigate?.('Profile')}>
                <Text style={[styles.tab, styles.tabActive]}>{t('profile.change_profile')}</Text>
              </Pressable>
              <Pressable onPress={() => navigation?.navigate?.('Order')}>
                <Text style={styles.tab}>{t('profile.my_order')}</Text>
              </Pressable>
              <Pressable onPress={() => navigation?.navigate?.('Savedaddress')}>
                <Text style={styles.tab}>{t('profile.saved_address')}</Text>
              </Pressable>
            </View>

            <View style={styles.divider} />

            <Text style={styles.sectionTitle}>{t('profile.change_profile')}</Text>

            <View style={styles.field}>
              <View style={styles.fieldLeft}>
                <Text style={styles.fieldIcon}>{'👤'}</Text>
                <View style={styles.fieldTextWrap}>
                  <Text style={styles.fieldLabel}>{t('profile.name_label')}</Text>
                  <Text style={styles.fieldValue}>{displayName}</Text>
                </View>
              </View>
              <Pressable style={[styles.pill, styles.pillLight]} onPress={openEditName}>
                <Text style={styles.pillTextOrange}>{t('profile.change')}</Text>
              </Pressable>
            </View>

            <Pressable style={styles.field} onPress={openEditEmail} disabled={savingEmail}>
              <View style={styles.fieldLeft}>
                <Text style={styles.fieldIcon}>{'✉️'}</Text>
                <View style={styles.fieldTextWrap}>
                  <Text style={styles.fieldLabel}>{t('profile.email_label')}</Text>
                  <Text style={styles.fieldValue}>{displayEmail}</Text>
                </View>
              </View>
              <Pressable style={[styles.pill, styles.pillLight]} onPress={openEditEmail} disabled={savingEmail} hitSlop={10}>
                <Text style={styles.pillTextOrange}>{t('profile.change')}</Text>
              </Pressable>
            </Pressable>

            <Pressable style={styles.field} onPress={openEditMobile} disabled={savingMobile}>
              <View style={styles.fieldLeft}>
                <Text style={styles.fieldIcon}>{'📞'}</Text>
                <View style={styles.fieldTextWrap}>
                  <Text style={styles.fieldLabel}>{t('profile.phone_number_label')}</Text>
                  <Text style={styles.fieldValue}>{displayPhone}</Text>
                </View>
              </View>
              <Pressable style={[styles.pill, styles.pillLight]} onPress={openEditMobile} disabled={savingMobile} hitSlop={10}>
                <Text style={styles.pillTextOrange}>{t('profile.change')}</Text>
              </Pressable>
            </Pressable>

            {displayAddress ? (
              <View style={styles.field}>
                <View style={styles.fieldLeft}>
                  <Text style={styles.fieldIcon}>{'📍'}</Text>
                  <View style={styles.fieldTextWrap}>
                    <Text style={styles.fieldLabel}>{t('profile.address_label')}</Text>
                    <Text style={styles.fieldValue}>{String(displayAddress)}</Text>
                  </View>
                </View>
              </View>
            ) : null}

            <View style={styles.field}>
              <View style={styles.fieldLeft}>
                <Text style={styles.fieldIcon}>{'🔒'}</Text>
                <View style={styles.fieldTextWrap}>
                  <Text style={styles.fieldLabel}>{t('profile.password_label')}</Text>
                  <Text style={styles.fieldValue}>{'************'}</Text>
                </View>
              </View>
              <Pressable style={[styles.pill, styles.pillLight]} onPress={openEditPassword} disabled={savingPassword}>
                <Text style={styles.pillTextOrange}>{t('profile.change')}</Text>
              </Pressable>
            </View>

            <View style={styles.field}>
              <View style={styles.fieldLeft}>
                <Text style={styles.fieldIcon}>{'🌐'}</Text>
                <View style={styles.fieldTextWrap}>
                  <Text style={styles.fieldLabel}>{t('profile.language_label')}</Text>
                  <Text style={styles.fieldValue}>{selectedLanguageLabel}</Text>
                </View>
              </View>
              <Pressable style={[styles.pill, styles.pillLight]} onPress={() => navigation?.navigate?.('Language', {from: 'profile'})}>
                <Text style={styles.pillTextOrange}>{t('profile.change')}</Text>
              </Pressable>
            </View>
          </View>

          <Modal
            visible={editNameVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setEditNameVisible(false)}>
            <View style={styles.modalOverlay}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>{t('profile.edit_name_title')}</Text>
                <Text style={styles.modalLabel}>{t('profile.name')}</Text>

                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={editName}
                    onChangeText={setEditName}
                    placeholder={t('profile.enter_name')}
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                  />
                </View>

                <View style={styles.modalBtnRow}>
                  <Pressable style={styles.modalCancelBtn} onPress={() => setEditNameVisible(false)} disabled={savingName}>
                    <Text style={styles.modalCancelText}>{t('profile.cancel')}</Text>
                  </Pressable>
                  <Pressable style={styles.modalSaveBtn} onPress={onSaveName} disabled={savingName}>
                    <Text style={styles.modalSaveText}>{savingName ? t('profile.saving') : t('profile.save')}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            visible={editEmailVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setEditEmailVisible(false)}>
            <View style={styles.modalOverlay}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>{t('profile.email_label')}</Text>
                <Text style={styles.modalLabel}>{t('profile.email_label')}</Text>

                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={editEmail}
                    onChangeText={setEditEmail}
                    placeholder={t('profile.enter_email')}
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>

                <View style={styles.modalBtnRow}>
                  <Pressable style={styles.modalCancelBtn} onPress={() => setEditEmailVisible(false)} disabled={savingEmail}>
                    <Text style={styles.modalCancelText}>{t('profile.cancel')}</Text>
                  </Pressable>
                  <Pressable style={styles.modalSaveBtn} onPress={onSaveEmail} disabled={savingEmail}>
                    <Text style={styles.modalSaveText}>{savingEmail ? t('profile.saving') : t('profile.save')}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            visible={editMobileVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setEditMobileVisible(false)}>
            <View style={styles.modalOverlay}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>{t('profile.phone_number_label')}</Text>
                <Text style={styles.modalLabel}>{t('profile.phone_number_label')}</Text>

                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={editMobile}
                    onChangeText={setEditMobile}
                    placeholder={t('profile.enter_mobile_number')}
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                    keyboardType="phone-pad"
                  />
                </View>

                <View style={styles.modalBtnRow}>
                  <Pressable style={styles.modalCancelBtn} onPress={() => setEditMobileVisible(false)} disabled={savingMobile}>
                    <Text style={styles.modalCancelText}>{t('profile.cancel')}</Text>
                  </Pressable>
                  <Pressable style={styles.modalSaveBtn} onPress={onSaveMobile} disabled={savingMobile}>
                    <Text style={styles.modalSaveText}>{savingMobile ? t('profile.saving') : t('profile.save')}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Modal
            visible={editPasswordVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setEditPasswordVisible(false)}>
            <View style={styles.modalOverlay}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>{t('profile.edit_password_title')}</Text>

                <Text style={styles.modalLabel}>{t('profile.enter_new_password')}</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder={t('profile.enter_your_new_password')}
                    placeholderTextColor={'#9A9A9A'}
                    secureTextEntry={!newPasswordVisible}
                    style={styles.modalInput}
                  />
                  <Pressable onPress={() => setNewPasswordVisible(prev => !prev)} hitSlop={10}>
                    <Text style={[styles.eyeIcon, newPasswordVisible ? styles.eyeIconActive : null]}>{'\u{1F441}'}</Text>
                  </Pressable>
                </View>

                <Text style={styles.modalLabel}>{t('profile.confirm_password')}</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder={t('profile.enter_confirm_password')}
                    placeholderTextColor={'#9A9A9A'}
                    secureTextEntry={!confirmPasswordVisible}
                    style={styles.modalInput}
                  />
                  <Pressable onPress={() => setConfirmPasswordVisible(prev => !prev)} hitSlop={10}>
                    <Text style={[styles.eyeIcon, confirmPasswordVisible ? styles.eyeIconActive : null]}>{'\u{1F441}'}</Text>
                  </Pressable>
                </View>

                <View style={styles.modalBtnRow}>
                  <Pressable
                    style={styles.modalCancelBtn}
                    onPress={() => {
                      setEditPasswordVisible(false);
                      resetPasswordForm();
                    }}
                    disabled={savingPassword}>
                    <Text style={styles.modalCancelText}>{t('profile.cancel')}</Text>
                  </Pressable>
                  <Pressable style={styles.modalSaveBtn} onPress={onSavePassword} disabled={savingPassword}>
                    <Text style={styles.modalSaveText}>{savingPassword ? t('profile.saving') : t('profile.save')}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>
        </ScrollView>

        <Footer activeTab={'Profile'} />
      </View>
    </ScreenWrapper>
  );
};

export default Profile;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: wp(5),
    paddingVertical: hp(2),
    paddingBottom: hp(2),
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(4),
    paddingHorizontal: wp(5),
    paddingTop: hp(2),
    paddingBottom: hp(2.5),
  },
  logoutBtn: {
    position: 'absolute',
    right: wp(4),
    top: hp(2),
    width: wp(9),
    height: wp(9),
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  logoutIcon: {
    width: wp(5.2),
    height: wp(5.2),
    resizeMode: 'contain',
    tintColor: '#F08B3A',
  },
  avatarWrap: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: wp(20),
    height: wp(20),
    borderRadius: wp(10),
    borderWidth: 2,
    borderColor: '#F08B3A',
  },
  avatarLoaderOverlay: {
    position: 'absolute',
    width: wp(20),
    height: wp(20),
    borderRadius: wp(10),
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEditBtn: {
    position: 'absolute',
    right: -wp(1),
    top: -wp(1),
    width: wp(7.5),
    height: wp(7.5),
    borderRadius: wp(3.75),
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEditIcon: {
    width: wp(4.2),
    height: wp(4.2),
    resizeMode: 'contain',
    tintColor: '#F08B3A',
  },
  name: {
    marginTop: hp(1),
    textAlign: 'center',
    fontSize: fp(2.0),
    fontWeight: '800',
    color: '#111111',
  },
  email: {
    marginTop: hp(0.3),
    textAlign: 'center',
    fontSize: fp(1.35),
    fontWeight: '500',
    color: '#7A7A7A',
  },
  loaderRow: {
    marginTop: hp(1),
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    marginTop: hp(1),
    textAlign: 'center',
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#D32F2F',
  },
  tabs: {
    marginTop: hp(1.7),
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tab: {
    fontSize: fp(1.55),
    fontWeight: '700',
    color: '#111111',
  },
  tabActive: {
    color: '#F08B3A',
    textDecorationLine: 'underline',
  },
  divider: {
    height: 1,
    backgroundColor: '#EFEFEF',
    marginTop: hp(1.6),
    marginBottom: hp(1.6),
  },
  sectionTitle: {
    fontSize: fp(1.75),
    fontWeight: '800',
    color: '#444444',
    marginBottom: hp(1.4),
  },
  field: {
    borderWidth: 1,
    borderColor: '#E7E7E7',
    borderRadius: wp(3),
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.3),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(1.2),
    backgroundColor: '#FFFFFF',
  },
  fieldLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: wp(3),
  },
  fieldIcon: {
    width: wp(7),
    textAlign: 'center',
    fontSize: fp(1.8),
  },
  fieldTextWrap: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: fp(1.35),
    fontWeight: '800',
    color: '#333333',
  },
  fieldValue: {
    marginTop: hp(0.2),
    fontSize: fp(1.25),
    fontWeight: '600',
    color: '#777777',
  },
  pill: {
    minWidth: wp(18),
    height: hp(3.6),
    borderRadius: wp(10),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2F2F2',
  },
  pillLight: {
    backgroundColor: '#F6F6F6',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  pillTextOrange: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#F08B3A',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp(6),
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3.5),
    paddingHorizontal: wp(5),
    paddingTop: hp(2),
    paddingBottom: hp(2.2),
  },
  modalTitle: {
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111111',
  },
  modalLabel: {
    marginTop: hp(1.6),
    fontSize: fp(1.2),
    fontWeight: '800',
    color: '#111111',
  },
  modalInputWrap: {
    marginTop: hp(0.8),
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: wp(10),
    paddingHorizontal: wp(4),
    height: hp(5.6),
  },
  modalInput: {
    flex: 1,
    paddingVertical: 0,
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#111111',
  },
  eyeIcon: {
    fontSize: fp(1.4),
    color: '#B0B0B0',
    marginLeft: wp(2),
  },
  eyeIconActive: {
    color: '#F08B3A',
  },
  modalBtnRow: {
    marginTop: hp(2),
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalCancelBtn: {
    width: '46%',
    height: hp(5.2),
    borderRadius: wp(10),
    backgroundColor: '#F3F3F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#F08B3A',
  },
  modalSaveBtn: {
    width: '46%',
    height: hp(5.2),
    borderRadius: wp(10),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveText: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#FFFFFF',
  },
});
