import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Colors, { SICILY_PALETTE } from '../constants/colors';
import ReportService from '../services/reportService';

const PREDEFINED_REASONS = [
  'Contenido inapropiado u ofensivo',
  'Artículo dañado o no disponible',
  'Incumplimiento de acuerdo / Fraude',
  'Spam o publicidad comercial',
  'Suplantación de identidad',
  'Otro motivo'
];

export default function ReportModal({
  visible,
  onClose,
  objetoId = null,
  objetoNombre = '',
  usuarioReportadoId = null,
  usuarioReportadoNombre = '',
  onSuccess
}) {
  const [selectedReason, setSelectedReason] = useState(PREDEFINED_REASONS[0]);
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSendReport = async () => {
    setErrorMsg('');
    const finalReason = comments.trim()
      ? `${selectedReason}: ${comments.trim()}`
      : selectedReason;

    if (!finalReason.trim()) {
      setErrorMsg('Por favor selecciona o describe el motivo del reporte.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await ReportService.crearReporte({
        objeto_id: objetoId,
        usuario_reportado_id: usuarioReportadoId,
        motivo: finalReason
      });

      if (res.success) {
        Alert.alert(
          'Reporte Enviado',
          'Gracias por ayudar a proteger a la comunidad UniShare. Un moderador revisará tu solicitud a la brevedad.',
          [
            {
              text: 'Entendido',
              onPress: () => {
                setComments('');
                setSelectedReason(PREDEFINED_REASONS[0]);
                onClose();
                if (onSuccess) onSuccess();
              }
            }
          ]
        );
      } else {
        setErrorMsg(res.message || 'No fue posible registrar el reporte.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error de conexión al enviar el reporte.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalOverlay}
      >
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.titleRow}>
              <View style={styles.iconCircle}>
                <Ionicons name="flag" size={18} color="#D32F2F" />
              </View>
              <Text style={styles.modalTitle}>Reportar Incumplimiento</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={22} color={SICILY_PALETTE.textoMedio} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            {/* Target Description */}
            <View style={styles.targetCard}>
              <Ionicons name="information-circle-outline" size={18} color={SICILY_PALETTE.azulProfundo} />
              <View style={styles.targetInfo}>
                {objetoNombre ? (
                  <Text style={styles.targetTitle} numberOfLines={1}>
                    Artículo: <Text style={styles.targetHighlight}>{objetoNombre}</Text>
                  </Text>
                ) : null}
                {usuarioReportadoNombre ? (
                  <Text style={styles.targetSubtitle} numberOfLines={1}>
                    Usuario: <Text style={styles.targetHighlight}>{usuarioReportadoNombre}</Text>
                  </Text>
                ) : null}
                <Text style={styles.targetHelpText}>
                  Selecciona la infracción a las normas comunitarias cometida en esta publicación o usuario.
                </Text>
              </View>
            </View>

            {/* Error Message */}
            {errorMsg ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color="#D32F2F" />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            {/* Motivos Predefinidos */}
            <Text style={styles.sectionLabel}>Motivo principal</Text>
            <View style={styles.reasonsContainer}>
              {PREDEFINED_REASONS.map((reason) => {
                const isSelected = selectedReason === reason;
                return (
                  <TouchableOpacity
                    key={reason}
                    style={[styles.reasonChip, isSelected && styles.reasonChipSelected]}
                    onPress={() => setSelectedReason(reason)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                      size={16}
                      color={isSelected ? SICILY_PALETTE.azulProfundo : SICILY_PALETTE.textoMuted}
                    />
                    <Text style={[styles.reasonChipText, isSelected && styles.reasonChipTextSelected]}>
                      {reason}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Detalles adicionales */}
            <Text style={styles.sectionLabel}>Detalles adicionales (opcional)</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Explica detalladamente qué ocurrió o por qué consideras que incumple las normas..."
              placeholderTextColor={SICILY_PALETTE.textoMuted}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              value={comments}
              onChangeText={setComments}
              maxLength={500}
            />
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.actionButtonsRow}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              disabled={submitting}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.submitBtn, submitting && styles.btnDisabled]}
              onPress={handleSendReport}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Ionicons name="paper-plane-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.submitBtnText}>Enviar Reporte</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  modalContainer: {
    width: '100%',
    maxHeight: '85%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 12
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0'
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center'
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: SICILY_PALETTE.textoOscuro
  },
  closeBtn: {
    padding: 4
  },
  scrollView: {
    marginTop: 12
  },
  targetCard: {
    flexDirection: 'row',
    backgroundColor: '#EBF3FE',
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#D0E3FB'
  },
  targetInfo: {
    flex: 1
  },
  targetTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: SICILY_PALETTE.textoOscuro
  },
  targetSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: SICILY_PALETTE.textoMedio,
    marginTop: 2
  },
  targetHighlight: {
    fontWeight: '700',
    color: SICILY_PALETTE.azulProfundo
  },
  targetHelpText: {
    fontSize: 11,
    color: SICILY_PALETTE.textoMedio,
    marginTop: 4
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#FFCDD2'
  },
  errorText: {
    fontSize: 12,
    color: '#D32F2F',
    flex: 1
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: SICILY_PALETTE.textoOscuro,
    marginBottom: 8,
    marginTop: 4
  },
  reasonsContainer: {
    marginBottom: 14,
    gap: 6
  },
  reasonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E8EAED',
    gap: 8
  },
  reasonChipSelected: {
    backgroundColor: '#EBF3FE',
    borderColor: SICILY_PALETTE.azulProfundo
  },
  reasonChipText: {
    fontSize: 13,
    color: SICILY_PALETTE.textoOscuro,
    flex: 1
  },
  reasonChipTextSelected: {
    fontWeight: '700',
    color: SICILY_PALETTE.azulProfundo
  },
  textInput: {
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E8EAED',
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: SICILY_PALETTE.textoOscuro,
    minHeight: 85,
    marginBottom: 16
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0'
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F3F4'
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: SICILY_PALETTE.textoMedio
  },
  submitBtn: {
    flex: 1.5,
    flexDirection: 'row',
    backgroundColor: '#D32F2F',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3
  },
  btnDisabled: {
    opacity: 0.6
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF'
  }
});
