import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import ScreenWrapper from '../../components/screenwrapper';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';

const ORDER_LIST_API_URL = `${APIURL}/customer/order/list`;

const Order = ({navigation, route}) => {
  const avatarSource = useMemo(() => {
    return {
      uri: 'https://i.pravatar.cc/200',
    };
  }, []);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [orders, setOrders] = useState([]);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
  };

  const postGetOrders = async () => {
    if (!ORDER_LIST_API_URL) {
      throw new Error('API URL not configured');
    }

    const customerId = route?.params?.customer_id ?? route?.params?.customerId;
    const token = route?.params?.token;

    const formData = new FormData();
    formData.append('api', '1');
    if (customerId !== undefined && customerId !== null && String(customerId).trim() !== '') {
      formData.append('customer_id', String(customerId));
    }

    const res = await fetch(ORDER_LIST_API_URL, {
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
        throw new Error(data?.MSG || data?.message || 'Failed to load orders');
      }
    }

    return data;
  };

  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const data = await postGetOrders();
        const list = data?.DATA ?? data?.data ?? [];
        if (isMounted) {
          setOrders(Array.isArray(list) ? list : []);
        }
      } catch (e) {
        if (isMounted) {
          setError(e?.message || 'Failed to load orders');
          setOrders([]);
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

  return (
    <ScreenWrapper backgroundColor={'#F5F5F5'} barStyle={'light-content'} statusBarBackgroundColor={'#1E1A18'}>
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
                <Text style={[styles.tab, styles.tabActive]}>My Order</Text>
              </Pressable>
              <Pressable onPress={() => navigation?.navigate?.('Savedaddress')}>
                <Text style={styles.tab}>Saved Address</Text>
              </Pressable>
            </View>
          </View>

          <Text style={styles.sectionTitle}>My Order</Text>

          {loading ? (
            <View style={styles.loaderRow}>
              <ActivityIndicator />
            </View>
          ) : null}

          {!loading && error ? <Text style={styles.errorText}>{error}</Text> : null}

          <FlatList
            data={orders}
            keyExtractor={(item, index) => {
              const orderNo = item?.order_number || item?.order_no;
              const key = item?.order_id ?? item?.id ?? orderNo;
              return String(key ?? index);
            }}
            renderItem={({item}) => {
              const orderNo = item?.order_number || item?.order_no || '';
              const amount = item?.total_amount || item?.final_amount || '';
              const date = item?.date_added || item?.date || '';
              const status = item?.status || '';
              const orderId = item?.order_id ?? item?.id;
              const products = Array.isArray(item?.items)
                ? item.items
                    .map(p => p?.product_name)
                    .filter(Boolean)
                    .join(', ')
                : '';

              const pillPrimary =
                String(status).toLowerCase() === 'pending' || String(status).toLowerCase() === 'on-going';

              return (
                <View style={styles.orderCard}>
                  <View style={styles.orderLeft}>
                    <Text style={styles.orderId}>Order No : {String(orderNo)}</Text>
                    <Text style={styles.orderAmount}>Products : {String(products)}</Text>
                    <Text style={styles.orderAmount}>Amount : {String(amount)}</Text>
                    <Text style={styles.orderTime}>Order Date : {String(date)}</Text>
                  </View>

                  <Pressable
                    onPress={() => {
                      if (orderId === undefined || orderId === null || String(orderId).trim() === '') {
                        showToast('Order id missing');
                        return;
                      }
                      navigation?.navigate?.('Orderdetail', {
                        order_id: String(orderId),
                        token: route?.params?.token,
                        customer_id: route?.params?.customer_id ?? route?.params?.customerId,
                      });
                    }}>
                    <View style={[styles.pill, pillPrimary ? styles.pillPrimary : styles.pillSecondary]}>
                      <Text style={[styles.pillText, pillPrimary ? styles.pillTextPrimary : styles.pillTextSecondary]}>
                        {String(status)}
                      </Text>
                    </View>
                  </Pressable>
                </View>
              );
            }}
            scrollEnabled={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              !loading && !error ? <Text style={styles.emptyText}>No orders found</Text> : null
            }
          />
        </ScrollView>

        <Footer activeTab={'Profile'} />
      </View>
    </ScreenWrapper>
  );
};

export default Order;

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
  listContent: {
    paddingBottom: hp(1),
  },
  emptyText: {
    marginTop: hp(2),
    textAlign: 'center',
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#777777',
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.5),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(1.2),
  },
  orderLeft: {
    flex: 1,
    paddingRight: wp(3),
  },
  orderId: {
    fontSize: fp(1.3),
    fontWeight: '900',
    color: '#333333',
  },
  orderAmount: {
    marginTop: hp(0.35),
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#555555',
  },
  orderTime: {
    marginTop: hp(0.35),
    fontSize: fp(1.1),
    fontWeight: '600',
    color: '#9A9A9A',
  },
  pill: {
    minWidth: wp(22),
    height: hp(3.6),
    borderRadius: wp(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillPrimary: {
    backgroundColor: '#F6F6F6',
    borderWidth: 1,
    borderColor: '#F08B3A',
  },
  pillSecondary: {
    backgroundColor: '#F6F6F6',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  pillText: {
    fontSize: fp(1.2),
    fontWeight: '900',
  },
  pillTextPrimary: {
    color: '#F08B3A',
  },
  pillTextSecondary: {
    color: '#F08B3A',
  },
});
