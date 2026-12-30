import { StyleSheet, Text, View } from 'react-native'
import React, { useEffect } from 'react'
import { StripeProvider } from '@stripe/stripe-react-native'
import Navigation from './src/navigation/Navigation'
import { STRIPE_PUBLISHABLE_KEY } from './src/helpers/Constants'
import {
  registerForPushNotifications,
  listenForFcmTokenRefresh,
  setupForegroundNotificationListener,
  setupNotificationInteractionListeners,
  setupNotifeeForegroundListener,
} from './src/helpers/PushNotifications'

const App = () => {
  useEffect(() => {
    registerForPushNotifications();
    const unsubscribeTokenRefresh = listenForFcmTokenRefresh();
    const unsubscribeForeground = setupForegroundNotificationListener();
    const unsubscribeOpenedApp = setupNotificationInteractionListeners();
    const unsubscribeNotifeePress = setupNotifeeForegroundListener();
    return () => {
      if (typeof unsubscribeTokenRefresh === 'function') {
        unsubscribeTokenRefresh();
      }
      if (typeof unsubscribeForeground === 'function') {
        unsubscribeForeground();
      }
      if (typeof unsubscribeOpenedApp === 'function') {
        unsubscribeOpenedApp();
      }
      if (typeof unsubscribeNotifeePress === 'function') {
        unsubscribeNotifeePress();
      }
    };
  }, []);

  return (
    <StripeProvider publishableKey={STRIPE_PUBLISHABLE_KEY}>
      <Navigation />
    </StripeProvider>
  )
}

export default App

const styles = StyleSheet.create({})