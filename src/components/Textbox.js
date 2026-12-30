import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {useTranslation} from 'react-i18next';
import '../i18n';
import {fp, hp, wp} from '../helpers/Dimensions';

const Textbox = ({
  value,
  onChangeText,
  placeholder,
  placeholderKey,
  keyboardType,
  secureTextEntry,
  returnKeyType,
  onSubmitEditing,
  containerStyle,
  inputStyle,
  ...rest
}) => {
  const {t} = useTranslation();
  const resolvedPlaceholder = placeholderKey ? t(String(placeholderKey)) : placeholder;
  const [revealed, setRevealed] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={resolvedPlaceholder}
        placeholderTextColor={'#9A9A9A'}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry && !revealed}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        style={[styles.input, inputStyle]}
        {...rest}
      />
      {secureTextEntry ? (
        <Pressable onPress={() => setRevealed(prev => !prev)} hitSlop={10}>
          <Text style={[styles.eyeIcon, revealed ? styles.eyeIconActive : null]}>{'\u{1F441}'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
};

export default Textbox;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D7D7D7',
    borderRadius: wp(10),
    paddingHorizontal: wp(5),
    height: hp(5.6),
    backgroundColor: '#FFFFFF',
  },
  input: {
    flex: 1,
    fontSize: fp(1.7),
    color: '#222222',
    paddingVertical: 0,
  },
  eyeIcon: {
    fontSize: fp(1.7),
    color: '#B0B0B0',
    marginLeft: wp(2),
  },
  eyeIconActive: {
    color: '#F08B3A',
  },
});
