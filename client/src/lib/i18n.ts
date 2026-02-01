import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

const resources = {
  en: {
    translation: {
      nav: {
        dailyScripture: "Daily Scripture",
        meditations: "Meditations",
        profile: "Profile",
        signOut: "Sign Out"
      },
      home: {
        title: "Today's Scripture",
        listen: "Listen",
        readAlong: "Read Along",
        noReadings: "No readings scheduled for today",
        checkBack: "Check back tomorrow for fresh content."
      },
      meditations: {
        title: "My Meditations",
        subtitle: "Personalized prayers and reflections generated for you.",
        newMeditation: "New Meditation",
        createTitle: "Create New Meditation",
        createDescription: "What is on your heart today? Enter a topic, prayer request, or scripture, and we will generate a guided meditation for you.",
        placeholder: "e.g., Anxiety about work, Psalm 23, Finding peace...",
        generate: "Generate Meditation",
        generating: "Generating...",
        noMeditations: "No meditations yet",
        noMeditationsDesc: "Create your first personalized meditation to start building your library of peace.",
        play: "Play Meditation",
        stopLog: "Stop & Log Time",
        logged: "Logged {{minutes}}m {{seconds}}s of meditation time"
      },
      profile: {
        title: "Profile",
        freePlan: "Free Plan",
        upgrade: "Upgrade to unlock all features",
        addPhone: "Add Phone Number",
        phoneNumber: "Phone Number",
        phoneUpdated: "Phone number updated successfully!",
        phoneUpdateFailed: "Failed to update phone number",
        noEmail: "No email",
        timeWithGod: "Time with God",
        timeWithGodDesc: "Your daily scripture listening journey",
        weeklyScriptureGoal: "Weekly Scripture Goal",
        totalTime: "Total Time",
        today: "Today",
        meditationTools: "Meditation Tools",
        meditationToolsDesc: "Tools to amplify your spiritual growth",
        weeklyMeditationGoal: "Weekly Meditation Goal",
        about: "About The Upper Room",
        tagline: "Jack of All, Master of One",
        description: "Daily scriptures and AI-powered meditations for your spiritual journey.",
        adminPanel: "Admin Panel"
      },
      settings: {
        title: "Settings",
        language: "Language",
        languageEnglish: "English",
        languageSpanish: "Español",
        languageItalian: "Italiano",
        notifications: "Notifications",
        enableNotifications: "Enable Push Notifications",
        scriptureReminder: "Scripture Reminder",
        scriptureReminderDesc: "Daily reminder to listen to scripture",
        meditationReminder: "Meditation Reminder",
        meditationReminderDesc: "Evening reminder for meditation",
        reminderTime: "Reminder Time",
        save: "Save Settings",
        saving: "Saving...",
        savedSuccess: "Settings saved successfully",
        permissionDenied: "Notification permission denied",
        permissionDeniedDesc: "Please enable notifications in your browser settings."
      },
      notifications: {
        scriptureTitle: "Time for Scripture",
        scriptureBody: "Start your day with God's word. Tap to listen.",
        meditationTitle: "Meditation Reminder",
        meditationBody: "Take a moment to center yourself. Your meditation awaits."
      },
      voiceCloning: {
        title: "Voice Cloning",
        subtitle: "Generate meditations in your own voice",
        uploadVoice: "Upload Voice Sample",
        uploadDesc: "Upload a 30-60 second audio clip of your voice speaking naturally.",
        processing: "Processing your voice...",
        processingTime: "This usually takes 1-2 minutes.",
        ready: "Voice ready! Generate meditations in your voice.",
        price: "$33 one-time purchase",
        unlock: "Unlock Voice Cloning",
        generateInVoice: "Generate in My Voice",
        personalizedMeditations: "Personalized Meditations",
        personalizedDesc: "Experience the power of hearing affirmations and meditations in your own voice.",
        featureVoiceClone: "Voice cloning with ElevenLabs AI",
        featureVoiceCloneDesc: "Upload a 30-60 second sample and we'll clone your voice",
        featureScripts: "Pre-written meditation scripts",
        featureScriptsDesc: "Professionally crafted affirmations and meditations",
        featureLoop: "Infinite loop playback",
        featureLoopDesc: "Play your meditations on repeat, even in the background",
        oneTime: "One-time purchase",
        stripeRequired: "Stripe integration required",
        stripeRequiredDesc: "Add your Stripe API keys to enable payments.",
        recordVoice: "Record Voice",
        stopRecording: "Stop Recording",
        uploadFile: "Upload File",
        voiceSamplePreview: "Voice Sample Preview",
        uploading: "Uploading...",
        submitVoiceSample: "Submit Voice Sample",
        yourVoiceProfile: "Your Voice Profile",
        availableMeditations: "Available Meditations",
        generating: "Generating...",
        noScriptsYet: "No meditation scripts available yet. Check back soon!",
        micDenied: "Microphone access denied",
        voiceUploaded: "Voice sample uploaded. Processing...",
        meditationGenerated: "Meditation generated!",
        purchaseComplete: "Voice cloning feature unlocked! You can now create personalized meditations.",
        purchaseCanceled: "Purchase was canceled. You can try again when ready."
      },
      common: {
        loading: "Loading...",
        save: "Save",
        cancel: "Cancel",
        error: "An error occurred",
        success: "Success!",
        ready: "Ready",
        appName: "The Upper Room",
        appTagline: "Jack of All, Master of One"
      }
    }
  },
  es: {
    translation: {
      nav: {
        dailyScripture: "Escritura Diaria",
        meditations: "Meditaciones",
        profile: "Perfil",
        signOut: "Cerrar Sesión"
      },
      home: {
        title: "Escritura de Hoy",
        listen: "Escuchar",
        readAlong: "Leer",
        noReadings: "No hay lecturas programadas para hoy",
        checkBack: "Vuelve mañana para contenido nuevo."
      },
      meditations: {
        title: "Mis Meditaciones",
        subtitle: "Oraciones y reflexiones personalizadas generadas para ti.",
        newMeditation: "Nueva Meditación",
        createTitle: "Crear Nueva Meditación",
        createDescription: "¿Qué hay en tu corazón hoy? Ingresa un tema, petición de oración o escritura, y generaremos una meditación guiada para ti.",
        placeholder: "ej., Ansiedad por el trabajo, Salmo 23, Encontrar paz...",
        generate: "Generar Meditación",
        generating: "Generando...",
        noMeditations: "Aún no hay meditaciones",
        noMeditationsDesc: "Crea tu primera meditación personalizada para comenzar a construir tu biblioteca de paz.",
        play: "Reproducir Meditación",
        stopLog: "Detener y Registrar Tiempo",
        logged: "Registrado {{minutes}}m {{seconds}}s de tiempo de meditación"
      },
      profile: {
        title: "Perfil",
        freePlan: "Plan Gratuito",
        upgrade: "Actualiza para desbloquear todas las funciones",
        addPhone: "Agregar Número de Teléfono",
        phoneNumber: "Número de Teléfono",
        phoneUpdated: "¡Número de teléfono actualizado exitosamente!",
        phoneUpdateFailed: "Error al actualizar el número de teléfono",
        noEmail: "Sin correo electrónico",
        timeWithGod: "Tiempo con Dios",
        timeWithGodDesc: "Tu jornada diaria de escucha de las escrituras",
        weeklyScriptureGoal: "Meta Semanal de Escritura",
        totalTime: "Tiempo Total",
        today: "Hoy",
        meditationTools: "Herramientas de Meditación",
        meditationToolsDesc: "Herramientas para amplificar tu crecimiento espiritual",
        weeklyMeditationGoal: "Meta Semanal de Meditación",
        about: "Sobre The Upper Room",
        tagline: "Jack of All, Master of One",
        description: "Escrituras diarias y meditaciones con IA para tu viaje espiritual.",
        adminPanel: "Panel de Administración"
      },
      settings: {
        title: "Configuración",
        language: "Idioma",
        languageEnglish: "English",
        languageSpanish: "Español",
        languageItalian: "Italiano",
        notifications: "Notificaciones",
        enableNotifications: "Activar Notificaciones Push",
        scriptureReminder: "Recordatorio de Escritura",
        scriptureReminderDesc: "Recordatorio diario para escuchar las escrituras",
        meditationReminder: "Recordatorio de Meditación",
        meditationReminderDesc: "Recordatorio vespertino para meditación",
        reminderTime: "Hora del Recordatorio",
        save: "Guardar Configuración",
        saving: "Guardando...",
        savedSuccess: "Configuración guardada exitosamente",
        permissionDenied: "Permiso de notificación denegado",
        permissionDeniedDesc: "Por favor habilite las notificaciones en la configuración de su navegador."
      },
      notifications: {
        scriptureTitle: "Tiempo para las Escrituras",
        scriptureBody: "Comienza tu día con la palabra de Dios. Toca para escuchar.",
        meditationTitle: "Recordatorio de Meditación",
        meditationBody: "Tómate un momento para centrarte. Tu meditación te espera."
      },
      voiceCloning: {
        title: "Clonación de Voz",
        subtitle: "Genera meditaciones con tu propia voz",
        uploadVoice: "Subir Muestra de Voz",
        uploadDesc: "Sube un clip de audio de 30-60 segundos de tu voz hablando naturalmente.",
        processing: "Procesando tu voz...",
        processingTime: "Esto generalmente toma 1-2 minutos.",
        ready: "¡Voz lista! Genera meditaciones con tu voz.",
        price: "$33 compra única",
        unlock: "Desbloquear Clonación de Voz",
        generateInVoice: "Generar con Mi Voz",
        personalizedMeditations: "Meditaciones Personalizadas",
        personalizedDesc: "Experimenta el poder de escuchar afirmaciones y meditaciones con tu propia voz.",
        featureVoiceClone: "Clonación de voz con ElevenLabs AI",
        featureVoiceCloneDesc: "Sube una muestra de 30-60 segundos y clonaremos tu voz",
        featureScripts: "Scripts de meditación preescritos",
        featureScriptsDesc: "Afirmaciones y meditaciones elaboradas profesionalmente",
        featureLoop: "Reproducción en bucle infinito",
        featureLoopDesc: "Reproduce tus meditaciones en repetición, incluso en segundo plano",
        oneTime: "Compra única",
        stripeRequired: "Se requiere integración con Stripe",
        stripeRequiredDesc: "Agrega tus claves API de Stripe para habilitar pagos.",
        recordVoice: "Grabar Voz",
        stopRecording: "Detener Grabación",
        uploadFile: "Subir Archivo",
        voiceSamplePreview: "Vista Previa de Muestra de Voz",
        uploading: "Subiendo...",
        submitVoiceSample: "Enviar Muestra de Voz",
        yourVoiceProfile: "Tu Perfil de Voz",
        availableMeditations: "Meditaciones Disponibles",
        generating: "Generando...",
        noScriptsYet: "No hay scripts de meditación disponibles aún. ¡Vuelve pronto!",
        micDenied: "Acceso al micrófono denegado",
        voiceUploaded: "Muestra de voz subida. Procesando...",
        meditationGenerated: "¡Meditación generada!",
        purchaseComplete: "¡Función de clonación de voz desbloqueada! Ahora puedes crear meditaciones personalizadas.",
        purchaseCanceled: "La compra fue cancelada. Puedes intentarlo de nuevo cuando estés listo."
      },
      common: {
        loading: "Cargando...",
        save: "Guardar",
        cancel: "Cancelar",
        error: "Ocurrió un error",
        success: "¡Éxito!",
        ready: "Listo",
        appName: "The Upper Room",
        appTagline: "Jack of All, Master of One"
      }
    }
  },
  it: {
    translation: {
      nav: {
        dailyScripture: "Scrittura Quotidiana",
        meditations: "Meditazioni",
        profile: "Profilo",
        signOut: "Esci"
      },
      home: {
        title: "Scrittura di Oggi",
        listen: "Ascolta",
        readAlong: "Leggi",
        noReadings: "Nessuna lettura programmata per oggi",
        checkBack: "Torna domani per nuovi contenuti."
      },
      meditations: {
        title: "Le Mie Meditazioni",
        subtitle: "Preghiere e riflessioni personalizzate generate per te.",
        newMeditation: "Nuova Meditazione",
        createTitle: "Crea Nuova Meditazione",
        createDescription: "Cosa c'è nel tuo cuore oggi? Inserisci un argomento, richiesta di preghiera o scrittura, e genereremo una meditazione guidata per te.",
        placeholder: "es., Ansia per il lavoro, Salmo 23, Trovare pace...",
        generate: "Genera Meditazione",
        generating: "Generando...",
        noMeditations: "Nessuna meditazione ancora",
        noMeditationsDesc: "Crea la tua prima meditazione personalizzata per iniziare a costruire la tua biblioteca di pace.",
        play: "Riproduci Meditazione",
        stopLog: "Ferma e Registra Tempo",
        logged: "Registrato {{minutes}}m {{seconds}}s di tempo di meditazione"
      },
      profile: {
        title: "Profilo",
        freePlan: "Piano Gratuito",
        upgrade: "Aggiorna per sbloccare tutte le funzionalità",
        addPhone: "Aggiungi Numero di Telefono",
        phoneNumber: "Numero di Telefono",
        phoneUpdated: "Numero di telefono aggiornato con successo!",
        phoneUpdateFailed: "Aggiornamento numero di telefono fallito",
        noEmail: "Nessuna email",
        timeWithGod: "Tempo con Dio",
        timeWithGodDesc: "Il tuo percorso quotidiano di ascolto delle scritture",
        weeklyScriptureGoal: "Obiettivo Settimanale Scrittura",
        totalTime: "Tempo Totale",
        today: "Oggi",
        meditationTools: "Strumenti di Meditazione",
        meditationToolsDesc: "Strumenti per amplificare la tua crescita spirituale",
        weeklyMeditationGoal: "Obiettivo Settimanale Meditazione",
        about: "Info su The Upper Room",
        tagline: "Jack of All, Master of One",
        description: "Scritture quotidiane e meditazioni con IA per il tuo viaggio spirituale.",
        adminPanel: "Pannello Admin"
      },
      settings: {
        title: "Impostazioni",
        language: "Lingua",
        languageEnglish: "English",
        languageSpanish: "Español",
        languageItalian: "Italiano",
        notifications: "Notifiche",
        enableNotifications: "Attiva Notifiche Push",
        scriptureReminder: "Promemoria Scrittura",
        scriptureReminderDesc: "Promemoria giornaliero per ascoltare le scritture",
        meditationReminder: "Promemoria Meditazione",
        meditationReminderDesc: "Promemoria serale per meditazione",
        reminderTime: "Ora del Promemoria",
        save: "Salva Impostazioni",
        saving: "Salvataggio...",
        savedSuccess: "Impostazioni salvate con successo",
        permissionDenied: "Permesso notifiche negato",
        permissionDeniedDesc: "Per favore abilita le notifiche nelle impostazioni del browser."
      },
      notifications: {
        scriptureTitle: "Tempo per le Scritture",
        scriptureBody: "Inizia la tua giornata con la parola di Dio. Tocca per ascoltare.",
        meditationTitle: "Promemoria Meditazione",
        meditationBody: "Prenditi un momento per centrarti. La tua meditazione ti aspetta."
      },
      voiceCloning: {
        title: "Clonazione Vocale",
        subtitle: "Genera meditazioni con la tua voce",
        uploadVoice: "Carica Campione Vocale",
        uploadDesc: "Carica un clip audio di 30-60 secondi della tua voce mentre parli naturalmente.",
        processing: "Elaborazione della tua voce...",
        processingTime: "Di solito ci vogliono 1-2 minuti.",
        ready: "Voce pronta! Genera meditazioni con la tua voce.",
        price: "$33 acquisto unico",
        unlock: "Sblocca Clonazione Vocale",
        generateInVoice: "Genera con la Mia Voce",
        personalizedMeditations: "Meditazioni Personalizzate",
        personalizedDesc: "Sperimenta il potere di ascoltare affermazioni e meditazioni con la tua voce.",
        featureVoiceClone: "Clonazione vocale con ElevenLabs AI",
        featureVoiceCloneDesc: "Carica un campione di 30-60 secondi e cloneremo la tua voce",
        featureScripts: "Script di meditazione pre-scritti",
        featureScriptsDesc: "Affermazioni e meditazioni create professionalmente",
        featureLoop: "Riproduzione in loop infinito",
        featureLoopDesc: "Riproduci le tue meditazioni in ripetizione, anche in background",
        oneTime: "Acquisto unico",
        stripeRequired: "Integrazione Stripe richiesta",
        stripeRequiredDesc: "Aggiungi le tue chiavi API Stripe per abilitare i pagamenti.",
        recordVoice: "Registra Voce",
        stopRecording: "Ferma Registrazione",
        uploadFile: "Carica File",
        voiceSamplePreview: "Anteprima Campione Vocale",
        uploading: "Caricamento...",
        submitVoiceSample: "Invia Campione Vocale",
        yourVoiceProfile: "Il Tuo Profilo Vocale",
        availableMeditations: "Meditazioni Disponibili",
        generating: "Generazione...",
        noScriptsYet: "Nessuno script di meditazione disponibile ancora. Torna presto!",
        micDenied: "Accesso al microfono negato",
        voiceUploaded: "Campione vocale caricato. Elaborazione...",
        meditationGenerated: "Meditazione generata!",
        purchaseComplete: "Funzione di clonazione vocale sbloccata! Ora puoi creare meditazioni personalizzate.",
        purchaseCanceled: "L'acquisto è stato annullato. Puoi riprovare quando sei pronto."
      },
      common: {
        loading: "Caricamento...",
        save: "Salva",
        cancel: "Annulla",
        error: "Si è verificato un errore",
        success: "Successo!",
        ready: "Pronto",
        appName: "The Upper Room",
        appTagline: "Jack of All, Master of One"
      }
    }
  }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage']
    }
  });

export default i18n;
