import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import ScreenWrapper from '../../components/screenwrapper';
import Header from '../../components/Header';
import Textbox from '../../components/Textbox';
import {fp, hp, wp} from '../../helpers/Dimensions';

const Addaddress = ({navigation}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [phone, setPhone] = useState('');
  const [zip, setZip] = useState('');

  return (
    <ScreenWrapper backgroundColor={'#F5F5F5'} barStyle={'light-content'} topColor={'#1E1A18'} bottomColor={'#F5F5F5'}>
      <View style={styles.root}>
        <Header title={'Add Address'} onBack={() => navigation?.goBack?.()} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardHeaderText}>Add Edit Address</Text>
            </View>

            <View style={styles.form}>
              <Text style={styles.label}>First Name</Text>
              <Textbox
                value={firstName}
                onChangeText={setFirstName}
                placeholder={'Enter first name'}
                containerStyle={styles.input}
              />

              <Text style={styles.label}>Last Name</Text>
              <Textbox
                value={lastName}
                onChangeText={setLastName}
                placeholder={'Enter last name'}
                containerStyle={styles.input}
              />

              <Text style={styles.label}>Address</Text>
              <Textbox
                value={address}
                onChangeText={setAddress}
                placeholder={'Enter Address'}
                containerStyle={styles.input}
              />

              <Text style={styles.label}>City</Text>
              <Textbox
                value={city}
                onChangeText={setCity}
                placeholder={'Enter City Name'}
                containerStyle={styles.input}
              />

              <Text style={styles.label}>Country</Text>
              <Textbox
                value={country}
                onChangeText={setCountry}
                placeholder={'Enter your country name'}
                containerStyle={styles.input}
              />

              <Text style={styles.label}>Phone No</Text>
              <Textbox
                value={phone}
                onChangeText={setPhone}
                placeholder={'Enter your phone number'}
                keyboardType={'phone-pad'}
                containerStyle={styles.input}
              />

              <Text style={styles.label}>Zipcode</Text>
              <Textbox
                value={zip}
                onChangeText={setZip}
                placeholder={'Enter your Zip'}
                keyboardType={'number-pad'}
                containerStyle={styles.input}
              />

              <View style={styles.btnRow}>
                <Pressable style={styles.cancelBtn}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.submitBtn}>
                  <Text style={styles.submitText}>Submit</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    </ScreenWrapper>
  );
};

export default Addaddress;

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
    paddingVertical: hp(2.2),
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E7E7E7',
    overflow: 'hidden',
  },
  cardHeader: {
    paddingHorizontal: wp(5),
    paddingVertical: hp(1.6),
    borderBottomWidth: 1,
    borderBottomColor: '#EFEFEF',
  },
  cardHeaderText: {
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111111',
  },
  form: {
    paddingHorizontal: wp(5),
    paddingVertical: hp(2),
  },
  label: {
    marginBottom: hp(0.7),
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#333333',
  },
  input: {
    marginBottom: hp(1.6),
  },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: hp(1.4),
  },
  cancelBtn: {
    width: '46%',
    height: hp(5.6),
    borderRadius: wp(10),
    borderWidth: 1,
    borderColor: '#E0E0E0',
    backgroundColor: '#F4F4F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#F08B3A',
  },
  submitBtn: {
    width: '46%',
    height: hp(5.6),
    borderRadius: wp(10),
    backgroundColor: '#F08B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#FFFFFF',
  },
});
