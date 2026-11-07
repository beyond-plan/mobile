import { useTheme } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

// Foundation placeholder. The approved Home design is built after F8.
export default function HomePlaceholder() {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={{ color: colors.text }}>VORA</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
