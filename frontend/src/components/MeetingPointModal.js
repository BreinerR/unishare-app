import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import Colors, { SICILY_PALETTE } from '../constants/colors';

// Puntos de encuentro comunitarios y universitarios seguros predefinidos
export const PRESET_MEETING_POINTS = [
  {
    id: 'biblio',
    nombre: 'Biblioteca Central - Entrada Principal',
    descripcion: 'Punto seguro, iluminado, con personal de vigilancia 24/7',
    lat: 4.638194,
    lng: -74.084045,
    icono: 'book-outline'
  },
  {
    id: 'cafeteria',
    nombre: 'Cafetería Central / Plazoleta',
    descripcion: 'Espacio público concurrido de alto tráfico estudiantil',
    lat: 4.636820,
    lng: -74.083210,
    icono: 'cafe-outline'
  },
  {
    id: 'porteria',
    nombre: 'Portería Peatonal Principal',
    descripcion: 'Control de acceso con cámaras de seguridad activas',
    lat: 4.635500,
    lng: -74.082100,
    icono: 'shield-checkmark-outline'
  },
  {
    id: 'edif_aulas',
    nombre: 'Plazoleta de Aulas / Edificio Central',
    descripcion: 'Punto central de fácil referencia y visibilidad',
    lat: 4.637500,
    lng: -74.085000,
    icono: 'business-outline'
  }
];

export default function MeetingPointModal({
  visible,
  onClose,
  onSelectPoint,
  initialPoint = null,
  readOnly = false
}) {
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [customNombre, setCustomNombre] = useState('');
  const [customLat, setCustomLat] = useState('');
  const [customLng, setCustomLng] = useState('');
  const [gettingLocation, setGettingLocation] = useState(false);
  const [modoCustom, setModoCustom] = useState(false);

  useEffect(() => {
    if (visible) {
      if (initialPoint && initialPoint.punto_encuentro_nombre) {
        const matchingPreset = PRESET_MEETING_POINTS.find(
          (p) => p.nombre === initialPoint.punto_encuentro_nombre
        );
        if (matchingPreset) {
          setSelectedPoint(matchingPreset);
          setModoCustom(false);
        } else {
          setCustomNombre(initialPoint.punto_encuentro_nombre || '');
          setCustomLat(initialPoint.punto_encuentro_lat ? String(initialPoint.punto_encuentro_lat) : '');
          setCustomLng(initialPoint.punto_encuentro_lng ? String(initialPoint.punto_encuentro_lng) : '');
          setSelectedPoint({
            nombre: initialPoint.punto_encuentro_nombre,
            lat: Number(initialPoint.punto_encuentro_lat) || 4.638194,
            lng: Number(initialPoint.punto_encuentro_lng) || -74.084045
          });
          setModoCustom(true);
        }
      } else {
        // Default al primer preset
        setSelectedPoint(PRESET_MEETING_POINTS[0]);
        setModoCustom(false);
      }
    }
  }, [visible, initialPoint]);

  const handleSelectPreset = (point) => {
    if (readOnly) return;
    setSelectedPoint(point);
    setModoCustom(false);
  };

  const handleObtenerUbicacionGPS = async () => {
    if (readOnly) return;
    try {
      setGettingLocation(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permiso denegado',
          'Se requiere permiso de ubicación para sugerir tu posición actual como punto de encuentro.'
        );
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const lat = loc.coords.latitude;
      const lng = loc.coords.longitude;
      const custom = {
        nombre: 'Ubicación actual del usuario (GPS)',
        lat,
        lng
      };
      setCustomNombre(custom.nombre);
      setCustomLat(lat.toFixed(6));
      setCustomLng(lng.toFixed(6));
      setSelectedPoint(custom);
      setModoCustom(true);
    } catch (err) {
      Alert.alert('Error', 'No se pudo obtener la ubicación GPS actual.');
    } finally {
      setGettingLocation(false);
    }
  };

  const handleConfirmar = () => {
    if (modoCustom) {
      if (!customNombre.trim()) {
        Alert.alert('Campo requerido', 'Ingresa el nombre o referencia del punto de encuentro.');
        return;
      }
      onSelectPoint({
        punto_encuentro_nombre: customNombre.trim(),
        punto_encuentro_lat: customLat ? Number(customLat) : 4.638194,
        punto_encuentro_lng: customLng ? Number(customLng) : -74.084045
      });
    } else if (selectedPoint) {
      onSelectPoint({
        punto_encuentro_nombre: selectedPoint.nombre,
        punto_encuentro_lat: selectedPoint.lat,
        punto_encuentro_lng: selectedPoint.lng
      });
    }
    onClose();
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
            <View style={styles.headerTitleRow}>
              <View style={styles.iconCircle}>
                <Ionicons name="location" size={22} color={Colors.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.title}>
                  {readOnly ? 'Punto de Encuentro' : 'Seleccionar Punto de Encuentro'}
                </Text>
                <Text style={styles.subtitle}>
                  {readOnly ? 'Lugar acordado para el intercambio' : 'HU-18: Elige un punto seguro en el campus'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={24} color="#6C757D" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 20 }}>
            {/* Aviso de seguridad */}
            <View style={styles.securityBanner}>
              <Ionicons name="shield-checkmark" size={18} color="#155724" />
              <Text style={styles.securityBannerText}>
                Recomendamos puntos públicos e iluminados con vigilancia para entrega y recepción segura.
              </Text>
            </View>

            {/* Presets de Campus */}
            <Text style={styles.sectionLabel}>Puntos Recomendados en el Campus</Text>
            {PRESET_MEETING_POINTS.map((item) => {
              const isSelected = !modoCustom && selectedPoint?.id === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.presetCard,
                    isSelected && styles.presetCardSelected
                  ]}
                  onPress={() => handleSelectPreset(item)}
                  disabled={readOnly}
                  activeOpacity={0.8}
                >
                  <View style={[styles.presetIconWrap, isSelected && styles.presetIconWrapSelected]}>
                    <Ionicons
                      name={item.icono}
                      size={20}
                      color={isSelected ? '#FFFFFF' : Colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[styles.presetTitle, isSelected && styles.presetTitleSelected]}>
                      {item.nombre}
                    </Text>
                    <Text style={styles.presetDesc}>{item.descripcion}</Text>
                    <Text style={styles.presetCoords}>
                      Coord: {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                    </Text>
                  </View>
                  {!readOnly && (
                    <Ionicons
                      name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                      size={22}
                      color={isSelected ? Colors.primary : '#ADB5BD'}
                    />
                  )}
                </TouchableOpacity>
              );
            })}

            {/* Opción personalizada / GPS */}
            {!readOnly && (
              <>
                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>O punto personalizado</Text>
                  <View style={styles.dividerLine} />
                </View>

                <TouchableOpacity
                  style={[styles.customToggleBtn, modoCustom && styles.customToggleBtnActive]}
                  onPress={() => setModoCustom(!modoCustom)}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={modoCustom ? 'checkmark-circle' : 'create-outline'}
                    size={18}
                    color={modoCustom ? Colors.primary : '#495057'}
                  />
                  <Text style={[styles.customToggleText, modoCustom && styles.customToggleTextActive]}>
                    Ingresar otro lugar o usar mi ubicación GPS
                  </Text>
                </TouchableOpacity>

                {modoCustom && (
                  <View style={styles.customContainer}>
                    <TouchableOpacity
                      style={styles.gpsBtn}
                      onPress={handleObtenerUbicacionGPS}
                      disabled={gettingLocation}
                      activeOpacity={0.8}
                    >
                      {gettingLocation ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="navigate" size={16} color="#FFFFFF" />
                          <Text style={styles.gpsBtnText}>Usar mi ubicación actual</Text>
                        </>
                      )}
                    </TouchableOpacity>

                    <Text style={styles.inputLabel}>Nombre o Referencia del Lugar:</Text>
                    <TextInput
                      style={styles.textInput}
                      placeholder="Ej. Frente a sala de profesores, Bloque B"
                      value={customNombre}
                      onChangeText={setCustomNombre}
                      placeholderTextColor="#999"
                    />

                    <View style={styles.coordsRow}>
                      <View style={{ flex: 1, marginRight: 6 }}>
                        <Text style={styles.inputLabel}>Latitud:</Text>
                        <TextInput
                          style={styles.textInput}
                          placeholder="4.638194"
                          keyboardType="numeric"
                          value={customLat}
                          onChangeText={setCustomLat}
                          placeholderTextColor="#999"
                        />
                      </View>
                      <View style={{ flex: 1, marginLeft: 6 }}>
                        <Text style={styles.inputLabel}>Longitud:</Text>
                        <TextInput
                          style={styles.textInput}
                          placeholder="-74.084045"
                          keyboardType="numeric"
                          value={customLng}
                          onChangeText={setCustomLng}
                          placeholderTextColor="#999"
                        />
                      </View>
                    </View>
                  </View>
                )}
              </>
            )}

            {/* Visualización en caso de solo lectura */}
            {readOnly && selectedPoint && (
              <View style={styles.readOnlyBox}>
                <Ionicons name="pin" size={24} color={Colors.primary} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.readOnlyTitle}>{selectedPoint.nombre || 'Lugar acordado'}</Text>
                  {selectedPoint.lat && (
                    <Text style={styles.readOnlyCoords}>
                      GPS: {Number(selectedPoint.lat).toFixed(4)}, {Number(selectedPoint.lng).toFixed(4)}
                    </Text>
                  )}
                </View>
              </View>
            )}
          </ScrollView>

          {/* Footer actions */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelBtnText}>{readOnly ? 'Cerrar' : 'Cancelar'}</Text>
            </TouchableOpacity>

            {!readOnly && (
              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={handleConfirmar}
                activeOpacity={0.8}
              >
                <Ionicons name="checkmark-sharp" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.confirmBtnText}>Confirmar Lugar</Text>
              </TouchableOpacity>
            )}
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
    maxHeight: '90%',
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
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EBF3FE',
    justifyContent: 'center',
    alignItems: 'center'
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212529'
  },
  subtitle: {
    fontSize: 12,
    color: '#6C757D',
    marginTop: 2
  },
  closeBtn: {
    padding: 4
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 16
  },
  securityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D4EDDA',
    borderColor: '#C3E6CB',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 16
  },
  securityBannerText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 12,
    color: '#155724',
    lineHeight: 16
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#495057',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  presetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderWidth: 1.5,
    borderColor: '#E9ECEF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10
  },
  presetCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#F1F6FE'
  },
  presetIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EBF3FE',
    justifyContent: 'center',
    alignItems: 'center'
  },
  presetIconWrapSelected: {
    backgroundColor: Colors.primary
  },
  presetTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#212529'
  },
  presetTitleSelected: {
    color: Colors.primary
  },
  presetDesc: {
    fontSize: 11,
    color: '#6C757D',
    marginTop: 2
  },
  presetCoords: {
    fontSize: 10,
    color: '#868E96',
    marginTop: 2,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace'
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E9ECEF'
  },
  dividerText: {
    marginHorizontal: 10,
    fontSize: 12,
    color: '#6C757D'
  },
  customToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#CED4DA',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    marginBottom: 10
  },
  customToggleBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: '#F1F6FE'
  },
  customToggleText: {
    marginLeft: 8,
    fontSize: 13,
    fontWeight: '600',
    color: '#495057'
  },
  customToggleTextActive: {
    color: Colors.primary
  },
  customContainer: {
    backgroundColor: '#F8F9FA',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E9ECEF',
    marginBottom: 14
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SICILY_PALETTE.greenForest,
    paddingVertical: 8,
    borderRadius: 6,
    marginBottom: 10
  },
  gpsBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#495057',
    marginBottom: 4
  },
  textInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CED4DA',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#212529',
    marginBottom: 8
  },
  coordsRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  readOnlyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EBF3FE',
    borderWidth: 1,
    borderColor: '#76B9FF',
    borderRadius: 10,
    padding: 14,
    marginTop: 10
  },
  readOnlyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1D59BB'
  },
  readOnlyCoords: {
    fontSize: 11,
    color: '#495057',
    marginTop: 4
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E9ECEF',
    gap: 12
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CED4DA',
    alignItems: 'center',
    justifyContent: 'center'
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#495057'
  },
  confirmBtn: {
    flex: 2,
    flexDirection: 'row',
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF'
  }
});
