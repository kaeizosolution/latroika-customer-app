import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import ScreenWrapper from '../../components/screenwrapper';
import Searchbox from '../../components/Searchbox';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {useTranslation} from 'react-i18next';

const OVERVIEW_API_URL = `${APIURL}/customer/overview/`;
const GET_CART_API_URL = `${APIURL}/customer/item/get_cart`;

const Overview = ({navigation}) => {
  const {t} = useTranslation();
  const [query, setQuery] = useState('');
  const [cartCount, setCartCount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [overviewText, setOverviewText] = useState('');

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
  };

  const postGetOverview = async () => {
    if (!OVERVIEW_API_URL) {
      throw new Error(t('home.api_url_not_configured'));
    }

    const res = await fetch(OVERVIEW_API_URL, {method: 'POST'});
    const contentType = res.headers.get('content-type') || '';
    const rawText = await res.text();

    let data;
    if (contentType.toLowerCase().includes('application/json')) {
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch (e) {
        throw new Error(t('home.invalid_json_response'));
      }
    } else {
      throw new Error(t('home.server_returned_non_json'));
    }

    if (!res.ok) {
      throw new Error(data?.MSG || data?.message || `Request failed (${res.status})`);
    }

    const status = data?.STATUS ?? data?.status;
    if (status !== undefined && status !== null) {
      const statusStr = String(status);
      if (statusStr !== '1' && statusStr !== 'true') {
        throw new Error(data?.MSG || data?.message || t('home.failed_to_load_overview'));
      }
    }

    return data;
  };

  const postGetCartCount = async () => {
    const res = await fetch(GET_CART_API_URL, {method: 'GET'});
    const contentType = res.headers.get('content-type') || '';
    const rawText = await res.text();

    let data;
    if (contentType.toLowerCase().includes('application/json')) {
      data = rawText ? JSON.parse(rawText) : {};
    } else {
      return 0;
    }

    if (!res.ok) {
      return 0;
    }

    const rawItems = data?.DATA?.cart_items;
    if (!Array.isArray(rawItems)) {
      return 0;
    }

    return rawItems.reduce((sum, it) => sum + (Number(it?.qty ?? it?.quantity ?? 0) || 0), 0);
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;

      (async () => {
        try {
          const count = await postGetCartCount();
          if (active) {
            setCartCount(Number(count) || 0);
          }
        } catch (e) {
          if (active) {
            setCartCount(0);
          }
        }
      })();

      return () => {
        active = false;
      };
    }, []),
  );

  const sections = useMemo(
    () => {
      const text = String(overviewText || '').trim();
      const items = text ? text.split(/\r?\n/).map(t => String(t).trim()).filter(Boolean) : [];
      return [
        {
          title: t('home.overview_tab'),
          items: items.length ? items : [''],
        },
      ];
    },
    [overviewText, t],
  );

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        setLoading(true);
        setError('');
        const data = await postGetOverview();
        const payload = data?.DATA;
        const first = Array.isArray(payload) ? payload?.[0] : payload;
        const text = String(first?.overview ?? first?.content ?? first?.description ?? '').trim();
        if (mounted) {
          setOverviewText(text);
          if (!text) {
            setError(t('home.no_result_found'));
          }
        }
      } catch (e) {
        if (mounted) {
          setError(String(e?.message || t('home.failed_to_load_overview')));
          setOverviewText('');
          showToast(e?.message || t('home.failed_to_load_overview'));
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const goHome = () => {
    navigation?.navigate?.('Home');
  };

  const goOverview = () => {
    navigation?.navigate?.('Overview');
  };

  const goPhotos = () => {
    navigation?.navigate?.('Photos');
  };

  const goReview = () => {
    navigation?.navigate?.('Review');
  };

  return (
    <ScreenWrapper
      backgroundColor={'#FFFFFF'}
      barStyle={'light-content'}
      topColor={'#1E1A18'}
      bottomColor={'#FFFFFF'}
    >
      <View style={styles.root}>
        <View style={styles.top}>
          <View style={styles.topRow}>
            <Pressable style={styles.backBtn} onPress={() => navigation?.goBack?.()}>
              <Text style={styles.backText}>{'‹'}</Text>
            </Pressable>
            <Text style={styles.topTitle}>{t('home.menu_listing')}</Text>
            <View style={{width: wp(8)}} />
          </View>

          <Text style={styles.restaurantName}>Fiesta Mexico : Authentic Mexican Food</Text>
          <Text style={styles.restaurantLoc}>Ontario, Canada.</Text>

          <View style={styles.searchWrap}>
            <Searchbox
              value={query}
              onChangeText={setQuery}
              placeholder={t('home.search_menu_placeholder')}
            />
          </View>
        </View>

        <View style={styles.tabs}>
          <Pressable style={styles.tabBtn} onPress={goHome}>
            <Text style={styles.tabText}>{t('home.order_online')}</Text>
          </Pressable>
          <Pressable style={styles.tabBtn} onPress={goOverview}>
            <Text style={styles.tabTextActive}>{t('home.overview_tab')}</Text>
            <View style={styles.tabUnderline} />
          </Pressable>
          <Pressable style={styles.tabBtn} onPress={goPhotos}>
            <Text style={styles.tabText}>{t('home.photos_tab')}</Text>
          </Pressable>
          <Pressable style={styles.tabBtn} onPress={goReview}>
            <Text style={styles.tabText}>{t('home.reviews_tab')}</Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {loading ? (
            <View style={styles.loaderRow}>
              <ActivityIndicator color={'#F08B3A'} size={'small'} />
            </View>
          ) : null}

          {!loading && error ? <Text style={styles.errorText}>{String(error)}</Text> : null}

          {sections.map(sec => {
            return (
              <View key={sec.title} style={styles.sec}>
                <Text style={styles.secTitle}>{sec.title}</Text>
                <View style={styles.bullets}>
                  {sec.items.map((t, idx) => {
                    if (!t) {
                      return null;
                    }
                    return (
                      <View key={`${sec.title}-${idx}`} style={styles.bulletRow}>
                        <Text style={styles.bulletDot}>{'•'}</Text>
                        <Text style={styles.bulletText}>{t}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })}

          <View style={{height: hp(10)}} />
        </ScrollView>

        {cartCount > 0 ? (
          <View style={styles.cartBar}>
            <Text style={styles.cartItems}>{t('home.items_count', {count: cartCount})}</Text>
            <Pressable style={styles.viewCartBtn} onPress={() => navigation?.navigate?.('Cart')}>
              <Text style={styles.viewCartText}>{t('home.view_cart_arrow')}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </ScreenWrapper>
  );
};

export default Overview;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  top: {
    backgroundColor: '#1E1A18',
    paddingTop: hp(1.2),
    paddingHorizontal: wp(5),
    paddingBottom: hp(1.4),
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: wp(8),
    height: wp(8),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(1.5),
  },
  backText: {
    color: '#F08B3A',
    fontSize: fp(2.6),
    fontWeight: '900',
    marginTop: -2,
  },
  topTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: fp(1.9),
    fontWeight: '900',
  },
  restaurantName: {
    marginTop: hp(1.2),
    color: '#FFFFFF',
    fontSize: fp(1.6),
    fontWeight: '900',
  },
  restaurantLoc: {
    marginTop: hp(0.2),
    color: '#D0D0D0',
    fontSize: fp(1.25),
    fontWeight: '700',
  },
  searchWrap: {
    marginTop: hp(1.2),
  },
  tabs: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: wp(5),
    paddingTop: hp(1.2),
    paddingBottom: hp(1.0),
    backgroundColor: '#FFFFFF',
  },
  tabBtn: {
    alignItems: 'center',
  },
  tabText: {
    color: '#333333',
    fontSize: fp(1.55),
    fontWeight: '800',
  },
  tabTextActive: {
    color: '#F08B3A',
    fontSize: fp(1.55),
    fontWeight: '900',
  },
  tabUnderline: {
    marginTop: hp(0.6),
    width: wp(12),
    height: 2,
    backgroundColor: '#F08B3A',
    borderRadius: 2,
  },
  scroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: wp(5),
    paddingTop: hp(1.0),
    paddingBottom: hp(2),
  },
  loaderRow: {
    marginTop: hp(1),
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    marginTop: hp(1),
    textAlign: 'center',
    fontSize: fp(1.1),
    fontWeight: '700',
    color: '#D32F2F',
  },
  sec: {
    marginBottom: hp(1.6),
  },
  secTitle: {
    fontSize: fp(1.45),
    fontWeight: '900',
    color: '#333333',
    marginBottom: hp(0.7),
  },
  bullets: {
    paddingLeft: wp(1),
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: hp(0.35),
  },
  bulletDot: {
    width: wp(4),
    color: '#333333',
    fontSize: fp(1.2),
    fontWeight: '900',
    marginTop: hp(0.1),
  },
  bulletText: {
    flex: 1,
    color: '#5E5E5E',
    fontSize: fp(1.2),
    fontWeight: '700',
    lineHeight: fp(1.6),
  },
  cartBar: {
    position: 'absolute',
    left: wp(5),
    right: wp(5),
    bottom: hp(2.5),
    height: hp(6.2),
    backgroundColor: '#E0A100',
    borderRadius: wp(2.5),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp(4),
  },
  cartItems: {
    color: '#FFFFFF',
    fontSize: fp(1.45),
    fontWeight: '900',
  },
  viewCartBtn: {
    paddingVertical: hp(1.0),
    paddingHorizontal: wp(3),
  },
  viewCartText: {
    color: '#FFFFFF',
    fontSize: fp(1.45),
    fontWeight: '900',
  },
});
