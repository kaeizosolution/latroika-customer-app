import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import ScreenWrapper from '../../components/screenwrapper';
import Header from '../../components/Header';
import {useTranslation} from 'react-i18next';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';

const GET_ORDER_BY_ID_API_URL = `${APIURL}/customer/order/get-order-by-orderid`;

const Orderdetail = ({navigation, route}) => {
  const {t} = useTranslation();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);

  const showToast = useCallback(msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
  }, []);

  const orderId = route?.params?.order_id ?? route?.params?.orderId ?? route?.params?.id;
  const token = route?.params?.token;
  const customerId = route?.params?.customer_id ?? route?.params?.customerId;

  const formatMoney = useCallback(v => {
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
    if (!Number.isFinite(n)) {
      return s;
    }
    return `₹${String(n)}`;
  }, []);

  const extractOrderFromPayload = useCallback(payload => {
    const candidates = [payload?.DATA, payload?.data, payload?.order, payload?.result, payload?.RESULT];
    for (const c of candidates) {
      if (Array.isArray(c)) {
        return c?.[0] || null;
      }
      if (c && typeof c === 'object') {
        return c;
      }
    }
    return payload && typeof payload === 'object' ? payload : null;
  }, []);

  const fetchOrder = useCallback(async () => {
    if (!orderId) {
      setError(t('shopping.order_id_missing'));
      return;
    }
    try {
      setLoading(true);
      setError('');

      const form = new FormData();
      form.append('order_id', String(orderId));
      if (customerId !== undefined && customerId !== null && String(customerId).trim() !== '') {
        form.append('customer_id', String(customerId));
      }

      const res = await fetch(GET_ORDER_BY_ID_API_URL, {
        method: 'POST',
        headers: {
          ...(token ? {Authorization: `Bearer ${token}`} : {}),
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
        throw new Error(data?.MSG || data?.message || t('shopping.unable_to_load_order_details'));
      }

      const extracted = extractOrderFromPayload(data);
      setOrder(extracted);
    } catch (e) {
      setOrder(null);
      setError(e?.message || t('shopping.unable_to_load_order_details'));
      showToast(e?.message || t('shopping.unable_to_load_order_details'));
    } finally {
      setLoading(false);
    }
  }, [customerId, extractOrderFromPayload, orderId, showToast, t, token]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const items = useMemo(() => {
    const arr = order?.items;
    return Array.isArray(arr) ? arr : [];
  }, [order]);

  const subTotal = useMemo(() => {
    if (!Array.isArray(items) || items.length === 0) {
      return 0;
    }
    return items.reduce((sum, it) => {
      const raw = it?.subtotal ?? it?.line_total ?? it?.total ?? it?.price;
      const n = Number(String(raw ?? '').replace(/[^0-9.]/g, ''));
      return sum + (Number.isFinite(n) ? n : 0);
    }, 0);
  }, [items]);

  const couponAmount = useMemo(() => {
    const raw = order?.coupon_applied || order?.coupon_amount || order?.discount || order?.discount_amount || 0;
    const n = Number(String(raw ?? '').replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }, [order]);

  const total = useMemo(() => {
    const raw = order?.final_amount || order?.total_amount;
    const n = Number(String(raw ?? '').replace(/[^0-9.]/g, ''));
    if (Number.isFinite(n) && n > 0) {
      return n;
    }
    return Math.max(0, subTotal - couponAmount);
  }, [couponAmount, order, subTotal]);

  const orderNumber = order?.order_number || order?.order_no || '';
  const dateAdded = order?.date_added || order?.date_created || order?.created_at || '';
  const status = order?.status || '';

  return (
    <ScreenWrapper backgroundColor={'#F5F5F5'} barStyle={'light-content'} topColor={'#1E1A18'} bottomColor={'#F5F5F5'}>
      <View style={styles.root}>
        <Header title={t('shopping.order_details_title')} onBack={() => navigation?.goBack?.()} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}>
          <View style={styles.card}>
            {loading ? (
              <View style={styles.loaderRow}>
                <ActivityIndicator color={'#F08B3A'} size={'small'} />
              </View>
            ) : null}

            {!loading && error ? <Text style={styles.errorText}>{String(error)}</Text> : null}

            <View style={styles.topMeta}>
              <View style={styles.metaBlock}>
                <Text style={styles.metaLabel}>{t('shopping.transaction_id')}</Text>
                <Text style={styles.metaValue}>{orderNumber ? `#${String(orderNumber)}` : '-'}</Text>
              </View>

              <View style={styles.metaBlockRight}>
                <Text style={[styles.metaLabel, styles.metaRight]}>{t('shopping.date_time')}</Text>
                <Text style={[styles.metaValueSmall, styles.metaRight]}>{dateAdded ? String(dateAdded) : '-'}</Text>
                <Text style={[styles.orderLine, styles.metaRight]}>
                  {t('shopping.order')}: <Text style={String(status).toLowerCase() === 'completed' ? styles.completed : styles.pending}>{String(status) || '-'}</Text>
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            {items.map((it, idx) => {
              const name = it?.product_name || it?.name || `Item ${idx + 1}`;
              const qty = it?.qty ?? it?.quantity ?? 1;
              const price = it?.subtotal ?? it?.line_total ?? it?.total ?? it?.price;
              const size = it?.size;
              return (
                <View key={String(it?.id ?? it?.product_id ?? idx)} style={styles.itemRow}>
                  <View style={styles.itemLeft}>
                    <Text style={styles.itemName}>{String(name)}</Text>
                    {size ? <Text style={styles.itemSub}>{String(size)}</Text> : null}
                    <Text style={styles.itemSub}>{`${t('shopping.qty')}: ${String(qty)}`}</Text>
                  </View>
                  <Text style={styles.itemPrice}>{formatMoney(price)}</Text>
                </View>
              );
            })}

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
            <View style={styles.billRow}>
              <Text style={styles.billLeft}>{t('shopping.coupon_applied')}</Text>
              <Text style={styles.billRight}>{formatMoney(couponAmount)}</Text>
            </View>

            <View style={styles.dash} />

            <View style={styles.totalRow}>
              <Text style={styles.totalLeft}>{t('shopping.bill_detail')}</Text>
              <Text style={styles.totalRight}>{formatMoney(total)}</Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </ScreenWrapper>
  );
};

export default Orderdetail;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F5F5F5',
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
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.8),
  },
  topMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metaBlock: {
    flex: 1,
    paddingRight: wp(4),
  },
  metaBlockRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  metaLabel: {
    fontSize: fp(1.1),
    fontWeight: '700',
    color: '#9A9A9A',
  },
  metaValue: {
    marginTop: hp(0.4),
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111111',
  },
  metaValueSmall: {
    marginTop: hp(0.4),
    fontSize: fp(1.1),
    fontWeight: '800',
    color: '#111111',
  },
  metaRight: {
    textAlign: 'right',
  },
  orderLine: {
    marginTop: hp(0.6),
    fontSize: fp(1.1),
    fontWeight: '800',
    color: '#111111',
  },
  completed: {
    color: '#0A8F1E',
    fontWeight: '900',
  },
  pending: {
    color: '#F08B3A',
    fontWeight: '900',
  },
  divider: {
    height: 1,
    backgroundColor: '#EFEFEF',
    marginVertical: hp(1.6),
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
  itemPrice: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#111111',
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
