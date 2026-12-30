import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Alert, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import ScreenWrapper from '../../components/screenwrapper';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {useTranslation} from 'react-i18next';

const GET_ORDER_BY_ID_API_URL = `${APIURL}/customer/order/get-order-by-orderid`;
const ADDRESSES_API_URL = `${APIURL}/customer/profile/addresses`;

const safeNumber = v => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const normalizeLatLng = obj => {
  if (!obj || typeof obj !== 'object') {
    return null;
  }

  const lat =
    safeNumber(obj?.lat) ??
    safeNumber(obj?.latitude) ??
    safeNumber(obj?.lattitude) ??
    safeNumber(obj?.address_lat) ??
    safeNumber(obj?.address_latitude) ??
    safeNumber(obj?.delivery_lat) ??
    safeNumber(obj?.delivery_latitude);

  const lng =
    safeNumber(obj?.lng) ??
    safeNumber(obj?.lon) ??
    safeNumber(obj?.long) ??
    safeNumber(obj?.longitude) ??
    safeNumber(obj?.address_lng) ??
    safeNumber(obj?.address_longitude) ??
    safeNumber(obj?.delivery_lng) ??
    safeNumber(obj?.delivery_longitude);

  if (lat === null || lng === null) {
    return null;
  }
  return {latitude: lat, longitude: lng};
};

const tryRequireMapView = () => {
  try {
    // eslint-disable-next-line global-require
    return require('react-native-maps');
  } catch (e) {
    return null;
  }
};

const Trackorder = ({navigation, route}) => {
  const {t} = useTranslation();

  const order = route?.params?.order;
  const address = route?.params?.address;
  const payment_method = route?.params?.payment_method;
  const orderDetails = route?.params?.orderDetails;

  const [latestOrderDetails, setLatestOrderDetails] = useState(null);
  const [resolvedAddress, setResolvedAddress] = useState(address || null);

  const displayOrder = latestOrderDetails || orderDetails || order;

  const deliveryAddressIdFromRoute = route?.params?.address_id ?? route?.params?.addressId;
  const deliveryAddressIdFromOrder =
    displayOrder?.address_id ||
    displayOrder?.delivery_address_id ||
    displayOrder?.shipping_address_id ||
    displayOrder?.shippingAddressId ||
    displayOrder?.customer_address_id;

  const deliveryAddressIdFromAddressParam =
    address?.shipping_address_id ||
    address?.address_id ||
    address?.id ||
    address?.user_address_id ||
    address?.profile_address_id;

  const resolvedAddressId =
    resolvedAddress?.shipping_address_id ||
    resolvedAddress?.address_id ||
    resolvedAddress?.id ||
    resolvedAddress?.user_address_id ||
    resolvedAddress?.profile_address_id;

  const deliveryAddressId =
    deliveryAddressIdFromRoute ||
    resolvedAddressId ||
    deliveryAddressIdFromAddressParam ||
    deliveryAddressIdFromOrder;

  const customerId =
    route?.params?.customer_id ||
    route?.params?.customerId ||
    displayOrder?.customer_id ||
    displayOrder?.customerId ||
    displayOrder?.user_id ||
    displayOrder?.userId;

  const getAddressListFromPayload = payload => {
    if (!payload) {
      return [];
    }
    const candidates = [payload?.DATA, payload?.data, payload?.addresses, payload?.address, payload?.result, payload?.RESULT];
    for (const c of candidates) {
      if (Array.isArray(c)) {
        return c;
      }
      if (c && typeof c === 'object') {
        const maybeId = c?.shipping_address_id ?? c?.address_id ?? c?.id;
        if (maybeId !== undefined && maybeId !== null && String(maybeId).trim() !== '') {
          return [c];
        }
      }
      if (c && typeof c === 'object' && Array.isArray(c?.data)) {
        return c.data;
      }
    }
    return [];
  };

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        if (!deliveryAddressId) {
          return;
        }
        const token = route?.params?.token;

        const baseHeaders = {
          Accept: 'application/json',
          ...(token ? {Authorization: `Bearer ${token}`} : {}),
        };

        const buildForm = includeAddressId => {
          const form = new FormData();
          form.append('api', '1');
          if (customerId !== undefined && customerId !== null && String(customerId).trim() !== '') {
            form.append('customer_id', String(customerId));
          }
          if (includeAddressId) {
            form.append('address_id', String(deliveryAddressId));
          }
          return form;
        };

        const fetchList = async includeAddressId => {
          const res = await fetch(ADDRESSES_API_URL, {
            method: 'POST',
            headers: baseHeaders,
            body: buildForm(includeAddressId),
          });

          const contentType = res.headers.get('content-type') || '';
          const rawText = await res.text();
          const data = contentType.toLowerCase().includes('application/json') ? (rawText ? JSON.parse(rawText) : {}) : {};
          return {res, data};
        };

        const primary = await fetchList(true);
        if (!primary?.res?.ok) {
          return;
        }

        let arr = getAddressListFromPayload(primary.data);
        if (!arr || arr.length === 0) {
          const fallback = await fetchList(false);
          if (fallback?.res?.ok) {
            arr = getAddressListFromPayload(fallback.data);
          }
        }

        const match = (arr || []).find(a => {
          const id = a?.shipping_address_id ?? a?.address_id ?? a?.id;
          return id !== undefined && id !== null && String(id).trim() !== '' && String(id) === String(deliveryAddressId);
        });
        const next = match || (arr || [])[0] || null;

        if (mounted && next) {
          setResolvedAddress(next);
        }
      } catch (e) {
        // ignore
      }
    })();

    return () => {
      mounted = false;
    };
  }, [customerId, deliveryAddressId, route?.params?.token]);

  const [orderStatus, setOrderStatus] = useState('');
  const [statusHeading, setStatusHeading] = useState('');
  const [statusSubheading, setStatusSubheading] = useState('');
  const pollRef = useRef(null);
  const redirectRef = useRef(false);

  useEffect(() => {
    if (!statusHeading) {
      setStatusHeading(t('shopping.track_confirmed_title'));
    }
    if (!statusSubheading) {
      setStatusSubheading(t('shopping.track_confirmed_subtitle'));
    }
  }, [statusHeading, statusSubheading, t]);

  const orderId =
    displayOrder?.order_id ||
    displayOrder?.id ||
    displayOrder?.orderId ||
    displayOrder?.orderID ||
    displayOrder?.order_no ||
    displayOrder?.order_number ||
    displayOrder?.orderNumber;

  const showToast = useCallback(msg => {
    const text = String(msg ?? '');
    if (Platform.OS === 'android') {
      ToastAndroid.show(text, ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', text);
  }, []);

  const fetchOrderStatus = useCallback(async () => {
    if (!orderId) {
      return;
    }
    try {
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

      console.log('[Trackorder fetchOrderStatus] response:', data);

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
      if (!isSuccess) {
        return;
      }

      const payload = data?.DATA[0] || data?.data || data?.result || data?.RESULT || data;
      console.log('[Trackorder fetchOrderStatus] payload:', payload);
      const status = payload?.status || payload?.order_status || payload?.orderStatus || payload?.order_state || '';
      console.log('[Trackorder fetchOrderStatus] extracted status:', status);
      const normalizedStatus = String(status || '').trim().toUpperCase();
      setOrderStatus(normalizedStatus);

      setLatestOrderDetails(prev => {
        const cur = prev && typeof prev === 'object' ? prev : {};
        return {...cur, ...(payload && typeof payload === 'object' ? payload : {})};
      });

      setResolvedAddress(prev => {
        return (
          prev ||
          payload?.address ||
          payload?.delivery_address ||
          payload?.shipping_address ||
          payload?.customer_address ||
          payload?.address_details ||
          null
        );
      });

      if (normalizedStatus === 'READY') {
        setStatusHeading(t('shopping.track_ready_title'));
        setStatusSubheading(t('shopping.track_ready_subtitle'));
      } else if (normalizedStatus === 'ONTHEWAY') {
        setStatusHeading(t('shopping.track_ontheway_title'));
        setStatusSubheading(t('shopping.track_ontheway_subtitle'));
      } else if (normalizedStatus === 'ARRIVED') {
        setStatusHeading(t('shopping.track_arrived_title'));
        setStatusSubheading(t('shopping.track_arrived_subtitle'));
      } else if (normalizedStatus === 'DELIVERED') {
        setStatusHeading(t('shopping.track_delivered_title'));
        setStatusSubheading(t('shopping.track_delivered_subtitle'));
      }
    } catch (e) {
      console.log('[Trackorder fetchOrderStatus] error:', e);
    }
  }, [orderId, t]);

  useEffect(() => {
    if (!orderId) {
      return;
    }

    if (pollRef.current) {
      return;
    }

    pollRef.current = setInterval(() => {
      fetchOrderStatus();
    }, 10000);

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [fetchOrderStatus, orderId]);

  useEffect(() => {
    if (redirectRef.current) {
      return;
    }

    if (orderStatus === 'DELIVERED') {
      redirectRef.current = true;
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      setTimeout(() => {
        navigation?.replace?.('Home');
      }, 10000);
    }
  }, [navigation, orderStatus]);

  const restaurantName =
    displayOrder?.restaurant_name ||
    displayOrder?.rest_name ||
    displayOrder?.store_name ||
    displayOrder?.merchant_name ||
    displayOrder?.vendor_name ||
    '';

  const fromLatLng = useMemo(() => {
    const restObj = {
      lat: displayOrder?.restaurant_lat || displayOrder?.rest_lat || displayOrder?.store_lat || displayOrder?.latitude,
      lng: displayOrder?.restaurant_lng || displayOrder?.rest_lng || displayOrder?.store_lng || displayOrder?.longitude,
    };
    return normalizeLatLng(restObj);
  }, [displayOrder]);

  const toLatLng = useMemo(() => normalizeLatLng(resolvedAddress), [resolvedAddress]);


  const maps = useMemo(() => tryRequireMapView(), []);
  const MapView = maps?.default || maps?.MapView;
  const Marker = maps?.Marker;
  const Polyline = maps?.Polyline;

  const mapReady = Boolean(MapView && Marker);

  const initialRegion = useMemo(() => {
    const src = fromLatLng || toLatLng;
    if (!src) {
      return {
        latitude: 20.5937,
        longitude: 78.9629,
        latitudeDelta: 12,
        longitudeDelta: 12,
      };
    }
    return {
      latitude: src.latitude,
      longitude: src.longitude,
      latitudeDelta: 0.05,
      longitudeDelta: 0.05,
    };
  }, [fromLatLng, toLatLng]);

  const mapRef = useRef(null);
  const [hasFitted, setHasFitted] = useState(false);

  useEffect(() => {
    if (!mapReady || hasFitted) {
      return;
    }

    if (!fromLatLng || !toLatLng || !mapRef?.current?.fitToCoordinates) {
      return;
    }

    try {
      mapRef.current.fitToCoordinates([fromLatLng, toLatLng], {
        edgePadding: {
          top: hp(4),
          right: wp(6),
          bottom: hp(4),
          left: wp(6),
        },
        animated: true,
      });
      setHasFitted(true);
    } catch (e) {}
  }, [fromLatLng, hasFitted, mapReady, toLatLng]);

  const openGoogleMaps = async () => {
    if (!fromLatLng || !toLatLng) {
      return;
    }

    const url = `https://www.google.com/maps/dir/?api=1&origin=${fromLatLng.latitude},${fromLatLng.longitude}&destination=${toLatLng.latitude},${toLatLng.longitude}&travelmode=driving`;
    try {
      const can = await Linking.canOpenURL(url);
      if (can) {
        await Linking.openURL(url);
      }
    } catch (e) {}
  };

  const name =
    String(resolvedAddress?.fullname || resolvedAddress?.full_name || resolvedAddress?.name || '').trim() ||
    [String(resolvedAddress?.first_name || '').trim(), String(resolvedAddress?.last_name || '').trim()]
      .filter(Boolean)
      .join(' ');

  const addressLine1 = String(
    resolvedAddress?.address_1 ||
      resolvedAddress?.address1 ||
      resolvedAddress?.address ||
      resolvedAddress?.shipping_address ||
      resolvedAddress?.delivery_address ||
      resolvedAddress?.address_line1 ||
      resolvedAddress?.line1 ||
      '',
  ).trim();
  const city = String(resolvedAddress?.city || resolvedAddress?.town || '').trim();
  const country = String(resolvedAddress?.country || resolvedAddress?.state || '').trim();
  const postcode = String(
    resolvedAddress?.zipcode ||
      resolvedAddress?.zip ||
      resolvedAddress?.postcode ||
      resolvedAddress?.pincode ||
      resolvedAddress?.postal_code ||
      '',
  ).trim();
  const cityCountryPostcode = [city, country, postcode].filter(Boolean).join(', ');
  const phone = String(resolvedAddress?.phone || resolvedAddress?.mobile || resolvedAddress?.contact || '').trim();

  return (
    <ScreenWrapper backgroundColor={'#F5F5F5'} barStyle={'light-content'} topColor={'#1E1A18'} bottomColor={'#FFFFFF'}>
      <View style={styles.root}>
        <Header title={restaurantName || t('shopping.track_order')} onBack={() => navigation?.goBack?.()} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}>
          <View style={styles.statusHeader}>
            <Text style={styles.statusTitle}>{statusHeading}</Text>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>{statusSubheading}</Text>
            </View>
          </View>

          <View style={styles.mapWrap}>
            {mapReady ? (
              <MapView ref={mapRef} style={styles.map} initialRegion={initialRegion} showsUserLocation={false}>
                {fromLatLng ? <Marker coordinate={fromLatLng} title={t('shopping.restaurant')} /> : null}
                {toLatLng ? <Marker coordinate={toLatLng} title={t('shopping.delivery')} /> : null}
                {fromLatLng && toLatLng && Polyline ? (
                  <Polyline coordinates={[fromLatLng, toLatLng]} strokeWidth={4} strokeColor={'#F08B3A'} />
                ) : null}
              </MapView>
            ) : (
              <View style={styles.mapFallback}>
                <Text style={styles.mapFallbackText}>{t('shopping.map_not_available')}</Text>
                <Text style={styles.mapFallbackTextSmall}>{t('shopping.map_install_hint')}</Text>
              </View>
            )}

            <Pressable style={styles.openMapsBtn} onPress={openGoogleMaps}>
              <Text style={styles.openMapsText}>{t('shopping.open_in_google_maps')}</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardHeaderTitle}>{t('shopping.delivery_address')}</Text>
            </View>

            {name ? <Text style={styles.addressText}>{String(name)}</Text> : null}
            {addressLine1 ? <Text style={styles.addressText}>{String(addressLine1)}</Text> : null}
            {cityCountryPostcode ? <Text style={styles.addressText}>{String(cityCountryPostcode)}</Text> : null}
            {phone ? <Text style={styles.addressText}>{String(phone)}</Text> : null}
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardHeaderTitle}>{t('shopping.order_details')}</Text>
            </View>

            <TrackOrderDetails order={displayOrder} payment_method={payment_method} t={t} />
          </View>
        </ScrollView>

        <Footer activeTab={'Confirm'} />
      </View>
    </ScreenWrapper>
  );
};

const TrackOrderDetails = ({order, payment_method, t}) => {
  const orderId =
    order?.order_id ||
    order?.id ||
    order?.orderId ||
    order?.orderID ||
    order?.order_no ||
    order?.order_number ||
    order?.orderNumber;
  const orderDate = order?.date_created || order?.created_at || order?.createdAt || order?.order_date || order?.date;
  const orderTotal = order?.final_amount || order?.total_amount || order?.total || order?.grand_total || order?.amount || order?.order_total || order?.cart_total;

  const formatMoney = v => {
    if (v === undefined || v === null) {
      return '';
    }
    const s = String(v).trim();
    if (!s) {
      return '';
    }
    if (s.includes('₹')) {
      return s;
    }
    const n = Number(s.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(n) || n === 0) {
      return s;
    }
    return `₹${String(n)}`;
  };

  const getOrderItemsArray = raw => {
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
  };

  const formatOptionList = v => {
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
  };

  const displayItems = getOrderItemsArray(order);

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
      order?.coupon_applied ||
      order?.coupon_amount ||
      order?.discount ||
      order?.discount_amount ||
      order?.coupon ||
      order?.coupon_discount;
    const n = Number(String(raw ?? '').replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }, [order]);

  const total = useMemo(() => {
    const raw = orderTotal;
    const n = Number(String(raw ?? '').replace(/[^0-9.]/g, ''));
    if (Number.isFinite(n) && n > 0) {
      return n;
    }
    return Math.max(0, subTotal - couponAmount);
  }, [couponAmount, orderTotal, subTotal]);

  return (
    <View>
      {orderId ? (
        <View style={styles.row}>
          <Text style={styles.left}>{t('shopping.order_id')}</Text>
          <Text style={styles.right}>{String(orderId)}</Text>
        </View>
      ) : null}

      {orderDate ? (
        <View style={styles.row}>
          <Text style={styles.left}>{t('shopping.date')}</Text>
          <Text style={styles.right}>{String(orderDate)}</Text>
        </View>
      ) : null}

      {payment_method ? (
        <View style={styles.row}>
          <Text style={styles.left}>{t('shopping.payment_method')}</Text>
          <Text style={styles.right}>{String(payment_method)}</Text>
        </View>
      ) : null}

      {orderTotal !== undefined && orderTotal !== null && String(orderTotal).length > 0 ? (
        <View style={styles.row}>
          <Text style={styles.left}>{t('shopping.total')}</Text>
          <Text style={styles.right}>{formatMoney(orderTotal)}</Text>
        </View>
      ) : null}

      {Array.isArray(displayItems) && displayItems.length > 0 ? <View style={styles.dash} /> : null}

      {Array.isArray(displayItems) && displayItems.length > 0 ? <Text style={styles.itemsTitle}>{t('shopping.items')}</Text> : null}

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

      <Text style={styles.itemsTitle}>{t('shopping.bill_detail')}</Text>

      <View style={styles.row}>
        <Text style={styles.left}>{t('shopping.sub_total')}</Text>
        <Text style={styles.right}>{formatMoney(subTotal)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.left}>{t('shopping.delivery_charge_2kms')}</Text>
        <Text style={styles.right}>{t('shopping.free')}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.left}>{t('shopping.coupon_applied')}</Text>
        <Text style={styles.right}>{formatMoney(couponAmount)}</Text>
      </View>

      <View style={styles.dash} />

      <View style={styles.totalRow}>
        <Text style={styles.totalLeft}>{t('shopping.bill_detail')}</Text>
        <Text style={styles.totalRight}>{formatMoney(total)}</Text>
      </View>
    </View>
  );
};

export default Trackorder;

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
  statusHeader: {
    backgroundColor: '#1E1A18',
    paddingHorizontal: wp(5),
    paddingTop: hp(1.4),
    paddingBottom: hp(1.6),
  },
  statusTitle: {
    color: '#FFFFFF',
    fontSize: fp(2.0),
    fontWeight: '900',
    marginBottom: hp(1.0),
  },
  statusPill: {
    height: hp(4.2),
    borderRadius: wp(2.4),
    backgroundColor: '#1F8C3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPillText: {
    color: '#FFFFFF',
    fontSize: fp(1.25),
    fontWeight: '800',
  },
  mapWrap: {
    backgroundColor: '#FFFFFF',
    width: wp(90),
    alignSelf: 'center',
    marginTop: hp(1.6),
    borderRadius: wp(3),
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E7E7E7',
  },
  map: {
    width: '100%',
    height: hp(28),
  },
  mapFallback: {
    width: '100%',
    height: hp(28),
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp(6),
    backgroundColor: '#FAFAFA',
  },
  mapFallbackText: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#222222',
    textAlign: 'center',
  },
  mapFallbackTextSmall: {
    marginTop: hp(0.8),
    fontSize: fp(1.1),
    fontWeight: '700',
    color: '#777777',
    textAlign: 'center',
  },
  openMapsBtn: {
    height: hp(5.4),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F08B3A',
  },
  openMapsText: {
    color: '#FFFFFF',
    fontSize: fp(1.3),
    fontWeight: '900',
  },
  card: {
    backgroundColor: '#FFFFFF',
    width: wp(90),
    alignSelf: 'center',
    marginTop: hp(1.6),
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    overflow: 'hidden',
  },
  cardHeader: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.2),
  },
  cardHeaderTitle: {
    color: '#000000',
    fontSize: fp(1.45),
    fontWeight: '900',
  },
  addressText: {
    paddingHorizontal: wp(4),
    paddingVertical: hp(0.2),
    fontSize: fp(1.15),
    fontWeight: '700',
    color: '#666666',
    lineHeight: fp(1.7),
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.0),
    borderTopWidth: 1,
    borderTopColor: '#EFEFEF',
  },
  left: {
    fontSize: fp(1.15),
    fontWeight: '800',
    color: '#666666',
  },
  right: {
    fontSize: fp(1.15),
    fontWeight: '900',
    color: '#333333',
  },
  dash: {
    height: 1,
    backgroundColor: '#EDEDED',
    marginVertical: hp(1.2),
  },
  itemsTitle: {
    paddingHorizontal: wp(4),
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#333333',
    marginBottom: hp(0.8),
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: wp(4),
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
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: wp(4),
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
});
