import Storage from './storage';
import api, { API_BASE_URL } from './api';

// Claves de persistencia en AsyncStorage
export const CACHE_KEYS = {
  OBJECTS: '@unishare_cache_objects',
  PRESTAMOS: '@unishare_cache_prestamos',
  TRUEQUES: '@unishare_cache_trueques',
  STATS: '@unishare_cache_stats',
  POPULAR: '@unishare_cache_popular',
  PENDING_SYNC: '@unishare_pending_sync'
};

// Intento seguro de cargar NetInfo si está disponible
let NetInfo = null;
try {
  NetInfo = require('@react-native-community/netinfo');
  if (NetInfo.default) NetInfo = NetInfo.default;
} catch (e) {
  NetInfo = null;
}

/**
 * Servicio de Persistencia Offline y Motor de Sincronización (HU-20 & HU-21)
 */
export const OfflineService = {
  /**
   * Verifica la conectividad a Internet.
   * Utiliza NetInfo si está disponible; de lo contrario comprueba con ping al endpoint /health.
   */
  async isConnected() {
    if (NetInfo && typeof NetInfo.fetch === 'function') {
      try {
        const state = await NetInfo.fetch();
        if (state && typeof state.isConnected === 'boolean') {
          return state.isConnected && (state.isInternetReachable ?? true);
        }
      } catch (e) {
        // Fallback a ping
      }
    }

    // Comprobación en entorno web si existe navigator
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' && !navigator.onLine) {
      return false;
    }

    // Fallback: ping a /api/health con timeout de 3.5 segundos
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${API_BASE_URL}/health`, {
        method: 'GET',
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      return res.ok;
    } catch (err) {
      return false;
    }
  },

  /**
   * Suscribirse a cambios de conectividad
   * @param {Function} callback - recibe boolean (isConnected)
   * @returns {Function} unsubscribe
   */
  subscribeConnectivity(callback) {
    if (NetInfo && typeof NetInfo.addEventListener === 'function') {
      return NetInfo.addEventListener((state) => {
        const reachable = state.isConnected && (state.isInternetReachable ?? true);
        callback(reachable);
      });
    }

    // Intervalo de sondeo si NetInfo nativo no está cargado
    let lastState = true;
    const intervalId = setInterval(async () => {
      const current = await OfflineService.isConnected();
      if (current !== lastState) {
        lastState = current;
        callback(current);
      }
    }, 10000);

    return () => clearInterval(intervalId);
  },

  // ==========================================
  // GESTIÓN DE CACHÉ LOCAL (HU-20)
  // ==========================================

  async saveCache(key, data) {
    try {
      const json = JSON.stringify({
        timestamp: Date.now(),
        data
      });
      await Storage.setItem(key, json);
      return true;
    } catch (err) {
      console.warn(`Error guardando caché para ${key}:`, err);
      return false;
    }
  },

  async getCache(key) {
    try {
      const raw = await Storage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed.data || null;
    } catch (err) {
      console.warn(`Error leyendo caché para ${key}:`, err);
      return null;
    }
  },

  async saveCachedObjects(objects) {
    return await this.saveCache(CACHE_KEYS.OBJECTS, objects);
  },

  async getCachedObjects() {
    return (await this.getCache(CACHE_KEYS.OBJECTS)) || [];
  },

  async saveCachedLoans(loans) {
    return await this.saveCache(CACHE_KEYS.PRESTAMOS, loans);
  },

  async getCachedLoans() {
    return (await this.getCache(CACHE_KEYS.PRESTAMOS)) || [];
  },

  async saveCachedTrades(trades) {
    return await this.saveCache(CACHE_KEYS.TRUEQUES, trades);
  },

  async getCachedTrades() {
    return (await this.getCache(CACHE_KEYS.TRUEQUES)) || [];
  },

  async saveCachedStats(stats) {
    return await this.saveCache(CACHE_KEYS.STATS, stats);
  },

  async getCachedStats() {
    return await this.getCache(CACHE_KEYS.STATS);
  },

  async saveCachedPopular(popular) {
    return await this.saveCache(CACHE_KEYS.POPULAR, popular);
  },

  async getCachedPopular() {
    return (await this.getCache(CACHE_KEYS.POPULAR)) || [];
  },

  // ==========================================
  // MOTOR DE SINCRONIZACIÓN (HU-21)
  // ==========================================

  /**
   * Encolar una petición o acción offline para sincronizar al volver en línea
   * @param {Object} action - { type, endpoint, method, data }
   */
  async queueAction({ type, endpoint, method = 'POST', data }) {
    try {
      const pendingRaw = await Storage.getItem(CACHE_KEYS.PENDING_SYNC);
      const pending = pendingRaw ? JSON.parse(pendingRaw) : [];

      const newAction = {
        id: `sync_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        type,
        endpoint,
        method: method.toUpperCase(),
        data,
        createdAt: new Date().toISOString()
      };

      pending.push(newAction);
      await Storage.setItem(CACHE_KEYS.PENDING_SYNC, JSON.stringify(pending));
      return newAction;
    } catch (err) {
      console.warn('Error encolando acción offline:', err);
      return null;
    }
  },

  /**
   * Obtener todas las acciones pendientes de sincronización
   */
  async getPendingActions() {
    try {
      const pendingRaw = await Storage.getItem(CACHE_KEYS.PENDING_SYNC);
      return pendingRaw ? JSON.parse(pendingRaw) : [];
    } catch (err) {
      return [];
    }
  },

  /**
   * Eliminar una acción procesada de la cola
   */
  async removePendingAction(id) {
    try {
      const pending = await this.getPendingActions();
      const filtered = pending.filter((a) => a.id !== id);
      await Storage.setItem(CACHE_KEYS.PENDING_SYNC, JSON.stringify(filtered));
      return true;
    } catch (err) {
      return false;
    }
  },

  /**
   * Procesa la cola de sincronización enviando las peticiones a PostgreSQL
   * Previene duplicados descartando acciones ya ejecutadas
   */
  async syncPendingActions() {
    const isOnline = await this.isConnected();
    if (!isOnline) {
      return { syncedCount: 0, failedCount: 0, remaining: (await this.getPendingActions()).length };
    }

    const actions = await this.getPendingActions();
    if (actions.length === 0) {
      return { syncedCount: 0, failedCount: 0, remaining: 0 };
    }

    let syncedCount = 0;
    let failedCount = 0;

    for (const action of actions) {
      try {
        const method = (action.method || 'POST').toLowerCase();
        if (typeof api[method] === 'function') {
          await api[method](action.endpoint, action.data);
          await this.removePendingAction(action.id);
          syncedCount++;
        } else {
          // Método no soportado, descartar
          await this.removePendingAction(action.id);
        }
      } catch (err) {
        console.warn(`Error sincronizando acción ${action.id} (${action.type}):`, err.message);
        // Si fue conflicto (ej. duplicado ya registrado en PostgreSQL), retirar de la cola
        if (err.status === 409 || err.message?.includes('duplicad') || err.message?.includes('Ya tienes una propuesta')) {
          await this.removePendingAction(action.id);
        } else {
          failedCount++;
        }
      }
    }

    return {
      syncedCount,
      failedCount,
      remaining: (await this.getPendingActions()).length
    };
  }
};

export default OfflineService;
