# UniShare — Plataforma Colaborativa de Préstamo e Intercambio

Aplicación móvil multiplataforma (React Native / Expo) respaldada por una API REST en Node.js (Express) y PostgreSQL para el préstamo, trueque e intercambio seguro de objetos dentro de una comunidad universitaria y vecinal (Historias de Usuario **HU-01 a HU-27**).

---

## 1. Estructura del Repositorio

```text
unishare/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js                               # Pool de conexiones PostgreSQL (pg)
│   │   ├── controllers/                            # Lógica de negocio por módulo
│   │   │   ├── admin.controller.js                 # Gestión administrativa y moderación
│   │   │   ├── auth.controller.js                  # Registro, login y Google Auth
│   │   │   ├── calificacion.controller.js          # Reputación y calificaciones
│   │   │   ├── notificacion.controller.js          # Centro de notificaciones
│   │   │   ├── objeto.controller.js                # Catálogo, populares y mis publicaciones
│   │   │   ├── prestamo.controller.js              # Ciclo de préstamos y devoluciones
│   │   │   ├── reporte.controller.js               # Reportes por incumplimiento
│   │   │   ├── trueque.controller.js               # Trueques y puntos de encuentro
│   │   │   ├── user.controller.js                  # Perfil y estadísticas de usuario
│   │   │   └── zone.controller.js                  # Zonas comunitarias referenciales
│   │   ├── db/
│   │   │   ├── schema.sql                          # Esquema DDL inicial
│   │   │   ├── init.js                             # Inicialización de tablas base
│   │   │   ├── migrate_prestamos_calificaciones.js # Migración de préstamos y calificaciones
│   │   │   ├── migrate_trueques_notificaciones.js  # Migración de trueques y notificaciones
│   │   │   └── migrate_admin_reportes.js           # Migración de admin, moderación y reportes
│   │   ├── middlewares/                            # authMiddleware (JWT / requireAdmin), uploadMiddleware, errorHandler
│   │   ├── routes/                                 # Endpoints Express (/api/auth, /api/objects, /api/admin, etc.)
│   │   ├── utils/                                  # Utilidades JWT y almacenamiento local de imágenes
│   │   ├── app.js                                  # Configuración de Express, CORS, Helmet y rutas
│   │   └── server.js                               # Arranque HTTP y ejecución automática de migraciones
│   ├── .env.example
│   └── package.json
│
└── frontend/
    ├── src/
    │   ├── constants/
    │   │   ├── colors.js                           # Paleta corporativa "Sicily" y colores semánticos
    │   │   └── theme.js                            # Tipografías, espaciados y sombras
    │   ├── components/                             # Modales (MeetingPointModal, NotificationModal, ReportModal, GoogleAuth) y comunes (OfflineBanner)
    │   ├── context/
    │   │   └── AuthContext.js                      # Estado de sesión, JWT y perfil activo
    │   ├── navigation/                             # RootNavigator y MainTabNavigator
    │   ├── screens/
    │   │   ├── admin/                              # AdminScreen (Usuarios y Moderación)
    │   │   ├── auth/                               # LoginScreen y RegisterScreen
    │   │   ├── home/                               # HomeScreen (Feed y Objetos Más Solicitados)
    │   │   ├── items/                              # ItemDetailScreen y EditObjectScreen
    │   │   ├── profile/                            # ProfileScreen (Publicaciones, Préstamos, Trueques, Historial, Métricas)
    │   │   ├── publish/                            # PublishScreen
    │   │   └── search/                             # SearchScreen (Búsqueda, filtros y Mapa Interactivo)
    │   ├── services/                               # Cliente HTTP (api.js), OfflineService y servicios por dominio
    │   └── utils/                                  # Validadores y utilidades de ubicación/geocodificación
    ├── App.js
    ├── app.json
    └── package.json
```

---

## 2. Paleta de Colores "Sicily"

Definida en `frontend/src/constants/colors.js` (`SICILY_PALETTE` y `Colors`) para ofrecer alto contraste, minimalismo y legibilidad:

| Token | Hex | Aplicación |
|---|---|---|
| **Azul Profundo (`azulProfundo`)** | `#1D59BB` | Identidad de marca, encabezados, barra superior y acentos principales |
| **Azul Claro (`azulClaro`)** | `#76B9FF` | Acciones secundarias, bordes destacados y acentos vivos |
| **Amarillo Cálido (`amarilloCalido`)** | `#FEBD19` | Botones de acción principal (CTAs) y elementos destacados |
| **Amarillo Suave (`amarilloSuave`)** | `#FEF3B3` | Superficies cálidas, avisos informativos y tarjetas resaltadas |
| **Blanco Roto (`blancoRoto`)** | `#F8F9FA` | Fondo general de pantallas |
| **Azul Suave (`azulSuave`)** | `#EBF3FE` | Superficies suaves y contenedores informativos |
| **Texto Oscuro (`textoOscuro`)** | `#0D2149` | Títulos y texto principal de alto contraste |
| **Texto Medio (`textoMedio`)** | `#475B7D` | Subtítulos, ubicaciones y etiquetas secundarias |
| **Texto Atenuado (`textoMuted`)** | `#8596B2` | Placeholders y elementos deshabilitados |

**Estados semánticos:** Éxito (`#2E7D32` / `#E8F5E9`), Advertencia (`#ED6C02` / `#FFF3E0`) y Error (`#D32F2F` / `#FFEBEE`).

---

## 3. Módulos Principales (HU-01 a HU-27)

- **Autenticación y Control de Acceso (HU-01 a HU-03):** Registro con validaciones, inicio de sesión con JWT, autenticación rápida con Google y verificación de cuentas activas (`activo !== false`).
- **Catálogo, Publicación y Búsqueda (HU-06 a HU-11, HU-24):** Publicación y edición de artículos con fotografías (`/uploads`), carrusel de **Objetos Más Solicitados**, búsqueda por texto, filtros por categoría/modalidad y visualización en **Mapa Interactivo** (`react-native-maps` y geocodificación de direcciones).
- **Préstamos y Calificaciones (HU-12 a HU-15, HU-05):** Solicitud con rango de fechas, aprobación o rechazo por el propietario, control de vencimientos, registro de devolución y calificación mutua de reputación.
- **Trueques y Puntos de Encuentro (HU-16 a HU-18):** Propuesta de intercambio ofreciendo un artículo propio, selección de punto de encuentro seguro en mapa (`MeetingPointModal` con puntos predefinidos o GPS) y gestión de aceptación/finalización.
- **Centro de Notificaciones (HU-19):** Alertas internas por solicitudes recibidas, cambios de estado en préstamos/trueques y lectura individual o masiva (`NotificationModal`).
- **Modo Offline y Sincronización (HU-20 a HU-21):** Persistencia local en `AsyncStorage`, detección de red con `@react-native-community/netinfo`, banner informativo (`OfflineBanner`) y cola de sincronización al recuperar conectividad.
- **Perfil, Historial y Estadísticas (HU-04, HU-22, HU-23):** Edición de perfil y fotografía, pestaña exclusiva de **Mis Publicaciones** (`/api/objects/user`), historial unificado de transacciones y métricas comunitarias (`/api/users/stats`).
- **Administración, Moderación y Reportes (HU-25 a HU-27):** Modal de reporte de incumplimientos (`ReportModal`) en publicaciones, middleware `requireAdmin` y pantalla `AdminScreen` (visible solo para `es_admin: true`) para activar/desactivar cuentas y ocultar o restaurar publicaciones reportadas.

---

## 4. Ejecución del Proyecto

### Requisitos Previos
- **Node.js** (v18 o superior)
- **PostgreSQL** en ejecución
- **Expo Go** (en dispositivo físico o emulador Android/iOS) para probar el cliente móvil

### Backend (API Express + PostgreSQL)

1. Ingresa al directorio `backend` e instala las dependencias:
   ```bash
   cd backend
   npm install
   ```
2. Crea el archivo `.env` a partir de `.env.example` y configura tus credenciales de PostgreSQL y `JWT_SECRET`.
3. (Opcional en base de datos nueva) Inicializa el esquema base:
   ```bash
   npm run db:init
   ```
4. Inicia el servidor en modo desarrollo (las migraciones automáticas se ejecutan al arrancar):
   ```bash
   npm run dev
   ```

### Frontend (React Native / Expo)

1. Ingresa al directorio `frontend` e instala las dependencias:
   ```bash
   cd frontend
   npm install
   ```
2. Configura la URL de tu backend en `EXPO_PUBLIC_API_URL` (por ejemplo, `http://<TU_IP_LOCAL>:5000/api` en `frontend/.env`).
3. Inicia el servidor de desarrollo de Expo:
   ```bash
   npx expo start
   ```
