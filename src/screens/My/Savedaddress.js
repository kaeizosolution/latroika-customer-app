import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
  Pressable,
} from 'react-native';
import ScreenWrapper from '../../components/screenwrapper';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';

const ADDRESSES_API_URL = `${APIURL}/customer/profile/addresses`;
const SET_DEFAULT_ADDRESS_API_URL = `${APIURL}/customer/profile/set-default-address`;
const ADD_ADDRESS_API_URL = `${APIURL}/customer/profile/add_address`;

const Savedaddress = ({navigation, route}) => {
  const avatarSource = useMemo(() => {
    return {
      uri: 'https://i.pravatar.cc/200',
    };
  }, []);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [addresses, setAddresses] = useState([]);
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

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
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

  const onSubmitAddAddress = async () => {
    const f = String(firstName || '').trim();
    const l = String(lastName || '').trim();
    const a = String(address1 || '').trim();
    const c = String(city || '').trim();
    const co = String(country || '').trim();
    const m = String(phoneNo || '').trim();
    const z = String(zipcode || '').trim();

    if (!f) {
      showToast('First Name is required');
      return;
    }
    if (!l) {
      showToast('Last Name is required');
      return;
    }
    if (!a) {
      showToast('Address is required');
      return;
    }
    if (!c) {
      showToast('City is required');
      return;
    }
    if (!co) {
      showToast('Country is required');
      return;
    }
    if (!m) {
      showToast('Phone No is required');
      return;
    }
    if (!z) {
      showToast('Ziicode is required');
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
        showToast(isEdit ? 'Address Updated Successfully' : data?.MSG || data?.message || 'Address added');
        setAddAddressVisible(false);
        resetAddAddressForm();

        try {
          setLoading(true);
          setError('');
          const listData = await postGetAddresses();
          const list = listData?.DATA ?? listData?.data ?? [];
          setAddresses(Array.isArray(list) ? list : []);
        } catch (e) {
          showToast(e?.message || 'Failed to refresh addresses');
        } finally {
          setLoading(false);
        }
        return;
      }

      showToast(data?.MSG || data?.message || 'Failed to add address');
    } catch (e) {
      showToast(e?.message || 'Failed to add address');
    } finally {
      setAddingAddress(false);
    }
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

  const onPressDeliverHere = async item => {
    const addressId = item?.shipping_address_id ?? item?.address_id ?? item?.id;
    if (!addressId) {
      showToast('Address id missing');
      return;
    }

    try {
      setSettingDefaultId(String(addressId));
      const data = await postSetDefaultAddress(addressId);
      const statusStr = String(data?.STATUS ?? data?.status);

      if (statusStr === '1') {
        showToast('New Default address updated');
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

  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const data = await postGetAddresses();
        const list = data?.DATA ?? data?.data ?? [];
        if (isMounted) {
          setAddresses(Array.isArray(list) ? list : []);
        }
      } catch (e) {
        if (isMounted) {
          setError(e?.message || 'Failed to load addresses');
          setAddresses([]);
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

  const getCityCountryPostcode = item => {
    const city = item?.city;
    const country = item?.country;
    const postcode = item?.postcode || item?.pincode || item?.zip;
    return [city, country, postcode].filter(Boolean).join(', ');
  };

  return (
    <ScreenWrapper backgroundColor={'#F5F5F5'} barStyle={'light-content'} topColor={'#1E1A18'} bottomColor={'#FFFFFF'}>
      <View style={styles.root}>
        <Header title={'Profile'} onBack={() => navigation?.goBack?.()} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}>
          <View style={styles.card}>
            <View style={styles.avatarWrap}>
              <Image source={avatarSource} style={styles.avatar} />
            </View>

            <Text style={styles.name}>Mark Jecno</Text>
            <Text style={styles.email}>mark-jecno@gmail.com</Text>

            <View style={styles.tabs}>
              <Pressable onPress={() => navigation?.navigate?.('Profile')}>
                <Text style={styles.tab}>Change Profile</Text>
              </Pressable>
              <Pressable onPress={() => navigation?.navigate?.('Order')}>
                <Text style={styles.tab}>My Order</Text>
              </Pressable>
              <Pressable onPress={() => navigation?.navigate?.('Savedaddress')}>
                <Text style={[styles.tab, styles.tabActive]}>Saved Address</Text>
              </Pressable>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Saved Address</Text>

          {loading ? (
            <View style={styles.loaderRow}>
              <ActivityIndicator />
            </View>
          ) : null}

          {!loading && error ? <Text style={styles.errorText}>{error}</Text> : null}

          {addresses.map(item => {
            const key = item?.shipping_address_id ?? item?.id ?? item?.place_id ?? item?.fullname ?? Math.random().toString();
            const title = item?.address_type || item?.title || 'Address';
            const fullName = item?.fullname || item?.full_name || item?.name || '';
            const phone = item?.mobile || item?.phone || '';
            const email = item?.email || '';
            const line1 = getLine1(item);
            const line2 = getLine2(item);
            const cityCountryPostcode = getCityCountryPostcode(item);
            const isDefault = String(item?.default_address ?? item?.is_default ?? '0') === '1';
            const addressId = item?.shipping_address_id ?? item?.address_id ?? item?.id;
            const isSetting = settingDefaultId !== null && String(settingDefaultId) === String(addressId);

            return (
              <View key={String(key)} style={styles.addressCard}>
                <View style={styles.addressTop}>
                  <Text style={styles.addressTitle}>{String(title)}</Text>
                  <Pressable onPress={() => prefillEditAddress(item)}>
                    <Text style={styles.edit}>Edit</Text>
                  </Pressable>
                </View>

                <View style={styles.addressBody}>
                  {fullName ? <Text style={styles.addressText}>{String(fullName)}</Text> : null}
                  {phone || email ? (
                    <Text style={[styles.addressText, styles.addressPhone]}>
                      {String(phone || '')}{phone && email ? ', ' : ''}{String(email || '')}
                    </Text>
                  ) : null}

                  {line1 ? <Text style={styles.addressText}>{String(line1)}</Text> : null}
                  {line2 ? <Text style={styles.addressText}>{String(line2)}</Text> : null}
                  {cityCountryPostcode ? <Text style={styles.addressText}>{String(cityCountryPostcode)}</Text> : null}
                </View>

                <View style={styles.addressBottom}>
                  <Pressable
                    disabled={isDefault || isSetting}
                    onPress={() => {
                      if (!isDefault) {
                        onPressDeliverHere(item);
                      }
                    }}>
                    <Text style={[styles.deliver, isDefault && styles.deliverDefault]}>
                      {isSetting ? 'Updating...' : isDefault ? 'Default' : 'Deliver Here'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}

          <Pressable
            style={styles.addBtn}
            onPress={() => {
              resetAddAddressForm();
              setAddAddressVisible(true);
            }}>
            <Text style={styles.addBtnText}>Add New Address</Text>
          </Pressable>

          <Modal
            visible={addAddressVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setAddAddressVisible(false)}>
            <View style={styles.modalOverlay}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>Add Edit Address</Text>

                <Text style={styles.modalLabel}>First Name</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder="Enter first name"
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>Last Name</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={lastName}
                    onChangeText={setLastName}
                    placeholder="Enter last name"
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>Address</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={address1}
                    onChangeText={setAddress1}
                    placeholder="Enter Address"
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>City</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={city}
                    onChangeText={setCity}
                    placeholder="Enter City Name"
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>Country</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={country}
                    onChangeText={setCountry}
                    placeholder="enter your country name"
                    placeholderTextColor={'#9A9A9A'}
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>Phone No</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={phoneNo}
                    onChangeText={setPhoneNo}
                    placeholder="Enter your phone number"
                    placeholderTextColor={'#9A9A9A'}
                    keyboardType="phone-pad"
                    style={styles.modalInput}
                  />
                </View>

                <Text style={styles.modalLabel}>Ziicode</Text>
                <View style={styles.modalInputWrap}>
                  <TextInput
                    value={zipcode}
                    onChangeText={setZipcode}
                    placeholder="Enter your Zip"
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
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={styles.modalSaveBtn}
                    onPress={() => {
                      if (addingAddress) {
                        return;
                      }
                      onSubmitAddAddress();
                    }}>
                    <Text style={styles.modalSaveText}>{addingAddress ? 'Submitting...' : 'Submit'}</Text>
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

export default Savedaddress;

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
    paddingBottom: hp(2.2),
  },
  avatarWrap: {
    alignItems: 'center',
  },
  avatar: {
    width: wp(20),
    height: wp(20),
    borderRadius: wp(10),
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
  sectionTitle: {
    marginTop: hp(2),
    marginBottom: hp(1.2),
    fontSize: fp(1.8),
    fontWeight: '800',
    color: '#444444',
  },
  addressCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    marginBottom: hp(1.4),
    overflow: 'hidden',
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
    color: '#0A8F1E',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp(6),
    paddingVertical: hp(2),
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
    marginTop: hp(1.2),
    fontSize: fp(1.2),
    fontWeight: '800',
    color: '#111111',
  },
  modalInputWrap: {
    marginTop: hp(0.7),
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: wp(10),
    paddingHorizontal: wp(4),
    height: hp(5.6),
    justifyContent: 'center',
  },
  modalInput: {
    paddingVertical: 0,
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#111111',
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
  addBtn: {
    marginTop: hp(3),
    borderWidth: 1,
    borderColor: '#F4B24A',
    borderRadius: wp(3.5),
    height: hp(6.0),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  addBtnText: {
    color: '#F4B24A',
    fontSize: fp(1.45),
    fontWeight: '900',
  },
});
