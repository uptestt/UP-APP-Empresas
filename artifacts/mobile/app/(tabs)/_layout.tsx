import { Tabs } from 'expo-router';
import { View } from 'react-native';
import DrawerMenu from '../../components/ui/DrawerMenu';
import { drawerMenuRef } from '../../components/ui/drawerMenuRef';
import { OrderToast } from '../../components/ui/OrderToast';
import { orderToastRef } from '../../components/ui/orderToastRef';

export default function TabLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: { display: 'none' },
        }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="products" />
        <Tabs.Screen name="stories" />
        <Tabs.Screen name="reports" />
        <Tabs.Screen name="profile" />
      </Tabs>
      <DrawerMenu ref={drawerMenuRef} />
      <OrderToast ref={orderToastRef} />
    </View>
  );
}
