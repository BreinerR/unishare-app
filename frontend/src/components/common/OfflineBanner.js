import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SICILY_PALETTE } from '../../constants/colors';

export default function OfflineBanner({ isOffline, onRetry, pendingCount = 0 }) {
  if (!isOffline) return null;

  return (
    <View style={styles.bannerContainer}>
      <View style={styles.contentRow}>
        <View style={styles.iconCircle}>
          <Ionicons name="cloud-offline-outline" size={18} color="#8A5D00" />
        </View>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.title}>Modo Sin Conexión</Text>
          <Text style={styles.subtitle}>Mostrando datos guardados localmente</Text>
          {pendingCount > 0 && (
            <Text style={styles.pendingText}>
              {pendingCount} {pendingCount === 1 ? 'acción pendiente' : 'acciones pendientes'} de sincronización
            </Text>
          )}
        </View>
        {onRetry && (
          <TouchableOpacity style={styles.retryBtn} onPress={onRetry} activeOpacity={0.8}>
            <Ionicons name="refresh-outline" size={14} color={SICILY_PALETTE.azulProfundo} />
            <Text style={styles.retryText}>Reintentar</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bannerContainer: {
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#FFE082',
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 12,
    padding: 10,
    shadowColor: '#8A5D00',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFE57F',
    justifyContent: 'center',
    alignItems: 'center'
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8A5D00'
  },
  subtitle: {
    fontSize: 11,
    color: '#6D4C41',
    marginTop: 1
  },
  pendingText: {
    fontSize: 10,
    fontWeight: '600',
    color: SICILY_PALETTE.azulProfundo,
    marginTop: 2
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CED4DA',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginLeft: 6
  },
  retryText: {
    fontSize: 11,
    fontWeight: '700',
    color: SICILY_PALETTE.azulProfundo,
    marginLeft: 3
  }
});
