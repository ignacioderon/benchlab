/* Conexión con Supabase (cuentas y sincronización).
   La clave pública está pensada para ir en la app: la seguridad la ponen las reglas de la base de datos.
   NUNCA pongas aquí la clave "service_role" / "secret". */
const CLOUD_CONFIG = {
  url: 'https://zuakrdjrvxwjwbpifyvn.supabase.co',
  publicKey: 'sb_publishable_FfL0kMWnr7tSh4OzCWm_ew_9g4Wjq32',
};
