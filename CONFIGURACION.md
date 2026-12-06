# EGO Barbería — instalación

## Incluye
- `index.html`, `styles.css`, `app.js`: aplicación web adaptable a celular y computador.
- `assets/logo-ego.webp`: el logo que enviaste.
- `config.js`: datos de conexión.
- `supabase-schema.sql`: tablas, permisos y reglas de comisiones.
- No requiere Node, Vercel, compilación ni paquetes externos.

## 1. Configurar Supabase
1. Crea un proyecto en Supabase.
2. Abre **SQL Editor → New query** y ejecuta todo `supabase-schema.sql`.
3. En **Project Settings → API**, copia `Project URL` y la clave pública `anon`/`publishable`.
4. Edita `config.js`: reemplaza la URL de ejemplo y pega la clave pública.

**Nunca publiques la clave `service_role`.** La aplicación solo utiliza la clave pública anon/publishable y las políticas RLS del SQL.

## 2. Crear los cuatro accesos
En Supabase → **Authentication → Users → Add user**, crea estas cuentas con contraseñas seguras:

| Persona | Usuario en la app | Correo de Supabase |
|---|---|---|
| Frank | `EGO01` | `ego01@ego-barberia.app` |
| Miguel | `01` | `01@ego-barberia.app` |
| Carlos | `02` | `02@ego-barberia.app` |
| Diego | `03` | `03@ego-barberia.app` |

Después ejecuta el bloque final de `supabase-schema.sql` (los cuatro `insert into profiles`) para enlazar las cuentas con sus perfiles. Puedes volver a ejecutar el archivo completo: los perfiles se actualizan sin duplicarse.

## 3. Publicar en GitHub Pages
1. Crea un repositorio llamado `ego-barberia`.
2. Sube el **contenido** de esta carpeta al nivel principal del repositorio (no subas el ZIP dentro del repositorio).
3. Abre **Settings → Pages**.
4. En **Build and deployment**, selecciona **Deploy from a branch**, rama `main`, carpeta `/ (root)` y guarda.
5. Espera a que GitHub Pages publique la dirección del sitio.

No hay compilación ni servidor intermedio: GitHub Pages sirve los archivos estáticos y Supabase gestiona autenticación y datos.

## Tarifas configuradas
- Miguel, Carlos y Diego: corte $30.000 (barbero $15.000 / barbería $15.000); corte + barba $40.000 (barbero $20.000 / barbería $20.000).
- Frank: corte $35.000 y corte + barba $50.000; 100% para Frank.
- La base de datos vuelve a calcular importes y comisiones al guardar cada servicio.

## Funciones
- Registrar cortes y forma de pago del cliente (efectivo o Nequi).
- Registrar entregas de cada barbero a la barbería (efectivo o Nequi).
- Registrar gastos, visibles únicamente para Frank.
- Consultar resúmenes diarios, semanales, mensuales, trimestrales, semestrales y anuales.

## Nota sobre pendientes
El pendiente del informe es una estimación: parte de barbería generada menos entregas registradas en ese periodo. Es una conciliación sencilla, no un sistema de asignación automática de pagos a deudas antiguas. Frank debe verificar los soportes y saldos antes de cerrar caja.
