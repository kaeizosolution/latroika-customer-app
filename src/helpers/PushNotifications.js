import {Platform, PermissionsAndroid} from 'react-native';
import messaging from '@react-native-firebase/messaging';
import notifee, {AndroidImportance, EventType} from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {APIURL} from './Constants';
import {navigate} from '../navigation/NavigationRef';

const ANDROID_CHANNEL_ID = 'default';
let androidChannelReady = false;

const ensureAndroidChannel = async () => {
  if (Platform.OS !== 'android' || androidChannelReady) {
    return;
  }
  await notifee.createChannel({
    id: ANDROID_CHANNEL_ID,
    name: 'Notifications',
    importance: AndroidImportance.HIGH,
  });
  androidChannelReady = true;
};

const UPDATE_FCM_TOKEN_API_URL = `${APIURL}/customer/profile/update_fcm_token`;

const isLoggedIn = async () => {
  try {
    const raw = await AsyncStorage.getItem('customer_session');
    return Boolean(raw && String(raw).trim());
  } catch (e) {
    return false;
  }
};

const updateFcmTokenOnServer = async fcmToken => {
  if (!fcmToken) {
    return;
  }
  try {
    const form = new FormData();
    form.append('fcm_token', String(fcmToken));
    await fetch(UPDATE_FCM_TOKEN_API_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
      },
      body: form,
    });
  } catch (e) {}
};

const requestNotificationPermission = async () => {
  if (Platform.OS === 'android') {
    if (Platform.Version >= 33) {
      const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
    return true;
  }

  const authStatus = await messaging().requestPermission();
  return (
    authStatus === messaging.AuthorizationStatus.AUTHORIZED || authStatus === messaging.AuthorizationStatus.PROVISIONAL
  );
};

export const registerForPushNotifications = async () => {
  try {
    if (!(await isLoggedIn())) {
      return;
    }

    const enabled = await requestNotificationPermission();
    if (!enabled) {
      return;
    }

    const fcmToken = await messaging().getToken();
    await updateFcmTokenOnServer(fcmToken);
  } catch (e) {}
};

export const listenForFcmTokenRefresh = () => {
  return messaging().onTokenRefresh(async token => {
    if (await isLoggedIn()) {
      await updateFcmTokenOnServer(token);
    }
  });
};

// Backend can send a `screen` field in the data payload (e.g. {screen: 'Orderdetail', order_id: '123'})
// to deep-link a tapped notification to a specific screen, with the rest of `data` passed as params.
const navigateFromData = data => {
  const screen = data?.screen;
  if (screen) {
    navigate(String(screen), data);
  }
};

// Notifications that arrive while the app is foregrounded aren't shown by the OS on
// their own, so we display them ourselves as a real system-tray notification (not an
// in-app popup) using the same title/body/data the backend sent.
const showForegroundNotification = async remoteMessage => {
  const title = remoteMessage?.notification?.title || '';
  const body = remoteMessage?.notification?.body || '';
  if (!title && !body) {
    return;
  }

  await ensureAndroidChannel();

  await notifee.displayNotification({
    title,
    body,
    data: remoteMessage?.data,
    android: {
      channelId: ANDROID_CHANNEL_ID,
      pressAction: {id: 'default'},
    },
  });
};

// Received while the app is in the foreground.
export const setupForegroundNotificationListener = () => {
  return messaging().onMessage(async remoteMessage => {
    await showForegroundNotification(remoteMessage);
  });
};

// Handles taps on notifications the OS displayed automatically (app was backgrounded
// or fully quit when the message arrived).
export const setupNotificationInteractionListeners = () => {
  const unsubscribeOpenedApp = messaging().onNotificationOpenedApp(remoteMessage => {
    navigateFromData(remoteMessage?.data);
  });

  messaging()
    .getInitialNotification()
    .then(remoteMessage => {
      if (remoteMessage) {
        navigateFromData(remoteMessage?.data);
      }
    });

  return unsubscribeOpenedApp;
};

// Handles taps on notifications we displayed ourselves via notifee (the foreground case).
export const setupNotifeeForegroundListener = () => {
  return notifee.onForegroundEvent(({type, detail}) => {
    if (type === EventType.PRESS) {
      navigateFromData(detail?.notification?.data);
    }
  });
};

// Must be registered outside the React tree (index.js, before AppRegistry.registerComponent)
// so background/quit-state events are still processed when the app isn't running.
export const registerBackgroundHandler = () => {
  messaging().setBackgroundMessageHandler(async () => {});

  notifee.onBackgroundEvent(async ({type, detail}) => {
    if (type === EventType.PRESS) {
      navigateFromData(detail?.notification?.data);
    }
  });
};
