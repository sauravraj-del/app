import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { format } from 'date-fns';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

interface Subscription {
  id: string;
  product_id: string;
  frequency: string;
  next_delivery_date: string;
  status: string;
  streak_count: number;
  product?: any;
}

export default function Subscriptions() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    loadUser();
  }, []);

  useEffect(() => {
    if (userId) {
      loadSubscriptions();
    }
  }, [userId]);

  const loadUser = async () => {
    try {
      const userStr = await AsyncStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        setUserId(user.id);
      }
    } catch (error) {
      console.error('Load user error:', error);
    }
  };

  const loadSubscriptions = async () => {
    try {
      const response = await fetch(
        `${BACKEND_URL}/api/subscriptions?user_id=${userId}`
      );
      const data = await response.json();
      setSubscriptions(data);
    } catch (error) {
      console.error('Load subscriptions error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadSubscriptions();
  };

  const pauseSubscription = async (id: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/subscriptions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'paused' }),
      });

      if (response.ok) {
        Alert.alert('Success', 'Subscription paused');
        loadSubscriptions();
      }
    } catch (error) {
      console.error('Pause error:', error);
      Alert.alert('Error', 'Failed to pause subscription');
    }
  };

  const resumeSubscription = async (id: string) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/subscriptions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'active' }),
      });

      if (response.ok) {
        Alert.alert('Success', 'Subscription resumed');
        loadSubscriptions();
      }
    } catch (error) {
      console.error('Resume error:', error);
      Alert.alert('Error', 'Failed to resume subscription');
    }
  };

  const cancelSubscription = async (id: string) => {
    Alert.alert(
      'Cancel Subscription',
      'Are you sure you want to cancel this subscription?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(
                `${BACKEND_URL}/api/subscriptions/${id}`,
                { method: 'DELETE' }
              );

              if (response.ok) {
                Alert.alert('Success', 'Subscription cancelled');
                loadSubscriptions();
              }
            } catch (error) {
              console.error('Cancel error:', error);
              Alert.alert('Error', 'Failed to cancel subscription');
            }
          },
        },
      ]
    );
  };

  const renderSubscription = ({ item }: { item: Subscription }) => (
    <View style={styles.subscriptionCard}>
      {item.product && (
        <View style={styles.productRow}>
          <Image
            source={{ uri: `data:image/jpeg;base64,${item.product.image}` }}
            style={styles.productImage}
          />
          <View style={styles.productInfo}>
            <Text style={styles.productName}>{item.product.name}</Text>
            <Text style={styles.productPrice}>₹{item.product.price}</Text>
          </View>
        </View>
      )}

      <View style={styles.detailRow}>
        <View style={styles.detailItem}>
          <Ionicons name="repeat" size={20} color="#64748B" />
          <Text style={styles.detailText}>{item.frequency}</Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor:
                item.status === 'active'
                  ? '#10B98120'
                  : item.status === 'paused'
                  ? '#F59E0B20'
                  : '#EF444420',
            },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              {
                color:
                  item.status === 'active'
                    ? '#10B981'
                    : item.status === 'paused'
                    ? '#F59E0B'
                    : '#EF4444',
              },
            ]}
          >
            {item.status}
          </Text>
        </View>
      </View>

      <View style={styles.deliveryInfo}>
        <Ionicons name="calendar" size={20} color="#0EA5E9" />
        <Text style={styles.deliveryText}>
          Next delivery:{' '}
          {format(new Date(item.next_delivery_date), 'MMM dd, yyyy')}
        </Text>
      </View>

      {item.streak_count > 0 && (
        <View style={styles.streakInfo}>
          <Ionicons name="flame" size={20} color="#F59E0B" />
          <Text style={styles.streakText}>
            {item.streak_count}/5 streak - Keep going for a free jar!
          </Text>
        </View>
      )}

      <View style={styles.actions}>
        {item.status === 'active' && (
          <TouchableOpacity
            style={[styles.actionButton, styles.pauseButton]}
            onPress={() => pauseSubscription(item.id)}
          >
            <Ionicons name="pause" size={20} color="#F59E0B" />
            <Text style={[styles.actionText, { color: '#F59E0B' }]}>Pause</Text>
          </TouchableOpacity>
        )}
        {item.status === 'paused' && (
          <TouchableOpacity
            style={[styles.actionButton, styles.resumeButton]}
            onPress={() => resumeSubscription(item.id)}
          >
            <Ionicons name="play" size={20} color="#10B981" />
            <Text style={[styles.actionText, { color: '#10B981' }]}>
              Resume
            </Text>
          </TouchableOpacity>
        )}
        {item.status !== 'cancelled' && (
          <TouchableOpacity
            style={[styles.actionButton, styles.cancelButton]}
            onPress={() => cancelSubscription(item.id)}
          >
            <Ionicons name="close-circle" size={20} color="#EF4444" />
            <Text style={[styles.actionText, { color: '#EF4444' }]}>
              Cancel
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0EA5E9" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Subscriptions</Text>
      </View>

      {subscriptions.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="repeat-outline" size={64} color="#CBD5E1" />
          <Text style={styles.emptyTitle}>No subscriptions yet</Text>
          <Text style={styles.emptyText}>
            Subscribe to products for automatic deliveries
          </Text>
        </View>
      ) : (
        <FlatList
          data={subscriptions}
          renderItem={renderSubscription}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#0EA5E9']}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 24,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#0C4A6E',
  },
  list: {
    padding: 16,
  },
  subscriptionCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  productImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  productInfo: {
    flex: 1,
    marginLeft: 12,
  },
  productName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#0C4A6E',
    marginBottom: 4,
  },
  productPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0EA5E9',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#64748B',
    textTransform: 'capitalize',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  deliveryInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  deliveryText: {
    fontSize: 14,
    color: '#475569',
  },
  streakInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  streakText: {
    flex: 1,
    fontSize: 14,
    color: '#92400E',
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  pauseButton: {
    borderColor: '#F59E0B',
    backgroundColor: '#FEF3C7',
  },
  resumeButton: {
    borderColor: '#10B981',
    backgroundColor: '#D1FAE5',
  },
  cancelButton: {
    borderColor: '#EF4444',
    backgroundColor: '#FEE2E2',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0C4A6E',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
  },
});
