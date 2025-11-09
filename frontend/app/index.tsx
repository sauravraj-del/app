import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function Index() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      if (userStr) {
        // User logged in, go to tabs
        router.replace('/(tabs)/home');
      } else {
        // Not logged in, go to auth
        setTimeout(() => {
          router.replace('/(auth)/splash');
        }, 2000);
      }
    } catch (error) {
      console.error('Error checking auth:', error);
      router.replace('/(auth)/splash');
    }
  };

  return (
    <View style={styles.container}>
      <Image
        source={require('../assets/images/app-image.png')}
        style={styles.logo}
      />
      <Text style={styles.title}>AquaFlow</Text>
      <Text style={styles.subtitle}>Pure Water, Delivered</Text>
      <ActivityIndicator size="large" color="#0EA5E9" style={styles.loader} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0C4A6E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 120,
    height: 120,
    marginBottom: 24,
    borderRadius: 60,
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 18,
    color: '#BAE6FD',
    marginBottom: 32,
  },
  loader: {
    marginTop: 16,
  },
});
