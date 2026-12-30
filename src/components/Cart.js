import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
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
import PrimaryButton from './PrimaryButton';
import {fp, hp, wp} from '../helpers/Dimensions';
import {APIURL} from '../helpers/Constants';
import {useTranslation} from 'react-i18next';

const GET_CART_API_URL = `${APIURL}/customer/item/get_cart`;
const MODIFIERS_EXTRAS_API_URL = `${APIURL}/customer/item-list/get-modifiers-extras`;
const UPDATE_QTY_API_URL = `${APIURL}/customer/item/update_qty`;
const ADD_TO_CART_API_URL = `${APIURL}/customer/item/add_to_cart`;
const GET_ITEM_BY_ID_API_URL = `${APIURL}/customer/item_list/get_item_by_id`;
const COUPON_API_URL = `${APIURL}/customer/coupon`;

const Cart = ({navigation, showProceedButton = false, showCoupon = false, onDiscountChange}) => {
  const {t} = useTranslation();

  const [coupon, setCoupon] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState(null);
  const [couponModalVisible, setCouponModalVisible] = useState(false);
  const [coupons, setCoupons] = useState([]);
  const [loadingCoupons, setLoadingCoupons] = useState(false);
  const [couponError, setCouponError] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cartCount, setCartCount] = useState(0);
  const [cartTotal, setCartTotal] = useState(0);

  const [items, setItems] = useState([]);
  const [updatingQty, setUpdatingQty] = useState(false);

  const [modifierNameById, setModifierNameById] = useState({});
  const [extraNameById, setExtraNameById] = useState({});

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [activeCartItem, setActiveCartItem] = useState(null);
  const [activeProductDetails, setActiveProductDetails] = useState(null);
  const [selectedPriceIndex, setSelectedPriceIndex] = useState(null);
  const [selectedModifierKeys, setSelectedModifierKeys] = useState([]);
  const [selectedExtraKeys, setSelectedExtraKeys] = useState([]);
  const [editingOptions, setEditingOptions] = useState(false);
  const [loadingEditDetails, setLoadingEditDetails] = useState(false);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
  };

  const postGetModifiersExtrasMaster = async () => {
    if (!MODIFIERS_EXTRAS_API_URL) {
      throw new Error('API URL not configured');
    }

    const res = await fetch(MODIFIERS_EXTRAS_API_URL, {method: 'GET'});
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
    if (raw && typeof raw === 'object') {
      const candidateArrays = [raw?.data, raw?.items, raw?.list, raw?.DATA, raw?.ITEMS, raw?.LIST];
      for (const c of candidateArrays) {
        if (Array.isArray(c)) {
          return c;
        }
        if (typeof c === 'string') {
          try {
            const parsed = JSON.parse(c);
            if (Array.isArray(parsed)) {
              return parsed;
            }
          } catch (e) {}
        }
      }
    }
    return [];
  };

  const getPricesArray = raw =>
    getOptionsArray(raw?.prices ?? raw?.sizes ?? raw?.options?.sizes ?? raw?.options?.prices ?? raw?.price_list ?? raw?.prices_list);
  const getModifiersArray = raw =>
    getOptionsArray(
      raw?.options?.modifiers ??
        raw?.modifiers_selected ??
        raw?.selected_modifiers ??
        raw?.modifiers ??
        raw?.modifier_groups ??
        raw?.modifier_options ??
        raw?.modifier ??
        raw?.modifier_list ??
        raw?.modifiers_list,
    );
  const getExtrasArray = raw =>
    getOptionsArray(
      raw?.options?.extras ??
        raw?.extras_selected ??
        raw?.selected_extras ??
        raw?.extras ??
        raw?.extra_groups ??
        raw?.extra_options ??
        raw?.extra ??
        raw?.extra_list ??
        raw?.extras_list,
    );

  const getOptionKey = (opt, index) => String(opt?.id ?? opt?.modifier_id ?? opt?.extra_id ?? opt?.option_id ?? index);

  const getOptionLabel = opt => {
    const v = opt?.name ?? opt?.title ?? opt?.label ?? opt?.modifier_name ?? opt?.extra_name;
    if (v === undefined || v === null) {
      const id = String(opt?.id ?? opt?.modifier_id ?? opt?.extra_id ?? opt?.option_id ?? '').trim();
      if (id) {
        return String(modifierNameById?.[id] || extraNameById?.[id] || '').trim();
      }
      return '';
    }
    return String(v).trim();
  };

  const getIdsFromUnknown = value => {
    if (value === undefined || value === null) {
      return [];
    }
    if (Array.isArray(value)) {
      return value
        .flatMap(v => getIdsFromUnknown(v))
        .map(s => String(s).trim())
        .filter(Boolean);
    }
    if (typeof value === 'object') {
      const id = String(value?.id ?? value?.modifier_id ?? value?.extra_id ?? value?.option_id ?? '').trim();
      if (id) {
        return [id];
      }
      return [];
    }
    if (typeof value === 'string') {
      const s = value.trim();
      if (!s) {
        return [];
      }
      if (s.startsWith('[') || s.startsWith('{')) {
        try {
          const parsed = JSON.parse(s);
          return getIdsFromUnknown(parsed);
        } catch (e) {}
      }
      return s
        .split(',')
        .map(x => x.trim())
        .filter(Boolean);
    }
    return [];
  };

  const getNamesFromUnknown = value => {
    if (value === undefined || value === null) {
      return [];
    }
    if (Array.isArray(value)) {
      return value
        .flatMap(v => getNamesFromUnknown(v))
        .map(s => String(s).trim())
        .filter(Boolean);
    }
    if (typeof value === 'object') {
      const direct = getOptionLabel(value);
      if (direct) {
        return [direct];
      }
      const candidates = [
        value?.names,
        value?.name_list,
        value?.labels,
        value?.modifier,
        value?.extra,
        value?.modifiers,
        value?.extras,
      ];
      return candidates.flatMap(v => getNamesFromUnknown(v));
    }
    if (typeof value === 'string') {
      const s = value.trim();
      if (!s) {
        return [];
      }
      if (s.startsWith('[') || s.startsWith('{')) {
        try {
          const parsed = JSON.parse(s);
          return getNamesFromUnknown(parsed);
        } catch (e) {}
      }
      return s
        .split(',')
        .map(x => x.trim())
        .filter(Boolean);
    }
    return [];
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
    return String(v).trim();
  };

  const toggleKey = (keys, key) => {
    const k = String(key);
    if (keys.includes(k)) {
      return keys.filter(x => x !== k);
    }
    return [...keys, k];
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

  const getSelectedSizeText = raw => {
    const sizeObj = raw?.options?.size;
    if (sizeObj && typeof sizeObj === 'object') {
      const name = String(sizeObj?.name ?? sizeObj?.size_name ?? '').trim();
      return name ? `Size: ${name}` : '';
    }
    const size = raw?.size ?? raw?.size_name;
    return size ? `Size: ${String(size).trim()}` : '';
  };

  const getSelectedOptionsText = raw => {
    const sizeText = getSelectedSizeText(raw);
    const mods = getModifiersArray(raw);
    const extras = getExtrasArray(raw);
    const modNames = (mods || []).flatMap(m => getNamesFromUnknown(m));
    const extraNames = (extras || []).flatMap(ex => getNamesFromUnknown(ex));
    const fallbacks = getNamesFromUnknown(raw?.modifiers_name)
      .concat(getNamesFromUnknown(raw?.extras_name))
      .concat(getNamesFromUnknown(raw?.modifier_name))
      .concat(getNamesFromUnknown(raw?.extra_name))
      .concat(getNamesFromUnknown(raw?.modifier))
      .concat(getNamesFromUnknown(raw?.extra));
    const modIds = (mods || []).flatMap(m => getIdsFromUnknown(m));
    const extraIds = (extras || []).flatMap(ex => getIdsFromUnknown(ex));
    const fromMaps = modIds
      .map(id => String(modifierNameById?.[String(id)] || '').trim())
      .concat(extraIds.map(id => String(extraNameById?.[String(id)] || '').trim()))
      .filter(Boolean);

    const list = [sizeText, ...modNames, ...extraNames, ...fallbacks, ...fromMaps]
      .map(s => String(s).trim())
      .filter(Boolean);
    return list.join(', ');
  };

  const hasOptionsForCartItem = raw => {
    const prices = getPricesArray(raw);
    const hasMultiplePrices = Array.isArray(prices) && prices.length > 1;
    const mods = getModifiersArray(raw);
    const extras = getExtrasArray(raw);
    const hasModsOrExtras = (Array.isArray(mods) && mods.length > 0) || (Array.isArray(extras) && extras.length > 0);
    const text = getSelectedOptionsText(raw);
    const modIds = (mods || []).flatMap(m => getIdsFromUnknown(m));
    const extraIds = (extras || []).flatMap(ex => getIdsFromUnknown(ex));
    const hasIds = modIds.length > 0 || extraIds.length > 0;
    const hasSize = Boolean(getSelectedSizeText(raw));
    return hasMultiplePrices || hasModsOrExtras || hasIds || hasSize || Boolean(text);
  };

  const getUnitPriceNumber = it => {
    const v =
      it?.price ?? it?.sales_price ?? it?.regular_price ?? it?.amount ?? it?.final_price ?? it?.offer_price;
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  const getDisplayUnitPrice = it => {
    const raw = it?.raw || {};
    const sizeObj = raw?.options?.size;
    const sizePrice =
      sizeObj?.sales_price ??
      sizeObj?.regular_price ??
      sizeObj?.price ??
      sizeObj?.amount ??
      sizeObj?.final_price ??
      sizeObj?.offer_price;
    const base = Number(sizePrice);
    const baseUnit = Number.isFinite(base) && base > 0 ? base : Number(it?.price ?? 0) || 0;

    const mods = getModifiersArray(raw);
    const extras = getExtrasArray(raw);
    const modsTotal = (mods || []).reduce((sum, m) => sum + getOptionPriceNumber(m), 0);
    const extrasTotal = (extras || []).reduce((sum, ex) => sum + getOptionPriceNumber(ex), 0);

    return baseUnit + modsTotal + extrasTotal;
  };

  const normalizeCartItems = rawItems => {
    if (!Array.isArray(rawItems)) {
      return [];
    }
    return rawItems.map((it, index) => {
      const id = String(it?.id ?? it?.product_id ?? it?.rowid ?? index);
      const qty = Number(it?.qty ?? it?.quantity ?? 0) || 0;
      const unitPrice = getUnitPriceNumber(it);
      return {
        id,
        product_id: String(it?.product_id ?? it?.id ?? ''),
        rowid: String(it?.rowid ?? ''),
        title: String(it?.name ?? it?.title ?? ''),
        sub: String(it?.short_description ?? it?.sub ?? ''),
        serve: String(it?.serve ?? ''),
        price: unitPrice,
        qty,
        raw: it,
      };
    });
  };

  const getCart = async () => {
    if (!GET_CART_API_URL) {
      throw new Error('API URL not configured');
    }

    const res = await fetch(GET_CART_API_URL, {method: 'GET'});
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
        throw new Error(data?.MSG || data?.message || 'Failed to load cart');
      }
    }

    return data;
  };

  const reloadCart = async () => {
    const data = await getCart();
    const payload = data?.DATA || {};
    const list = normalizeCartItems(payload?.cart_items);
    setItems(list);
    setCartCount(Number(payload?.cart_count ?? 0) || 0);
    setCartTotal(Number(payload?.cart_total ?? 0) || 0);
    return data;
  };

  const postAddToCart = async ({productId, sizeId, sizeName, qty, modifierIds, extraIds}) => {
    if (!ADD_TO_CART_API_URL) {
      throw new Error('API URL not configured');
    }
    if (!productId) {
      throw new Error('Invalid product');
    }

    const fd = new FormData();
    fd.append('product_id', String(productId));

    if (qty !== undefined && qty !== null && String(qty).trim()) {
      fd.append('qty', String(qty));
      fd.append('quantity', String(qty));
    }

    if (sizeName !== undefined && sizeName !== null && String(sizeName).trim()) {
      fd.append('prices[0][name]', String(sizeName).trim());
    }

    if (sizeId !== undefined && sizeId !== null && String(sizeId).trim()) {
      fd.append('price_id', String(sizeId));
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
        throw new Error(data?.MSG || data?.message || 'Failed to update item');
      }
    }

    return data;
  };

  const postUpdateQty = async ({productId, qty}) => {
    if (!UPDATE_QTY_API_URL) {
      throw new Error('API URL not configured');
    }
    if (!productId) {
      throw new Error('Invalid product');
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
        throw new Error(data?.MSG || data?.message || 'Failed to update quantity');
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
      const pid = String(product?.product_id ?? product?.id ?? '').trim();
      const data = await postUpdateQty({productId: pid, qty: nextQty});
      const payload = data?.DATA || {};
      const list = normalizeCartItems(payload?.cart_items);
      setItems(list);
      setCartCount(Number(payload?.cart_count ?? 0) || 0);
      setCartTotal(Number(payload?.cart_total ?? 0) || 0);
      showToast(data?.MSG || 'Quantity updated');
      return data;
    } finally {
      setUpdatingQty(false);
    }
  };

  const postGetItemById = async productId => {
    if (!GET_ITEM_BY_ID_API_URL) {
      throw new Error('API URL not configured');
    }
    if (!productId) {
      throw new Error('Invalid product');
    }

    const fd = new FormData();
    fd.append('product_id', String(productId));

    const res = await fetch(GET_ITEM_BY_ID_API_URL, {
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
      const statusStr = String(status).toLowerCase();
      const okValues = ['1', 'true', 'success', 'ok'];
      if (!okValues.includes(statusStr)) {
        throw new Error(data?.MSG || data?.message || 'Failed to load item');
      }
    }

    return data;
  };

  const getSelectedSizeIdForPayload = raw => {
    const prices = getPricesArray(raw);
    if (!Array.isArray(prices) || prices.length === 0) {
      return '';
    }
    const idx = selectedPriceIndex ?? 0;
    const picked = prices?.[idx];
    const id = String(picked?.id ?? picked?.price_id ?? picked?.size_id ?? '').trim();
    return id;
  };

  const getSelectedSizeNameForPayload = raw => {
    const prices = getPricesArray(raw);
    if (!Array.isArray(prices) || prices.length === 0) {
      return '';
    }
    const idx = selectedPriceIndex ?? 0;
    const picked = prices?.[idx];
    return String(picked?.name ?? picked?.size_name ?? picked?.size ?? picked?.title ?? '').trim();
  };

  const openEditModal = async it => {
    if (!it) {
      return;
    }

    const cartRaw = it?.raw || {};
    const productId = String(it?.product_id ?? cartRaw?.product_id ?? cartRaw?.id ?? '').trim();

    setActiveCartItem(it);
    setActiveProductDetails(null);
    setSelectedPriceIndex(null);
    setSelectedModifierKeys([]);
    setSelectedExtraKeys([]);

    setEditModalVisible(true);
    setLoadingEditDetails(true);

    try {
      const data = await postGetItemById(productId);
      const payload = data?.DATA;
      const first = Array.isArray(payload) ? payload?.[0] : payload;
      const product =
        first?.product ||
        first?.item ||
        first?.DATA?.product ||
        first?.DATA?.item ||
        first?.data?.product ||
        first?.data?.item ||
        first ||
        null;

      const modalRaw = product || cartRaw;
      setActiveProductDetails(modalRaw);

      const prices = getPricesArray(modalRaw);
      const hasMultiplePrices = Array.isArray(prices) && prices.length > 1;
      const selectedSizeId = String(cartRaw?.options?.size?.id ?? cartRaw?.size_id ?? cartRaw?.price_id ?? '').trim();
      const selectedSizeName = String(
        cartRaw?.options?.size?.name ??
          cartRaw?.options?.size?.size_name ??
          cartRaw?.size_name ??
          cartRaw?.size ??
          cartRaw?.price_name ??
          cartRaw?.options?.size_name ??
          cartRaw?.options?.size?.title ??
          '',
      ).trim();
      let sizeIndex = null;
      if (hasMultiplePrices) {
        const idxById = prices.findIndex(p => {
          const id = String(p?.id ?? p?.price_id ?? p?.size_id ?? '').trim();
          return id && selectedSizeId && id === selectedSizeId;
        });
        const idxByName = prices.findIndex(p => {
          const name = String(p?.name ?? p?.size_name ?? p?.size ?? p?.title ?? '').trim();
          return name && selectedSizeName && name.toLowerCase() === selectedSizeName.toLowerCase();
        });
        const idx = idxById >= 0 ? idxById : idxByName;
        sizeIndex = idx >= 0 ? idx : 0;
      }
      setSelectedPriceIndex(sizeIndex);

      const selectedModIds = getModifiersArray(cartRaw).flatMap(m => getIdsFromUnknown(m));
      const selectedExtraIds = getExtrasArray(cartRaw).flatMap(ex => getIdsFromUnknown(ex));

      const mods = getModifiersArray(modalRaw);
      const extras = getExtrasArray(modalRaw);

      const modKeys = (mods || [])
        .map((m, index) => {
          const id = getOptionIdString(m);
          const key = getOptionKey(m, index);
          return id && selectedModIds.includes(id) ? key : null;
        })
        .filter(Boolean);

      const extraKeys = (extras || [])
        .map((ex, index) => {
          const id = getOptionIdString(ex);
          const key = getOptionKey(ex, index);
          return id && selectedExtraIds.includes(id) ? key : null;
        })
        .filter(Boolean);

      setSelectedModifierKeys(modKeys);
      setSelectedExtraKeys(extraKeys);
    } catch (e) {
      setActiveProductDetails(cartRaw);
      const prices = getPricesArray(cartRaw);
      const hasMultiplePrices = Array.isArray(prices) && prices.length > 1;
      setSelectedPriceIndex(hasMultiplePrices ? 0 : null);
      showToast(e?.message || 'Failed to load item details');
    } finally {
      setLoadingEditDetails(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const data = await postGetModifiersExtrasMaster();
        const payload = data?.DATA || {};
        const mods = Array.isArray(payload?.modifiers)
          ? payload.modifiers
          : Array.isArray(payload?.MODIFIERS)
            ? payload.MODIFIERS
            : [];
        const extras = Array.isArray(payload?.extras)
          ? payload.extras
          : Array.isArray(payload?.EXTRAS)
            ? payload.EXTRAS
            : [];

        const modMap = (mods || []).reduce((acc, m) => {
          const id = String(m?.id ?? m?.modifier_id ?? '').trim();
          const name = String(m?.name ?? m?.modifier_name ?? '').trim();
          if (id && name) {
            acc[id] = name;
          }
          return acc;
        }, {});
        const extraMap = (extras || []).reduce((acc, e) => {
          const id = String(e?.id ?? e?.extra_id ?? '').trim();
          const name = String(e?.name ?? e?.extra_name ?? '').trim();
          if (id && name) {
            acc[id] = name;
          }
          return acc;
        }, {});

        if (mounted) {
          setModifierNameById(modMap);
          setExtraNameById(extraMap);
        }
      } catch (e) {}
    })();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        setLoading(true);
        setError('');
        if (!mounted) {
          return;
        }
        await reloadCart();
      } catch (e) {
        if (!mounted) {
          return;
        }
        setItems([]);
        setCartCount(0);
        setCartTotal(0);
        setError(String(e?.message || 'Failed to load cart'));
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

  const subtotal = useMemo(() => {
    return items.reduce((sum, it) => sum + getDisplayUnitPrice(it) * (it.qty ?? 0), 0);
  }, [items]);

  const deliveryCharge = useMemo(() => {
    return 0;
  }, []);

  const discount = useMemo(() => {
    if (!couponApplied) {
      return 0;
    }

    const typeRaw = selectedCoupon?.type ?? selectedCoupon?.coupon_type;
    const type = String(typeRaw ?? '').trim();
    const discRaw = selectedCoupon?.discount ?? selectedCoupon?.amount ?? selectedCoupon?.value;
    const disc = Number(String(discRaw ?? '').replace(/[^0-9.]/g, ''));
    if (Number.isFinite(disc) && disc > 0) {
      if (type === '2' || type.toLowerCase?.() === 'percent' || type.toLowerCase?.() === 'percentage') {
        return Math.round((subtotal * disc) / 100);
      }
      return Math.round(disc);
    }

    return Math.round(subtotal * 0.1);
  }, [couponApplied, selectedCoupon, subtotal]);

  const total = useMemo(() => {
    return Math.max(0, subtotal + deliveryCharge - discount);
  }, [subtotal, deliveryCharge, discount]);

  useEffect(() => {
    if (typeof onDiscountChange !== 'function') {
      return;
    }
    onDiscountChange(discount);
  }, [discount, onDiscountChange]);

  const onPressMinus = async it => {
    if (loading || updatingQty) {
      return;
    }
    const current = Number(it?.qty ?? 0) || 0;
    const next = Math.max(0, current - 1);

    setItems(prev => prev.map(x => (x.id === it.id ? {...x, qty: next} : x)));

    try {
      const data = await updateCartQty({product: it, nextQty: next});
      if (!data) {
        return;
      }
    } catch (e) {
      showToast(e?.message || 'Failed to update');
      try {
        await reloadCart();
      } catch (e2) {}
    }
  };

  const onPressPlus = async it => {
    if (loading || updatingQty) {
      return;
    }
    const current = Number(it?.qty ?? 0) || 0;
    const next = Math.max(0, current + 1);

    setItems(prev => prev.map(x => (x.id === it.id ? {...x, qty: next} : x)));

    try {
      const data = await updateCartQty({product: it, nextQty: next});
      if (!data) {
        return;
      }
    } catch (e) {
      showToast(e?.message || 'Failed to update');
      try {
        await reloadCart();
      } catch (e2) {}
    }
  };

  const fetchCoupons = async () => {
    if (!COUPON_API_URL) {
      setCoupons([]);
      setCouponError('API URL not configured');
      return;
    }

    try {
      setLoadingCoupons(true);
      setCouponError('');

      const fd = new FormData();
      fd.append('api', '1');

      const res = await fetch(COUPON_API_URL, {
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
        throw new Error(data?.MSG || data?.message || `Request failed (${res.status})`);
      }

      const statusStr = String(data?.STATUS ?? data?.status ?? '').toLowerCase();
      const ok = Boolean(statusStr === '1' || statusStr === 'true' || statusStr === 'success');
      if (!ok) {
        throw new Error(data?.MSG || data?.message || 'Unable to load coupons');
      }

      const payload = data?.DATA ?? data?.data ?? {};
      const list =
        payload?.coupons ??
        payload?.COUPONS ??
        data?.coupons ??
        data?.COUPONS ??
        payload;
      setCoupons(Array.isArray(list) ? list : []);
    } catch (e) {
      setCoupons([]);
      setCouponError(e?.message || 'Unable to load coupons');
    } finally {
      setLoadingCoupons(false);
    }
  };

  const openCoupons = () => {
    setCouponModalVisible(true);
    fetchCoupons();
  };

  const onApplyCoupon = c => {
    setSelectedCoupon(c && typeof c === 'object' ? c : null);
    setCoupon(String(c?.name ?? c?.code ?? '').trim());
    setCouponApplied(true);
    setCouponModalVisible(false);
  };

  const removeCoupon = () => {
    setSelectedCoupon(null);
    setCoupon('');
    setCouponApplied(false);
  };

  const onProceed = () => {
    if (navigation?.navigate) {
      navigation.navigate('Deliveryaddress');
    }
  };

  return (
    <>
      <View style={styles.itemsWrap}>
        {loading ? (
          <View style={styles.loaderRow}>
            <ActivityIndicator color={'#F08B3A'} size={'small'} />
          </View>
        ) : null}

        {error ? <Text style={styles.errorText}>{String(error)}</Text> : null}

        {!loading && !error && (!items || items.length === 0) ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>{t('shopping.cart_is_empty')}</Text>
            <Pressable
              style={styles.continueBtn}
              onPress={() => {
                navigation?.navigate?.('Home');
              }}>
              <Text style={styles.continueBtnText}>{t('shopping.continue_shopping')}</Text>
            </Pressable>
          </View>
        ) : null}

        {items.map((it, idx) => {
          return (
            <View key={it.id}>
              <View style={styles.itemRow}>
                <View style={styles.itemLeft}>
                  <Pressable
                    disabled={!hasOptionsForCartItem(it?.raw)}
                    onPress={() => {
                      if (hasOptionsForCartItem(it?.raw)) {
                        openEditModal(it);
                      }
                    }}>
                    <Text style={[styles.itemTitle, hasOptionsForCartItem(it?.raw) ? styles.itemTitleLink : null]}>
                      {it.title}
                    </Text>
                  </Pressable>
                  <Text style={styles.itemSub}>{it.sub}</Text>
                  {getSelectedOptionsText(it?.raw) ? <Text style={styles.itemSub}>{getSelectedOptionsText(it?.raw)}</Text> : null}
                  <Text style={styles.itemSub}>{it.serve}</Text>
                </View>

                <View style={styles.itemRight}>
                  <Text style={styles.itemPrice}>
                    {(() => {
                      const qty = Number(it.qty ?? 0) || 0;
                      const unit = getDisplayUnitPrice(it);
                      const line = unit * qty;
                      return line ? `₹${String(line)}` : '';
                    })()}
                  </Text>
                  <View style={styles.qtyPill}>
                    <Pressable style={styles.qtyBtn} onPress={() => onPressMinus(it)} disabled={loading || updatingQty} hitSlop={8}>
                      <Text style={styles.qtyText}>{'-'}</Text>
                    </Pressable>
                    <View style={styles.qtyMid}>
                      <Text style={styles.qtyText}>{String(it.qty ?? 0)}</Text>
                    </View>
                    <Pressable style={styles.qtyBtn} onPress={() => onPressPlus(it)} disabled={loading || updatingQty} hitSlop={8}>
                      <Text style={styles.qtyText}>{'+'}</Text>
                    </Pressable>
                  </View>
                </View>
              </View>

              {idx !== items.length - 1 ? <View style={styles.itemDivider} /> : null}
            </View>
          );
        })}

            {showCoupon && items && items.length > 0 ? (
              <>
                <View style={styles.divider} />

                <View style={styles.sectionTight}>
                  <View style={styles.couponHeaderRow}>
                    {couponApplied && coupon ? (
                      <Text style={styles.sectionTitle} numberOfLines={1}>
                        {String(coupon)}
                      </Text>
                    ) : (
                      <View style={{flex: 1}} />
                    )}
                    <Pressable onPress={couponApplied ? removeCoupon : openCoupons} hitSlop={8}>
                      <Text style={styles.couponLink}>
                        {couponApplied ? t('shopping.remove_coupon') : t('shopping.apply_coupon')}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </>
            ) : null}

            {items && items.length > 0 ? (
              <>
                <Text style={styles.billHeading}>{t('shopping.bill_detail')}</Text>

                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>{t('shopping.sub_total')}</Text>
                  <Text style={styles.billValue}>₹{String(subtotal)}</Text>
                </View>

                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>{t('shopping.delivery_charge_2kms')}</Text>
                  <Text style={styles.billValue}>{t('shopping.free')}</Text>
                </View>

                <View style={styles.billRow}>
                  <Text style={styles.billLabel}>
                    {selectedCoupon?.name
                      ? `${t('shopping.coupon_applied')} (${String(selectedCoupon?.name)})`
                      : t('shopping.coupon_applied')}
                  </Text>
                  <Text style={styles.billValue}>₹{String(discount)}</Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.billTotalRow}>
                  <Text style={styles.billTotalLabel}>{t('shopping.bill_total')}</Text>
                  <Text style={styles.billTotalValue}>₹{String(total)}</Text>
                </View>

                {showProceedButton ? <PrimaryButton title={t('shopping.proceed_to_address')} onPress={onProceed} /> : null}
              </>
            ) : null}
          </View>

          {showCoupon ? (
            <Modal
              visible={couponModalVisible}
              transparent
              animationType="fade"
              onRequestClose={() => setCouponModalVisible(false)}>
              <View style={styles.couponOverlay}>
                <View style={styles.couponModalCard}>
                  <View style={styles.couponModalHeader}>
                    <Text style={styles.couponModalTitle}>Coupons</Text>
                    <Pressable onPress={() => setCouponModalVisible(false)} hitSlop={10}>
                      <Text style={styles.couponModalClose}>{'×'}</Text>
                    </Pressable>
                  </View>

                  {loadingCoupons ? (
                    <View style={styles.couponLoadingRow}>
                      <ActivityIndicator size="small" color="#F08B3A" />
                    </View>
                  ) : null}

                  {couponError ? <Text style={styles.couponErrorText}>{String(couponError)}</Text> : null}

                  <ScrollView showsVerticalScrollIndicator={false} style={styles.couponList}>
                    {(Array.isArray(coupons) ? coupons : []).map((c, idx) => {
                      const key = String(c?.id ?? c?.coupon_id ?? c?.name ?? idx);
                      const name = c?.name || c?.code || `Coupon ${idx + 1}`;
                      const desc = c?.description || c?.descrption || '';
                      const disc = c?.discount ?? c?.amount ?? c?.value;
                      const discText =
                        disc !== undefined && disc !== null && String(disc).trim() !== '' ? `₹${String(disc)}` : '';
                      return (
                        <View key={key} style={styles.couponItem}>
                          <View style={styles.couponItemLeft}>
                            <Text style={styles.couponName}>{String(name)}</Text>
                            {desc ? <Text style={styles.couponDesc}>{String(desc)}</Text> : null}
                            {discText ? <Text style={styles.couponPrice}>{String(discText)}</Text> : null}
                          </View>
                          <Pressable style={styles.couponApplyBtn} onPress={() => onApplyCoupon(c)}>
                            <Text style={styles.couponApplyBtnText}>Apply</Text>
                          </Pressable>
                        </View>
                      );
                    })}
                  </ScrollView>
                </View>
              </View>
            </Modal>
          ) : null}

       <Modal
         visible={editModalVisible}
         transparent
         animationType="fade"
         onRequestClose={() => setEditModalVisible(false)}>
         <View style={styles.modalOverlay}>
           <View style={styles.modalCard}>
             <Text style={styles.modalTitle}>Update Item</Text>

             {loadingEditDetails ? (
               <View style={styles.modalLoadingRow}>
                 <ActivityIndicator size="small" color="#F08B3A" />
                 <Text style={styles.modalLoadingText}>Loading item...</Text>
               </View>
             ) : null}

             <ScrollView showsVerticalScrollIndicator={false} style={styles.modalInner}>
              {(() => {
                const raw = activeProductDetails || activeCartItem?.raw;
                const prices = getPricesArray(raw);
                const hasMultiplePrices = Array.isArray(prices) && prices.length > 1;
                if (!hasMultiplePrices) {
                  return null;
                }

                return (
                  <>
                    <Text style={styles.modalSection}>Select Size</Text>
                    {prices.map((p, index) => {
                      const label = p?.size_name || p?.name || p?.size || p?.title || `Option ${index + 1}`;
                      const price =
                        p?.sales_price ?? p?.regular_price ?? p?.price ?? p?.amount ?? p?.final_price ?? p?.offer_price;
                      const selected = index === (selectedPriceIndex ?? 0);
                      return (
                        <Pressable
                          key={String(p?.id ?? p?.price_id ?? index)}
                          style={styles.modalRow}
                          onPress={() => setSelectedPriceIndex(index)}>
                          <Text style={styles.modalRowLabel}>{String(label)}</Text>
                          <Text style={styles.modalRowPrice}>{price !== undefined && price !== null ? `₹${String(price)}` : ''}</Text>
                          <View style={[styles.modalCheckBox, selected ? styles.modalCheckBoxActive : null]} />
                        </Pressable>
                      );
                    })}
                  </>
                );
              })()}

              {(() => {
                const raw = activeProductDetails || activeCartItem?.raw;
                const mods = getModifiersArray(raw);
                if (!Array.isArray(mods) || mods.length === 0) {
                  return null;
                }
                return (
                  <>
                    <Text style={styles.modalSection}>Modifiers</Text>
                    {mods.map((m, index) => {
                      const key = getOptionKey(m, index);
                      const label = getOptionLabel(m) || `Option ${index + 1}`;
                      const price = getOptionPriceNumber(m);
                      const checked = selectedModifierKeys.includes(key);
                      return (
                        <Pressable
                          key={key}
                          style={styles.modalRow}
                          onPress={() => setSelectedModifierKeys(prev => toggleKey(prev, key))}>
                          <Text style={styles.modalRowLabel}>{String(label)}</Text>
                          <Text style={styles.modalRowPrice}>{`₹${String(price)}`}</Text>
                          <View style={[styles.modalCheckBox, checked ? styles.modalCheckBoxActive : null]} />
                        </Pressable>
                      );
                    })}
                  </>
                );
              })()}

              {(() => {
                const raw = activeProductDetails || activeCartItem?.raw;
                const extras = getExtrasArray(raw);
                if (!Array.isArray(extras) || extras.length === 0) {
                  return null;
                }
                return (
                  <>
                    <Text style={styles.modalSection}>Extras</Text>
                    {extras.map((ex, index) => {
                      const key = getOptionKey(ex, index);
                      const label = getOptionLabel(ex) || `Option ${index + 1}`;
                      const price = getOptionPriceNumber(ex);
                      const checked = selectedExtraKeys.includes(key);
                      return (
                        <Pressable
                          key={key}
                          style={styles.modalRow}
                          onPress={() => setSelectedExtraKeys(prev => toggleKey(prev, key))}>
                          <Text style={styles.modalRowLabel}>{String(label)}</Text>
                          <Text style={styles.modalRowPrice}>{`₹${String(price)}`}</Text>
                          <View style={[styles.modalCheckBox, checked ? styles.modalCheckBoxActive : null]} />
                        </Pressable>
                      );
                    })}
                  </>
                );
              })()}
             </ScrollView>

             <View style={styles.modalBtnRow}>
               <Pressable
                 style={styles.modalCancelBtn}
                 onPress={() => {
                   if (editingOptions) {
                     return;
                   }
                   setEditModalVisible(false);
                 }}>
                 <Text style={styles.modalCancelText}>Cancel</Text>
               </Pressable>
               <Pressable
                 style={styles.modalApplyBtn}
                 onPress={async () => {
                   if (editingOptions) {
                     return;
                   }
                   try {
                     setEditingOptions(true);
                     const raw = activeProductDetails || activeCartItem?.raw;
                     const productId = String(activeCartItem?.product_id ?? raw?.product_id ?? raw?.id ?? '');
                     const sizeId = getSelectedSizeIdForPayload(raw);
                     const sizeName = getSelectedSizeNameForPayload(raw);
                     const qty = String(activeCartItem?.qty ?? 1);
                     const mods = getModifiersArray(raw);
                     const extras = getExtrasArray(raw);
                     const modifierIds = getSelectedOptionIds(mods, selectedModifierKeys);
                     const extraIds = getSelectedOptionIds(extras, selectedExtraKeys);
                     const data = await postAddToCart({productId, sizeId, sizeName, qty, modifierIds, extraIds});
                     showToast(data?.MSG || 'Cart updated');
                     await reloadCart();
                     setEditModalVisible(false);
                   } catch (e) {
                     showToast(e?.message || 'Failed to update');
                   } finally {
                     setEditingOptions(false);
                   }
                 }}>
                 <Text style={styles.modalApplyText}>{editingOptions ? 'Updating...' : 'Update'}</Text>
               </Pressable>
             </View>
           </View>
         </View>
       </Modal>
     </>
   );
 };

export default Cart;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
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
  emptyWrap: {
    paddingVertical: hp(4),
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: fp(1.6),
    fontWeight: '900',
    color: '#777777',
  },
  continueBtn: {
    marginTop: hp(2),
    width: '100%',
    height: hp(5.9),
    borderRadius: wp(10),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueBtnText: {
    color: '#FFFFFF',
    fontSize: fp(1.8),
    fontWeight: '700',
  },
  modalLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: hp(1),
    marginBottom: hp(0.6),
  },
  modalLoadingText: {
    marginLeft: wp(2.5),
    fontSize: fp(1.1),
    fontWeight: '700',
    color: '#777777',
  },
  content: {
    paddingBottom: hp(3),
  },
  stepperWrap: {
    paddingHorizontal: wp(5),
    paddingTop: hp(1.6),
    paddingBottom: hp(1.4),
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
  },
  stepItem: {
    alignItems: 'center',
    width: wp(18),
  },
  stepCircle: {
    width: wp(18),
    height: wp(18),
    borderRadius: wp(9),
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#DDDDDD',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  stepCircleActive: {
    borderColor: '#F08B3A',
  },
  stepIcon: {
    width: wp(5.2),
    height: wp(5.2),
    resizeMode: 'contain',
    tintColor: '#B0B0B0',
  },
  stepIconActive: {
    tintColor: '#F08B3A',
  },
  stepInCircleLabel: {
    marginTop: hp(0.55),
    fontSize: fp(1.0),
    fontWeight: '800',
    color: '#B0B0B0',
  },
  stepInCircleLabelActive: {
    color: '#F08B3A',
  },
  stepLine: {
    flex: 1,
    height: 1,
    borderTopWidth: 1,
    borderColor: '#EFEFEF',
    marginTop: wp(9),
  },
  sectionTitle: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#333333',
    marginBottom: hp(1.0),
  },
  couponHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  couponLink: {
    fontSize: fp(1.1),
    fontWeight: '900',
    color: '#F08B3A',
  },
  couponAppliedText: {
    marginTop: hp(0.5),
    fontSize: fp(1.05),
    fontWeight: '700',
    color: '#666666',
  },
  couponOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    paddingHorizontal: wp(6),
  },
  couponModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    overflow: 'hidden',
    maxHeight: hp(70),
  },
  couponModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.4),
    borderBottomWidth: 1,
    borderBottomColor: '#EFEFEF',
  },
  couponModalTitle: {
    fontSize: fp(1.4),
    fontWeight: '900',
    color: '#111111',
  },
  couponModalClose: {
    fontSize: fp(2.2),
    fontWeight: '900',
    color: '#111111',
  },
  couponLoadingRow: {
    paddingVertical: hp(1.4),
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponErrorText: {
    paddingHorizontal: wp(4),
    paddingBottom: hp(1),
    fontSize: fp(1.05),
    fontWeight: '700',
    color: '#D32F2F',
  },
  couponList: {
    paddingHorizontal: wp(4),
    paddingBottom: hp(1.6),
  },
  couponItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: hp(1.2),
    borderBottomWidth: 1,
    borderBottomColor: '#F1F1F1',
  },
  couponItemLeft: {
    flex: 1,
    paddingRight: wp(3),
  },
  couponName: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#111111',
  },
  couponDesc: {
    marginTop: hp(0.35),
    fontSize: fp(1.05),
    fontWeight: '600',
    color: '#777777',
  },
  couponPrice: {
    marginTop: hp(0.35),
    fontSize: fp(1.05),
    fontWeight: '900',
    color: '#333333',
  },
  couponApplyBtn: {
    height: hp(4.0),
    paddingHorizontal: wp(4),
    borderRadius: wp(10),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponApplyBtnText: {
    color: '#FFFFFF',
    fontSize: fp(1.05),
    fontWeight: '900',
  },
  couponRow: {
    borderWidth: 1,
    borderColor: '#DCDCDC',
    borderRadius: wp(10),
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: wp(4.5),
    backgroundColor: '#FFFFFF',
  },
  couponInput: {
    flex: 1,
    height: hp(5.2),
    paddingVertical: 0,
    fontSize: fp(1.15),
    fontWeight: '700',
    color: '#333333',
  },
  couponApply: {
    height: hp(5.2),
    paddingHorizontal: wp(5),
    borderRadius: wp(10),
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponApplyText: {
    color: '#FF8D4D',
    fontSize: fp(1.1),
    fontWeight: '900',
  },
  itemsWrap: {
    paddingHorizontal: wp(5),
    paddingTop: hp(1.0),
    paddingBottom: hp(2.2),
  },
  sectionTight: {
    paddingTop: hp(0.8),
    paddingBottom: hp(1.0),
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: hp(0.9),
  },
  itemDivider: {
    height: 1,
    borderTopWidth: 1,
    borderColor: '#E2E2E2',
    borderStyle: 'dashed',
  },
  itemLeft: {
    flex: 1,
    paddingRight: wp(3),
  },
  itemTitle: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#333333',
  },
  itemTitleLink: {
    textDecorationLine: 'underline',
  },
  itemSub: {
    marginTop: hp(0.15),
    fontSize: fp(1.1),
    fontWeight: '600',
    color: '#9A9A9A',
  },
  itemRight: {
    alignItems: 'flex-end',
  },
  itemPrice: {
    fontSize: fp(1.4),
    fontWeight: '900',
    color: '#111111',
    marginBottom: hp(0.45),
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
    width: wp(5.8),
    height: hp(3.2),
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyMid: {
    width: wp(6.8),
    height: hp(3.2),
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#DCDCDC',
    backgroundColor: '#FFFFFF',
  },
  qtyText: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#333333',
  },
  divider: {
    height: 1,
    backgroundColor: '#EDEDED',
    marginVertical: hp(1.2),
  },
  billHeading: {
    fontSize: fp(1.15),
    fontWeight: '900',
    color: '#333333',
    marginBottom: hp(0.8),
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: hp(0.6),
  },
  billLabel: {
    fontSize: fp(1.05),
    fontWeight: '700',
    color: '#7F7F7F',
  },
  billValue: {
    fontSize: fp(1.05),
    fontWeight: '900',
    color: '#333333',
  },
  billTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp(1.4),
  },
  billTotalLabel: {
    fontSize: fp(1.15),
    fontWeight: '900',
    color: '#333333',
  },
  billTotalValue: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#111111',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp(5),
  },
  modalCard: {
    width: '100%',
    maxHeight: hp(75),
    backgroundColor: '#FFFFFF',
    borderRadius: wp(4),
    padding: wp(4.5),
  },
  modalTitle: {
    fontSize: fp(1.5),
    fontWeight: '900',
    color: '#111111',
    marginBottom: hp(1.2),
  },
  modalInner: {
    maxHeight: hp(52),
  },
  modalSection: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#333333',
    marginTop: hp(1.2),
    marginBottom: hp(0.6),
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp(1.1),
    borderBottomWidth: 1,
    borderColor: '#F0F0F0',
  },
  modalRowLabel: {
    flex: 1,
    fontSize: fp(1.1),
    fontWeight: '700',
    color: '#333333',
    paddingRight: wp(2),
  },
  modalRowPrice: {
    fontSize: fp(1.05),
    fontWeight: '900',
    color: '#111111',
    marginRight: wp(2.5),
  },
  modalCheckBox: {
    width: wp(4.8),
    height: wp(4.8),
    borderRadius: wp(1.2),
    borderWidth: 1,
    borderColor: '#CFCFCF',
    backgroundColor: '#FFFFFF',
  },
  modalCheckBoxActive: {
    backgroundColor: '#F08B3A',
    borderColor: '#F08B3A',
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: hp(1.6),
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: hp(1.25),
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#DCDCDC',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
  },
  modalCancelText: {
    fontSize: fp(1.1),
    fontWeight: '900',
    color: '#333333',
  },
  modalApplyBtn: {
    flex: 1,
    paddingVertical: hp(1.25),
    borderRadius: wp(3),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalApplyText: {
    fontSize: fp(1.1),
    fontWeight: '900',
    color: '#FFFFFF',
  },
});
