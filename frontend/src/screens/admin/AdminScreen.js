import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  TextInput,
  Image,
  RefreshControl,
  SafeAreaView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Colors, { SICILY_PALETTE } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';
import AdminService from '../../services/adminService';
import ReportService from '../../services/reportService';
import { resolveImageUrl } from '../../services/api';

export default function AdminScreen({ navigation }) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('usuarios'); // 'usuarios' | 'moderacion'

  // Estados de Usuarios
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [togglingUserId, setTogglingUserId] = useState(null);

  // Estados de Moderación / Reportes
  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportFilter, setReportFilter] = useState('TODOS'); // 'TODOS' | 'PENDIENTE' | 'RESUELTO' | 'DESCARTADO'
  const [actioningReportId, setActioningReportId] = useState(null);

  const [refreshing, setRefreshing] = useState(false);

  // Cargar usuarios
  const loadUsers = useCallback(async () => {
    try {
      setLoadingUsers(true);
      const res = await AdminService.getUsers();
      if (res.success && res.users) {
        setUsers(res.users);
      }
    } catch (err) {
      console.warn('Error cargando usuarios:', err);
      Alert.alert('Error', err.message || 'No se pudo cargar la lista de usuarios.');
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  // Cargar reportes
  const loadReports = useCallback(async () => {
    try {
      setLoadingReports(true);
      const res = await ReportService.getReportes();
      if (res.success && res.reportes) {
        setReports(res.reportes);
      }
    } catch (err) {
      console.warn('Error cargando reportes:', err);
      Alert.alert('Error', err.message || 'No se pudo cargar los reportes de moderación.');
    } finally {
      setLoadingReports(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
    loadReports();
  }, [loadUsers, loadReports]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadUsers(), loadReports()]);
    setRefreshing(false);
  };

  // Alternar estado activo de usuario (HU-25)
  const handleToggleUserActive = (targetUser) => {
    const willDeactivate = targetUser.activo !== false;
    const actionText = willDeactivate ? 'desactivar' : 'activar';

    Alert.alert(
      `¿${willDeactivate ? 'Desactivar' : 'Activar'} cuenta?`,
      `¿Estás seguro de que deseas ${actionText} la cuenta de "${targetUser.nombre}"? ${
        willDeactivate
          ? 'El usuario no podrá iniciar sesión en la red hasta que sea reactivado.'
          : 'El usuario recuperará el acceso a la plataforma.'
      }`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: willDeactivate ? 'Desactivar' : 'Activar',
          style: willDeactivate ? 'destructive' : 'default',
          onPress: async () => {
            try {
              setTogglingUserId(targetUser.id);
              const res = await AdminService.toggleUserActive(targetUser.id, !willDeactivate);
              if (res.success && res.user) {
                setUsers((prev) =>
                  prev.map((u) => (u.id === targetUser.id ? { ...u, activo: res.user.activo } : u))
                );
                Alert.alert('Estado Actualizado', res.message);
              }
            } catch (err) {
              Alert.alert('Error', err.message || 'No se pudo cambiar el estado de la cuenta.');
            } finally {
              setTogglingUserId(null);
            }
          }
        }
      ]
    );
  };

  // Alternar visibilidad de objeto (HU-26)
  const handleToggleObjectVisibility = async (reportItem) => {
    if (!reportItem.objeto_id) return;
    const currentlyHidden = Boolean(reportItem.objeto_oculto);
    const willHide = !currentlyHidden;

    Alert.alert(
      willHide ? 'Retirar del Catálogo' : 'Restaurar en Catálogo',
      `¿Deseas ${willHide ? 'ocultar' : 'volver a mostrar'} "${reportItem.objeto_nombre || 'este artículo'}" en el catálogo público?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: willHide ? 'Retirar' : 'Restaurar',
          style: willHide ? 'destructive' : 'default',
          onPress: async () => {
            try {
              setActioningReportId(reportItem.id);
              const res = await AdminService.toggleObjectVisibility(reportItem.objeto_id, willHide);
              if (res.success) {
                // Si se retira, marcar el reporte como RESUELTO automáticamente
                if (willHide && reportItem.estado === 'PENDIENTE') {
                  await ReportService.actualizarEstadoReporte(reportItem.id, 'RESUELTO');
                }
                await loadReports();
                Alert.alert('Éxito', res.message);
              }
            } catch (err) {
              Alert.alert('Error', err.message || 'No se pudo modificar la visibilidad de la publicación.');
            } finally {
              setActioningReportId(null);
            }
          }
        }
      ]
    );
  };

  // Actualizar estado del reporte (HU-27: Descartar o Marcar Resuelto)
  const handleUpdateReportState = async (reportId, nuevoEstado) => {
    try {
      setActioningReportId(reportId);
      const res = await ReportService.actualizarEstadoReporte(reportId, nuevoEstado);
      if (res.success) {
        setReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, estado: nuevoEstado } : r))
        );
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'No se pudo actualizar el estado del reporte.');
    } finally {
      setActioningReportId(null);
    }
  };

  // Filtrado de usuarios
  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const query = userSearch.toLowerCase();
    return (
      (u.nombre && u.nombre.toLowerCase().includes(query)) ||
      (u.correo && u.correo.toLowerCase().includes(query)) ||
      (u.ubicacion_general && u.ubicacion_general.toLowerCase().includes(query))
    );
  });

  // Filtrado de reportes
  const filteredReports = reports.filter((r) => {
    if (reportFilter === 'TODOS') return true;
    return r.estado === reportFilter;
  });

  const pendingReportsCount = reports.filter((r) => r.estado === 'PENDIENTE').length;

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header Panel */}
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <View style={styles.headerIconCircle}>
            <Ionicons name="shield-checkmark" size={20} color="#FFFFFF" />
          </View>
          <View>
            <Text style={styles.headerTitle}>Panel de Control</Text>
            <Text style={styles.headerSubtitle}>Administración y Moderación Comunitaria</Text>
          </View>
        </View>

        {/* Tab Switcher */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'usuarios' && styles.tabBtnActive]}
            onPress={() => setActiveTab('usuarios')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="people-outline"
              size={18}
              color={activeTab === 'usuarios' ? SICILY_PALETTE.azulProfundo : SICILY_PALETTE.textoMedio}
            />
            <Text style={[styles.tabText, activeTab === 'usuarios' && styles.tabTextActive]}>
              Usuarios ({users.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'moderacion' && styles.tabBtnActive]}
            onPress={() => setActiveTab('moderacion')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="flag-outline"
              size={18}
              color={activeTab === 'moderacion' ? SICILY_PALETTE.azulProfundo : SICILY_PALETTE.textoMedio}
            />
            <Text style={[styles.tabText, activeTab === 'moderacion' && styles.tabTextActive]}>
              Moderación
            </Text>
            {pendingReportsCount > 0 && (
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingBadgeText}>{pendingReportsCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Contenido según pestaña */}
      {activeTab === 'usuarios' ? (
        <View style={styles.tabContent}>
          {/* Barra de búsqueda */}
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={18} color={SICILY_PALETTE.textoMuted} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar por nombre, correo o zona..."
              placeholderTextColor={SICILY_PALETTE.textoMuted}
              value={userSearch}
              onChangeText={setUserSearch}
              clearButtonMode="while-editing"
            />
            {userSearch ? (
              <TouchableOpacity onPress={() => setUserSearch('')}>
                <Ionicons name="close-circle" size={18} color={SICILY_PALETTE.textoMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          {loadingUsers && !refreshing ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={SICILY_PALETTE.azulProfundo} />
              <Text style={styles.loadingText}>Cargando usuarios...</Text>
            </View>
          ) : (
            <FlatList
              data={filteredUsers}
              keyExtractor={(item) => `usr_${item.id}`}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Ionicons name="people-outline" size={48} color={SICILY_PALETTE.textoMuted} />
                  <Text style={styles.emptyTitle}>No se encontraron usuarios</Text>
                  <Text style={styles.emptySubtitle}>Intenta con otro término de búsqueda.</Text>
                </View>
              }
              renderItem={({ item }) => {
                const isActive = item.activo !== false;
                const isToggling = togglingUserId === item.id;
                const initial = (item.nombre || 'U').charAt(0).toUpperCase();

                return (
                  <View style={styles.userCard}>
                    <View style={styles.userCardMain}>
                      {item.profile_image ? (
                        <Image source={{ uri: resolveImageUrl(item.profile_image) || item.profile_image }} style={styles.userAvatar} />
                      ) : (
                        <View style={styles.userAvatarFallback}>
                          <Text style={styles.userAvatarFallbackText}>{initial}</Text>
                        </View>
                      )}

                      <View style={styles.userInfo}>
                        <View style={styles.userNameRow}>
                          <Text style={styles.userName} numberOfLines={1}>{item.nombre}</Text>
                          {item.es_admin && (
                            <View style={styles.adminPill}>
                              <Text style={styles.adminPillText}>ADMIN</Text>
                            </View>
                          )}
                        </View>

                        <Text style={styles.userEmail} numberOfLines={1}>{item.correo}</Text>

                        <View style={styles.userMetaRow}>
                          <View style={styles.statusPill(isActive)}>
                            <View style={styles.statusDot(isActive)} />
                            <Text style={styles.statusPillText(isActive)}>
                              {isActive ? 'Activo' : 'Desactivado'}
                            </Text>
                          </View>

                          <View style={styles.reputationMiniPill}>
                            <Ionicons name="star" size={11} color="#FEBD19" />
                            <Text style={styles.reputationMiniText}>
                              {item.reputacion ? Number(item.reputacion).toFixed(1) : '5.0'}
                            </Text>
                          </View>

                          <Text style={styles.userDate}>
                            Reg: {item.fecha_registro ? new Date(item.fecha_registro).toLocaleDateString('es-ES') : 'N/A'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Botón de alternancia activo/desactivado */}
                    <TouchableOpacity
                      style={[
                        styles.toggleUserBtn,
                        isActive ? styles.toggleUserBtnDeactivate : styles.toggleUserBtnActivate,
                        isToggling && styles.btnDisabled
                      ]}
                      onPress={() => handleToggleUserActive(item)}
                      disabled={isToggling}
                      activeOpacity={0.8}
                    >
                      {isToggling ? (
                        <ActivityIndicator size="small" color={isActive ? '#D32F2F' : '#2E7D32'} />
                      ) : (
                        <>
                          <Ionicons
                            name={isActive ? 'ban-outline' : 'checkmark-circle-outline'}
                            size={16}
                            color={isActive ? '#D32F2F' : '#2E7D32'}
                            style={{ marginRight: 6 }}
                          />
                          <Text
                            style={[
                              styles.toggleUserBtnText,
                              isActive ? styles.toggleUserBtnTextDeactivate : styles.toggleUserBtnTextActivate
                            ]}
                          >
                            {isActive ? 'Desactivar Cuenta' : 'Activar Cuenta'}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                );
              }}
            />
          )}
        </View>
      ) : (
        /* Pestaña de Moderación / Reportes (HU-26 & HU-27) */
        <View style={styles.tabContent}>
          {/* Filtros de estado */}
          <View style={styles.filterRow}>
            {['TODOS', 'PENDIENTE', 'RESUELTO', 'DESCARTADO'].map((f) => {
              const isSelected = reportFilter === f;
              return (
                <TouchableOpacity
                  key={f}
                  style={[styles.filterChip, isSelected && styles.filterChipSelected]}
                  onPress={() => setReportFilter(f)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.filterChipText, isSelected && styles.filterChipTextSelected]}>
                    {f}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {loadingReports && !refreshing ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={SICILY_PALETTE.azulProfundo} />
              <Text style={styles.loadingText}>Cargando reportes de moderación...</Text>
            </View>
          ) : (
            <FlatList
              data={filteredReports}
              keyExtractor={(item) => `rep_${item.id}`}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Ionicons name="checkmark-done-circle-outline" size={48} color="#2E7D32" />
                  <Text style={styles.emptyTitle}>Sin reportes en esta sección</Text>
                  <Text style={styles.emptySubtitle}>No hay incidencias que coincidan con el filtro seleccionado.</Text>
                </View>
              }
              renderItem={({ item }) => {
                const isActioning = actioningReportId === item.id;
                const isObjectHidden = Boolean(item.objeto_oculto);

                // Resolver thumbnail si existe
                let objectImg = null;
                if (item.objeto_imagenes) {
                  try {
                    const parsed = typeof item.objeto_imagenes === 'string' ? JSON.parse(item.objeto_imagenes) : item.objeto_imagenes;
                    if (Array.isArray(parsed) && parsed.length > 0) objectImg = parsed[0];
                  } catch (e) {
                    objectImg = item.objeto_imagenes;
                  }
                }

                return (
                  <View style={styles.reportCard}>
                    {/* Header del Reporte */}
                    <View style={styles.reportHeader}>
                      <View style={styles.reportIdRow}>
                        <Text style={styles.reportIdText}>Reporte #{item.id}</Text>
                        <Text style={styles.reportTimeText}>
                          {item.creado_en ? new Date(item.creado_en).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : 'Reciente'}
                        </Text>
                      </View>

                      <View style={styles.reportStateBadge(item.estado)}>
                        <Text style={styles.reportStateBadgeText(item.estado)}>
                          {item.estado}
                        </Text>
                      </View>
                    </View>

                    {/* Reportante */}
                    <View style={styles.reportFieldRow}>
                      <Ionicons name="person-outline" size={14} color={SICILY_PALETTE.textoMedio} />
                      <Text style={styles.reportFieldLabel}>Reportado por:</Text>
                      <Text style={styles.reportFieldValue} numberOfLines={1}>
                        {item.reportante_nombre || 'Usuario'} ({item.reportante_correo || 'N/A'})
                      </Text>
                    </View>

                    {/* Detalle del Objeto Reportado (si aplica) */}
                    {item.objeto_id ? (
                      <View style={styles.reportedItemCard}>
                        {objectImg ? (
                          <Image source={{ uri: resolveImageUrl(objectImg) || objectImg }} style={styles.reportedItemImg} />
                        ) : (
                          <View style={styles.reportedItemImgFallback}>
                            <Ionicons name="cube-outline" size={20} color={SICILY_PALETTE.textoMedio} />
                          </View>
                        )}
                        <View style={styles.reportedItemDetails}>
                          <View style={styles.reportedItemTitleRow}>
                            <Text style={styles.reportedItemTitle} numberOfLines={1}>
                              {item.objeto_nombre || `Objeto #${item.objeto_id}`}
                            </Text>
                            <View style={styles.itemVisibilityPill(isObjectHidden)}>
                              <Text style={styles.itemVisibilityText(isObjectHidden)}>
                                {isObjectHidden ? 'Oculto' : 'Visible'}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.reportedItemDesc} numberOfLines={2}>
                            {item.objeto_descripcion || 'Sin descripción'}
                          </Text>
                          {item.reportado_nombre ? (
                            <Text style={styles.reportedItemAuthor}>
                              Propietario: {item.reportado_nombre}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    ) : item.usuario_reportado_id ? (
                      /* Usuario Reportado directamente */
                      <View style={styles.reportedUserCard}>
                        <Ionicons name="alert-circle-outline" size={20} color="#D32F2F" />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.reportedUserTitle}>
                            Usuario reportado: {item.reportado_nombre}
                          </Text>
                          <Text style={styles.reportedUserSubtitle}>
                            {item.reportado_correo}
                          </Text>
                        </View>
                      </View>
                    ) : null}

                    {/* Motivo del Reporte */}
                    <View style={styles.motiveContainer}>
                      <Text style={styles.motiveLabel}>Motivo:</Text>
                      <Text style={styles.motiveText}>"{item.motivo}"</Text>
                    </View>

                    {/* Acciones de Moderación */}
                    <View style={styles.reportActionsRow}>
                      {item.objeto_id ? (
                        <TouchableOpacity
                          style={[
                            styles.actionBtn,
                            isObjectHidden ? styles.btnRestore : styles.btnHide,
                            isActioning && styles.btnDisabled
                          ]}
                          onPress={() => handleToggleObjectVisibility(item)}
                          disabled={isActioning}
                          activeOpacity={0.8}
                        >
                          <Ionicons
                            name={isObjectHidden ? 'eye-outline' : 'eye-off-outline'}
                            size={15}
                            color={isObjectHidden ? '#2E7D32' : '#D32F2F'}
                            style={{ marginRight: 4 }}
                          />
                          <Text style={[styles.actionBtnText, { color: isObjectHidden ? '#2E7D32' : '#D32F2F' }]}>
                            {isObjectHidden ? 'Restaurar' : 'Retirar'}
                          </Text>
                        </TouchableOpacity>
                      ) : null}

                      {item.estado !== 'RESUELTO' && (
                        <TouchableOpacity
                          style={[styles.actionBtn, styles.btnResolve, isActioning && styles.btnDisabled]}
                          onPress={() => handleUpdateReportState(item.id, 'RESUELTO')}
                          disabled={isActioning}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="checkmark-outline" size={15} color="#1D59BB" style={{ marginRight: 4 }} />
                          <Text style={[styles.actionBtnText, { color: '#1D59BB' }]}>Resolver</Text>
                        </TouchableOpacity>
                      )}

                      {item.estado !== 'DESCARTADO' && (
                        <TouchableOpacity
                          style={[styles.actionBtn, styles.btnDismiss, isActioning && styles.btnDisabled]}
                          onPress={() => handleUpdateReportState(item.id, 'DESCARTADO')}
                          disabled={isActioning}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="close-outline" size={15} color={SICILY_PALETTE.textoMedio} style={{ marginRight: 4 }} />
                          <Text style={[styles.actionBtnText, { color: SICILY_PALETTE.textoMedio }]}>Descartar</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              }}
            />
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8F9FA'
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E8EAED',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14
  },
  headerIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: SICILY_PALETTE.azulProfundo,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: SICILY_PALETTE.azulProfundo,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: SICILY_PALETTE.textoOscuro
  },
  headerSubtitle: {
    fontSize: 12,
    color: SICILY_PALETTE.textoMedio,
    marginTop: 1
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F1F3F4',
    borderRadius: 12,
    padding: 4,
    gap: 6
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 9,
    gap: 6
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: SICILY_PALETTE.textoMedio
  },
  tabTextActive: {
    color: SICILY_PALETTE.azulProfundo,
    fontWeight: '700'
  },
  pendingBadge: {
    backgroundColor: '#D32F2F',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    marginLeft: 2
  },
  pendingBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800'
  },
  tabContent: {
    flex: 1
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8EAED',
    height: 44
  },
  searchIcon: {
    marginRight: 8
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: SICILY_PALETTE.textoOscuro
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EAED'
  },
  filterChipSelected: {
    backgroundColor: SICILY_PALETTE.azulProfundo,
    borderColor: SICILY_PALETTE.azulProfundo
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: SICILY_PALETTE.textoMedio
  },
  filterChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700'
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 12
  },
  userCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E8EAED',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2
  },
  userCardMain: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12
  },
  userAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#E8EAED'
  },
  userAvatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: SICILY_PALETTE.azulProfundo,
    justifyContent: 'center',
    alignItems: 'center'
  },
  userAvatarFallbackText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700'
  },
  userInfo: {
    flex: 1
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
    color: SICILY_PALETTE.textoOscuro,
    flexShrink: 1
  },
  adminPill: {
    backgroundColor: '#FEBD19',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  adminPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#233B32'
  },
  userEmail: {
    fontSize: 12,
    color: SICILY_PALETTE.textoMedio,
    marginTop: 2
  },
  userMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6
  },
  statusPill: (isActive) => ({
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isActive ? '#E8F5E9' : '#FFEBEE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    gap: 4
  }),
  statusDot: (isActive) => ({
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: isActive ? '#2E7D32' : '#D32F2F'
  }),
  statusPillText: (isActive) => ({
    fontSize: 11,
    fontWeight: '700',
    color: isActive ? '#2E7D32' : '#D32F2F'
  }),
  reputationMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FFF9C4',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8
  },
  reputationMiniText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#8A5D00'
  },
  userDate: {
    fontSize: 11,
    color: SICILY_PALETTE.textoMuted
  },
  toggleUserBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1
  },
  toggleUserBtnDeactivate: {
    backgroundColor: '#FFF5F5',
    borderColor: '#FFCDD2'
  },
  toggleUserBtnActivate: {
    backgroundColor: '#F1F8F1',
    borderColor: '#C8E6C9'
  },
  toggleUserBtnText: {
    fontSize: 12,
    fontWeight: '700'
  },
  toggleUserBtnTextDeactivate: {
    color: '#D32F2F'
  },
  toggleUserBtnTextActivate: {
    color: '#2E7D32'
  },
  btnDisabled: {
    opacity: 0.5
  },
  reportCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E8EAED',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0'
  },
  reportIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  reportIdText: {
    fontSize: 13,
    fontWeight: '700',
    color: SICILY_PALETTE.textoOscuro
  },
  reportTimeText: {
    fontSize: 11,
    color: SICILY_PALETTE.textoMuted
  },
  reportStateBadge: (estado) => ({
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor:
      estado === 'PENDIENTE'
        ? '#FFF3E0'
        : estado === 'RESUELTO'
        ? '#E8F5E9'
        : estado === 'REVISADO'
        ? '#E3F2FD'
        : '#F5F5F5'
  }),
  reportStateBadgeText: (estado) => ({
    fontSize: 10,
    fontWeight: '800',
    color:
      estado === 'PENDIENTE'
        ? '#E65100'
        : estado === 'RESUELTO'
        ? '#2E7D32'
        : estado === 'REVISADO'
        ? '#1565C0'
        : '#757575'
  }),
  reportFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8
  },
  reportFieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: SICILY_PALETTE.textoMedio
  },
  reportFieldValue: {
    fontSize: 12,
    color: SICILY_PALETTE.textoOscuro,
    flex: 1
  },
  reportedItemCard: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E8EAED'
  },
  reportedItemImg: {
    width: 50,
    height: 50,
    borderRadius: 8,
    backgroundColor: '#E8EAED'
  },
  reportedItemImgFallback: {
    width: 50,
    height: 50,
    borderRadius: 8,
    backgroundColor: '#E8EAED',
    justifyContent: 'center',
    alignItems: 'center'
  },
  reportedItemDetails: {
    flex: 1,
    justifyContent: 'center'
  },
  reportedItemTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  reportedItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: SICILY_PALETTE.textoOscuro,
    flex: 1
  },
  itemVisibilityPill: (isHidden) => ({
    backgroundColor: isHidden ? '#FFEBEE' : '#E8F5E9',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6
  }),
  itemVisibilityText: (isHidden) => ({
    fontSize: 9,
    fontWeight: '800',
    color: isHidden ? '#D32F2F' : '#2E7D32'
  }),
  reportedItemDesc: {
    fontSize: 11,
    color: SICILY_PALETTE.textoMedio,
    marginTop: 2
  },
  reportedItemAuthor: {
    fontSize: 10,
    color: SICILY_PALETTE.textoMuted,
    marginTop: 2
  },
  reportedUserCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF5F5',
    padding: 10,
    borderRadius: 10,
    marginBottom: 10,
    gap: 10,
    borderWidth: 1,
    borderColor: '#FFCDD2'
  },
  reportedUserTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D32F2F'
  },
  reportedUserSubtitle: {
    fontSize: 11,
    color: SICILY_PALETTE.textoMedio
  },
  motiveContainer: {
    backgroundColor: '#F1F3F4',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12
  },
  motiveLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: SICILY_PALETTE.textoMedio,
    marginBottom: 2
  },
  motiveText: {
    fontSize: 13,
    color: SICILY_PALETTE.textoOscuro,
    fontStyle: 'italic'
  },
  reportActionsRow: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'flex-end'
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700'
  },
  btnHide: {
    backgroundColor: '#FFF5F5',
    borderColor: '#FFCDD2'
  },
  btnRestore: {
    backgroundColor: '#F1F8F1',
    borderColor: '#C8E6C9'
  },
  btnResolve: {
    backgroundColor: '#EBF3FE',
    borderColor: '#D0E3FB'
  },
  btnDismiss: {
    backgroundColor: '#F8F9FA',
    borderColor: '#E8EAED'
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
    color: SICILY_PALETTE.textoMedio
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: SICILY_PALETTE.textoOscuro,
    marginTop: 12
  },
  emptySubtitle: {
    fontSize: 12,
    color: SICILY_PALETTE.textoMedio,
    marginTop: 4,
    textAlign: 'center'
  }
});
