import api from './api';

/**
 * Servicio para gestión de usuario, perfil y métricas (HU-04, HU-23)
 */
export const UserService = {
  /**
   * HU-04: Consultar perfil del usuario
   */
  async getProfile() {
    return await api.get('/users/profile');
  },

  /**
   * HU-04: Actualizar nombre, ubicación general o foto
   */
  async updateProfile(data) {
    return await api.put('/users/profile', data);
  },

  /**
   * HU-23: Consultar métricas personales y estadísticas comunitarias
   */
  async getUserStats() {
    return await api.get('/users/stats');
  }
};

export default UserService;
