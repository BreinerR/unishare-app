import React, { useState, useEffect, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Colors, { SICILY_PALETTE } from '../constants/colors';
import NotificationService from '../services/notificationService';

export default function NotificationModal({
  visible,
  onClose,
  onNotificationPress
}) {
  const [notificaciones, setNotificaciones] = useState([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const cargarNotificaciones = useCallback(async () => {
    try {
      setLoading(true);
      const res = await NotificationService.getMisNotificaciones();
      if (res && res.success) {
        setNotificaciones(res.notificaciones || []);
        setNoLeidas(res.no_leidas || 0);
      }
    } catch (err) {
      console.warn('Error al cargar notificaciones:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      cargarNotificaciones();
    }
  }, [visible, cargarNotificaciones]);

  const handleMarcarLeida = async (item) => {
    if (!item.leida) {
      try {
        await NotificationService.marcarLeida(item.id);
        setNotificaciones((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, leida: true } : n))
        );
        setNoLeidas((prev) => Math.max(0, prev - 1));
      } catch (err) {
        console.warn('Error al marcar notificacion leida:', err.message);
      }
    }

    if (onNotificationPress) {
      onNotificationPress(item);
    }
  };

  const handleMarcarTodasLeidas = async () => {
    try {
      await NotificationService.marcarTodasLeidas();
      setNotificaciones((prev) => prev.map((n) => ({ ...n, leida: true })));
      setNoLeidas(0);
    } catch (err) {
      console.warn('Error al marcar todas leidas:', err.message);
    }
  };

  const getNotificationIcon = (tipo) => {
    switch (tipo) {
      case 'trueque':
        return { name: 'swap-horizontal', color: SICILY_PALETTE.greenForest };
      case 'prestamo':
        return { name: 'time-outline', color: Colors.primary };
      case 'vencimiento':
        return { name: 'alert-circle-outline', color: '#DC3545' };
      case 'calificacion':
        return { name: 'star', color: SICILY_PALETTE.warmAccent };
      default:
        return { name: 'notifications-outline', color: Colors.primary };
    }
  };

  const formatearFecha = (fechaStr) => {
    if (!fechaStr) return '';
    try {
      const fecha = new Date(fechaStr);
      return fecha.toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return '';
    }
  };

  const renderItem = ({ item }) => {
    const iconConfig = getNotificationIcon(item.tipo);
    return (
      <TouchableOpacity
        style={[styles.notifCard, !item.leida && styles.notifCardUnread]}
        onPress={() => handleMarcarLeida(item)}
        activeOpacity={0.7}
      >
        <View style={[styles.iconBox, { backgroundColor: item.leida ? '#F1F3F5' : '#EBF3FE' }]}>
          <Ionicons name={iconConfig.name} size={20} color={iconConfig.color} />
        </View>

        <View style={{ flex: 1, marginLeft: 12 }}>
          <View style={styles.titleRow}>
            <Text style={[styles.notifTitle, !item.leida && styles.notifTitleUnread]} numberOfLines={1}>
              {item.titulo}
            </Text>
            {!item.leida && <View style={styles.unreadDot} />}
          </View>
          <Text style={styles.notifMessage} numberOfLines={2}>
            {item.mensaje}
          </Text>
          <Text style={styles.notifDate}>
            {formatearFecha(item.creado_en || item.fecha_creacion)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.bellBadgeWrap}>
                <Ionicons name="notifications" size={20} color={Colors.primary} />
                {noLeidas > 0 && (
                  <View style={styles.badgeCount}>
                    <Text style={styles.badgeCountText}>
                      {noLeidas > 99 ? '99+' : noLeidas}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={styles.headerTitle}>Notificaciones</Text>
            </View>

            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={24} color="#6C757D" />
            </TouchableOpacity>
          </View>

          {/* Subheader action */}
          {noLeidas > 0 && (
            <View style={styles.subHeader}>
              <Text style={styles.unreadCountText}>
                {noLeidas} {noLeidas === 1 ? 'notificación pendiente' : 'notificaciones pendientes'}
              </Text>
              <TouchableOpacity
                onPress={handleMarcarTodasLeidas}
                style={styles.markAllBtn}
                activeOpacity={0.7}
              >
                <Ionicons name="checkmark-done" size={16} color={Colors.primary} style={{ marginRight: 4 }} />
                <Text style={styles.markAllBtnText}>Marcar leídas</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Body */}
          {loading && notificaciones.length === 0 ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={Colors.primary} />
              <Text style={styles.loadingText}>Cargando notificaciones...</Text>
            </View>
          ) : notificaciones.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="notifications-off-outline" size={48} color="#CED4DA" />
              <Text style={styles.emptyTitle}>Sin Notificaciones</Text>
              <Text style={styles.emptySubtitle}>
                Te avisaremos cuando recibas solicitudes de trueques, préstamos o actualizaciones de estado.
              </Text>
            </View>
          ) : (
            <FlatList
              data={notificaciones}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderItem}
              contentContainerStyle={styles.listContent}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    cargarNotificaciones();
                  }}
                  colors={[Colors.primary]}
                />
              }
            />
          )}

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.closeModalBtn}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={styles.closeModalBtnText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end'
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '80%',
    paddingBottom: Platform.OS === 'ios' ? 24 : 16
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF'
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  bellBadgeWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EBF3FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10
  },
  badgeCount: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#DC3545',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4
  },
  badgeCountText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700'
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#212529'
  },
  closeBtn: {
    padding: 4
  },
  subHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#F8F9FA',
    borderBottomWidth: 1,
    borderBottomColor: '#E9ECEF'
  },
  unreadCountText: {
    fontSize: 12,
    color: '#6C757D',
    fontWeight: '500'
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 6
  },
  markAllBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 12
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E9ECEF'
  },
  notifCardUnread: {
    backgroundColor: '#F8FAFF',
    borderColor: '#D0E2FF',
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  notifTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#495057',
    flex: 1
  },
  notifTitleUnread: {
    fontWeight: '700',
    color: '#1D59BB'
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
    marginLeft: 6
  },
  notifMessage: {
    fontSize: 12,
    color: '#6C757D',
    lineHeight: 17,
    marginTop: 3
  },
  notifDate: {
    fontSize: 10,
    color: '#ADB5BD',
    marginTop: 5
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#6C757D'
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#495057',
    marginTop: 12
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#6C757D',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E9ECEF'
  },
  closeModalBtn: {
    backgroundColor: '#F1F3F5',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  closeModalBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#495057'
  }
});
