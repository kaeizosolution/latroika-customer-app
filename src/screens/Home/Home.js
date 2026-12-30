import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import ScreenWrapper from '../../components/screenwrapper';
import Footer from '../../components/Footer';
import Searchbox from '../../components/Searchbox';
import {FLAG, LOGO} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {useTranslation} from 'react-i18next';

const HOME_PAGE_API_URL = `${APIURL}/welcome/home-page`;
const MODIFIERS_EXTRAS_API_URL = `${APIURL}/customer/item-list/get-modifiers-extras`;
const ADD_TO_CART_API_URL = `${APIURL}/customer/item/add_to_cart`;
const UPDATE_QTY_API_URL = `${APIURL}/customer/item/update_qty`;
const GET_CART_API_URL = `${APIURL}/customer/item/get_cart`;
const ORDER_LIST_API_URL = `${APIURL}/customer/order/list`;

const TRACKABLE_ORDER_STATUSES = ['PLACED', 'CONFIRMED', 'READY', 'ONTHEWAY', 'ARRIVED'];

const Home = () => {
  const navigation = useNavigation();
  const {t, i18n} = useTranslation();
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      setQuery('');
      return () => {};
    }, []),
  );

  const kitchenVideos = useMemo(() => {
    return [
      {
        id: 'kitchen-1',
        title: t('home.kitchen_video_1_title'),
        subtitle: t('home.kitchen_video_1_subtitle'),
        thumbnail: 'https://picsum.photos/800/450',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      },
      {
        id: 'kitchen-2',
        title: t('home.kitchen_video_2_title'),
        subtitle: t('home.kitchen_video_2_subtitle'),
        thumbnail: 'https://picsum.photos/801/450',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      },
      {
        id: 'kitchen-3',
        title: t('home.kitchen_video_3_title'),
        subtitle: t('home.kitchen_video_3_subtitle'),
        thumbnail: 'https://picsum.photos/802/450',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      },
    ];
  }, [i18n?.language, t]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [categories, setCategories] = useState([]);
  const [sections, setSections] = useState([]);

  const [qtyByProductId, setQtyByProductId] = useState({});
  const [unitPriceByProductId, setUnitPriceByProductId] = useState({});

  const [priceModalVisible, setPriceModalVisible] = useState(false);
  const [activeProduct, setActiveProduct] = useState(null);
  const [selectedPriceIndex, setSelectedPriceIndex] = useState(null);
  const [selectedModifierKeys, setSelectedModifierKeys] = useState([]);
  const [selectedExtraKeys, setSelectedExtraKeys] = useState([]);

  const [modifierNameById, setModifierNameById] = useState({});
  const [extraNameById, setExtraNameById] = useState({});

  const [addingToCart, setAddingToCart] = useState(false);
  const [updatingQty, setUpdatingQty] = useState(false);

  const [activeOrders, setActiveOrders] = useState([]);
  const orderPollRef = useRef(null);

  const postGetCart = async () => {
    if (!GET_CART_API_URL) {
      throw new Error(t('home.api_url_not_configured'));
    }

    const res = await fetch(GET_CART_API_URL, {method: 'GET'});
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
        throw new Error(data?.MSG || data?.message || t('home.failed_to_load_cart'));
      }
    }

    return data;
  };

  const hydrateCartState = payload => {
    const rawItems = payload?.cart_items;
    if (!Array.isArray(rawItems)) {
      setQtyByProductId({});
      setUnitPriceByProductId({});
      return;
    }

    const nextQty = {};
    const nextUnit = {};

    rawItems.forEach((it, idx) => {
      const pid = String(it?.product_id ?? it?.id ?? '').trim();
      if (!pid) {
        return;
      }
      const qty = Number(it?.qty ?? it?.quantity ?? 0) || 0;
      if (qty > 0) {
        nextQty[pid] = qty;
      }
      const unit =
        Number(
          it?.price ??
            it?.sales_price ??
            it?.regular_price ??
            it?.amount ??
            it?.final_price ??
            it?.offer_price ??
            0,
        ) || 0;
      if (unit > 0) {
        nextUnit[pid] = unit;
      }
    });

    setQtyByProductId(nextQty);
    setUnitPriceByProductId(nextUnit);
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;

      (async () => {
        try {
          const data = await postGetCart();
          if (!active) {
            return;
          }
          hydrateCartState(data?.DATA || {});
        } catch (e) {
          if (active) {
            // keep silent; UI will still work with local state
          }
        }
      })();

      return () => {
        active = false;
      };
    }, []),
  );

  const normalizeHomeSections = raw => {
    if (Array.isArray(raw)) {
      return raw;
    }
    if (raw && typeof raw === 'object') {
      return Object.values(raw);
    }
    return [];
  };

  const getOptionsArray = raw => {
    if (Array.isArray(raw)) {
      return raw;
    }
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        return [];
      }
    }
    return [];
  };

  const getModifiersArray = product => {
    return getOptionsArray(product?.modifiers ?? product?.modifier ?? product?.modifier_list);
  };

  const getExtrasArray = product => {
    return getOptionsArray(product?.extras ?? product?.extra ?? product?.extra_list);
  };

  const getOptionKey = (opt, index) => String(opt?.id ?? opt?.modifier_id ?? opt?.extra_id ?? opt?.option_id ?? index);

  const getOptionLabel = (opt, index) => {
    const v = opt?.name ?? opt?.title ?? opt?.label ?? opt?.modifier_name ?? opt?.extra_name;
    if (v === undefined || v === null) {
      return '';
    }
    const s = String(v).trim();
    return s;
  };

  const getOptionPriceNumber = opt => {
    const v = opt?.price ?? opt?.amount ?? opt?.final_price ?? opt?.offer_price;
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  const getOptionIdString = opt => {
    const v = opt?.id ?? opt?.modifier_id ?? opt?.extra_id ?? opt?.option_id;
    if (v === undefined || v === null) {
      return '';
    }
    const s = String(v).trim();
    return s;
  };

  const getSelectedOptionIds = (options, selectedKeys) => {
    if (!Array.isArray(options) || !Array.isArray(selectedKeys)) {
      return [];
    }
    return options
      .map((opt, index) => {
        const key = getOptionKey(opt, index);
        const id = getOptionIdString(opt);
        return selectedKeys.includes(key) && id ? id : null;
      })
      .filter(Boolean);
  };

  const toggleKey = (keys, key) => {
    const k = String(key);
    if (keys.includes(k)) {
      return keys.filter(x => x !== k);
    }
    return [...keys, k];
  };

  const hasModifiersOrExtras = product => {
    const mods = getModifiersArray(product);
    const extras = getExtrasArray(product);
    return (Array.isArray(mods) && mods.length > 0) || (Array.isArray(extras) && extras.length > 0);
  };

  const getUnitPriceNumber = priceObj => {
    const v =
      priceObj?.sales_price ??
      priceObj?.regular_price ??
      priceObj?.price ??
      priceObj?.amount ??
      priceObj?.final_price ??
      priceObj?.offer_price;
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  const getProductId = product => String(product?.product_id ?? product?.id ?? '');

  const getQty = product => {
    const id = getProductId(product);
    if (!id) {
      return 0;
    }
    return Number(qtyByProductId?.[id] ?? 0) || 0;
  };

  const setQty = (product, nextQty) => {
    const id = getProductId(product);
    if (!id) {
      return;
    }
    setQtyByProductId(prev => {
      const base = prev && typeof prev === 'object' ? prev : {};
      const q = Math.max(0, Number(nextQty) || 0);
      if (q <= 0) {
        const clone = {...base};
        delete clone[id];
        setUnitPriceByProductId(prevUnit => {
          const b = prevUnit && typeof prevUnit === 'object' ? prevUnit : {};
          if (!b[id]) {
            return b;
          }
          const c = {...b};
          delete c[id];
          return c;
        });
        return clone;
      }
      return {...base, [id]: q};
    });
  };

  const incQty = product => setQty(product, getQty(product) + 1);
  const decQty = product => setQty(product, getQty(product) - 1);

  const cartItemCount = Object.values(qtyByProductId || {}).reduce((sum, v) => sum + (Number(v) || 0), 0);

  const cartTotal = useMemo(() => {
    const ids = Object.keys(qtyByProductId || {});
    if (!ids.length) {
      return 0;
    }
    return ids.reduce((sum, id) => {
      const qty = Number(qtyByProductId[id]) || 0;
      const unit = Number(unitPriceByProductId[id]) || 0;
      return sum + qty * unit;
    }, 0);
  }, [qtyByProductId, unitPriceByProductId]);

  const fetchActiveOrder = useCallback(async () => {
    try {
      const fd = new FormData();
      fd.append('api', '1');

      const res = await fetch(ORDER_LIST_API_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        body: fd,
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
        setActiveOrders([]);
        return;
      }

      const statusStr = String(data?.STATUS ?? data?.status ?? '').toLowerCase();
      const isSuccess = Boolean(statusStr === '1' || statusStr === 'true' || statusStr === 'success');
      if (!isSuccess) {
        setActiveOrders([]);
        return;
      }

      const list = data?.DATA?.orders ?? data?.data?.orders ?? data?.DATA ?? data?.data ?? [];
      const orders = Array.isArray(list) ? list : [];
      const candidates = orders.filter(o => {
        const st = String(o?.status || o?.order_status || o?.orderStatus || '').trim().toUpperCase();
        return TRACKABLE_ORDER_STATUSES.includes(st);
      });

      setActiveOrders(candidates);
    } catch (e) {
      setActiveOrders([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      (async () => {
        await fetchActiveOrder();
      })();

      if (!orderPollRef.current) {
        orderPollRef.current = setInterval(() => {
          if (!active) {
            return;
          }
          fetchActiveOrder();
        }, 10000);
      }

      return () => {
        active = false;
        if (orderPollRef.current) {
          clearInterval(orderPollRef.current);
          orderPollRef.current = null;
        }
      };
    }, [fetchActiveOrder]),
  );

  const getOrderStatus = order => {
    const raw = order?.status || order?.order_status || order?.orderStatus || '';
    return String(raw || '').trim().toUpperCase();
  };

  const getOrderId = order =>
    order?.order_id ??
    order?.id ??
    order?.orderId ??
    order?.orderID ??
    order?.order_no ??
    order?.order_number ??
    order?.orderNumber;

  const getPricesArray = product => {
    const raw = product?.prices;
    if (Array.isArray(raw)) {
      return raw;
    }
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        return [];
      }
    }
    return [];
  };

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
  };

  const getImageUri = pathOrUrl => {
    if (!pathOrUrl) {
      return '';
    }
    const s = String(pathOrUrl);
    if (s.startsWith('http://') || s.startsWith('https://')) {
      return s;
    }
    return `${APIURL}${s.startsWith('/') ? '' : '/'}${s}`;
  };

  const postAddToCart = async ({productId, sizeName, modifierIds, extraIds}) => {
    if (!ADD_TO_CART_API_URL) {
      throw new Error(t('home.api_url_not_configured'));
    }
    if (!productId) {
      throw new Error(t('home.invalid_product'));
    }

    const fd = new FormData();
    fd.append('product_id', String(productId));

    if (sizeName !== undefined && sizeName !== null && String(sizeName).trim()) {
      fd.append('prices[0][name]', String(sizeName).trim());
    }

    (modifierIds || []).forEach((id, idx) => {
      if (id !== undefined && id !== null && String(id).trim()) {
        fd.append(`modifiers[${idx}][id]`, String(id));
      }
    });
    (extraIds || []).forEach((id, idx) => {
      if (id !== undefined && id !== null && String(id).trim()) {
        fd.append(`extras[${idx}][id]`, String(id));
      }
    });

    const res = await fetch(ADD_TO_CART_API_URL, {
      method: 'POST',
      body: fd,
    });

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
        throw new Error(data?.MSG || data?.message || t('home.failed_to_add_to_cart'));
      }
    }

    return data;
  };

  const addToCart = async ({product, sizeName, modifierIds = [], extraIds = []}) => {
    if (addingToCart) {
      return null;
    }
    try {
      setAddingToCart(true);
      const pid = getProductId(product);
      const data = await postAddToCart({productId: pid, sizeName, modifierIds, extraIds});
      showToast(data?.MSG || t('home.item_added_to_cart'));
      return data;
    } finally {
      setAddingToCart(false);
    }
  };

  const postUpdateQty = async ({productId, qty}) => {
    if (!UPDATE_QTY_API_URL) {
      throw new Error(t('home.api_url_not_configured'));
    }
    if (!productId) {
      throw new Error(t('home.invalid_product'));
    }

    const fd = new FormData();
    fd.append('product_id', String(productId));
    fd.append('qty', String(Math.max(0, Number(qty) || 0)));

    const res = await fetch(UPDATE_QTY_API_URL, {
      method: 'POST',
      body: fd,
    });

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
        throw new Error(data?.MSG || data?.message || t('home.failed_to_update_quantity'));
      }
    }

    return data;
  };

  const updateCartQty = async ({product, nextQty}) => {
    if (updatingQty) {
      return null;
    }
    try {
      setUpdatingQty(true);
      const pid = getProductId(product);
      const data = await postUpdateQty({productId: pid, qty: nextQty});
      showToast(data?.MSG || t('home.quantity_updated'));
      return data;
    } finally {
      setUpdatingQty(false);
    }
  };

  const postGetHomePage = async () => {
    if (!HOME_PAGE_API_URL) {
      throw new Error(t('home.api_url_not_configured'));
    }

    const res = await fetch(HOME_PAGE_API_URL, {
      method: 'GET',
    });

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
        throw new Error(data?.MSG || data?.message || t('home.failed_to_load_home_page'));
      }
    }

    return data;
  };

  const getModifiersExtrasMaster = async () => {
    if (!MODIFIERS_EXTRAS_API_URL) {
      throw new Error(t('home.api_url_not_configured'));
    }

    const res = await fetch(MODIFIERS_EXTRAS_API_URL, {method: 'GET'});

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
        throw new Error(data?.MSG || data?.message || t('home.failed_to_load_modifiers'));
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
        const [homeData, masterData] = await Promise.all([
          postGetHomePage(),
          getModifiersExtrasMaster().catch(() => null),
        ]);

        const d = homeData?.DATA ?? homeData?.data ?? {};
        const cats = d?.categories ?? [];
        const sec = d?.home_page_product ?? [];

        const md = masterData?.DATA ?? masterData?.data ?? {};
        const modifiersMaster = Array.isArray(md?.modifiers) ? md.modifiers : [];
        const extrasMaster = Array.isArray(md?.extras) ? md.extras : [];

        if (isMounted) {
          setCategories(Array.isArray(cats) ? cats : []);
          setSections(normalizeHomeSections(sec));

          setModifierNameById(
            modifiersMaster.reduce((acc, it) => {
              const id = String(it?.id ?? '');
              if (id) {
                acc[id] = String(it?.name ?? '');
              }
              return acc;
            }, {}),
          );
          setExtraNameById(
            extrasMaster.reduce((acc, it) => {
              const id = String(it?.id ?? '');
              if (id) {
                acc[id] = String(it?.name ?? '');
              }
              return acc;
            }, {}),
          );
        }
      } catch (e) {
        if (isMounted) {
          setError(e?.message || t('home.failed_to_load_home_page'));
          setCategories([]);
          setSections([]);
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
  }, []);

  const renderSectionHeader = (title, subtitle, showArrows = true) => {
    return (
      <View style={styles.sectionHeader}>
        <View style={styles.sectionLeft}>
          <View style={styles.sectionLine} />
          <Text style={styles.sectionTitle}>{title}</Text>
          {subtitle ? <Text style={styles.sectionSub}>{subtitle}</Text> : null}
        </View>
        {showArrows ? (
          <View style={styles.sectionArrows}>
            <View style={styles.arrowCircle}>
              <Text style={styles.arrowText}>{'‹'}</Text>
            </View>
            <View style={styles.arrowCircle}>
              <Text style={styles.arrowText}>{'›'}</Text>
            </View>
          </View>
        ) : null}
      </View>
    );
  };

  const getFirstPrice = product => {
    const id = getProductId(product);
    const unitFromPopup = id ? Number(unitPriceByProductId?.[id] ?? 0) : 0;
    const prices = getPricesArray(product);
    const fallbackUnit = Array.isArray(prices) && prices.length ? getUnitPriceNumber(prices[0]) : 0;
    const unit = unitFromPopup || fallbackUnit;
    if (!unit) {
      return '';
    }
    const qty = getQty(product);
    const total = Math.max(1, qty || 1) * unit;
    return `€${String(total)}`;
  };

  const openAddModal = product => {
    const prices = getPricesArray(product);
    const hasMultiplePrices = Array.isArray(prices) && prices.length > 1;
    setActiveProduct(product || null);
    setSelectedPriceIndex(hasMultiplePrices ? 0 : null);
    setSelectedModifierKeys([]);
    setSelectedExtraKeys([]);
    setPriceModalVisible(true);
  };

  const onPressAdd = product => {
    const prices = getPricesArray(product);
    const hasMultiplePrices = Array.isArray(prices) && prices.length > 1;
    const hasOptions = hasMultiplePrices || hasModifiersOrExtras(product);
    if (!hasOptions) {
      (async () => {
        try {
          const prices = getPricesArray(product);
          const picked = prices?.[0];
          const sizeName = String(picked?.name ?? picked?.size_name ?? picked?.size ?? picked?.title ?? '').trim();
          const data = await addToCart({product, sizeName, modifierIds: [], extraIds: []});
          if (!data) {
            return;
          }
          incQty(product);
        } catch (e) {
          showToast(e?.message || t('home.failed_to_add'));
        }
      })();
      return;
    }
    openAddModal(product);
  };

  const onPressMinus = product => {
    const current = getQty(product);
    const next = Math.max(0, (Number(current) || 0) - 1);
    (async () => {
      try {
        const data = await updateCartQty({product, nextQty: next});
        if (!data) {
          return;
        }
        setQty(product, next);
      } catch (e) {
        showToast(e?.message || t('home.failed_to_update'));
      }
    })();
  };

  const onPressPlus = product => {
    const current = getQty(product);
    const next = Math.max(0, (Number(current) || 0) + 1);
    (async () => {
      try {
        const data = await updateCartQty({product, nextQty: next});
        if (!data) {
          return;
        }
        setQty(product, next);
      } catch (e) {
        showToast(e?.message || 'Failed to update');
      }
    })();
  };

  const renderProductCard = item => {
    const img = getImageUri(item?.image_path);
    const priceText = getFirstPrice(item);
    const prices = getPricesArray(item);
    const hasMultiplePrices = Array.isArray(prices) && prices.length > 1;
    const hasOptions = hasMultiplePrices || hasModifiersOrExtras(item);
    const qty = getQty(item);
    const isVeg = String(item?.food_type ?? '').trim() === '1';
    const foodTypeColor = isVeg ? '#2E8B57' : '#D40000';
    return (
      <View key={String(item?.product_id ?? item?.id ?? Math.random().toString())} style={styles.productCard}>
        <View style={styles.productImgWrap}>
          {img ? <Image source={{uri: img}} style={styles.productImg} /> : <View style={styles.productImg} />}
        </View>

        <View style={styles.productBody}>
          <View style={styles.productTitleRow}>
            <View style={[styles.vegBadge, {borderColor: foodTypeColor}]}>
              <View style={[styles.vegDot, {backgroundColor: foodTypeColor}]} />
            </View>
            <Text style={styles.productTitle} numberOfLines={1}>
              {String(item?.name || '')}
            </Text>
          </View>

          <Text style={styles.productSub} numberOfLines={2}>
            {String(item?.short_description || '')}
          </Text>

          <View style={styles.cardBottomRow}>
            <Text style={styles.priceText}>{String(priceText)}</Text>
            {qty > 0 ? (
              <View style={styles.qtyPill}>
                <Pressable style={styles.qtyBtn} onPress={() => onPressMinus(item)}>
                  <Text style={styles.qtyBtnText}>{'-'}</Text>
                </Pressable>
                <View style={styles.qtyMid}>
                  <Text style={styles.qtyMidText}>{String(qty)}</Text>
                </View>
                <Pressable style={styles.qtyBtn} onPress={() => onPressPlus(item)}>
                  <Text style={styles.qtyBtnText}>{'+'}</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable style={styles.addBtn} onPress={() => onPressAdd(item)}>
                <Text style={styles.addBtnText}>{t('home.add')}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <ScreenWrapper backgroundColor={'#FFFFFF'} barStyle={'light-content'} topColor={'#1E1A18'} bottomColor={'#FFFFFF'}>
      <View style={styles.root}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <View style={styles.heroTopRow}>
              <View style={styles.brandRow}>
                <Image source={LOGO} style={styles.brandLogo} />
                <Text style={styles.brandSmall}>La{`\n`}Troika{`\n`}Libanaise</Text>
              </View>
            </View>

            <Text style={styles.brandBig}>LA TROÏKA{`\n`}LIBANAISE</Text>
            <Text style={styles.heroTagline}>{t('home.hero_tagline')}</Text>

            <View style={styles.flagsRow}>
              <Image source={FLAG} style={[styles.flag, {transform: [{rotate: '-18deg'}]}]} />
              <Image source={FLAG} style={[styles.flag, {transform: [{rotate: '18deg'}]}]} />
            </View>

            <View style={styles.searchRow}>
              <View style={styles.searchGrow}>
                <Searchbox
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('home.search_menu_placeholder')}
                  onSearch={() => {
                    const q = String(query || '').trim();
                    if (!q) {
                      return;
                    }
                    navigation?.navigate?.('Listing', {search: q, query: q});
                  }}
                />
              </View>
            </View>
          </View>

          {renderSectionHeader(
            t('home.categories'),
            t('home.categories_subtitle'),
            false,
          )}
          {loading ? (
            <View style={styles.loaderRow}>
              <ActivityIndicator color={'#F08B3A'} />
            </View>
          ) : null}

          {!loading && error ? <Text style={styles.errorText}>{error}</Text> : null}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.hList}
            contentContainerStyle={styles.hListContent}
          >
            {categories.map((c, idx) => {
              const img = c?.full_path_image;
              return (
                <Pressable
                  onPress={() => {
                    navigation?.navigate?.('Listing', {
                      categoryId: c?.category_id ?? c?.id,
                      categoryName: c?.name,
                      categoryImage: c?.full_path_image,
                      category: c,
                    });
                  }}
                  key={String(c?.id ?? idx)}
                  style={[
                    styles.categoryCard,
                    idx === categories.length - 1 ? {marginRight: 0} : null,
                  ]}
                >
                  {img ? <Image source={{uri: String(img)}} style={styles.categoryImg} /> : <View style={styles.categoryImg} />}
                  <Text style={styles.categoryText}>{String(c?.name || '')}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {sections.map((sec, idx) => {
            const title = sec?.product_category_name || '';
            const products = Array.isArray(sec?.products) ? sec.products : [];
            if (!products.length) {
              return null;
            }

            return (
              <View key={String(sec?.product_category_id ?? sec?.id ?? idx)}>
                {renderSectionHeader(String(title), '', false)}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.hList}
                  contentContainerStyle={styles.hListContent}
                >
                  {products.map(p => renderProductCard(p))}
                </ScrollView>
              </View>
            );
          })}

          {renderSectionHeader(
            t('home.latest_from_our_kitchen'),
            t('home.latest_from_our_kitchen_subtitle'),
            true,
          )}

          <FlatList
            data={kitchenVideos}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={it => String(it?.id)}
            style={styles.videoList}
            contentContainerStyle={styles.videoListContent}
            pagingEnabled
            decelerationRate={'fast'}
            renderItem={({item, index}) => {
              const isLast = index === kitchenVideos.length - 1;
              return (
                <Pressable
                  style={[styles.videoCard, isLast ? {marginRight: 0} : null]}
                  onPress={async () => {
                    const url = String(item?.url || '').trim();
                    if (!url) {
                      return;
                    }
                    try {
                      const ok = await Linking.canOpenURL(url);
                      if (ok) {
                        await Linking.openURL(url);
                      }
                    } catch (e) {}
                  }}>
                  <View style={styles.videoThumbWrap}>
                    <Image source={{uri: String(item?.thumbnail || '')}} style={styles.videoThumb} />
                    <View style={styles.playOverlay}>
                      <View style={styles.playBtn}>
                        <Text style={styles.playIcon}>{'▶'}</Text>
                      </View>
                    </View>
                  </View>

                  <Text style={styles.videoTitle} numberOfLines={1}>
                    {String(item?.title || '')}
                  </Text>
                  <Text style={styles.videoSub} numberOfLines={2}>
                    {String(item?.subtitle || '')}
                  </Text>
                </Pressable>
              );
            }}
          />

          <View style={{height: hp(2)}} />
        </ScrollView>

        <Modal
          visible={priceModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setPriceModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{String(activeProduct?.name || t('home.select_size'))}</Text>

              <ScrollView
                showsVerticalScrollIndicator={false}
                style={styles.popupScroll}
                contentContainerStyle={styles.popupScrollContent}>

              {(() => {
                const prices = getPricesArray(activeProduct);
                const hasMultiplePrices = Array.isArray(prices) && prices.length > 1;
                const idx = selectedPriceIndex ?? 0;
                const unit = getUnitPriceNumber(prices?.[idx]);
                const mods = getModifiersArray(activeProduct);
                const extras = getExtrasArray(activeProduct);
                const modsTotal = mods.reduce((sum, m, i) => {
                  const key = getOptionKey(m, i);
                  return sum + (selectedModifierKeys.includes(key) ? getOptionPriceNumber(m) : 0);
                }, 0);
                const extrasTotal = extras.reduce((sum, ex, i) => {
                  const key = getOptionKey(ex, i);
                  return sum + (selectedExtraKeys.includes(key) ? getOptionPriceNumber(ex) : 0);
                }, 0);
                const total = unit + modsTotal + extrasTotal;

                return (
                  <View style={styles.popupPriceRow}>
                    <Text style={styles.popupPriceLabel}>{t('home.total')}</Text>
                    <Text style={styles.popupPriceValue}>{total ? `€${String(total)}` : ''}</Text>
                  </View>
                );
              })()}

              {(() => {
                const prices = getPricesArray(activeProduct);
                const hasMultiplePrices = Array.isArray(prices) && prices.length > 1;
                if (!hasMultiplePrices) {
                  return null;
                }

                return (
                  <>
                    <Text style={styles.popupSectionTitle}>{t('home.select_size')}</Text>
                    <FlatList
                      data={prices}
                      keyExtractor={(it, index) => String(it?.id ?? it?.price_id ?? index)}
                      renderItem={({item, index}) => {
                        const label =
                          item?.size_name || item?.name || item?.size || item?.title || `Option ${index + 1}`;
                        const price =
                          item?.sales_price ??
                          item?.regular_price ??
                          item?.price ??
                          item?.amount ??
                          item?.final_price ??
                          item?.offer_price;
                        const selected = index === (selectedPriceIndex ?? 0);
                        return (
                          <Pressable style={styles.priceRow} onPress={() => setSelectedPriceIndex(index)}>
                            <Text style={styles.priceLabel} numberOfLines={1}>
                              {String(label)}
                            </Text>
                            <Text style={styles.priceValue}>
                              {price !== undefined && price !== null ? `€${String(price)}` : ''}
                            </Text>
                            <View style={[styles.radioOuter, selected ? styles.radioOuterActive : null]}>
                              {selected ? <View style={styles.radioInner} /> : null}
                            </View>
                          </Pressable>
                        );
                      }}
                      ItemSeparatorComponent={() => <View style={styles.priceSep} />}
                      contentContainerStyle={styles.priceList}
                    />
                  </>
                );
              })()}

              {(() => {
                const mods = getModifiersArray(activeProduct);
                if (!Array.isArray(mods) || mods.length === 0) {
                  return null;
                }
                return (
                  <>
                    <Text style={styles.popupSectionTitle}>{t('home.modifiers')}</Text>
                    {mods.map((m, index) => {
                      const key = getOptionKey(m, index);
                      const label =
                        getOptionLabel(m, index) ||
                        String(modifierNameById?.[String(m?.id ?? '')] || modifierNameById?.[key] || '');
                      const price = getOptionPriceNumber(m);
                      const checked = selectedModifierKeys.includes(key);
                      return (
                        <Pressable
                          key={key}
                          style={styles.checkRow}
                          onPress={() => setSelectedModifierKeys(prev => toggleKey(prev, key))}>
                          <Text style={styles.checkLabel} numberOfLines={1}>
                            {String(label || `Option ${index + 1}`)}
                          </Text>
                          <Text style={styles.checkPrice}>{`€${String(price)}`}</Text>
                          <View style={[styles.checkBox, checked ? styles.checkBoxActive : null]}>
                            {checked ? <Text style={styles.checkMark}>{'✓'}</Text> : null}
                          </View>
                        </Pressable>
                      );
                    })}
                  </>
                );
              })()}

              {(() => {
                const extras = getExtrasArray(activeProduct);
                if (!Array.isArray(extras) || extras.length === 0) {
                  return null;
                }
                return (
                  <>
                    <Text style={styles.popupSectionTitle}>{t('home.extras')}</Text>
                    {extras.map((ex, index) => {
                      const key = getOptionKey(ex, index);
                      const label =
                        getOptionLabel(ex, index) ||
                        String(extraNameById?.[String(ex?.id ?? '')] || extraNameById?.[key] || '');
                      const price = getOptionPriceNumber(ex);
                      const checked = selectedExtraKeys.includes(key);
                      return (
                        <Pressable
                          key={key}
                          style={styles.checkRow}
                          onPress={() => setSelectedExtraKeys(prev => toggleKey(prev, key))}>
                          <Text style={styles.checkLabel} numberOfLines={1}>
                            {String(label || `Option ${index + 1}`)}
                          </Text>
                          <Text style={styles.checkPrice}>{`€${String(price)}`}</Text>
                          <View style={[styles.checkBox, checked ? styles.checkBoxActive : null]}>
                            {checked ? <Text style={styles.checkMark}>{'✓'}</Text> : null}
                          </View>
                        </Pressable>
                      );
                    })}
                  </>
                );
              })()}

              </ScrollView>

              <View style={styles.modalBtnRow}>
                <Pressable style={styles.modalCancelBtn} onPress={() => setPriceModalVisible(false)}>
                  <Text style={styles.modalCancelText}>{t('home.cancel')}</Text>
                </Pressable>
                <Pressable
                  style={styles.modalSaveBtn}
                  onPress={async () => {
                    const prices = getPricesArray(activeProduct);
                    const idx = selectedPriceIndex ?? 0;
                    const unit = getUnitPriceNumber(prices?.[idx]);
                    if (!unit) {
                      showToast(t('home.invalid_price'));
                      return;
                    }

                    const picked = prices?.[idx];
                    const sizeName = String(picked?.name ?? picked?.size_name ?? picked?.size ?? picked?.title ?? '').trim();

                    const mods = getModifiersArray(activeProduct);
                    const extras = getExtrasArray(activeProduct);
                    const modifierIds = getSelectedOptionIds(mods, selectedModifierKeys);
                    const extraIds = getSelectedOptionIds(extras, selectedExtraKeys);

                    try {
                      const data = await addToCart({product: activeProduct, sizeName, modifierIds, extraIds});
                      if (!data) {
                        return;
                      }
                    } catch (e) {
                      showToast(e?.message || t('home.failed_to_add'));
                      return;
                    }
                    const modsTotal = mods.reduce((sum, m, i) => {
                      const key = getOptionKey(m, i);
                      return sum + (selectedModifierKeys.includes(key) ? getOptionPriceNumber(m) : 0);
                    }, 0);
                    const extrasTotal = extras.reduce((sum, ex, i) => {
                      const key = getOptionKey(ex, i);
                      return sum + (selectedExtraKeys.includes(key) ? getOptionPriceNumber(ex) : 0);
                    }, 0);
                    const selectedUnitTotal = unit + modsTotal + extrasTotal;
                    const pid = getProductId(activeProduct);
                    if (pid) {
                      setUnitPriceByProductId(prev => {
                        const b = prev && typeof prev === 'object' ? prev : {};
                        return {...b, [pid]: selectedUnitTotal};
                      });
                    }

                    setQty(activeProduct, getQty(activeProduct) + 1);
                    setPriceModalVisible(false);
                  }}>
                  <Text style={styles.modalSaveText}>Add</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        {activeOrders.map((order, index) => {
          const orderId = getOrderId(order);
          const status = getOrderStatus(order);
          const cartOffset = cartItemCount > 0 ? hp(7.0) : 0;
          const bottom = hp(9.8) + cartOffset + index * hp(7.0);

          return (
            <Pressable
              key={String(orderId ?? index)}
              style={[styles.orderBar, {bottom}]}
              onPress={() => {
                navigation?.navigate?.('Trackorder', {
                  order,
                  address: order?.address || order?.delivery_address || order?.shipping_address || null,
                  payment_method: order?.payment_method,
                  orderDetails: order,
                });
              }}>
              <View style={styles.orderLeft}>
                <Text style={styles.orderTitle}>
                  {orderId ? t('home.track_order_with_id', {id: orderId}) : t('home.track_order')}
                </Text>
                <Text style={styles.orderSubTitle}>{status ? t('home.status_with_value', {status}) : ''}</Text>
              </View>
              <Text style={styles.orderArrow}>{'→'}</Text>
            </Pressable>
          );
        })}

        {cartItemCount > 0 ? (
          <View style={styles.cartBar}>
            <View style={styles.cartLeft}>
              <View style={styles.cartCountBubble}>
                <Text style={styles.cartCountText}>{String(cartItemCount)}</Text>
              </View>
              <View>
                <Text style={styles.cartItemsText}>{t('home.items_count', {count: cartItemCount})}</Text>
                <Text style={styles.cartTotal}>{`€${String(cartTotal)}`}</Text>
              </View>
            </View>
            <Pressable style={styles.cartBtn} onPress={() => navigation?.navigate?.('Cart')}>
              <Text style={styles.cartBtnText}>{t('home.view_cart_arrow')}</Text>
            </Pressable>
          </View>
        ) : null}

        <Footer activeTab={'Home'} />
      </View>
    </ScreenWrapper>
  );
};

export default Home;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingBottom: hp(18),
  },
  loaderRow: {
    marginTop: hp(1),
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    marginTop: hp(1),
    marginHorizontal: wp(5),
    textAlign: 'center',
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#D32F2F',
  },
  hero: {
    backgroundColor: '#1E1A18',
    paddingTop: hp(1.6),
    paddingHorizontal: wp(5),
    paddingBottom: hp(2.2),
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(1.6),
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLogo: {
    width: wp(12.5),
    height: wp(12.5),
    resizeMode: 'contain',
    marginRight: wp(2.2),
  },
  brandSmall: {
    color: '#E7E7E7',
    fontSize: fp(1.15),
    lineHeight: fp(1.45),
    fontWeight: '600',
  },
  brandBig: {
    color: '#D6A14A',
    fontSize: fp(3.6),
    lineHeight: fp(4.0),
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.6,
    marginTop: hp(0.2),
  },
  heroTagline: {
    color: '#FFFFFF',
    opacity: 0.92,
    fontSize: fp(1.35),
    fontWeight: '600',
    textAlign: 'center',
    marginTop: hp(1.0),
  },
  flagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: hp(1.6),
  },
  flag: {
    width: wp(11),
    height: wp(7.2),
    resizeMode: 'contain',
    marginHorizontal: wp(2),
  },
  searchRow: {
    marginTop: hp(1.6),
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchGrow: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: wp(5),
    paddingTop: hp(2.0),
    paddingBottom: hp(1.0),
  },
  sectionLeft: {
    flex: 1,
    paddingRight: wp(3),
  },
  sectionLine: {
    width: wp(10),
    height: 2,
    backgroundColor: '#F08B3A',
    marginBottom: hp(0.6),
  },
  sectionTitle: {
    fontSize: fp(1.6),
    fontWeight: '900',
    color: '#333333',
  },
  sectionSub: {
    marginTop: hp(0.35),
    fontSize: fp(1.1),
    fontWeight: '600',
    color: '#888888',
  },
  sectionArrows: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  arrowCircle: {
    width: wp(7.2),
    height: wp(7.2),
    borderRadius: wp(3.6),
    backgroundColor: '#EFEFEF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: wp(2.2),
  },
  arrowText: {
    color: '#333333',
    fontSize: fp(1.7),
    fontWeight: '900',
  },
  hList: {
    paddingHorizontal: 0,
  },
  hListContent: {
    paddingHorizontal: wp(5),
  },
  categoryCard: {
    width: wp(28),
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    paddingVertical: hp(1.2),
    alignItems: 'center',
    marginRight: wp(3),
  },
  categoryImg: {
    width: wp(14),
    height: wp(14),
    borderRadius: wp(7),
    marginBottom: hp(0.8),
  },
  categoryText: {
    fontSize: fp(1.1),
    fontWeight: '800',
    color: '#333333',
  },
  productCard: {
    width: wp(44),
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    overflow: 'hidden',
    marginRight: wp(3),
    marginBottom: hp(0.5),
  },
  productImgWrap: {
    height: hp(11.5),
    backgroundColor: '#FFFFFF',
    padding: wp(2),
  },
  productImg: {
    width: '100%',
    height: '100%',
    borderRadius: wp(2.2),
  },
  productBody: {
    paddingHorizontal: wp(3),
    paddingTop: hp(1.0),
    paddingBottom: hp(1.1),
  },
  productTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  vegBadge: {
    width: wp(4.2),
    height: wp(4.2),
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(1.5),
  },
  vegDot: {
    width: wp(2.0),
    height: wp(2.0),
    borderRadius: wp(1.0),
  },
  productTitle: {
    flex: 1,
    paddingRight: wp(2),
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#333333',
  },
  productSub: {
    marginTop: hp(0.3),
    fontSize: fp(1.0),
    fontWeight: '600',
    color: '#9A9A9A',
  },
  cardBottomRow: {
    marginTop: hp(1.0),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceText: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#333333',
  },
  addBtn: {
    paddingHorizontal: wp(5),
    height: hp(3.8),
    borderRadius: wp(10),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: fp(1.15),
    fontWeight: '900',
  },

  qtyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: wp(2),
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  qtyBtn: {
    width: wp(8.5),
    height: hp(3.8),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F3F3',
  },
  qtyBtnText: {
    color: '#111111',
    fontSize: fp(1.7),
    fontWeight: '900',
  },
  qtyMid: {
    width: wp(9),
    height: hp(3.8),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  qtyMidText: {
    color: '#111111',
    fontSize: fp(1.4),
    fontWeight: '900',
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
    maxHeight: hp(70),
  },
  modalTitle: {
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111111',
  },
  popupScroll: {
    marginTop: hp(1.2),
    maxHeight: hp(52),
  },
  popupScrollContent: {
    paddingBottom: hp(1.2),
  },
  popupPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: hp(1),
    paddingHorizontal: wp(3),
    backgroundColor: '#FFF6EF',
    borderRadius: wp(2.5),
    borderWidth: 1,
    borderColor: '#F2D3BD',
  },
  popupPriceLabel: {
    fontSize: fp(1.3),
    fontWeight: '800',
    color: '#111111',
  },
  popupPriceValue: {
    fontSize: fp(1.45),
    fontWeight: '900',
    color: '#F08B3A',
  },
  popupSectionTitle: {
    marginTop: hp(1.6),
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#111111',
  },
  priceList: {
    marginTop: hp(1.4),
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp(1.2),
  },
  radioOuter: {
    width: wp(4.5),
    height: wp(4.5),
    borderRadius: wp(2.25),
    borderWidth: 1.5,
    borderColor: '#CCCCCC',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: wp(3),
  },
  radioOuterActive: {
    borderColor: '#F08B3A',
  },
  radioInner: {
    width: wp(2.5),
    height: wp(2.5),
    borderRadius: wp(1.25),
    backgroundColor: '#F08B3A',
  },
  priceLabel: {
    flex: 1,
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#333333',
  },
  priceValue: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#111111',
  },
  priceSep: {
    height: 1,
    backgroundColor: '#EFEFEF',
  },
  checkRow: {
    marginTop: hp(1),
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp(0.8),
    paddingHorizontal: wp(1.5),
    borderRadius: wp(2),
  },
  checkBox: {
    width: wp(4.8),
    height: wp(4.8),
    borderRadius: wp(1.2),
    borderWidth: 1,
    borderColor: '#E1E1E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: wp(2.5),
  },
  checkBoxActive: {
    borderColor: '#F08B3A',
    backgroundColor: '#F08B3A',
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: fp(1.4),
    fontWeight: '900',
  },
  checkLabel: {
    flex: 1,
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#333333',
  },
  checkPrice: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#444444',
  },

  cartBar: {
    position: 'absolute',
    left: wp(5),
    right: wp(5),
    bottom: hp(9.8),
    height: hp(6.2),
    backgroundColor: '#E0A100',
    borderRadius: wp(2.5),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp(4),
  },
  cartLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cartCountBubble: {
    width: wp(6),
    height: wp(6),
    borderRadius: wp(3),
    backgroundColor: '#D28F00',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(2.2),
  },
  cartCountText: {
    color: '#FFFFFF',
    fontSize: fp(1.2),
    fontWeight: '900',
  },
  cartItemsText: {
    color: '#FFFFFF',
    fontSize: fp(1.2),
    fontWeight: '800',
  },
  cartTotal: {
    color: '#FFFFFF',
    fontSize: fp(1.15),
    fontWeight: '900',
    marginTop: hp(0.1),
  },
  cartBtn: {
    paddingHorizontal: wp(4.5),
    paddingVertical: hp(1.0),
    backgroundColor: '#E0A100',
    borderRadius: wp(3),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBtnText: {
    color: '#FFFFFF',
    fontSize: fp(1.25),
    fontWeight: '900',
  },

  orderBar: {
    position: 'absolute',
    left: wp(5),
    right: wp(5),
    bottom: hp(9.8),
    height: hp(6.2),
    backgroundColor: '#1E1A18',
    borderRadius: wp(2.5),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp(4),
  },
  orderLeft: {
    flex: 1,
  },
  orderTitle: {
    color: '#FFFFFF',
    fontSize: fp(1.3),
    fontWeight: '900',
  },
  orderSubTitle: {
    color: '#DDA853',
    fontSize: fp(1.1),
    fontWeight: '800',
    marginTop: hp(0.2),
  },
  orderArrow: {
    color: '#FFFFFF',
    fontSize: fp(2.0),
    fontWeight: '900',
    marginLeft: wp(3),
  },
  emptyPriceText: {
    marginTop: hp(1),
    textAlign: 'center',
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#777777',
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

  videoList: {
    marginTop: hp(1),
  },
  videoListContent: {
    paddingHorizontal: wp(4),
  },
  videoCard: {
    width: wp(92),
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E9E9E9',
    padding: wp(3),
    marginRight: wp(4),
  },
  videoThumbWrap: {
    width: '100%',
    height: hp(22),
    borderRadius: wp(3),
    overflow: 'hidden',
    backgroundColor: '#F2F2F2',
  },
  videoThumb: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  playOverlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: wp(12),
    height: wp(12),
    borderRadius: wp(6),
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: {
    color: '#FFFFFF',
    fontSize: fp(2.1),
    fontWeight: '700',
    marginLeft: wp(0.6),
  },
  videoTitle: {
    marginTop: hp(1.2),
    color: '#111111',
    fontSize: fp(1.8),
    fontWeight: '700',
  },
  videoSub: {
    marginTop: hp(0.3),
    color: '#666666',
    fontSize: fp(1.35),
    fontWeight: '500',
    lineHeight: fp(2.1),
  },
});
