import api from './api';

/**
 * Servicio para gestión administrativa de usuarios y moderación (HU-25, HU-26)
 */
export const AdminService = {
  /**
   * Obtiene el listado completo de usuarios registrados en el sistema
   * GET /api/admin/users
   */
  getUsers: async () => {
    return await api.get('/admin/users');
  },

  /**
   * Alterna el estado activo/desactivado de un usuario
   * PATCH /api/admin/users/:id/toggle-active
   */
  toggleUserActive: async (userId, activo) => {
    return await api.patch(`/admin/users/${userId}/toggle-active`, typeof activo === 'boolean' ? { activo } : undefined);
  },

  /**
   * Alterna la visibilidad de una publicación en el catálogo (oculto = true/false)
   * PATCH /api/admin/objects/:id/toggle-visibility
   */
  toggleObjectVisibility: async (objectId, oculto) => {
    return await api.patch(`/admin/objects/${objectId}/toggle-visibility`, typeof oculto === 'boolean' ? { oculto } : undefined);
  }
};

export default AdminService;
