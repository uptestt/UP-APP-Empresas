import { Tabs } from 'expo-router';
import { View, Platform, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OrderToast } from '../../components/ui/OrderToast';
import { orderToastRef } from '../../components/ui/orderToastRef';

const PRIMARY = '#E8581A';
const INACTIVE = '#B0B0B0';
const BG = '#FFFFFF';
const BORDER = '#F0F0F0';

function TabIcon({ name, focused }: { name: string; focused: boolean }) {
  return (
    <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
      <MaterialIcons
        name={name as any}
        size={22}
        color={focused ? PRIMARY : INACTIVE}
      />
    </View>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: BG,
            borderTopWidth: 1,
            borderTopColor: BORDER,
            height: 56 + insets.bottom,
            paddingBottom: insets.bottom,
            paddingTop: 6,
            ...Platform.select({
              ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: -2 },
                shadowOpacity: 0.06,
                shadowRadius: 8,
              },
              android: { elevation: 12 },
            }),
          },
          tabBarActiveTintColor: PRIMARY,
          tabBarInactiveTintColor: INACTIVE,
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: '600',
            letterSpacing: 0.2,
            marginTop: 0,
          },
          tabBarItemStyle: {
            paddingVertical: 2,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Pedidos',
            tabBarIcon: ({ focused }) => <TabIcon name="receipt-long" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="products"
          options={{
            title: 'Cardápio',
            tabBarIcon: ({ focused }) => <TabIcon name="restaurant-menu" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="stories"
          options={{
            title: 'Stories',
            tabBarIcon: ({ focused }) => <TabIcon name="auto-stories" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="reports"
          options={{
            title: 'Financeiro',
            tabBarIcon: ({ focused }) => <TabIcon name="bar-chart" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Perfil',
            tabBarIcon: ({ focused }) => <TabIcon name="store" focused={focused} />,
          }}
        />
      </Tabs>
      <OrderToast ref={orderToastRef} />
    </View>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 36,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  iconWrapActive: {
    backgroundColor: PRIMARY + '15',
  },
});
