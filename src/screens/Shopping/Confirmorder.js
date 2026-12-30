import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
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
import {useTranslation} from 'react-i18next';
import {
  ACCOUNT_SELECTED_ICON,
  ADDRESS_BLACK_ICON,
  ADDRESS_SELECTED_ICON,
  CONFIRM_SELECTED_ICON,
  PAYMENT_BLACK_ICON,
  PAYMENT_SELECTED_ICON,
} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';

const GET_ORDER_BY_ID_API_URL = `${APIURL}/customer/order/get-order-by-orderid`;
const ADD_REVIEW_API_URL = `${APIURL}/customer/review/add_review`;
const ORDER_STATUS_API_URL = `${APIURL}/customer/order/get-order-by-orderid`;

const Confirmorder = ({navigation, route}) => {
  const {t, i18n} = useTranslation();

  const stepLabelByKey = useMemo(() => {
    return {
      Account: t('shopping.step_account'),
      Address: t('shopping.step_address'),
      Payment: t('shopping.step_payment'),
      Confirm: t('shopping.step_confirm'),
    };
  }, [i18n?.language, t]);

  const steps = useMemo(
    () => [
      {key: 'Account', active: true, iconActive: ACCOUNT_SELECTED_ICON, iconInactive: ACCOUNT_SELECTED_ICON},
      {key: 'Address', active: true, iconActive: ADDRESS_SELECTED_ICON, iconInactive: ADDRESS_BLACK_ICON},
      {key: 'Payment', active: true, iconActive: PAYMENT_SELECTED_ICON, iconInactive: PAYMENT_BLACK_ICON},
      {key: 'Confirm', active: true, iconActive: CONFIRM_SELECTED_ICON, iconInactive: CONFIRM_SELECTED_ICON},
    ],
    [],
  );

  const order = route?.params?.order;
  const address = route?.params?.address;
  const payment_method = route?.params?.payment_method;
  const orderIdParam = route?.params?.order_id;

  const [orderDetails, setOrderDetails] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [orderError, setOrderError] = useState('');

  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(0);
  const [submittingReview, setSubmittingReview] = useState(false);

  const orderId =
    orderIdParam ||
    order?.order_id ||
    order?.id ||
    order?.orderId ||
    order?.orderID ||
    order?.order_no ||
    order?.order_number ||
    order?.orderNumber;
  const orderDate = order?.date_created || order?.created_at || order?.createdAt || order?.order_date || order?.date;
  const orderTotal = order?.total || order?.grand_total || order?.amount || order?.order_total || order?.cart_total;

  const showToast = useCallback(msg => {
    const text = String(msg ?? '');
    if (Platform.OS === 'android') {
      ToastAndroid.show(text, ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', text);
  }, []);

  const extractOrderFromPayload = payload => {
    if (!payload) {
      return null;
    }
    const candidates = [payload?.DATA, payload?.data, payload?.order, payload?.result, payload?.RESULT];
    for (const c of candidates) {
      if (Array.isArray(c)) {
        return c?.[0] || null;
      }
      if (c && typeof c === 'object') {
        return c;
      }
    }
    return payload;
  };

  const fetchOrderDetails = useCallback(async () => {
    if (!orderId) {
      return;
    }
    try {
      setLoadingOrder(true);
      setOrderError('');

      const form = new FormData();
      form.append('order_id', String(orderId));

      const res = await fetch(GET_ORDER_BY_ID_API_URL, {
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

      const statusStr = String(data?.status ?? '').toLowerCase();
      const isSuccess = Boolean(
        data?.STATUS === true ||
          statusStr === 'true' ||
          statusStr === 'success' ||
          Number(data?.status) === 1 ||
          Number(data?.STATUS) === 1,
      );
      if (!isSuccess) {
        throw new Error(data?.MSG || data?.message || 'Unable to load order details');
      }

      const extracted = extractOrderFromPayload(data);
      setOrderDetails(extracted);
    } catch (e) {
      setOrderDetails(null);
      setOrderError(e?.message || 'Unable to load order details');
      showToast(e?.message || 'Unable to load order details');
    } finally {
      setLoadingOrder(false);
    }
  }, [orderId, showToast]);

  useEffect(() => {
    fetchOrderDetails();
  }, [fetchOrderDetails]);

  const displayOrder = orderDetails || order;
  const displayOrderId =
    displayOrder?.order_id ||
    displayOrder?.id ||
    displayOrder?.orderId ||
    displayOrder?.orderID ||
    displayOrder?.order_no ||
    displayOrder?.order_number ||
    displayOrder?.orderNumber ||
    orderId;
  const displayOrderDate =
    displayOrder?.date_created || displayOrder?.created_at || displayOrder?.createdAt || displayOrder?.order_date || displayOrder?.date || orderDate;
  const displayOrderTotal =
    displayOrder?.final_amount ||
    displayOrder?.total_amount ||
    displayOrder?.total ||
    displayOrder?.grand_total ||
    displayOrder?.amount ||
    displayOrder?.order_total ||
    displayOrder?.cart_total ||
    orderTotal;

  const getOrderItemsArray = useCallback(raw => {
    if (!raw) {
      return [];
    }
    if (Array.isArray(raw)) {
      const first = raw?.[0];
      if (first && typeof first === 'object') {
        return getOrderItemsArray(first);
      }
      return [];
    }
    const candidates = [raw?.items, raw?.order_items, raw?.orderItems, raw?.products, raw?.cart_items, raw?.cartItems, raw?.details];
    for (const c of candidates) {
      if (Array.isArray(c)) {
        return c;
      }
    }
    if (raw?.DATA && Array.isArray(raw?.DATA?.items)) {
      return raw.DATA.items;
    }
    return [];
  }, []);

  const formatOptionList = useCallback(v => {
    if (!v) {
      return '';
    }
    if (Array.isArray(v)) {
      const labels = v
        .map(x => (typeof x === 'string' ? x : x?.name || x?.title || x?.label || x?.modifier_name || x?.extra_name))
        .map(x => String(x ?? '').trim())
        .filter(Boolean);
      return labels.join(', ');
    }
    if (typeof v === 'string') {
      return String(v).trim();
    }
    return '';
  }, []);

  const formatMoney = useCallback(v => {
    if (v === undefined || v === null) {
      return '';
    }
    const s = String(v).trim();
    if (!s) {
      return '';
    }
    if (s.includes('€')) {
      return s;
    }
    const n = Number(s.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(n) || n === 0) {
      return s;
    }
    return `€${String(n)}`;
  }, []);

  const displayItems = useMemo(() => getOrderItemsArray(displayOrder), [displayOrder, getOrderItemsArray]);

  const redirectRef = useRef(false);
  const pollRef = useRef(null);

  const currentOrderStatus = useMemo(() => {
    // Check orderDetails first (updated by polling), then fallback to original order
    const source = orderDetails || order || displayOrder;
    const raw =
      source?.status ||
      source?.order_status ||
      source?.orderStatus ||
      source?.status_name ||
      source?.order_state ||
      source?.STATUS ||
      '';
    const status = String(raw || '').trim().toUpperCase();
    console.log('[Confirmorder] currentOrderStatus calculated:', status, 'from source:', source);
    console.log('[Confirmorder] orderDetails:', orderDetails);
    return status;
  }, [displayOrder, orderDetails, order]);

  const fetchOrderStatus = useCallback(async () => {
    if (!orderId) {
      return;
    }
    try {
      console.log('[fetchOrderStatus] calling API with orderId:', orderId);
      const form = new FormData();
      form.append('order_id', String(orderId));

      const res = await fetch(ORDER_STATUS_API_URL, {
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

      console.log('[fetchOrderStatus] response status:', res.status);
      console.log('[fetchOrderStatus] response:', data);

      if (!res.ok) {
        return;
      }

      const statusStr = String(data?.status ?? '').toLowerCase();
      const isSuccess = Boolean(
        data?.STATUS === true ||
          statusStr === 'true' ||
          statusStr === 'success' ||
          Number(data?.status) === 1 ||
          Number(data?.STATUS) === 1,
      );
      console.log('[fetchOrderStatus] isSuccess:', isSuccess);
      if (!isSuccess) {
        return;
      }

      const payload = data?.DATA[0] || data?.data || data?.result || data?.RESULT || data;
      console.log('[fetchOrderStatus] payload:', payload);
      const orderStatus = payload?.status || payload?.order_status || payload?.orderStatus || payload?.order_state || '';
      console.log('[fetchOrderStatus] extracted orderStatus:', orderStatus);
      console.log('[fetchOrderStatus] orderStatus === "CONFIRMED":', orderStatus === 'CONFIRMED');
      
      // Update the entire orderDetails with the fresh data from API
      setOrderDetails(prev => {
        const current = prev && typeof prev === 'object' ? prev : {};
        const updated = {...current, ...payload};
        console.log('[fetchOrderStatus] updating orderDetails from:', current);
        console.log('[fetchOrderStatus] updating orderDetails to:', updated);
        return updated;
      });
    } catch (e) {
      console.log('[fetchOrderStatus] error:', e);
    }
  }, [orderId]);

  useEffect(() => {
    console.log('[redirectCheck] currentOrderStatus:', currentOrderStatus);
    console.log('[redirectCheck] redirectRef.current:', redirectRef.current);
    console.log('[redirectCheck] navigation available:', !!navigation?.replace);
    if (redirectRef.current) {
      console.log('[redirectCheck] already redirected, skipping');
      return;
    }

    if (currentOrderStatus === 'CONFIRMED') {
      console.log('[redirectCheck] status is CONFIRMED, redirecting to Trackorder');
      console.log('[redirectCheck] redirect params:', {order, address, payment_method, orderDetails: displayOrder});
      redirectRef.current = true;
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      navigation?.replace?.('Trackorder', {
        order,
        address,
        payment_method,
        orderDetails: displayOrder,
      });
    }
  }, [address, currentOrderStatus, displayOrder, navigation, order, payment_method]);

  useEffect(() => {
    console.log('[pollingSetup] orderId:', orderId);
    console.log('[pollingSetup] currentOrderStatus:', currentOrderStatus);
    console.log('[pollingSetup] redirectRef.current:', redirectRef.current);
    
    if (!orderId) {
      console.log('[pollingSetup] No orderId, skipping polling setup');
      return;
    }

    if (redirectRef.current) {
      console.log('[pollingSetup] Already redirected, skipping polling setup');
      return;
    }

    if (currentOrderStatus === 'CONFIRMED') {
      console.log('[pollingSetup] Status is already CONFIRMED, skipping polling setup');
      return;
    }

    if (pollRef.current) {
      console.log('[pollingSetup] Polling already active, skipping setup');
      return;
    }

    console.log('[pollingSetup] Starting polling every 10 seconds');
    // Initial fetch immediately
    console.log('[pollingSetup] Initial fetchOrderStatus call');
    fetchOrderStatus();
    
    pollRef.current = setInterval(() => {
      console.log('[pollingSetup] Triggering fetchOrderStatus');
      fetchOrderStatus();
    }, 10000);

    return () => {
      if (pollRef.current) {
        console.log('[pollingSetup] Cleaning up polling interval');
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [currentOrderStatus, fetchOrderStatus, orderId]);

  const subTotal = useMemo(() => {
    if (!Array.isArray(displayItems) || displayItems.length === 0) {
      return 0;
    }
    return displayItems.reduce((sum, it) => {
      const raw = it?.subtotal ?? it?.line_total ?? it?.total ?? it?.price;
      const n = Number(String(raw ?? '').replace(/[^0-9.]/g, ''));
      return sum + (Number.isFinite(n) ? n : 0);
    }, 0);
  }, [displayItems]);

  const couponAmount = useMemo(() => {
    const raw =
      displayOrder?.ec_orders?.discount_amount ||
      displayOrder?.ec_orders?.coupon_amount ||
      displayOrder?.ec_orders?.coupon_applied ||
      displayOrder?.discount_amount ||
      displayOrder?.coupon_amount ||
      displayOrder?.coupon_applied ||
      displayOrder?.discount ||
      displayOrder?.coupon ||
      displayOrder?.coupon_discount;
    const n = Number(String(raw ?? '').replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }, [displayOrder]);

  const total = useMemo(() => {
    const raw = displayOrderTotal;
    const n = Number(String(raw ?? '').replace(/[^0-9.]/g, ''));
    if (Number.isFinite(n) && n > 0) {
      return n;
    }
    return Math.max(0, subTotal - couponAmount);
  }, [couponAmount, displayOrderTotal, subTotal]);

  const onSubmitReview = useCallback(async () => {
    const title = String(reviewTitle ?? '').trim();
    const r = String(reviewText ?? '').trim();
    const rating = Number(reviewRating) || 0;
    if (!title) {
      showToast(t('shopping.please_enter_title'));
      return;
    }
    if (!r) {
      showToast(t('shopping.please_enter_review'));
      return;
    }
    if (rating < 1 || rating > 5) {
      showToast(t('shopping.please_select_rating'));
      return;
    }

    if (submittingReview) {
      return;
    }

    try {
      setSubmittingReview(true);

      const form = new FormData();
      form.append('title', title);
      form.append('review', r);
      form.append('rating', String(rating));
      form.append('order_id', String(orderId));

      const res = await fetch(ADD_REVIEW_API_URL, {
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

      const statusStr = String(data?.STATUS ?? data?.status ?? '').toLowerCase();
      const isSuccess = Boolean(statusStr === '1' || statusStr === 'true' || statusStr === 'success');
      if (!isSuccess) {
        throw new Error(data?.MSG || data?.message || t('shopping.unable_to_submit_review'));
      }

      showToast(t('shopping.review_submitted_successfully'));
      setReviewModalVisible(false);
      setReviewTitle('');
      setReviewText('');
      setReviewRating(0);
    } catch (e) {
      showToast(e?.message || t('shopping.unable_to_submit_review'));
    } finally {
      setSubmittingReview(false);
    }
  }, [orderId, reviewRating, reviewText, reviewTitle, showToast, submittingReview, t]);

  const name =
    String(address?.fullname || address?.full_name || address?.name || '').trim() ||
    [String(address?.first_name || '').trim(), String(address?.last_name || '').trim()].filter(Boolean).join(' ');

  const addressLine1 = String(
    address?.address_1 || address?.address1 || address?.address || address?.shipping_address || '',
  ).trim();
  const city = String(address?.city || address?.town || '').trim();
  const country = String(address?.country || address?.state || '').trim();
  const postcode = String(address?.zipcode || address?.zip || address?.postcode || address?.pincode || '').trim();
  const cityCountryPostcode = [city, country, postcode].filter(Boolean).join(', ');
  const phone = String(address?.phone || address?.mobile || '').trim();

  return (
    <ScreenWrapper backgroundColor={'#F5F5F5'} barStyle={'light-content'} topColor={'#1E1A18'} bottomColor={'#FFFFFF'}>
      <View style={styles.root}>
        <Header title={t('shopping.checkout')} onBack={() => navigation?.navigate?.('Home')} />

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

          <View style={styles.successWrap}>
            <View style={styles.successCircle}>
              <Text style={styles.successCheck}>{'✓'}</Text>
            </View>
            <Text style={styles.successTitle}>{t('shopping.order_placed_success')}</Text>
            <Text style={styles.successDesc}>{t('shopping.order_placed_desc')}</Text>

            <Pressable
              style={styles.addReviewBtn}
              onPress={() => {
                setReviewModalVisible(true);
              }}>
              <Text style={styles.addReviewText}>{t('shopping.add_review')}</Text>
            </Pressable>
          </View>

          <View style={styles.summary}>
            <Text style={styles.billTitle}>{t('shopping.order_details')}</Text>

            {loadingOrder ? (
              <View style={styles.loaderRow}>
                <ActivityIndicator color={'#F08B3A'} size={'small'} />
              </View>
            ) : null}

            {orderError ? <Text style={styles.errorText}>{String(orderError)}</Text> : null}

            {displayOrderId ? (
              <View style={styles.billRow}>
                <Text style={styles.billLeft}>{t('shopping.order_id')}</Text>
                <Text style={styles.billRight}>{String(displayOrderId)}</Text>
              </View>
            ) : null}

            {displayOrderDate ? (
              <View style={styles.billRow}>
                <Text style={styles.billLeft}>{t('shopping.date')}</Text>
                <Text style={styles.billRight}>{String(displayOrderDate)}</Text>
              </View>
            ) : null}

            {payment_method ? (
              <View style={styles.billRow}>
                <Text style={styles.billLeft}>{t('shopping.payment_method')}</Text>
                <Text style={styles.billRight}>{String(payment_method)}</Text>
              </View>
            ) : null}

            {displayOrderTotal !== undefined && displayOrderTotal !== null && String(displayOrderTotal).length > 0 ? (
              <View style={styles.billRow}>
                <Text style={styles.billLeft}>{t('shopping.total')}</Text>
                <Text style={styles.billRight}>{formatMoney(displayOrderTotal)}</Text>
              </View>
            ) : null}

            {Array.isArray(displayItems) && displayItems.length > 0 ? <View style={styles.dash} /> : null}

            {Array.isArray(displayItems) && displayItems.length > 0 ? <Text style={styles.billTitle}>{t('shopping.items')}</Text> : null}
            {Array.isArray(displayItems) && displayItems.length > 0
              ? displayItems.map((it, idx) => {
                  const name = it?.product_name || it?.name || it?.item_name || it?.title || it?.product?.name || `Item ${idx + 1}`;
                  const qty = it?.qty ?? it?.quantity ?? it?.count;
                  const subtotal = it?.subtotal ?? it?.line_total ?? it?.total ?? it?.price;
                  const size = it?.size ?? it?.variant ?? it?.option;
                  const modifiers = formatOptionList(it?.modifiers ?? it?.modifier ?? it?.modifier_list);
                  const extras = formatOptionList(it?.extras ?? it?.extra ?? it?.extra_list);

                  return (
                    <View key={String(it?.id ?? it?.product_id ?? idx)} style={styles.itemRow}>
                      <View style={styles.itemLeft}>
                        <Text style={styles.itemName}>{String(name)}</Text>
                        {size ? <Text style={styles.itemSub}>{String(size)}</Text> : null}
                        {modifiers ? <Text style={styles.itemSub}>{String(modifiers)}</Text> : null}
                        {extras ? <Text style={styles.itemSub}>{String(extras)}</Text> : null}
                      </View>

                      <View style={styles.itemRight}>
                        {subtotal !== undefined && subtotal !== null && String(subtotal).length > 0 ? (
                          <Text style={styles.itemPrice}>{formatMoney(subtotal)}</Text>
                        ) : null}
                        <Text style={styles.qtyInline}>{`${t('shopping.qty')}: ${String(qty ?? 1)}`}</Text>
                      </View>
                    </View>
                  );
                })
              : null}

            <View style={styles.dash} />

            <Text style={styles.billTitle}>{t('shopping.bill_detail')}</Text>

            <View style={styles.billRow}>
              <Text style={styles.billLeft}>{t('shopping.sub_total')}</Text>
              <Text style={styles.billRight}>{formatMoney(subTotal)}</Text>
            </View>
            <View style={styles.billRow}>
              <Text style={styles.billLeft}>{t('shopping.delivery_charge_2kms')}</Text>
              <Text style={styles.billRight}>{t('shopping.free')}</Text>
            </View>
            {couponAmount > 0 ? (
              <View style={styles.billRow}>
                <Text style={styles.billLeft}>{t('shopping.coupon_applied')}</Text>
                <Text style={styles.billRight}>{`-${formatMoney(couponAmount)}`}</Text>
              </View>
            ) : null}

            <View style={styles.dash} />

            <View style={styles.totalRow}>
              <Text style={styles.totalLeft}>{t('shopping.bill_detail')}</Text>
              <Text style={styles.totalRight}>{formatMoney(total)}</Text>
            </View>

            {name || addressLine1 || cityCountryPostcode || phone ? <View style={styles.dash} /> : null}

            {name || addressLine1 || cityCountryPostcode || phone ? (
              <Text style={styles.billTitle}>{t('shopping.delivery_address')}</Text>
            ) : null}
            {name ? <Text style={styles.addressText}>{String(name)}</Text> : null}
            {addressLine1 ? <Text style={styles.addressText}>{String(addressLine1)}</Text> : null}
            {cityCountryPostcode ? <Text style={styles.addressText}>{String(cityCountryPostcode)}</Text> : null}
            {phone ? <Text style={styles.addressText}>{String(phone)}</Text> : null}

            
          </View>

          <Modal transparent visible={reviewModalVisible} animationType="fade" onRequestClose={() => setReviewModalVisible(false)}>
            <View style={styles.modalWrap}>
              <Pressable style={styles.modalOverlay} onPress={() => setReviewModalVisible(false)} />
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>{t('shopping.add_review')}</Text>

                <View style={styles.modalField}>
                  <Text style={styles.modalLabel}>{t('shopping.title')}</Text>
                  <TextInput
                    value={reviewTitle}
                    onChangeText={setReviewTitle}
                    placeholder={t('shopping.enter_title')}
                    placeholderTextColor={'#A0A0A0'}
                    style={styles.modalInput}
                  />
                </View>

                <View style={styles.modalField}>
                  <Text style={styles.modalLabel}>{t('shopping.review')}</Text>
                  <TextInput
                    value={reviewText}
                    onChangeText={setReviewText}
                    placeholder={t('shopping.write_your_review')}
                    placeholderTextColor={'#A0A0A0'}
                    style={[styles.modalInput, styles.modalInputLarge]}
                    multiline
                    textAlignVertical="top"
                  />
                </View>

                <View style={styles.modalField}>
                  <Text style={styles.modalLabel}>{t('shopping.rating')}</Text>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map(n => {
                      const filled = n <= (Number(reviewRating) || 0);
                      return (
                        <Pressable key={String(n)} onPress={() => setReviewRating(n)} hitSlop={8} style={styles.starBtn}>
                          <Text style={[styles.starText, filled ? styles.starFilled : styles.starEmpty]}>{filled ? '★' : '☆'}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.modalBtnRow}>
                  <Pressable style={styles.modalCancel} onPress={() => setReviewModalVisible(false)}>
                    <Text style={styles.modalCancelText}>{t('shopping.cancel')}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.modalSubmit}
                    onPress={onSubmitReview}
                    disabled={submittingReview}>
                    <Text style={styles.modalSubmitText}>
                      {submittingReview ? t('shopping.submitting') : t('shopping.submit_review')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>
        </ScrollView>

        <Footer activeTab={'Confirm'} />
      </View>
    </ScreenWrapper>
  );
};

export default Confirmorder;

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
    marginBottom: hp(2.2),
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
  successWrap: {
    alignItems: 'center',
    marginBottom: hp(2.2),
  },
  successCircle: {
    width: wp(20),
    height: wp(20),
    borderRadius: wp(10),
    backgroundColor: '#0A8F1E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successCheck: {
    color: '#FFFFFF',
    fontSize: fp(4.2),
    fontWeight: '900',
  },
  successTitle: {
    marginTop: hp(1.4),
    fontSize: fp(2.0),
    fontWeight: '900',
    color: '#222222',
    textAlign: 'center',
  },
  successDesc: {
    marginTop: hp(1),
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#8A8A8A',
    textAlign: 'center',
    lineHeight: fp(1.7),
  },
  addReviewBtn: {
    marginTop: hp(1.6),
    borderWidth: 1,
    borderColor: '#F08B3A',
    borderRadius: wp(10),
    paddingHorizontal: wp(8),
    height: hp(5.0),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  addReviewText: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#333333',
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
  loaderRow: {
    paddingVertical: hp(1.2),
    alignItems: 'flex-start',
  },
  errorText: {
    fontSize: fp(1.1),
    fontWeight: '700',
    color: '#D11A2A',
    marginTop: hp(0.6),
    marginBottom: hp(0.6),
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
  qtyInline: {
    marginTop: hp(0.6),
    fontSize: fp(1.1),
    fontWeight: '800',
    color: '#666666',
  },
  qtyPill: {
    marginTop: hp(0.8),
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DCDCDC',
    borderRadius: wp(2),
    backgroundColor: '#F6F6F6',
    overflow: 'hidden',
  },
  qtyBtn: {
    width: wp(6.2),
    height: hp(3.6),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F6F6F6',
  },
  qtyBtnDisabled: {
    opacity: 1,
  },
  qtyBtnText: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#333333',
  },
  qtyBtnTextDisabled: {
    color: '#333333',
  },
  qtyMid: {
    width: wp(6.8),
    height: hp(3.6),
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#DCDCDC',
    backgroundColor: '#FFFFFF',
  },
  qtyMidText: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#333333',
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
  addressText: {
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#666666',
    marginBottom: hp(0.4),
    lineHeight: fp(1.7),
  },
  jsonText: {
    fontSize: fp(1.05),
    fontWeight: '600',
    color: '#666666',
  },
  modalWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: wp(6),
  },
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    paddingHorizontal: wp(5),
    paddingVertical: hp(2),
  },
  modalTitle: {
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111111',
    marginBottom: hp(1.4),
  },
  modalField: {
    marginBottom: hp(1.2),
  },
  modalLabel: {
    fontSize: fp(1.15),
    fontWeight: '800',
    color: '#333333',
    marginBottom: hp(0.6),
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: wp(2),
    paddingHorizontal: wp(3.5),
    paddingVertical: hp(1.0),
    fontSize: fp(1.15),
    fontWeight: '700',
    color: '#333333',
    backgroundColor: '#FFFFFF',
  },
  modalInputLarge: {
    height: hp(12),
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starBtn: {
    marginRight: wp(1.5),
  },
  starText: {
    fontSize: fp(2.4),
    fontWeight: '900',
  },
  starFilled: {
    color: '#F08B3A',
  },
  starEmpty: {
    color: '#CFCFCF',
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: hp(0.8),
  },
  modalCancel: {
    width: '46%',
    height: hp(5.2),
    borderRadius: wp(10),
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#F4F4F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#F08B3A',
  },
  modalSubmit: {
    width: '46%',
    height: hp(5.2),
    borderRadius: wp(10),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubmitText: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#FFFFFF',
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
  trackBtn: {
    backgroundColor: '#E0A100',
    height: hp(5.5),
    borderRadius: wp(2.5),
  },
});
