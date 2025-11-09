import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function Splash() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Image
          source={require('../../assets/images/app-image.png')}
          style={styles.logo}
        />
        <Text style={styles.title}>Welcome to AquaFlow</Text>
        <Text style={styles.subtitle}>Pure Water Delivered to Your Door</Text>
        
        <View style={styles.features}>
          <View style={styles.feature}>
            <Ionicons name="water" size={32} color="#0EA5E9" />
            <Text style={styles.featureText}>Fresh Water</Text>
          </View>
          <View style={styles.feature}>
            <Ionicons name="time" size={32} color="#0EA5E9" />
            <Text style={styles.featureText}>Quick Delivery</Text>
          </View>
          <View style={styles.feature}>
            <Ionicons name="card" size={32} color="#0EA5E9" />
            <Text style={styles.featureText}>Easy Payment</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={styles.button}
        onPress={() => router.push('/(auth)/login')}
      >
        <Text style={styles.buttonText}>Get Started</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF',
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 120,
    height: 120,
    marginBottom: 32,
    borderRadius: 60,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#0C4A6E',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#64748B',
    marginBottom: 48,
    textAlign: 'center',
  },
  features: {
    flexDirection: 'row',
    gap: 32,
    marginTop: 24,
  },
  feature: {
    alignItems: 'center',
    gap: 8,
  },
  featureText: {
    fontSize: 12,
    color: '#64748B',
  },
  button: {
    backgroundColor: '#0EA5E9',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '600',
  },
});
