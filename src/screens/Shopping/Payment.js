import React, {useCallback, useEffect, useMemo, useState} from 'react';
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
import {CardField, useStripe} from '@stripe/stripe-react-native';
import ScreenWrapper from '../../components/screenwrapper';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import Cart from '../../components/Cart';
import {useTranslation} from 'react-i18next';
import {
  ACCOUNT_SELECTED_ICON,
  ADDRESS_BLACK_ICON,
  ADDRESS_SELECTED_ICON,
  PAYMENT_BLACK_ICON,
  PAYMENT_SELECTED_ICON,
  CONFIRM_BLACK_ICON,
} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';

const ADDRESSES_API_URL = `${APIURL}/customer/profile/addresses`;
const PLACE_ORDER_API_URL = `${APIURL}/customer/order/place-order`;
const CREATE_PAYMENT_INTENT_API_URL = `${APIURL}/customer/order/create_payment_intent`;

const CARD_FIELD_STYLE = {
  backgroundColor: '#FFFFFF',
  borderRadius: 8,
  textColor: '#333333',
  placeholderColor: '#9A9A9A',
  borderWidth: 1,
  borderColor: '#E7E7E7',
  fontSize: 14,
};

const isApiSuccess = data => {
  const statusStr = String(data?.status ?? '').toLowerCase();
  return Boolean(
    data?.STATUS === true ||
      statusStr === 'true' ||
      statusStr === 'success' ||
      Number(data?.status) === 1 ||
      Number(data?.STATUS) === 1,
  );
};

const Payment = ({navigation, route}) => {
  const {t, i18n} = useTranslation();
  const {confirmPayment} = useStripe();

  const steps = useMemo(
    () => [
      {key: 'Account', active: true, iconActive: ACCOUNT_SELECTED_ICON, iconInactive: ACCOUNT_SELECTED_ICON},
      {key: 'Address', active: true, iconActive: ADDRESS_SELECTED_ICON, iconInactive: ADDRESS_BLACK_ICON},
      {key: 'Payment', active: true, iconActive: PAYMENT_SELECTED_ICON, iconInactive: PAYMENT_BLACK_ICON},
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
  }, [i18n?.language, t]);

  const paymentMethods = useMemo(
    () => [
      {key: 'card', label: t('shopping.payment_method_card')},
      {key: 'cod', label: t('shopping.payment_method_cod')},
    ],
    [t],
  );

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('card');
  const [expandedPaymentMethod, setExpandedPaymentMethod] = useState('card');
  const [cardComplete, setCardComplete] = useState(false);

  const selectPaymentMethod = useCallback(key => {
    setSelectedPaymentMethod(key);
    setExpandedPaymentMethod(key);
  }, []);

  const [defaultAddress, setDefaultAddress] = useState(null);
  const [loadingDefaultAddress, setLoadingDefaultAddress] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);

  const [comment, setComment] = useState('');
  const [commentModalVisible, setCommentModalVisible] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');

  const [discount, setDiscount] = useState(0);

  const showToast = useCallback(msg => {
    const text = String(msg ?? '');
    if (Platform.OS === 'android') {
      ToastAndroid.show(text, ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', text);
  }, []);

  const getAddressListFromPayload = payload => {
    if (!payload) {
      return [];
    }
    const candidates = [payload?.DATA, payload?.data, payload?.addresses, payload?.address, payload?.result, payload?.RESULT];
    for (const c of candidates) {
      if (Array.isArray(c)) {
        return c;
      }
      if (c && typeof c === 'object' && Array.isArray(c?.data)) {
        return c.data;
      }
    }
    return [];
  };

  const fetchDefaultAddress = useCallback(async () => {
    try {
      setLoadingDefaultAddress(true);
      const form = new FormData();
      form.append('default', '1');

      const res = await fetch(ADDRESSES_API_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        body: form,
      });

      const contentType = res.headers.get('content-type') || '';
      const rawText = await res.text();
      let data;
      if (contentType.toLowerCase().includes('application/json')) {
        data = rawText ? JSON.parse(rawText) : {};
      } else {
        data = {};
      }

      if (!res.ok) {
        throw new Error(data?.MSG || data?.message || `Request failed (${res.status})`);
      }

      const list = getAddressListFromPayload(data);
      const first = list?.[0] || null;
      setDefaultAddress(first);
    } catch (e) {
      setDefaultAddress(null);
      showToast(e?.message || t('shopping.unable_to_load_default_address'));
    } finally {
      setLoadingDefaultAddress(false);
    }
  }, [showToast, t]);

  useEffect(() => {
    fetchDefaultAddress();
    const unsub = navigation?.addListener?.('focus', () => {
      fetchDefaultAddress();
    });
    return () => {
      if (typeof unsub === 'function') {
        unsub();
      }
    };
  }, [fetchDefaultAddress, navigation]);

  const addressFromRoute = route?.params?.address;
  const activeAddress = addressFromRoute || defaultAddress;

  const addressId =
    activeAddress?.shipping_address_id ||
    activeAddress?.address_id ||
    activeAddress?.id ||
    activeAddress?.user_address_id ||
    activeAddress?.profile_address_id;

  const name =
    String(activeAddress?.fullname || activeAddress?.full_name || activeAddress?.name || '').trim() ||
    [String(activeAddress?.first_name || '').trim(), String(activeAddress?.last_name || '').trim()].filter(Boolean).join(' ');

  const addressLine1 = String(
    activeAddress?.address_1 || activeAddress?.address1 || activeAddress?.address || activeAddress?.shipping_address || '',
  ).trim();
  const city = String(activeAddress?.city || activeAddress?.town || '').trim();
  const country = String(activeAddress?.country || activeAddress?.state || '').trim();
  const postcode = String(activeAddress?.zipcode || activeAddress?.zip || activeAddress?.postcode || activeAddress?.pincode || '').trim();
  const cityCountryPostcode = [city, country, postcode].filter(Boolean).join(', ');
  const phone = String(activeAddress?.phone || activeAddress?.mobile || '').trim();

  const postForm = useCallback(async (url, form) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
      },
      body: form,
    });

    const contentType = res.headers.get('content-type') || '';
    const rawText = await res.text();
    let data;
    if (contentType.toLowerCase().includes('application/json')) {
      data = rawText ? JSON.parse(rawText) : {};
    } else {
      data = {};
    }

    if (!res.ok) {
      throw new Error(data?.MSG || data?.message || `Request failed (${res.status})`);
    }

    return data;
  }, []);

  const onPlaceOrder = useCallback(async () => {
    try {
      if (!addressId) {
        showToast(t('shopping.please_select_delivery_address'));
        return;
      }

      if (selectedPaymentMethod === 'card' && !cardComplete) {
        showToast(t('shopping.please_enter_card_details'));
        return;
      }

      setPlacingOrder(true);

      let payment_method = 'COD';
      let payment_intent_id = '';

      if (selectedPaymentMethod === 'card') {
        payment_method = 'STRIPE';

        const intentForm = new FormData();
        intentForm.append('address_id', String(addressId));
        intentForm.append('discount', String(Number(discount ?? 0) || 0));

        const intentData = await postForm(CREATE_PAYMENT_INTENT_API_URL, intentForm);
        if (!isApiSuccess(intentData)) {
          throw new Error(intentData?.MSG || intentData?.message || t('shopping.unable_to_create_payment_intent'));
        }

        const intentPayload = Array.isArray(intentData?.DATA) ? intentData.DATA[0] : intentData?.DATA;
        const clientSecret = intentPayload?.client_secret;
        payment_intent_id = String(intentPayload?.payment_intent_id || '');

        if (!clientSecret) {
          throw new Error(t('shopping.unable_to_create_payment_intent'));
        }

        const {paymentIntent, error} = await confirmPayment(clientSecret, {paymentMethodType: 'Card'});
        if (error) {
          throw new Error(error?.message || t('shopping.payment_failed'));
        }
        if (String(paymentIntent?.status || '').toLowerCase() !== 'succeeded') {
          throw new Error(t('shopping.payment_failed'));
        }
      }

      const form = new FormData();
      form.append('address_id', String(addressId));
      form.append('payment_method', payment_method);
      form.append('comment', String(comment || '').trim());
      form.append('discount', String(Number(discount ?? 0) || 0));
      if (payment_intent_id) {
        form.append('payment_intent_id', payment_intent_id);
      }

      const data = await postForm(PLACE_ORDER_API_URL, form);
      if (!isApiSuccess(data)) {
        throw new Error(data?.MSG || data?.message || t('shopping.unable_to_place_order'));
      }

      const orderPayload = data?.DATA ?? data?.data ?? data;
      const orderId =
        orderPayload?.order_id ??
        orderPayload?.id ??
        orderPayload?.orderId ??
        orderPayload?.orderID ??
        orderPayload?.order_no ??
        orderPayload?.order_number ??
        orderPayload?.orderNumber;

      navigation?.navigate?.('Confirmorder', {
        order: orderPayload,
        order_id: orderId,
        address: activeAddress,
        payment_method,
      });
    } catch (e) {
      showToast(e?.message || t('shopping.unable_to_place_order'));
    } finally {
      setPlacingOrder(false);
    }
  }, [
    activeAddress,
    addressId,
    cardComplete,
    comment,
    confirmPayment,
    discount,
    navigation,
    postForm,
    selectedPaymentMethod,
    showToast,
    t,
  ]);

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
                      <Image source={iconSrc} style={[styles.stepIcon, !isActive && styles.stepIconInactive]} />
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

          <Text style={styles.sectionTitle}>{t('shopping.choose_payment_method')}</Text>
          <Text style={styles.sectionHint}>{t('shopping.payment_method_hint')}</Text>

          <View style={styles.card}>
            {paymentMethods.map((m, idx) => {
              const isExpanded = String(expandedPaymentMethod) === String(m.key);
              return (
                <View
                  key={m.key}
                  style={[styles.accordionItem, idx === paymentMethods.length - 1 ? styles.accordionItemLast : null]}>
                  <Pressable style={styles.accordionHeader} onPress={() => selectPaymentMethod(m.key)}>
                    <Text style={styles.accordionHeaderText}>{m.label}</Text>
                    <Text style={styles.accordionChevron}>{isExpanded ? '⌃' : '⌄'}</Text>
                  </Pressable>

                  {isExpanded ? (
                    <View style={styles.accordionBody}>
                      {m.key === 'card' ? (
                        <>
                          <View style={[styles.methodPill, styles.methodPillActive]}>
                            <View style={[styles.methodRadioOuter, styles.methodRadioOuterActive]}>
                              <View style={styles.methodRadioInner} />
                            </View>
                            <Text style={styles.methodLabel}>{m.label}</Text>
                          </View>

                          <CardField
                            postalCodeEnabled={false}
                            placeholders={{
                              number: t('shopping.card_number_placeholder'),
                              expiration: 'MM/YY',
                              cvc: 'CVC',
                            }}
                            cardStyle={CARD_FIELD_STYLE}
                            style={styles.cardField}
                            onCardChange={details => setCardComplete(Boolean(details?.complete))}
                          />
                        </>
                      ) : (
                        <Text style={styles.codHintText}>{t('shopping.payment_method_cod_hint')}</Text>
                      )}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>

          <View style={styles.deliveryCard}>
            <View style={styles.deliveryHeaderRow}>
              <Text style={styles.deliveryTitle}>{t('shopping.delivery_address')}</Text>
              <Pressable
                onPress={() => {
                  navigation?.navigate?.('Deliveryaddress', {...(route?.params || {}), address: activeAddress, address_id: addressId});
                }}>
                <Text style={styles.change}>{t('shopping.change')}</Text>
              </Pressable>
            </View>

            {loadingDefaultAddress ? (
              <View style={styles.addressLoaderRow}>
                <ActivityIndicator color={'#F08B3A'} size={'small'} />
              </View>
            ) : null}

            {name ? <Text style={styles.deliveryText}>{name}</Text> : null}
            {addressLine1 ? <Text style={styles.deliveryText}>{addressLine1}</Text> : null}
            {cityCountryPostcode ? <Text style={styles.deliveryText}>{cityCountryPostcode}</Text> : null}
            {phone ? <Text style={styles.deliveryText}>{phone}</Text> : null}
          </View>

          <View style={styles.commentCard}>
            <Text style={styles.commentTitle}>{t('shopping.comment')}</Text>
            <Text style={styles.commentText}>{comment ? String(comment) : t('shopping.no_comment')}</Text>
            <Pressable
              style={styles.addCommentBtn}
              onPress={() => {
                setCommentDraft(String(comment || ''));
                setCommentModalVisible(true);
              }}>
              <Text style={styles.addCommentText}>{t('shopping.add_comment')}</Text>
            </Pressable>
          </View>

          <View style={styles.cartSection}>
            <Cart navigation={navigation} showCoupon onDiscountChange={setDiscount} />
          </View>

          <Pressable style={[styles.placeOrderBtn, placingOrder ? styles.placeOrderBtnDisabled : null]} onPress={onPlaceOrder} disabled={placingOrder}>
            {placingOrder ? (
              <ActivityIndicator color={'#FFFFFF'} size={'small'} />
            ) : (
              <Text style={styles.placeOrderText}>{t('shopping.place_order')}</Text>
            )}
          </Pressable>
        </ScrollView>

        <Modal
          visible={commentModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setCommentModalVisible(false)}>
          <View style={styles.commentOverlay}>
            <View style={styles.commentModalCard}>
              <Text style={styles.commentModalTitle}>{t('shopping.add_comment')}</Text>
              <TextInput
                value={commentDraft}
                onChangeText={setCommentDraft}
                placeholder={t('shopping.enter_comment')}
                multiline
                style={styles.commentInput}
                textAlignVertical="top"
              />
              <View style={styles.commentBtnRow}>
                <Pressable
                  style={styles.commentCancelBtn}
                  onPress={() => {
                    setCommentModalVisible(false);
                  }}>
                  <Text style={styles.commentCancelText}>{t('shopping.cancel')}</Text>
                </Pressable>
                <Pressable
                  style={styles.commentAddBtn}
                  onPress={() => {
                    setComment(String(commentDraft || '').trim());
                    setCommentModalVisible(false);
                  }}>
                  <Text style={styles.commentAddText}>{t('shopping.add_comment')}</Text>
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

export default Payment;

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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    overflow: 'hidden',
    marginBottom: hp(2),
  },
  accordionItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#EFEFEF',
  },
  accordionItemLast: {
    borderBottomWidth: 0,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp(5),
    paddingVertical: hp(1.6),
    backgroundColor: '#FAFAFA',
  },
  accordionHeaderText: {
    fontSize: fp(1.3),
    fontWeight: '900',
    color: '#222222',
  },
  accordionChevron: {
    fontSize: fp(1.6),
    fontWeight: '900',
    color: '#8A8A8A',
  },
  accordionBody: {
    paddingHorizontal: wp(5),
    paddingTop: hp(1.4),
    paddingBottom: hp(1.8),
    backgroundColor: '#FFFFFF',
  },
  codHintText: {
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#7A7A7A',
  },
  cardField: {
    height: hp(7.0),
    marginTop: hp(1.2),
    marginHorizontal: -wp(2.5),
  },
  methodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.0),
    backgroundColor: '#FAFAFA',
  },
  methodPillActive: {
    backgroundColor: '#FAFAFA',
  },
  methodRadioOuter: {
    width: wp(5.2),
    height: wp(5.2),
    borderRadius: wp(2.6),
    borderWidth: 1,
    borderColor: '#CFCFCF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
    backgroundColor: '#FFFFFF',
  },
  methodRadioOuterActive: {
    borderColor: '#F08B3A',
  },
  methodRadioInner: {
    width: wp(2.8),
    height: wp(2.8),
    borderRadius: wp(1.4),
    backgroundColor: '#F08B3A',
  },
  methodLabel: {
    flex: 1,
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#7A7A7A',
  },
  label: {
    marginBottom: hp(0.7),
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#333333',
  },
  input: {
    marginBottom: hp(1.4),
  },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: hp(0.8),
  },
  cancelBtn: {
    width: '46%',
    height: hp(5.2),
    borderRadius: wp(10),
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#F4F4F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#F08B3A',
  },
  submitBtn: {
    width: '46%',
    height: hp(5.2),
    borderRadius: wp(10),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  change: {
    fontSize: fp(1.15),
    fontWeight: '900',
    color: '#F08B3A',
  },
  deliveryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.4),
    marginBottom: hp(1.2),
  },
  deliveryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp(0.6),
  },
  deliveryTitle: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#111111',
  },
  deliveryText: {
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#666666',
    marginBottom: hp(0.4),
  },
  commentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.4),
    marginBottom: hp(1.2),
  },
  commentTitle: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#111111',
    marginBottom: hp(0.6),
  },
  commentText: {
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#666666',
    lineHeight: fp(1.7),
  },
  addCommentBtn: {
    marginTop: hp(1.0),
    height: hp(4.8),
    borderRadius: wp(10),
    borderWidth: 1,
    borderColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF4EC',
  },
  addCommentText: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#F08B3A',
  },
  commentOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    paddingHorizontal: wp(6),
  },
  commentModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    paddingHorizontal: wp(5),
    paddingVertical: hp(2),
  },
  commentModalTitle: {
    fontSize: fp(1.5),
    fontWeight: '900',
    color: '#111111',
    marginBottom: hp(1.2),
  },
  commentInput: {
    minHeight: hp(12),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(3.5),
    paddingVertical: hp(1.0),
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#333333',
    backgroundColor: '#FAFAFA',
  },
  commentBtnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: hp(1.6),
  },
  commentCancelBtn: {
    width: '46%',
    height: hp(5.2),
    borderRadius: wp(10),
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#F4F4F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentCancelText: {
    fontSize: fp(1.3),
    fontWeight: '900',
    color: '#F08B3A',
  },
  commentAddBtn: {
    width: '46%',
    height: hp(5.2),
    borderRadius: wp(10),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentAddText: {
    fontSize: fp(1.3),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  addressLoaderRow: {
    paddingVertical: hp(0.8),
    alignItems: 'flex-start',
  },
  cartSection: {
    marginTop: hp(1.4),
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    overflow: 'hidden',
    marginBottom: hp(2),
  },
  placeOrderBtn: {
    backgroundColor: '#F08B3A',
    height: hp(5.6),
    borderRadius: wp(10),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp(2),
  },
  placeOrderBtnDisabled: {
    opacity: 0.7,
  },
  placeOrderText: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  summary: {
    marginTop: hp(1.4),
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
  payBtn: {
    backgroundColor: '#E0A100',
    height: hp(5.5),
    borderRadius: wp(2.5),
  },
});
