import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import ScreenWrapper from '../../components/screenwrapper';
import Footer from '../../components/Footer';
import Searchbox from '../../components/Searchbox';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {useTranslation} from 'react-i18next';

import {APIURL} from '../../helpers/Constants';

const ITEMS_API_URL = `${APIURL}/customer/item_list/get_items`;
const AJAX_SEARCH_API_URL = `${APIURL}/customer/item/ajax_search`;
const MODIFIERS_EXTRAS_API_URL = `${APIURL}/customer/item-list/get-modifiers-extras`;
const ADD_TO_CART_API_URL = `${APIURL}/customer/item/add_to_cart`;
const UPDATE_QTY_API_URL = `${APIURL}/customer/item/update_qty`;
const GET_CART_API_URL = `${APIURL}/customer/item/get_cart`;

const Listing = ({navigation, route}) => {
  const {t} = useTranslation();
  const categoryId = route?.params?.categoryId ?? route?.params?.category_id;
  const categoryName = route?.params?.categoryName ?? route?.params?.category_name;
  const productCatId = route?.params?.productCatId ?? route?.params?.product_cat_id;

  const initialQuery = route?.params?.search ?? route?.params?.query ?? '';
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [items, setItems] = useState([]);
  const [isSearching, setIsSearching] = useState(Boolean(String(initialQuery || '').trim()));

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
  const [cartTotalFromApi, setCartTotalFromApi] = useState(0);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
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

  const getModifiersArray = product => getOptionsArray(product?.modifiers ?? product?.modifier ?? product?.modifier_list);
  const getExtrasArray = product => getOptionsArray(product?.extras ?? product?.extra ?? product?.extra_list);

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

  const getFallbackUnitForProduct = product => {
    const prices = getPricesArray(product);
    const fromPrices = Array.isArray(prices) && prices.length ? getUnitPriceNumber(prices[0]) : 0;
    const fromFields = Number(product?.sales_price ?? product?.regular_price ?? product?.price ?? product?.amount ?? 0) || 0;
    return fromPrices || fromFields || 0;
  };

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

  const cartCount = Object.values(qtyByProductId || {}).reduce((sum, v) => sum + (Number(v) || 0), 0);

  const cartTotal = useMemo(() => {
    const ids = Object.keys(qtyByProductId || {});
    if (!ids.length) {
      return 0;
    }
    let sum = 0;
    ids.forEach(pid => {
      const q = Number(qtyByProductId?.[pid] ?? 0) || 0;
      if (!q) {
        return;
      }
      const unitFromState = Number(unitPriceByProductId?.[pid] ?? 0) || 0;
      const product = (items || []).find(x => String(getProductId(x)) === String(pid));
      const unit = unitFromState || (product ? getFallbackUnitForProduct(product) : 0);
      sum += unit * q;
    });
    return sum;
  }, [items, qtyByProductId, unitPriceByProductId]);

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

  const getProductImageValue = product => {
    const raw = product?.images;
    if (Array.isArray(raw)) {
      return raw?.[0] ?? '';
    }
    if (typeof raw === 'string') {
      const s = raw.trim();
      if (!s) {
        return '';
      }
      if (s.startsWith('[')) {
        try {
          const parsed = JSON.parse(s);
          if (Array.isArray(parsed)) {
            return parsed?.[0] ?? '';
          }
        } catch (e) {}
      }
      return s;
    }
    return '';
  };

  const getImageUri = pathOrUrl => {
    if (!pathOrUrl) {
      return '';
    }
    const s = String(pathOrUrl).trim();
    if (!s) {
      return '';
    }
    if (s.startsWith('http://') || s.startsWith('https://')) {
      return s;
    }

    const clean = s.startsWith('/') ? s.slice(1) : s;
    return `${APIURL}/uploads/products/${clean}`;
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

  const postAjaxSearch = async searchText => {
    if (!AJAX_SEARCH_API_URL) {
      throw new Error(t('home.api_url_not_configured'));
    }
    const q = String(searchText || '').trim();
    if (!q) {
      return {STATUS: 1, DATA: []};
    }

    const fd = new FormData();
    fd.append('q', q);

    let res;
    try {
      res = await fetch(AJAX_SEARCH_API_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        body: fd,
      });
    } catch (e) {
      throw new Error(t('menu.network_request_failed'));
    }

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
      const statusStr = String(status).toLowerCase();
      const okValues = ['1', 'true', 'success', 'ok'];
      if (!okValues.includes(statusStr)) {
        throw new Error(data?.MSG || data?.message || t('menu.search_failed'));
      }
    }

    return data;
  };

  const runSearch = async searchText => {
    const q = String(searchText || '').trim();
    if (!q) {
      try {
        setIsSearching(false);
        setQuery('');
        setLoading(true);
        setError('');
        const data = await postGetItems();
        const list = Array.isArray(data?.DATA) ? data.DATA : [];
        setItems(list);
      } catch (e) {
        setError(String(e?.message || t('menu.failed_to_load_items')));
        setItems([]);
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      setIsSearching(true);
      setLoading(true);
      setError('');
      const data = await postAjaxSearch(q);
      const list = Array.isArray(data?.DATA) ? data.DATA : [];
      setItems(list);
      if (!list.length) {
        setError(t('home.no_result_found'));
      }
    } catch (e) {
      setError(String(e?.message || t('menu.search_failed')));
      setItems([]);
    } finally {
      setLoading(false);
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

  const postGetItems = async () => {
    if (!ITEMS_API_URL) {
      throw new Error(t('home.api_url_not_configured'));
    }

    const fd = new FormData();
    if (categoryId !== undefined && categoryId !== null && String(categoryId).trim()) {
      fd.append('cat_id', String(categoryId));
    }
    if (productCatId !== undefined && productCatId !== null && String(productCatId).trim()) {
      fd.append('product_cat_id', String(productCatId));
    }

    const res = await fetch(ITEMS_API_URL, {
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
        throw new Error(data?.MSG || data?.message || t('menu.failed_to_load_items'));
      }
    }

    return data;
  };

  const getModifiersExtrasMaster = async () => {
    if (!MODIFIERS_EXTRAS_API_URL) {
      return;
    }

    try {
      const res = await fetch(MODIFIERS_EXTRAS_API_URL, {method: 'GET'});
      const contentType = res.headers.get('content-type') || '';
      const rawText = await res.text();
      if (!contentType.toLowerCase().includes('application/json')) {
        return;
      }
      const data = rawText ? JSON.parse(rawText) : {};
      const modifiers = Array.isArray(data?.DATA?.modifiers)
        ? data.DATA.modifiers
        : Array.isArray(data?.modifiers)
          ? data.modifiers
          : [];
      const extras = Array.isArray(data?.DATA?.extras) ? data.DATA.extras : Array.isArray(data?.extras) ? data.extras : [];
      const modMap = modifiers.reduce((acc, m) => {
        const id = String(m?.id ?? m?.modifier_id ?? '');
        const name = String(m?.name ?? m?.modifier_name ?? '').trim();
        if (id && name) {
          acc[id] = name;
        }
        return acc;
      }, {});
      const extraMap = extras.reduce((acc, e) => {
        const id = String(e?.id ?? e?.extra_id ?? '');
        const name = String(e?.name ?? e?.extra_name ?? '').trim();
        if (id && name) {
          acc[id] = name;
        }
        return acc;
      }, {});
      setModifierNameById(modMap);
      setExtraNameById(extraMap);
    } catch (e) {}
  };

  useEffect(() => {
    getModifiersExtrasMaster();
  }, []);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        setLoading(true);
        setError('');
        const data = await postGetItems();
        const list = Array.isArray(data?.DATA) ? data.DATA : [];
        if (mounted) {
          if (!isSearching) {
            setItems(list);
          }
        }
      } catch (e) {
        if (mounted) {
          setError(String(e?.message || t('menu.failed_to_load_items')));
          if (!isSearching) {
            setItems([]);
          }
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
  }, [categoryId, productCatId]);

  useEffect(() => {
    const q = String(route?.params?.search ?? route?.params?.query ?? '').trim();
    if (!q) {
      return;
    }
    setQuery(q);
    runSearch(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route?.params?.search, route?.params?.query]);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;

      (async () => {
        try {
          const data = await postGetCart();
          const payload = data?.DATA || {};
          if (!mounted) {
            return;
          }
          hydrateCartState(payload);
          setCartTotalFromApi(Number(payload?.cart_total ?? 0) || 0);
        } catch (e) {
          if (mounted) {
            setCartTotalFromApi(0);
          }
        }
      })();

      return () => {
        mounted = false;
      };
    }, []),
  );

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
          const picked = prices?.[0];
          const sizeName = String(picked?.name ?? picked?.size_name ?? picked?.size ?? picked?.title ?? '').trim();
          const data = await addToCart({product, sizeName, modifierIds: [], extraIds: []});
          if (!data) {
            return;
          }
          const pid = getProductId(product);
          if (pid) {
            setUnitPriceByProductId(prev => {
              const b = prev && typeof prev === 'object' ? prev : {};
              if (b[pid]) {
                return b;
              }
              const unit = getFallbackUnitForProduct(product);
              return unit ? {...b, [pid]: unit} : b;
            });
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
        showToast(e?.message || t('home.failed_to_update'));
      }
    })();
  };

  const getDisplayPrice = product => {
    const id = getProductId(product);
    const unitFromPopup = id ? Number(unitPriceByProductId?.[id] ?? 0) : 0;
    const prices = getPricesArray(product);
    const fallbackUnit = Array.isArray(prices) && prices.length ? getUnitPriceNumber(prices[0]) : 0;
    const direct = Number(product?.sales_price ?? product?.regular_price ?? product?.price ?? product?.amount ?? 0) || 0;
    const unit = unitFromPopup || fallbackUnit || direct;
    if (!unit) {
      return '';
    }
    const qty = getQty(product);
    const total = Math.max(1, qty || 1) * unit;
    return `€${String(total)}`;
  };

  const filteredItems = useMemo(() => {
    const q = String(query || '').trim().toLowerCase();
    if (!q) {
      return items;
    }
    return (items || []).filter(it => {
      const name = String(it?.name || '').toLowerCase();
      const desc = String(it?.short_description || '').toLowerCase();
      return name.includes(q) || desc.includes(q);
    });
  }, [items, query]);

  const activeTab = route?.params?.activeTab ?? 'order';

  const goOrderOnline = () => {
    navigation?.navigate?.('Listing', {...(route?.params || {}), activeTab: 'order'});
  };
  const goOverview = () => navigation?.navigate?.('Overview');
  const goPhotos = () => navigation?.navigate?.('Photos');
  const goReviews = () => navigation?.navigate?.('Review');

  return (
    <ScreenWrapper backgroundColor={'#FFFFFF'} barStyle={'light-content'} topColor={'#1E1A18'} bottomColor={'#FFFFFF'}>
      <View style={styles.root}>
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <Pressable onPress={() => navigation?.goBack?.()} hitSlop={10}>
              <Text style={styles.back}>{'←'}</Text>
            </Pressable>
            <Text style={styles.headerTitle}>{String(categoryName || t('home.menu_listing'))}</Text>
          </View>

          <Text style={styles.placeTitle}>{t('home.restaurant_name')}</Text>
          <Text style={styles.placeSub}>{t('home.restaurant_location')}</Text>

          <Searchbox
            value={query}
            onChangeText={setQuery}
            placeholder={t('home.search_menu_placeholder')}
            containerStyle={styles.search}
            onSearch={() => {
              runSearch(query);
            }}
          />
        </View>

        <View style={styles.tabsRow}>
          <Pressable style={styles.tabBtn} onPress={goOrderOnline}>
            <Text style={[styles.tab, activeTab === 'order' ? styles.tabActive : null]}>{t('home.order_online')}</Text>
            {activeTab === 'order' ? <View style={styles.tabUnderline} /> : null}
          </Pressable>
          <Pressable style={styles.tabBtn} onPress={goOverview}>
            <Text style={styles.tab}>{t('home.overview_tab')}</Text>
          </Pressable>
          <Pressable style={styles.tabBtn} onPress={goPhotos}>
            <Text style={styles.tab}>{t('home.photos_tab')}</Text>
          </Pressable>
          <Pressable style={styles.tabBtn} onPress={goReviews}>
            <Text style={styles.tab}>{t('home.reviews_tab')}</Text>
          </Pressable>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {loading ? (
            <View style={styles.loaderRow}>
              <ActivityIndicator color={'#F08B3A'} size={'small'} />
            </View>
          ) : null}

          {error ? <Text style={styles.errorText}>{String(error)}</Text> : null}

          {!loading ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{String(categoryName || t('menu.items'))}</Text>

              {(filteredItems || []).map(item => {
                const id = getProductId(item);
                const qty = getQty(item);
                const img = getProductImageValue(item);

                const oldPrice = Number(item?.regular_price ?? item?.mrp ?? item?.old_price ?? 0) || 0;
                const salePrice = Number(item?.sales_price ?? item?.price ?? item?.amount ?? 0) || 0;
                const showOldPrice = oldPrice > 0 && salePrice > 0 && oldPrice > salePrice;
                const isVeg = String(item?.food_type ?? '').trim() === '1';
                const foodTypeColor = isVeg ? '#2E8B57' : '#D40000';

                return (
                  <View key={id || String(item?.id)} style={styles.card}>
                    <View style={styles.imgWrap}>
                      {img ? <Image source={{uri: getImageUri(img)}} style={styles.img} /> : <View style={styles.img} />}
                    </View>

                    <View style={styles.cardMid}>
                      <View style={styles.nameRow}>
                        <View style={[styles.vegBadge, {borderColor: foodTypeColor}]}>
                          <View style={[styles.vegDot, {backgroundColor: foodTypeColor}]} />
                        </View>
                        <Text style={styles.itemName} numberOfLines={1}>
                          {String(item?.name || '')}
                        </Text>
                      </View>

                      <View style={styles.ratingRow}>
                        <Text style={styles.stars}>{'★★★★★'}</Text>
                        <Text style={styles.ratings}>{String(item?.ratings || t('menu.ratings_fallback'))}</Text>
                      </View>

                      {item?.short_description ? (
                        <Text style={styles.itemDesc} numberOfLines={2}>
                          {String(item?.short_description || '')}
                        </Text>
                      ) : null}

                      <View style={styles.priceRow}>
                        <View style={styles.priceLeft}>
                          <Text style={styles.price}>
                            {qty > 0 ? getDisplayPrice(item) : salePrice ? `€${String(salePrice)}` : getDisplayPrice(item)}
                          </Text>
                          {showOldPrice ? <Text style={styles.oldPrice}>{`/€${String(oldPrice)}`}</Text> : null}
                        </View>

                        {qty > 0 ? (
                          <View style={styles.qtyPill}>
                            <Pressable style={styles.qtyBtn} onPress={() => onPressMinus(item)}>
                              <Text style={styles.qtyText}>{'-'}</Text>
                            </Pressable>
                            <View style={styles.qtyMid}>
                              <Text style={styles.qtyText}>{String(qty)}</Text>
                            </View>
                            <Pressable style={styles.qtyBtn} onPress={() => onPressPlus(item)}>
                              <Text style={styles.qtyText}>{'+'}</Text>
                            </Pressable>
                          </View>
                        ) : (
                          <Pressable style={styles.addBtn} onPress={() => onPressAdd(item)}>
                            <Text style={styles.addText}>{t('home.add')}</Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}
        </ScrollView>

        {cartCount > 0 ? (
          <View style={styles.cartBar}>
            <View style={styles.cartLeft}>
              <View style={styles.countBubble}>
                <Text style={styles.countText}>{cartCount}</Text>
              </View>
              <View>
                <Text style={styles.cartItems}>{t('home.items_count', {count: cartCount})}</Text>
                <Text style={styles.cartTotal}>{`€${String(cartTotalFromApi || cartTotal)}`}</Text>
              </View>
            </View>
            <Pressable style={styles.cartBtn} onPress={() => navigation?.navigate?.('Cart')}>
              <Text style={styles.cartBtnText}>{t('home.view_cart_arrow')}</Text>
            </Pressable>
          </View>
        ) : null}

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
                          <Pressable style={styles.checkRow} onPress={() => setSelectedPriceIndex(index)}>
                            <Text style={styles.checkLabel} numberOfLines={1}>
                              {String(label)}
                            </Text>
                            <Text style={styles.checkPrice}>{price !== undefined && price !== null ? `€${String(price)}` : ''}</Text>
                            <View style={[styles.checkBox, selected ? styles.checkBoxActive : null]}>
                              {selected ? <Text style={styles.checkMark}>{'✓'}</Text> : null}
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
                  <Text style={styles.modalSaveText}>{t('home.add')}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>

        <Footer activeTab={'Home'} />
      </View>
    </ScreenWrapper>
  );
};

export default Listing;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    backgroundColor: '#1E1A18',
    paddingTop: hp(1.2),
    paddingHorizontal: wp(5),
    paddingBottom: hp(1.2),
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp(1),
  },
  back: {
    color: '#DDA853',
    fontSize: fp(2.3),
    marginRight: wp(2),
  },
  headerTitle: {
    color: '#DDA853',
    fontSize: fp(1.95),
    fontWeight: '800',
  },
  placeTitle: {
    color: '#FFFFFF',
    fontSize: fp(1.5),
    fontWeight: '800',
    marginTop: hp(0.2),
  },
  placeSub: {
    color: '#CFCFCF',
    fontSize: fp(1.25),
    fontWeight: '600',
    marginTop: hp(0.2),
  },
  search: {
    marginTop: hp(1),
  },
  tabsRow: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp(5),
    paddingTop: hp(1.2),
    paddingBottom: hp(1.0),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  tabBtn: {
    alignItems: 'center',
  },
  tab: {
    color: '#111111',
    fontSize: fp(1.65),
    fontWeight: '800',
  },
  tabActive: {
    color: '#F08B3A',
  },
  tabUnderline: {
    marginTop: hp(0.55),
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
    paddingVertical: hp(1.6),
    paddingBottom: hp(16),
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
  section: {
    marginBottom: hp(1.8),
  },
  sectionTitle: {
    fontSize: fp(1.5),
    fontWeight: '900',
    color: '#333333',
    marginBottom: hp(1),
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#DCDCDC',
    flexDirection: 'row',
    alignItems: 'center',
    padding: wp(3),
    marginBottom: hp(1),
  },
  imgWrap: {
    width: wp(22),
    height: wp(22),
    borderRadius: wp(3),
    overflow: 'hidden',
    backgroundColor: '#F1F1F1',
  },
  img: {
    width: '100%',
    height: '100%',
  },
  cardMid: {
    flex: 1,
    paddingHorizontal: wp(3),
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  vegBadge: {
    width: wp(4.2),
    height: wp(4.2),
    borderWidth: 1,
    borderColor: '#D40000',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(2),
  },
  vegDot: {
    width: wp(2.0),
    height: wp(2.0),
    borderRadius: wp(1.0),
    backgroundColor: '#D40000',
  },
  itemName: {
    flex: 1,
    fontSize: fp(1.32),
    fontWeight: '900',
    color: '#333333',
  },
  itemDesc: {
    color: '#9A9A9A',
    fontSize: fp(1.05),
    fontWeight: '600',
    marginTop: hp(0.35),
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: hp(0.35),
  },
  stars: {
    color: '#F4B24A',
    fontSize: fp(1.12),
  },
  ratings: {
    color: '#9A9A9A',
    fontSize: fp(1.05),
    fontWeight: '600',
    marginLeft: wp(2),
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: hp(0.6),
    justifyContent: 'space-between',
  },
  priceLeft: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flex: 1,
    paddingRight: wp(2),
  },
  price: {
    color: '#F08B3A',
    fontSize: fp(1.75),
    fontWeight: '900',
  },
  oldPrice: {
    color: '#B0B0B0',
    fontSize: fp(1.25),
    fontWeight: '700',
    textDecorationLine: 'line-through',
    marginLeft: wp(1.2),
  },
  cardRight: {
    width: 0,
  },
  addBtn: {
    paddingHorizontal: wp(5),
    height: hp(3.8),
    borderRadius: wp(10),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: {
    color: '#FFFFFF',
    fontSize: fp(1.15),
    fontWeight: '900',
  },
  qtyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DCDCDC',
    borderRadius: wp(2),
    backgroundColor: '#F6F6F6',
    overflow: 'hidden',
  },
  qtyBtn: {
    width: wp(5.5),
    height: hp(3.6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: {
    fontSize: fp(1.15),
    fontWeight: '900',
    color: '#333333',
  },
  qtyMid: {
    width: wp(6.2),
    height: hp(3.6),
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#DCDCDC',
    backgroundColor: '#FFFFFF',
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
  countBubble: {
    width: wp(6),
    height: wp(6),
    borderRadius: wp(3),
    backgroundColor: '#D28F00',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(2.2),
  },
  countText: {
    color: '#FFFFFF',
    fontSize: fp(1.2),
    fontWeight: '900',
  },
  cartItems: {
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
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    backgroundColor: '#E0A100',
  },
  cartBtnText: {
    color: '#FFFFFF',
    fontSize: fp(1.25),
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
    width: wp(4.8),
    height: wp(4.8),
    borderRadius: wp(2.4),
    borderWidth: 1.5,
    borderColor: '#CCCCCC',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: wp(2.6),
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
