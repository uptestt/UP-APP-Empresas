import { View, ActivityIndicator, Text } from 'react-native';

export default function Index() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF' }}>
      <ActivityIndicator size="large" color="#E8581A" />
      <Text style={{ marginTop: 12, color: '#666666', fontSize: 14 }}>Buscando informações do banco de dados...</Text>
    </View>
  );
}
