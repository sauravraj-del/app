import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function Login() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [role, setRole] = useState<'consumer' | 'corporate'>('consumer');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);

  const sendOTP = async () => {
    if (phone.length < 10) {
      Alert.alert('Error', 'Please enter a valid 10-digit phone number');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });

      const data = await response.json();
      if (response.ok) {
        Alert.alert('Success', `OTP sent! (Dev: ${data.otp})`);
        setStep('otp');
      } else {
        Alert.alert('Error', data.detail || 'Failed to send OTP');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error. Please try again.');
      console.error('Send OTP error:', error);
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async () => {
    if (otp.length !== 6) {
      Alert.alert('Error', 'Please enter a valid 6-digit OTP');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp, role }),
      });

      const data = await response.json();
      if (response.ok) {
        await AsyncStorage.setItem('user', JSON.stringify(data.user));
        router.replace('/(tabs)/home');
      } else {
        Alert.alert('Error', data.detail || 'Invalid OTP');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error. Please try again.');
      console.error('Verify OTP error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => step === 'otp' ? setStep('phone') : router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#0C4A6E" />
        </TouchableOpacity>

        <Text style={styles.title}>
          {step === 'phone' ? 'Enter Phone Number' : 'Enter OTP'}
        </Text>
        <Text style={styles.subtitle}>
          {step === 'phone'
            ? 'We\'ll send you a verification code'
            : `Enter the 6-digit code sent to ${phone}`}
        </Text>

        {step === 'phone' && (
          <>
            <View style={styles.roleSelector}>
              <TouchableOpacity
                style={[
                  styles.roleButton,
                  role === 'consumer' && styles.roleButtonActive,
                ]}
                onPress={() => setRole('consumer')}
              >
                <Ionicons
                  name="person"
                  size={24}
                  color={role === 'consumer' ? '#0EA5E9' : '#94A3B8'}
                />
                <Text
                  style={[
                    styles.roleText,
                    role === 'consumer' && styles.roleTextActive,
                  ]}
                >
                  Consumer
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.roleButton,
                  role === 'corporate' && styles.roleButtonActive,
                ]}
                onPress={() => setRole('corporate')}
              >
                <Ionicons
                  name="business"
                  size={24}
                  color={role === 'corporate' ? '#0EA5E9' : '#94A3B8'}
                />
                <Text
                  style={[
                    styles.roleText,
                    role === 'corporate' && styles.roleTextActive,
                  ]}
                >
                  Corporate
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.prefix}>+91</Text>
              <TextInput
                style={styles.input}
                placeholder="Phone Number"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                maxLength={10}
                autoFocus
              />
            </View>
          </>
        )}

        {step === 'otp' && (
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Enter 6-digit OTP"
              keyboardType="number-pad"
              value={otp}
              onChangeText={setOtp}
              maxLength={6}
              autoFocus
            />
          </View>
        )}

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={step === 'phone' ? sendOTP : verifyOTP}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.buttonText}>
              {step === 'phone' ? 'Send OTP' : 'Verify & Login'}
            </Text>
          )}
        </TouchableOpacity>

        {step === 'otp' && (
          <TouchableOpacity
            style={styles.resendButton}
            onPress={sendOTP}
          >
            <Text style={styles.resendText}>Resend OTP</Text>
          </TouchableOpacity>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 60,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#0C4A6E',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748B',
    marginBottom: 32,
  },
  roleSelector: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 32,
  },
  roleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFF',
  },
  roleButtonActive: {
    borderColor: '#0EA5E9',
    backgroundColor: '#F0F9FF',
  },
  roleText: {
    fontSize: 16,
    color: '#94A3B8',
    fontWeight: '600',
  },
  roleTextActive: {
    color: '#0EA5E9',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 24,
    backgroundColor: '#F8FAFC',
  },
  prefix: {
    fontSize: 18,
    color: '#0C4A6E',
    fontWeight: '600',
    marginRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 16,
    fontSize: 18,
    color: '#0C4A6E',
  },
  button: {
    backgroundColor: '#0EA5E9',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '600',
  },
  resendButton: {
    marginTop: 16,
    alignItems: 'center',
  },
  resendText: {
    color: '#0EA5E9',
    fontSize: 16,
    fontWeight: '600',
  },
});
