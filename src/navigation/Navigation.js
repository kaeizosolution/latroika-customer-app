import { StyleSheet, Text, View } from 'react-native'
import React from 'react'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { NavigationContainer } from '@react-navigation/native';
import Splash from '../screens/Splash/Splash';
import Login from '../screens/Auth/Login';
import Register from '../screens/Auth/Register';
import Profile from '../screens/My/Profile';
import Order from '../screens/My/Order';
import Savedaddress from '../screens/My/Savedaddress';
import Addaddress from '../screens/My/Addaddress';
import Deliveryaddress from '../screens/Shopping/Deliveryaddress';
import Payment from '../screens/Shopping/Payment';
import Confirmorder from '../screens/Shopping/Confirmorder';
import Listing from '../screens/Menu/Listing';
import Home from '../screens/Home/Home';
import Cart from '../screens/Shopping/Cart';
import Review from '../screens/Home/Review';
import Photos from '../screens/Home/Photos';
import Overview from '../screens/Home/Overview';
import Language from '../screens/Language/Language';
import Forgotpassword from '../screens/Auth/Forgotpassword';
import Orderdetail from '../screens/My/Orderdetail';
import Trackorder from '../screens/Shopping/Trackorder';
import Setuppassword from '../screens/Auth/Setuppassword';
import {navigationRef} from './NavigationRef';

const Navigation = () => {

  const stack = createNativeStackNavigator();

  return (
      <NavigationContainer ref={navigationRef}>
        <stack.Navigator  initialRouteName="Splash" screenOptions={{headerShown: false}}>

          <stack.Screen name="Splash" component={Splash} />
          <stack.Screen name="Language" component={Language} />
          <stack.Screen name="Setuppassword" component={Setuppassword} />

          <stack.Screen name="Register" component={Register} />
          <stack.Screen name="Login" component={Login} />
          <stack.Screen name="Forgotpassword" component={Forgotpassword} />

          <stack.Screen name="Profile" component={Profile} />
          <stack.Screen name="Order" component={Order} />
          <stack.Screen name="Addaddress" component={Addaddress} />
          <stack.Screen name="Savedaddress" component={Savedaddress} />
          
          <stack.Screen name="Cart" component={Cart} />
          <stack.Screen name="Overview" component={Overview} />
          <stack.Screen name="Photos" component={Photos} />
          <stack.Screen name="Review" component={Review} />
          
          
          <stack.Screen name="Home" component={Home} />
          <stack.Screen name="Listing" component={Listing} />
          <stack.Screen name="Orderdetail" component={Orderdetail} />
          <stack.Screen name="Confirmorder" component={Confirmorder} />
          <stack.Screen name="Payment" component={Payment} />
          <stack.Screen name="Deliveryaddress" component={Deliveryaddress} />
          <stack.Screen name="Trackorder" component={Trackorder} />


          
        </stack.Navigator>
      </NavigationContainer>
  )
}

export default Navigation

const styles = StyleSheet.create({})