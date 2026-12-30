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
  import ScreenWrapper from '../../components/screenwrapper';
  import Header from '../../components/Header';
  import Footer from '../../components/Footer';
  import PrimaryButton from '../../components/PrimaryButton';
  import Cart from '../../components/Cart';
  import {useTranslation} from 'react-i18next';
  import {
    ACCOUNT_SELECTED_ICON,
    ADDRESS_BLACK_ICON,
    ADDRESS_SELECTED_ICON,
    CONFIRM_BLACK_ICON,
    PAYMENT_BLACK_ICON,
    PAYMENT_SELECTED_ICON,
  } from '../../assets/Icon';
  import {fp, hp, wp} from '../../helpers/Dimensions';
  import {APIURL} from '../../helpers/Constants';

  const ADDRESSES_API_URL = `${APIURL}/customer/profile/addresses`;
  const SET_DEFAULT_ADDRESS_API_URL = `${APIURL}/customer/profile/set-default-address`;
  const ADD_ADDRESS_API_URL = `${APIURL}/customer/profile/add_address`;

  const Deliveryaddress = ({navigation, route}) => {
    const {t} = useTranslation();

    const steps = useMemo(
      () => [
        {key: 'Account', active: true, iconActive: ACCOUNT_SELECTED_ICON, iconInactive: ACCOUNT_SELECTED_ICON},
        {key: 'Address', active: true, iconActive: ADDRESS_SELECTED_ICON, iconInactive: ADDRESS_BLACK_ICON},
        {key: 'Payment', active: false, iconActive: PAYMENT_SELECTED_ICON, iconInactive: PAYMENT_BLACK_ICON},
        {key: 'Confirm', active: false, iconActive: null, iconInactive: CONFIRM_BLACK_ICON},
      ],
      [],
    );

    const stepLabelByKey = useMemo(() => {
      return {
        Account: t('shopping.step_account'),
        Address: t('shopping.step_address'),
        Payment: t('shopping.step_payment'),
        Confirm: t('shopping.step_confirm'),
      };
    }, [t]);

    const [loadingAddresses, setLoadingAddresses] = useState(false);
    const [addressesError, setAddressesError] = useState('');
    const [addresses, setAddresses] = useState([]);
    const [selectedAddressId, setSelectedAddressId] = useState(null);

    const [settingDefaultId, setSettingDefaultId] = useState(null);

    const [addAddressVisible, setAddAddressVisible] = useState(false);
    const [addingAddress, setAddingAddress] = useState(false);
    const [editingAddressId, setEditingAddressId] = useState(null);
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [address1, setAddress1] = useState('');
    const [city, setCity] = useState('');
    const [country, setCountry] = useState('');
    const [phoneNo, setPhoneNo] = useState('');
    const [zipcode, setZipcode] = useState('');

    const sortedAddresses = useMemo(() => {
      const arr = Array.isArray(addresses) ? [...addresses] : [];
      arr.sort((a, b) => {
        const da = String(a?.default_address ?? a?.is_default ?? '0') === '1' ? 1 : 0;
        const db = String(b?.default_address ?? b?.is_default ?? '0') === '1' ? 1 : 0;
        return db - da;
      });
      return arr;
    }, [addresses]);

    const showToast = msg => {
      if (Platform.OS === 'android') {
        ToastAndroid.show(String(msg), ToastAndroid.SHORT);
        return;
      }
      Alert.alert('', String(msg));
    };

    const resetAddAddressForm = () => {
      setFirstName('');
      setLastName('');
      setAddress1('');
      setCity('');
      setCountry('');
      setPhoneNo('');
      setZipcode('');
      setEditingAddressId(null);
    };

    const postGetAddresses = async () => {
      if (!ADDRESSES_API_URL) {
        throw new Error('API URL not configured');
      }

      const customerId = route?.params?.customer_id ?? route?.params?.customerId;
      const token = route?.params?.token;

      const formData = new FormData();
      formData.append('api', '1');
      if (customerId !== undefined && customerId !== null && String(customerId).trim() !== '') {
        formData.append('customer_id', String(customerId));
      }

      const res = await fetch(ADDRESSES_API_URL, {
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

      const status = data?.STATUS ?? data?.status;
      if (status !== undefined && status !== null) {
        const statusStr = String(status);
        if (statusStr !== '1' && statusStr !== 'true') {
          throw new Error(data?.MSG || data?.message || 'Failed to load addresses');
        }
      }

      return data;
    };

    const postSetDefaultAddress = async addressId => {
      if (!SET_DEFAULT_ADDRESS_API_URL) {
        throw new Error('API URL not configured');
      }

      const token = route?.params?.token;

      const formData = new FormData();
      formData.append('api', '1');
      formData.append('address_id', String(addressId));

      const res = await fetch(SET_DEFAULT_ADDRESS_API_URL, {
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

    const postAddAddress = async payload => {
      if (!ADD_ADDRESS_API_URL) {
        throw new Error('API URL not configured');
      }

      const token = route?.params?.token;
      const customerId = route?.params?.customer_id ?? route?.params?.customerId;

      const formData = new FormData();
      formData.append('api', '1');
      if (customerId !== undefined && customerId !== null && String(customerId).trim() !== '') {
        formData.append('customer_id', String(customerId));
      }
      formData.append('first_name', String(payload?.first_name ?? ''));
      formData.append('last_name', String(payload?.last_name ?? ''));
      formData.append('address', String(payload?.address ?? ''));
      formData.append('city', String(payload?.city ?? ''));
      formData.append('country', String(payload?.country ?? ''));
      formData.append('mobile', String(payload?.mobile ?? ''));
      formData.append('zip', String(payload?.zip ?? ''));
      if (payload?.id !== undefined && payload?.id !== null && String(payload?.id).trim() !== '') {
        formData.append('id', String(payload?.id));
      }

      const res = await fetch(ADD_ADDRESS_API_URL, {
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
      let mounted = true;
      (async () => {
        try {
          setLoadingAddresses(true);
          setAddressesError('');
          const data = await postGetAddresses();
          const list = data?.DATA ?? data?.data ?? [];
          const arr = Array.isArray(list) ? list : [];
          if (mounted) {
            setAddresses(arr);
            const def = arr.find(a => String(a?.default_address ?? a?.is_default ?? '0') === '1');
            const defId = def?.shipping_address_id ?? def?.address_id ?? def?.id;
            if (defId !== undefined && defId !== null && String(defId).trim() !== '') {
              setSelectedAddressId(String(defId));
            }
          }
        } catch (e) {
          if (mounted) {
            setAddresses([]);
            setAddressesError(String(e?.message || 'Failed to load addresses'));
          }
        } finally {
          if (mounted) {
            setLoadingAddresses(false);
          }
        }
      })();

      return () => {
        mounted = false;
      };
    }, [route?.params?.customer_id, route?.params?.customerId, route?.params?.token]);

    const getLine1 = item => {
      return (
        item?.address_1 ||
        item?.address1 ||
        item?.address ||
        item?.shipping_address ||
        item?.street ||
        ''
      );
    };

    const getLine2 = item => {
      return (
        item?.address_2 ||
        item?.address2 ||
        item?.landmark ||
        item?.area ||
        ''
      );
    };

    const prefillEditAddress = item => {
      const id = item?.shipping_address_id ?? item?.address_id ?? item?.id;
      setEditingAddressId(id ? String(id) : null);

      const fullName = String(item?.fullname || item?.full_name || item?.name || '').trim();
      const f = String(item?.first_name || item?.fname || '').trim();
      const l = String(item?.last_name || item?.lname || '').trim();
      if (f || l) {
        setFirstName(f);
        setLastName(l);
      } else if (fullName) {
        const parts = fullName.split(' ').filter(Boolean);
        setFirstName(parts[0] || '');
        setLastName(parts.slice(1).join(' '));
      } else {
        setFirstName('');
        setLastName('');
      }

      setAddress1(String(getLine1(item) || '').trim());
      setCity(String(item?.city || '').trim());
      setCountry(String(item?.country || '').trim());
      setPhoneNo(String(item?.mobile || item?.phone || '').trim());
      setZipcode(String(item?.zip || item?.postcode || item?.pincode || '').trim());

      setAddAddressVisible(true);
    };

    const onPressDeliverHere = async item => {
      const addressId = item?.shipping_address_id ?? item?.address_id ?? item?.id;
      if (!addressId) {
        showToast(t('shopping.address_id_missing'));
        return;
      }

      try {
        setSettingDefaultId(String(addressId));
        const data = await postSetDefaultAddress(addressId);
        const statusStr = String(data?.STATUS ?? data?.status);

        if (statusStr === '1') {
          showToast(t('shopping.default_address_updated'));
          setSelectedAddressId(String(addressId));
          setAddresses(prev => {
            return (prev || []).map(a => {
              const aId = a?.shipping_address_id ?? a?.address_id ?? a?.id;
              const nextDefault = String(aId) === String(addressId) ? '1' : '0';
              return {
                ...a,
                default_address: nextDefault,
                is_default: nextDefault,
              };
            });
          });
          return;
        }

        showToast(data?.MSG || data?.message || 'Failed to update default address');
      } catch (e) {
        showToast(e?.message || 'Failed to update default address');
      } finally {
        setSettingDefaultId(null);
      }
    };

    const onSubmitAddAddress = async () => {
      const f = String(firstName || '').trim();
      const l = String(lastName || '').trim();
      const a = String(address1 || '').trim();
      const c = String(city || '').trim();
      const co = String(country || '').trim();
      const m = String(phoneNo || '').trim();
      const z = String(zipcode || '').trim();

      if (!f) {
        showToast(t('shopping.first_name_required'));
        return;
      }
      if (!l) {
        showToast(t('shopping.last_name_required'));
        return;
      }
      if (!a) {
        showToast(t('shopping.address_required'));
        return;
      }
      if (!c) {
        showToast(t('shopping.city_required'));
        return;
      }
      if (!co) {
        showToast(t('shopping.country_required'));
        return;
      }
      if (!m) {
        showToast(t('shopping.phone_required'));
        return;
      }
      if (!z) {
        showToast(t('shopping.zipcode_required'));
        return;
      }

      try {
        setAddingAddress(true);
        const isEdit = editingAddressId !== null && String(editingAddressId).trim() !== '';
        const data = await postAddAddress({
          first_name: f,
          last_name: l,
          address: a,
          city: c,
          country: co,
          mobile: m,
          zip: z,
          ...(isEdit ? {id: editingAddressId} : {}),
        });
        const statusStr = String(data?.STATUS ?? data?.status);
        if (statusStr === '1') {
          showToast(
            isEdit
              ? t('shopping.address_updated_successfully')
              : data?.MSG || data?.message || t('shopping.address_added'),
          );
          setAddAddressVisible(false);
          resetAddAddressForm();

          try {
            setLoadingAddresses(true);
            setAddressesError('');
            const listData = await postGetAddresses();
            const list = listData?.DATA ?? listData?.data ?? [];
            const arr = Array.isArray(list) ? list : [];
            setAddresses(arr);

            if (!selectedAddressId && arr.length > 0) {
              const def = arr.find(x => String(x?.default_address ?? x?.is_default ?? '0') === '1');
              const defId = def?.shipping_address_id ?? def?.address_id ?? def?.id;
              const first = arr[0];
              const firstId = first?.shipping_address_id ?? first?.address_id ?? first?.id;
              const nextId = defId ?? firstId;
              if (nextId !== undefined && nextId !== null && String(nextId).trim() !== '') {
                setSelectedAddressId(String(nextId));
              }
            }
          } catch (e) {
            showToast(e?.message || t('shopping.failed_to_refresh_addresses'));
          } finally {
            setLoadingAddresses(false);
          }
          return;
        }

        showToast(data?.MSG || data?.message || t('shopping.failed_to_add_address'));
      } catch (e) {
        showToast(e?.message || t('shopping.failed_to_add_address'));
      } finally {
        setAddingAddress(false);
      }
    };

    const getCityCountryPostcode = item => {
      const city = String(item?.city ?? item?.town ?? '').trim();
      const country = String(item?.country ?? item?.state ?? '').trim();
      const postcode = String(item?.zip ?? item?.postcode ?? item?.pincode ?? '').trim();
      return [city, country, postcode].filter(Boolean).join(', ');
    };

    return (
      <ScreenWrapper backgroundColor={'#F5F5F5'} barStyle={'light-content'} topColor={'#1E1A18'} bottomColor={'#FFFFFF'}>
        <View style={styles.root}>
          <Header title={t('shopping.checkout')} onBack={() => navigation?.goBack?.()} />

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}>
            <View style={styles.stepsRow}>
              {steps.map((s, idx) => {
                const isActive = s.active;
                const iconSrc = isActive ? s.iconActive : s.iconInactive;

                return (
                  <View key={s.key} style={styles.stepWrap}>
                    <View style={[styles.stepCircle, isActive ? styles.stepCircleActive : styles.stepCircleInactive]}>
                      {iconSrc ? (
                        <Image
                          source={iconSrc}
                          style={[styles.stepIcon, !isActive && styles.stepIconInactive]}
                        />
                      ) : (
                        <Text style={[styles.stepFallback, isActive ? styles.stepLabelActive : styles.stepLabelInactive]}>
                          {idx + 1}
                        </Text>
                      )}

                      <Text style={[styles.stepName, isActive ? styles.stepLabelActive : styles.stepLabelInactive]}>
                        {stepLabelByKey?.[s.key] ?? s.key}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            <Text style={styles.sectionTitle}>{t('shopping.select_saved_address')}</Text>
            <Text style={styles.sectionHint}>{t('shopping.select_saved_address_hint')}</Text>

            {loadingAddresses ? (
              <View style={styles.loaderRow}>
                <ActivityIndicator color={'#F08B3A'} size={'small'} />
              </View>
            ) : null}

            {!loadingAddresses && addressesError ? <Text style={styles.errorText}>{String(addressesError)}</Text> : null}

            <View style={styles.addressListWrap}>
              <ScrollView showsVerticalScrollIndicator={false} bounces={false} nestedScrollEnabled>
                {!loadingAddresses && !addressesError && (!sortedAddresses || sortedAddresses.length === 0) ? (
                  <Text style={styles.emptyAddressText}>{t('shopping.no_address')}</Text>
                ) : null}

                {sortedAddresses.map(item => {
                  const addressId = item?.shipping_address_id ?? item?.address_id ?? item?.id;
                  const key = addressId ?? item?.place_id ?? item?.fullname ?? Math.random().toString();
                  const title = item?.address_type || item?.title || t('shopping.address');
                  const fullName = item?.fullname || item?.full_name || item?.name || '';
                  const phone = item?.mobile || item?.phone || '';
                  const line1 = getLine1(item);
                  const line2 = getLine2(item);
                  const cityCountryPostcode = getCityCountryPostcode(item);
                  const isSelected = selectedAddressId !== null && String(selectedAddressId) === String(addressId);
                  const isDefault = String(item?.default_address ?? item?.is_default ?? '0') === '1';
                  const isSetting = settingDefaultId !== null && String(settingDefaultId) === String(addressId);

                  return (
                    <View key={String(key)} style={[styles.addressCard, isSelected ? styles.addressCardSelected : null]}>
                      <View style={styles.addressTop}>
                        <Text style={styles.addressTitle}>{String(title)}</Text>
                        <Pressable onPress={() => prefillEditAddress(item)}>
                          <Text style={styles.edit}>{t('shopping.edit')}</Text>
                        </Pressable>
                      </View>

                      <View style={styles.addressBody}>
                        {fullName ? <Text style={styles.addressText}>{String(fullName)}</Text> : null}
                        {phone ? <Text style={[styles.addressText, styles.addressPhone]}>{String(phone)}</Text> : null}
                        {line1 ? <Text style={styles.addressText}>{String(line1)}</Text> : null}
                        {line2 ? <Text style={styles.addressText}>{String(line2)}</Text> : null}
                        {cityCountryPostcode ? <Text style={styles.addressText}>{String(cityCountryPostcode)}</Text> : null}
                      </View>

                      <View style={styles.addressBottom}>
                        <Pressable
                          disabled={isDefault || isSetting}
                          onPress={() => {
                            if (addressId === undefined || addressId === null || String(addressId).trim() === '') {
                              showToast(t('shopping.address_id_missing'));
                              return;
                            }
                            if (!isDefault) {
                              onPressDeliverHere(item);
                            }
                          }}>
                          <Text style={[styles.deliver, isDefault ? styles.deliverDefault : null]}>
                            {isSetting ? t('shopping.updating') : isDefault ? t('shopping.default') : t('shopping.deliver_here')}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </View>

            <Pressable
              style={styles.addBtn}
              onPress={() => {
                resetAddAddressForm();
                setAddAddressVisible(true);
              }}>
              <Text style={styles.addBtnText}>{t('shopping.add_new_address')}</Text>
            </Pressable>

            <View style={styles.cartCard}>
              <Cart navigation={navigation} />
            </View>

            <PrimaryButton
              title={t('shopping.checkout')}
              onPress={() => {
                if (!selectedAddressId) {
                  showToast(t('shopping.please_select_an_address'));
                  return;
                }
                const selected = addresses.find(a => {
                  const id = a?.shipping_address_id ?? a?.address_id ?? a?.id;
                  return String(id) === String(selectedAddressId);
                });
                navigation?.navigate?.('Payment', {address: selected, address_id: selectedAddressId});
              }}
              style={styles.checkoutBtn}
            />
          </ScrollView>

          <Modal
            visible={addAddressVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setAddAddressVisible(false)}>
            <View style={styles.modalOverlay}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>{t('shopping.add_edit_address')}</Text>

                <Text style={styles.modalLabel}>{t('shopping.first_name')}</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder={t('shopping.enter_first_name')}
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>{t('shopping.last_name')}</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={lastName}
                    onChangeText={setLastName}
                    placeholder={t('shopping.enter_last_name')}
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>{t('shopping.address')}</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={address1}
                    onChangeText={setAddress1}
                    placeholder={t('shopping.enter_address')}
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>{t('shopping.city')}</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={city}
                    onChangeText={setCity}
                    placeholder={t('shopping.enter_city')}
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>{t('shopping.country')}</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={country}
                    onChangeText={setCountry}
                    placeholder={t('shopping.enter_country')}
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>{t('shopping.phone_number')}</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={phoneNo}
                    onChangeText={setPhoneNo}
                    placeholder={t('shopping.enter_phone_number')}
                    placeholderTextColor={'#9A9A9A'}
                    keyboardType="phone-pad"
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>{t('shopping.zipcode')}</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={zipcode}
                    onChangeText={setZipcode}
                    placeholder={t('shopping.enter_zipcode')}
                    placeholderTextColor={'#9A9A9A'}
                    keyboardType="number-pad"
                    style={styles.modalInput}
                  />
                </View>

                <View style={styles.modalBtnRow}>
                  <Pressable
                    style={styles.modalCancelBtn}
                    onPress={() => {
                      if (addingAddress) {
                        return;
                      }
                      setAddAddressVisible(false);
                      resetAddAddressForm();
                    }}>
                    <Text style={styles.modalCancelText}>{t('shopping.cancel')}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.modalSaveBtn}
                    onPress={() => {
                      if (addingAddress) {
                        return;
                      }
                      onSubmitAddAddress();
                    }}>
                    <Text style={styles.modalSaveText}>{addingAddress ? t('shopping.submitting') : t('shopping.submit')}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          <Footer activeTab={'Cart'} />
        </View>
      </ScreenWrapper>
    );
  };

  export default Deliveryaddress;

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
    stepsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: hp(1.8),
    },
    stepWrap: {
      alignItems: 'center',
      width: wp(20),
    },
    stepCircle: {
      width: wp(18),
      height: wp(18),
      borderRadius: wp(9),
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderStyle: 'dashed',
    },
    stepCircleActive: {
      borderColor: '#F08B3A',
      backgroundColor: '#FFF4EC',
    },
    stepCircleInactive: {
      borderColor: '#D8D8D8',
      backgroundColor: '#F1F1F1',
    },
    stepLabelActive: {
      color: '#F08B3A',
    },
    stepLabelInactive: {
      color: '#9A9A9A',
    },
    stepIcon: {
      width: wp(7.5),
      height: wp(7.5),
      resizeMode: 'contain',
    },
    stepName: {
      marginTop: hp(0.6),
      fontSize: fp(1.15),
      fontWeight: '800',
      textAlign: 'center',
    },
    stepIconInactive: {
      opacity: 0.35,
    },
    stepFallback: {
      fontSize: fp(1.6),
      fontWeight: '900',
    },
    sectionTitle: {
      fontSize: fp(1.8),
      fontWeight: '900',
      color: '#333333',
    },
    sectionHint: {
      marginTop: hp(0.6),
      marginBottom: hp(1.2),
      fontSize: fp(1.15),
      fontWeight: '600',
      color: '#8A8A8A',
    },
    loaderRow: {
      marginTop: hp(1),
      marginBottom: hp(1.2),
      alignItems: 'center',
      justifyContent: 'center',
    },
    errorText: {
      marginTop: hp(1),
      marginBottom: hp(1.2),
      textAlign: 'center',
      fontSize: fp(1.2),
      fontWeight: '800',
      color: '#D32F2F',
    },
    emptyAddressText: {
      marginTop: hp(1),
      marginBottom: hp(1.2),
      textAlign: 'center',
      fontSize: fp(1.2),
      fontWeight: '800',
      color: '#9A9A9A',
    },
    addressCard: {
      backgroundColor: '#FFFFFF',
      borderRadius: wp(3),
      borderWidth: 1,
      borderColor: '#E7E7E7',
      marginBottom: hp(1.4),
      overflow: 'hidden',
    },
    addressCardSelected: {
      borderColor: '#F08B3A',
    },
    addressListWrap: {
      maxHeight: hp(26),
    },
    cartCard: {
      marginTop: hp(1.4),
      backgroundColor: '#FFFFFF',
      borderRadius: wp(3),
      borderWidth: 1,
      borderColor: '#E7E7E7',
      overflow: 'hidden',
      marginBottom: hp(1.6),
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      justifyContent: 'center',
      paddingHorizontal: wp(6),
    },
    modalCard: {
      backgroundColor: '#FFFFFF',
      borderRadius: wp(4),
      paddingHorizontal: wp(5),
      paddingVertical: hp(2.2),
    },
    modalTitle: {
      fontSize: fp(1.6),
      fontWeight: '900',
      color: '#333333',
      marginBottom: hp(1.2),
      textAlign: 'center',
    },
    modalLabel: {
      marginTop: hp(0.9),
      fontSize: fp(1.1),
      fontWeight: '800',
      color: '#333333',
    },
    modalInputWrap: {
      marginTop: hp(0.7),
      borderWidth: 1,
      borderColor: '#E7E7E7',
      borderRadius: wp(2.6),
      paddingHorizontal: wp(3),
      backgroundColor: '#FFFFFF',
    },
    modalInput: {
      height: hp(5.2),
      paddingVertical: 0,
      fontSize: fp(1.2),
      fontWeight: '700',
      color: '#111111',
    },
    modalBtnRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: hp(2),
    },
    modalCancelBtn: {
      flex: 1,
      marginRight: wp(2),
      height: hp(5.4),
      borderRadius: wp(3),
      borderWidth: 1,
      borderColor: '#E7E7E7',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#FFFFFF',
    },
    modalCancelText: {
      fontSize: fp(1.25),
      fontWeight: '900',
      color: '#333333',
    },
    modalSaveBtn: {
      flex: 1,
      marginLeft: wp(2),
      height: hp(5.4),
      borderRadius: wp(3),
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#F08B3A',
    },
    modalSaveText: {
      fontSize: fp(1.25),
      fontWeight: '900',
      color: '#FFFFFF',
    },
    addressTop: {
      paddingHorizontal: wp(4),
      paddingVertical: hp(1.2),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    addressTitle: {
      fontSize: fp(1.45),
      fontWeight: '900',
      color: '#333333',
    },
    edit: {
      fontSize: fp(1.25),
      fontWeight: '800',
      color: '#F08B3A',
    },
    addressBody: {
      paddingHorizontal: wp(4),
      paddingBottom: hp(1.2),
      borderTopWidth: 1,
      borderTopColor: '#EFEFEF',
    },
    addressText: {
      marginTop: hp(0.6),
      fontSize: fp(1.2),
      fontWeight: '600',
      color: '#666666',
    },
    addressPhone: {
      color: '#333333',
    },
    addressBottom: {
      borderTopWidth: 1,
      borderTopColor: '#EFEFEF',
      paddingHorizontal: wp(4),
      paddingVertical: hp(1.1),
      alignItems: 'flex-end',
    },
    deliver: {
      fontSize: fp(1.2),
      fontWeight: '900',
      color: '#F08B3A',
    },
    deliverDefault: {
      color: '#333333',
    },
    addBtn: {
      marginTop: hp(1.2),
      marginBottom: hp(2),
      borderWidth: 1,
      borderColor: '#F4B24A',
      borderRadius: wp(3.5),
      height: hp(6.0),
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#FFFFFF',
      zIndex: 2,
      elevation: 2,
    },
    addBtnText: {
      color: '#F4B24A',
      fontSize: fp(1.45),
      fontWeight: '900',
    },
    summary: {
      backgroundColor: '#FFFFFF',
      borderRadius: wp(3),
      borderWidth: 1,
      borderColor: '#E7E7E7',
      paddingHorizontal: wp(4),
      paddingVertical: hp(1.6),
      marginBottom: hp(2),
    },
    itemRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: hp(1.4),
    },
    itemLeft: {
      flex: 1,
      paddingRight: wp(3),
    },
    itemName: {
      fontSize: fp(1.35),
      fontWeight: '900',
      color: '#222222',
    },
    itemSub: {
      marginTop: hp(0.25),
      fontSize: fp(1.1),
      fontWeight: '600',
      color: '#9A9A9A',
    },
    itemRight: {
      alignItems: 'flex-end',
      justifyContent: 'space-between',
    },
    itemPrice: {
      fontSize: fp(1.35),
      fontWeight: '900',
      color: '#111111',
    },
    qtyPill: {
      marginTop: hp(0.8),
      flexDirection: 'row',
      borderWidth: 1,
      borderColor: '#E7E7E7',
      borderRadius: wp(2),
      paddingHorizontal: wp(2.2),
      paddingVertical: hp(0.4),
      alignItems: 'center',
      backgroundColor: '#FAFAFA',
    },
    qtyBtn: {
      paddingHorizontal: wp(1.2),
      paddingVertical: hp(0.2),
    },
    qtyText: {
      fontSize: fp(1.2),
      fontWeight: '900',
      color: '#333333',
      marginHorizontal: wp(1.2),
    },
    dash: {
      height: 1,
      backgroundColor: '#EDEDED',
      marginVertical: hp(1.2),
    },
    billTitle: {
      fontSize: fp(1.35),
      fontWeight: '900',
      color: '#333333',
      marginBottom: hp(0.8),
    },
    billRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: hp(0.6),
    },
    billLeft: {
      fontSize: fp(1.15),
      fontWeight: '700',
      color: '#666666',
    },
    billRight: {
      fontSize: fp(1.15),
      fontWeight: '800',
      color: '#333333',
    },
    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: hp(1.2),
    },
    totalLeft: {
      fontSize: fp(1.3),
      fontWeight: '900',
      color: '#333333',
    },
    totalRight: {
      fontSize: fp(1.3),
      fontWeight: '900',
      color: '#111111',
    },
    checkoutBtn: {
      backgroundColor: '#E0A100',
      height: hp(5.5),
      borderRadius: wp(2.5),
    },
  });
