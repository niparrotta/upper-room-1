export interface MeditationItem {
  id: number;
  title: string;
  description: string;
  scriptEn: string;
  scriptEs: string;
  scriptIt: string;
  category: 'daily' | 'focus' | 'peace' | 'gratitude';
  displayOrder: number;
}

export interface MeditationAudio {
  meditationId: number;
  language: 'en' | 'es' | 'it';
  gender: 'male' | 'female';
  audioUrl: string;
}

export const MEDITATIONS: MeditationItem[] = [
  {
    id: 1,
    title: "Renewal of the Mind",
    description: "Transform your thinking through God's Word",
    scriptEn: "Be transformed by the renewing of your mind. Let the peace of God rule in your heart as you surrender your thoughts to Him. Breathe deeply and allow His presence to fill every part of your being.",
    scriptEs: "Sed transformados mediante la renovación de vuestra mente. Dejad que la paz de Dios gobierne en vuestro corazón mientras entregáis vuestros pensamientos a Él. Respirad profundamente y permitid que Su presencia llene cada parte de vuestro ser.",
    scriptIt: "Siate trasformati mediante il rinnovamento della vostra mente. Lasciate che la pace di Dio regni nel vostro cuore mentre arrendete i vostri pensieri a Lui. Respirate profondamente e permettete alla Sua presenza di riempire ogni parte del vostro essere.",
    category: 'daily',
    displayOrder: 1
  },
  {
    id: 2,
    title: "Peace in the Storm",
    description: "Finding calm in life's turbulent moments",
    scriptEn: "Be still and know that I am God. In the midst of life's storms, find your anchor in My presence. Let go of anxiety and rest in the assurance that I am with you always.",
    scriptEs: "Estad quietos y conoced que Yo soy Dios. En medio de las tormentas de la vida, encontrad vuestro ancla en Mi presencia. Soltad la ansiedad y descansad en la seguridad de que estoy con vosotros siempre.",
    scriptIt: "State fermi e sappiate che Io sono Dio. Nel mezzo delle tempeste della vita, trovate la vostra ancora nella Mia presenza. Lasciate andare l'ansia e riposate nella certezza che sono sempre con voi.",
    category: 'peace',
    displayOrder: 2
  },
  {
    id: 3,
    title: "Gratitude Awakening",
    description: "Opening your heart to thankfulness",
    scriptEn: "Give thanks in all circumstances, for this is God's will for you. Let gratitude overflow from your heart as you count the blessings that surround you. Every breath is a gift from above.",
    scriptEs: "Dad gracias en toda circunstancia, porque esta es la voluntad de Dios para vosotros. Dejad que la gratitud desborde de vuestro corazón mientras contáis las bendiciones que os rodean. Cada respiración es un regalo de lo alto.",
    scriptIt: "Rendete grazie in ogni circostanza, perché questa è la volontà di Dio per voi. Lasciate che la gratitudine trabocchi dal vostro cuore mentre contate le benedizioni che vi circondano. Ogni respiro è un dono dall'alto.",
    category: 'gratitude',
    displayOrder: 3
  },
  {
    id: 4,
    title: "Divine Focus",
    description: "Centering your attention on what matters",
    scriptEn: "Set your minds on things above, not on earthly things. In this moment, release the distractions of the world and fix your eyes on the eternal. Let your focus be singular and pure.",
    scriptEs: "Poned la mira en las cosas de arriba, no en las de la tierra. En este momento, soltad las distracciones del mundo y fijad vuestros ojos en lo eterno. Que vuestro enfoque sea singular y puro.",
    scriptIt: "Fissate i vostri pensieri sulle cose di lassù, non su quelle della terra. In questo momento, rilasciate le distrazioni del mondo e fissate i vostri occhi sull'eterno. Che il vostro focus sia singolare e puro.",
    category: 'focus',
    displayOrder: 4
  },
  {
    id: 5,
    title: "Strength for Today",
    description: "Drawing power from the Lord's presence",
    scriptEn: "The Lord is my strength and my shield. In Him my heart trusts. As you breathe in His presence, feel His strength flowing through you, empowering you for everything this day holds.",
    scriptEs: "El Señor es mi fuerza y mi escudo. En Él confía mi corazón. Mientras respiráis Su presencia, sentid Su fuerza fluyendo a través de vosotros, capacitándoos para todo lo que este día trae.",
    scriptIt: "Il Signore è la mia forza e il mio scudo. In Lui confida il mio cuore. Mentre respirate la Sua presenza, sentite la Sua forza scorrere attraverso di voi, potenziandovi per tutto ciò che questo giorno porta.",
    category: 'daily',
    displayOrder: 5
  },
  {
    id: 6,
    title: "Healing Presence",
    description: "Receiving restoration for body and soul",
    scriptEn: "He heals the brokenhearted and binds up their wounds. Open your heart to receive His healing touch. Let His love reach the deepest places within you, bringing wholeness and restoration.",
    scriptEs: "Él sana a los quebrantados de corazón y venda sus heridas. Abrid vuestro corazón para recibir Su toque sanador. Dejad que Su amor alcance los lugares más profundos dentro de vosotros, trayendo plenitud y restauración.",
    scriptIt: "Egli risana i cuori infranti e fascia le loro ferite. Aprite il vostro cuore per ricevere il Suo tocco guaritore. Lasciate che il Suo amore raggiunga i luoghi più profondi dentro di voi, portando integrità e restaurazione.",
    category: 'peace',
    displayOrder: 6
  },
  {
    id: 7,
    title: "Walking in Love",
    description: "Embracing the love that transforms",
    scriptEn: "God is love, and whoever abides in love abides in God. Feel His perfect love surrounding you, casting out all fear. You are deeply loved, fully known, and completely accepted.",
    scriptEs: "Dios es amor, y quien permanece en el amor permanece en Dios. Sentid Su amor perfecto rodeándoos, echando fuera todo temor. Sois profundamente amados, plenamente conocidos y completamente aceptados.",
    scriptIt: "Dio è amore, e chi dimora nell'amore dimora in Dio. Sentite il Suo amore perfetto che vi circonda, scacciando ogni paura. Siete profondamente amati, pienamente conosciuti e completamente accettati.",
    category: 'gratitude',
    displayOrder: 7
  },
  {
    id: 8,
    title: "Clarity of Purpose",
    description: "Discovering your divine calling",
    scriptEn: "I know the plans I have for you, declares the Lord. Plans to prosper you and not to harm you. Listen for His voice guiding you toward your purpose. Your life has meaning and direction.",
    scriptEs: "Porque yo sé los planes que tengo para vosotros, declara el Señor. Planes de bienestar y no de calamidad. Escuchad Su voz guiándoos hacia vuestro propósito. Vuestra vida tiene significado y dirección.",
    scriptIt: "Perché io conosco i piani che ho per voi, dichiara il Signore. Piani di prosperità e non di sventura. Ascoltate la Sua voce che vi guida verso il vostro scopo. La vostra vita ha significato e direzione.",
    category: 'focus',
    displayOrder: 8
  },
  {
    id: 9,
    title: "Morning Offering",
    description: "Dedicating your day to God",
    scriptEn: "This is the day the Lord has made. Let us rejoice and be glad in it. Offer this new day to God as a living sacrifice. Each moment is an opportunity to glorify Him in all you do.",
    scriptEs: "Este es el día que hizo el Señor. Alegrémonos y gocémonos en él. Ofreced este nuevo día a Dios como sacrificio vivo. Cada momento es una oportunidad para glorificarle en todo lo que hacéis.",
    scriptIt: "Questo è il giorno che il Signore ha fatto. Rallegriamoci e gibiamo in esso. Offrite questo nuovo giorno a Dio come sacrificio vivente. Ogni momento è un'opportunità per glorificarlo in tutto ciò che fate.",
    category: 'daily',
    displayOrder: 9
  },
  {
    id: 10,
    title: "Rest in His Arms",
    description: "Finding true rest in God alone",
    scriptEn: "Come to me, all who are weary and burdened, and I will give you rest. Release your burdens now. Feel the weight lifting as you rest in the everlasting arms of your loving Father.",
    scriptEs: "Venid a mí todos los que estáis cansados y agobiados, y yo os daré descanso. Soltad vuestras cargas ahora. Sentid el peso levantándose mientras descansáis en los brazos eternos de vuestro Padre amoroso.",
    scriptIt: "Venite a me, voi tutti che siete affaticati e oppressi, e io vi darò riposo. Rilasciate i vostri fardelli ora. Sentite il peso sollevarsi mentre riposate nelle braccia eterne del vostro Padre amorevole.",
    category: 'peace',
    displayOrder: 10
  },
  {
    id: 11,
    title: "Abundant Life",
    description: "Embracing the fullness Christ offers",
    scriptEn: "I have come that they may have life, and have it abundantly. Receive the fullness of life that Jesus offers. You are not meant for scarcity but for abundance in every area of your life.",
    scriptEs: "Yo he venido para que tengan vida, y la tengan en abundancia. Recibid la plenitud de vida que Jesús ofrece. No estáis destinados a la escasez sino a la abundancia en cada área de vuestra vida.",
    scriptIt: "Io sono venuto perché abbiano la vita e l'abbiano in abbondanza. Ricevete la pienezza di vita che Gesù offre. Non siete destinati alla scarsità ma all'abbondanza in ogni area della vostra vita.",
    category: 'gratitude',
    displayOrder: 11
  },
  {
    id: 12,
    title: "Steadfast Heart",
    description: "Building unwavering faith",
    scriptEn: "Trust in the Lord with all your heart and lean not on your own understanding. Let your faith be anchored in the unchanging character of God. His faithfulness endures forever.",
    scriptEs: "Confiad en el Señor con todo vuestro corazón y no os apoyéis en vuestra propia prudencia. Que vuestra fe esté anclada en el carácter inmutable de Dios. Su fidelidad perdura para siempre.",
    scriptIt: "Confida nel Signore con tutto il tuo cuore e non appoggiarti sulla tua propria intelligenza. Che la tua fede sia ancorata nel carattere immutabile di Dio. La Sua fedeltà dura per sempre.",
    category: 'focus',
    displayOrder: 12
  },
  {
    id: 13,
    title: "Light in Darkness",
    description: "Shining God's light through you",
    scriptEn: "You are the light of the world. A city set on a hill cannot be hidden. Let the light of Christ shine through you today. You carry His presence wherever you go.",
    scriptEs: "Vosotros sois la luz del mundo. Una ciudad asentada sobre un monte no puede esconderse. Dejad que la luz de Cristo brille a través de vosotros hoy. Lleváis Su presencia dondequiera que vayáis.",
    scriptIt: "Voi siete la luce del mondo. Una città posta sopra un monte non può essere nascosta. Lasciate che la luce di Cristo brilli attraverso di voi oggi. Portate la Sua presenza ovunque andiate.",
    category: 'daily',
    displayOrder: 13
  },
  {
    id: 14,
    title: "Eternal Perspective",
    description: "Seeing life through heaven's eyes",
    scriptEn: "Our light and momentary troubles are achieving for us an eternal glory that far outweighs them all. Lift your eyes to the eternal. What seems overwhelming today is preparing you for glory tomorrow.",
    scriptEs: "Porque esta leve tribulación momentánea produce en nosotros un cada vez más excelente y eterno peso de gloria. Levantad vuestros ojos a lo eterno. Lo que parece abrumador hoy os está preparando para la gloria de mañana.",
    scriptIt: "Perché la nostra momentanea afflizione ci produce un sempre più grande ed eterno peso di gloria. Alzate i vostri occhi all'eterno. Ciò che sembra opprimente oggi vi sta preparando per la gloria di domani.",
    category: 'focus',
    displayOrder: 14
  }
];

export function getMeditationScript(meditation: MeditationItem, language: 'en' | 'es' | 'it'): string {
  switch (language) {
    case 'es': return meditation.scriptEs;
    case 'it': return meditation.scriptIt;
    default: return meditation.scriptEn;
  }
}

export function getDefaultAudioUrl(meditationId: number, language: 'en' | 'es' | 'it', gender: 'male' | 'female'): string {
  return `/audio/meditations/${meditationId}_${language}_${gender}.mp3`;
}
