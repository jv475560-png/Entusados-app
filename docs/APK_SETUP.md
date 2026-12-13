# ENTUSADOS Staff · APK Android (Capacitor)

La app web se empaqueta con Capacitor para uso del equipo administrativo y
domiciliarios. El cliente sigue usando `https://entusados.com`.

## Identificadores

- Nombre: `ENTUSADOS Staff`
- Package Android: `com.entusados.staff`
- Web directory: `dist`

El package ID no debería cambiar después de publicar en Google Play.

## Comandos

```powershell
npm run cap:sync     # compila la web y copia a Android
npm run cap:open     # abre Android Studio
npm run cap:assets   # regenera iconos/splash desde resources/
```

## Requisitos de máquina

Instala:

1. Android Studio.
2. JDK 21 (Android Studio lo incluye o permite instalarlo).
3. SDK de Android 35+ y un emulador o teléfono con depuración USB.

Sin Java/Android SDK no se puede generar el APK, aunque el proyecto ya esté
preparado.

## Firebase y notificaciones push

1. Crear un proyecto en Firebase.
2. Agregar una app Android con package `com.entusados.staff`.
3. Descargar `google-services.json`.
4. Copiarlo en:

```text
android/app/google-services.json
```

El archivo está ignorado por Git. Sin él, el APK compila pero las
notificaciones push no funcionan.

5. En Firebase → Cloud Messaging, generar la clave del servidor/API para la
   fase de envío. Esa clave NO va en la app; va en una Edge Function de
   Supabase.
6. Aplicar en Supabase el SQL que crea `public.push_tokens`.
7. Iniciar sesión en el APK con una cuenta admin o courier y aceptar
   notificaciones. El token FCM se guarda en `push_tokens`.

La app ya registra tokens y permisos. El envío remoto de notificaciones
(Edge Function + FCM HTTP v1) queda como siguiente paso para activar avisos
reales de pedidos nuevos.

## GPS en segundo plano

El APK usa `@capacitor-community/background-geolocation` para el panel del
domiciliario. Al iniciar sesión como courier y abrir `/domicilios`, Android
pedirá:

- ubicación precisa;
- ubicación en segundo plano (“Permitir todo el tiempo”);
- permiso de notificaciones para el aviso permanente del servicio.

El servicio muestra una notificación mientras comparte ubicación. Es obligatorio
en Android para que el GPS siga funcionando con la pantalla apagada.

## Generar el APK

Con Android Studio:

1. `npm run cap:sync`.
2. `npm run cap:open`.
3. Esperar la sincronización de Gradle.
4. **Build → Generate Signed Bundle / APK**.
5. Crear o seleccionar un keystore.
6. Elegir **APK** para distribución directa o **AAB** para Google Play.
7. Probar primero en un teléfono real.

Para un APK de prueba por consola:

```powershell
cd android
.\gradlew assembleDebug
```

El archivo queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

## Checklist de prueba en teléfono

1. Instalar el APK.
2. Iniciar sesión como admin.
3. Entrar a Cocina y comprobar la navegación por pestañas.
4. Iniciar sesión como courier.
5. Aceptar ubicación y notificaciones.
6. Abrir un domicilio, iniciar navegación y bloquear la pantalla.
7. Verificar que el GPS sigue reportando en segundo plano.
8. Confirmar que la notificación persistente del servicio aparece.

## APK de prueba sin Android Studio

El workflow `.github/workflows/android.yml` compila un APK debug en GitHub
Actions cada vez que se sube un cambio a `main` o se ejecuta manualmente.

1. Abrir GitHub ? Actions ? **Android APK** ? �ltima ejecuci�n.
2. Descargar el artefacto **entusados-staff-debug**.
3. Descomprimir y instalar `app-debug.apk` en el tel�fono.

Para activar push en ese APK, crear el secreto de repositorio
`GOOGLE_SERVICES_JSON` con el contenido de `google-services.json`.
Sin ese secreto el APK abre y funciona, pero no recibe notificaciones push.
