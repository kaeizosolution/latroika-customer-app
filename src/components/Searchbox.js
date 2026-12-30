import React from 'react';
import {Alert, Image, Platform, Pressable, StyleSheet, TextInput, ToastAndroid, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import '../i18n';
import {fp, hp, wp} from '../helpers/Dimensions';
import {SEARCH_ICON} from '../assets/Icon';

const Searchbox = ({
  value,
  onChangeText,
  onSearch,
  onEmptySearch,
  placeholder,
  placeholderKey,
  emptySearchToastKey,
  containerStyle,
  inputStyle,
  ...rest
}) => {
  const {t} = useTranslation();

  const resolvedPlaceholder = placeholderKey
    ? t(String(placeholderKey))
    : placeholder || t('search.placeholder');

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
  };

  const runSearch = () => {
    const q = String(value || '').trim();
    if (!q) {
      if (onEmptySearch) {
        onEmptySearch();
        return;
      }
      showToast(t(String(emptySearchToastKey || 'search.enter_text')));
      return;
    }
    if (onSearch) {
      onSearch();
    }
  };

  return (
    <View style={[styles.container, containerStyle]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={resolvedPlaceholder}
        placeholderTextColor={'#BEBEBE'}
        style={[styles.input, inputStyle]}
        returnKeyType={rest?.returnKeyType || 'search'}
        onSubmitEditing={e => {
          rest?.onSubmitEditing?.(e);
          runSearch();
        }}
        {...rest}
      />

      <Pressable
        style={styles.iconWrap}
        onPress={runSearch}
        hitSlop={10}>
        <Image source={SEARCH_ICON} style={styles.icon} />
      </Pressable>
    </View>
  );
};

export default Searchbox;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    height: hp(5.0),
    borderRadius: wp(3),
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: wp(4),
  },
  iconWrap: {
    width: wp(7),
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: wp(2.2),
  },
  icon: {
    width: wp(4.2),
    height: wp(4.2),
    resizeMode: 'contain',
    tintColor: '#F08B3A',
  },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: fp(1.4),
    fontWeight: '600',
    paddingVertical: 0,
  },
});
