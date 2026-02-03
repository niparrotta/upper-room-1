import fs from 'fs';
import path from 'path';
import * as elevenlabs from './elevenlabs';

const MEDITATION_VOICES = {
  male: {
    en: 'TxGEqnHWrfWFTfGW9XjX',
    es: 'VR6AewLTigWG4xSOukaG',
    it: 'VR6AewLTigWG4xSOukaG',
  },
  female: {
    en: 'EXAVITQu4vr4xnSDxMaL',
    es: 'jBpfuIE2acCO8z3wKNLl',
    it: 'jBpfuIE2acCO8z3wKNLl',
  }
};

const MEDITATION_SCRIPTS = [
  { id: 1, title: "He Will Not Leave Me", en: "God will never leave me and He will never forsake me, so I am not alone and I am not afraid, because His presence surrounds me at all times. God will never leave me and He will never forsake me.", es: "Dios nunca me dejará y nunca me abandonará, así que no estoy solo y no tengo miedo, porque Su presencia me rodea en todo momento. Dios nunca me dejará y nunca me abandonará.", it: "Dio non mi lascerà mai e non mi abbandonerà mai, quindi non sono solo e non ho paura, perché la Sua presenza mi circonda in ogni momento. Dio non mi lascerà mai e non mi abbandonerà mai." },
  { id: 2, title: "Perfect Love Casts Out Fear", en: "There is no fear in perfect love, because perfect love casts out all my fear, and I live fearless because I am in perfect love, free from torment and fear. There is no fear in perfect love because perfect love casts out all my fear.", es: "No hay temor en el amor perfecto, porque el amor perfecto echa fuera todo mi temor, y vivo sin miedo porque estoy en el amor perfecto, libre de tormento y temor. No hay temor en el amor perfecto porque el amor perfecto echa fuera todo mi temor.", it: "Non c'è paura nell'amore perfetto, perché l'amore perfetto scaccia ogni mia paura, e vivo senza paura perché sono nell'amore perfetto, libero dal tormento e dalla paura. Non c'è paura nell'amore perfetto perché l'amore perfetto scaccia ogni mia paura." },
  { id: 3, title: "Peace Guards My Mind", en: "I am still because I know God is with me, I am anxious for nothing, my Father provides everything I need, I lack nothing, and my mind rests in peace. I am still because I know God is with me.", es: "Estoy tranquilo porque sé que Dios está conmigo, no estoy ansioso por nada, mi Padre provee todo lo que necesito, nada me falta, y mi mente descansa en paz. Estoy tranquilo porque sé que Dios está conmigo.", it: "Sono tranquillo perché so che Dio è con me, non sono ansioso per nulla, il mio Padre provvede a tutto ciò di cui ho bisogno, non mi manca nulla, e la mia mente riposa in pace. Sono tranquillo perché so che Dio è con me." },
  { id: 4, title: "God Provides for Me", en: "I do not worry about what I will eat or what I will wear, because my Father feeds the birds of the air, clothes the lilies of the field, and as my Shepherd He provides for me. I do not worry about what I will eat or what I will wear.", es: "No me preocupo por lo que comeré o lo que vestiré, porque mi Padre alimenta a las aves del cielo, viste a los lirios del campo, y como mi Pastor Él provee para mí. No me preocupo por lo que comeré o lo que vestiré.", it: "Non mi preoccupo di cosa mangerò o di cosa indosserò, perché il mio Padre nutre gli uccelli del cielo, veste i gigli del campo, e come mio Pastore provvede per me. Non mi preoccupo di cosa mangerò o di cosa indosserò." },
  { id: 5, title: "Yesterday Is Gone", en: "One day with the Lord is as a thousand years and a thousand years are as one day, so yesterday is gone, I do not rush, I forgive and forget, and I walk forward in peace. Yesterday is gone and I forgive and forget.", es: "Un día con el Señor es como mil años y mil años son como un día, así que el ayer se fue, no me apresuro, perdono y olvido, y camino hacia adelante en paz. El ayer se fue y perdono y olvido.", it: "Un giorno con il Signore è come mille anni e mille anni sono come un giorno, quindi ieri è passato, non mi affretto, perdono e dimentico, e cammino avanti in pace. Ieri è passato e perdono e dimentico." },
  { id: 6, title: "Strength in Christ", en: "I have strength in Christ, because Jesus has suffered through every tribulation for me, conquered the darkness for me, and strengthens me from within, so I do not break and I do not quit. I have strength in Christ.", es: "Tengo fortaleza en Cristo, porque Jesús ha sufrido cada tribulación por mí, conquistó la oscuridad por mí, y me fortalece desde adentro, así que no me quiebro y no me rindo. Tengo fortaleza en Cristo.", it: "Ho forza in Cristo, perché Gesù ha sofferto ogni tribolazione per me, ha conquistato le tenebre per me, e mi rafforza dal di dentro, quindi non mi spezzo e non mi arrendo. Ho forza in Cristo." },
  { id: 7, title: "Love God First", en: "I love the Lord my God with all my heart, all my understanding, all my soul, and all my strength, and from that love I love my neighbor as myself. I love the Lord my God with all my heart.", es: "Amo al Señor mi Dios con todo mi corazón, todo mi entendimiento, toda mi alma, y toda mi fuerza, y de ese amor amo a mi prójimo como a mí mismo. Amo al Señor mi Dios con todo mi corazón.", it: "Amo il Signore mio Dio con tutto il mio cuore, tutta la mia comprensione, tutta la mia anima, e tutta la mia forza, e da quell'amore amo il mio prossimo come me stesso. Amo il Signore mio Dio con tutto il mio cuore." },
  { id: 8, title: "God's Love in Me", en: "God and I love all people, we accept everyone as they are, we have compassion for all, we do not judge anyone, and God's love flows through me to all people. God and I love all people.", es: "Dios y yo amamos a todas las personas, aceptamos a todos como son, tenemos compasión por todos, no juzgamos a nadie, y el amor de Dios fluye a través de mí hacia todas las personas. Dios y yo amamos a todas las personas.", it: "Dio e io amiamo tutte le persone, accettiamo tutti come sono, abbiamo compassione per tutti, non giudichiamo nessuno, e l'amore di Dio scorre attraverso di me verso tutte le persone. Dio e io amiamo tutte le persone." },
  { id: 9, title: "Love My Enemies", en: "God and I love my enemies, I bless those who curse me, I do good to those who hate me, and I pray for those who use me and persecute me, because God and I love my enemies. God and I love my enemies.", es: "Dios y yo amamos a mis enemigos, bendigo a los que me maldicen, hago bien a los que me odian, y oro por los que me usan y me persiguen, porque Dios y yo amamos a mis enemigos. Dios y yo amamos a mis enemigos.", it: "Dio e io amiamo i miei nemici, benedico coloro che mi maledicono, faccio del bene a coloro che mi odiano, e prego per coloro che mi usano e mi perseguitano, perché Dio e io amiamo i miei nemici. Dio e io amiamo i miei nemici." },
  { id: 10, title: "The Golden Rule", en: "I treat others the way I want to be treated, choosing kindness, respect, and brotherly love, giving what I would want to receive, and serving with humility rather than seeking status. I treat others the way I want to be treated.", es: "Trato a los demás como quiero ser tratado, eligiendo bondad, respeto, y amor fraternal, dando lo que quisiera recibir, y sirviendo con humildad en lugar de buscar estatus. Trato a los demás como quiero ser tratado.", it: "Tratto gli altri come voglio essere trattato, scegliendo gentilezza, rispetto, e amore fraterno, dando ciò che vorrei ricevere, e servendo con umiltà invece di cercare status. Tratto gli altri come voglio essere trattato." },
  { id: 11, title: "I Forgive Everyone", en: "I forgive all, I forgive everyone for everything, I release every offense, my heart becomes light and free, and compassion fills me completely. I forgive all and I let it go.", es: "Perdono a todos, perdono a todos por todo, libero toda ofensa, mi corazón se vuelve ligero y libre, y la compasión me llena por completo. Perdono a todos y lo dejo ir.", it: "Perdono tutti, perdono tutti per tutto, rilascio ogni offesa, il mio cuore diventa leggero e libero, e la compassione mi riempie completamente. Perdono tutti e lascio andare." },
  { id: 12, title: "I Am Slow to Anger", en: "I am slow to anger, I do not stir up strife, I choose peace, I respond with wisdom, and calm guides my reactions. I am slow to anger and peace leads me.", es: "Soy lento para la ira, no provoco conflictos, elijo la paz, respondo con sabiduría, y la calma guía mis reacciones. Soy lento para la ira y la paz me guía.", it: "Sono lento all'ira, non suscito conflitti, scelgo la pace, rispondo con saggezza, e la calma guida le mie reazioni. Sono lento all'ira e la pace mi guida." },
  { id: 13, title: "Love Is of God", en: "God and I love all people because love is of God, and everyone who loves is born of God and knows God, therefore love flows naturally through me to all people. God and I love all people because love is of God.", es: "Dios y yo amamos a todas las personas porque el amor es de Dios, y todo el que ama ha nacido de Dios y conoce a Dios, por lo tanto el amor fluye naturalmente a través de mí hacia todas las personas. Dios y yo amamos a todas las personas porque el amor es de Dios.", it: "Dio e io amiamo tutte le persone perché l'amore è di Dio, e chiunque ama è nato da Dio e conosce Dio, quindi l'amore scorre naturalmente attraverso di me verso tutte le persone. Dio e io amiamo tutte le persone perché l'amore è di Dio." },
  { id: 14, title: "I Have the Fruit of the Spirit", en: "The fruit of the Spirit lives in me as love, joy, peace, gentleness, goodness, faith, humility, and self-control, shaping who I am from the inside out. The fruit of the Spirit lives in me.", es: "El fruto del Espíritu vive en mí como amor, gozo, paz, mansedumbre, bondad, fe, humildad, y dominio propio, moldeando quién soy desde adentro hacia afuera. El fruto del Espíritu vive en mí.", it: "Il frutto dello Spirito vive in me come amore, gioia, pace, mitezza, bontà, fede, umiltà, e autocontrollo, plasmando chi sono dall'interno verso l'esterno. Il frutto dello Spirito vive in me." },
];

async function generateAllAudio() {
  const outputDir = path.join(process.cwd(), 'public', 'audio', 'meditations');
  
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  if (!elevenlabs.isConfigured()) {
    console.error('ElevenLabs API key not configured');
    process.exit(1);
  }

  const languages = ['en', 'es', 'it'] as const;
  const genders = ['male', 'female'] as const;
  let success = 0;
  let failed = 0;
  let skipped = 0;

  console.log('Starting meditation audio generation...');
  console.log(`Output directory: ${outputDir}`);
  console.log(`Total files to generate: ${MEDITATION_SCRIPTS.length * languages.length * genders.length}`);
  console.log('');

  for (const meditation of MEDITATION_SCRIPTS) {
    for (const language of languages) {
      for (const gender of genders) {
        const filename = `${meditation.id}_${language}_${gender}.mp3`;
        const filePath = path.join(outputDir, filename);

        if (fs.existsSync(filePath)) {
          console.log(`SKIP: ${filename} (already exists)`);
          skipped++;
          continue;
        }

        try {
          const script = meditation[language];
          const voiceId = MEDITATION_VOICES[gender][language];

          console.log(`GENERATING: ${meditation.title} - ${language} - ${gender}...`);

          const result = await elevenlabs.textToSpeech(script, voiceId);
          fs.writeFileSync(filePath, result.audioBuffer);

          console.log(`SUCCESS: ${filename}`);
          success++;

          await new Promise(resolve => setTimeout(resolve, 500));
        } catch (error: any) {
          console.error(`FAILED: ${filename} - ${error.message}`);
          failed++;
        }
      }
    }
  }

  console.log('');
  console.log('=== Generation Complete ===');
  console.log(`Success: ${success}`);
  console.log(`Failed: ${failed}`);
  console.log(`Skipped: ${skipped}`);
}

generateAllAudio().catch(console.error);
