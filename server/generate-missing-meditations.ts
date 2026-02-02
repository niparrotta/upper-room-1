import { storage } from './storage';
import * as elevenlabs from './elevenlabs';
import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || 'https://api.openai.com/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

export async function generateMissingMeditations() {
  console.log('[MeditationGen] Starting missing meditation generation...');

  const languageNames: Record<string, string> = { en: 'English', es: 'Spanish', it: 'Italian' };

  let voices: Array<{ voice_id: string; name: string }> = [];
  if (elevenlabs.isConfigured()) {
    try {
      voices = await elevenlabs.getDefaultVoices();
      console.log(`[MeditationGen] Found ${voices.length} ElevenLabs voices`);
    } catch (err) {
      console.error('[MeditationGen] Failed to get ElevenLabs voices:', err);
      return { success: false, error: 'Failed to get ElevenLabs voices' };
    }
  } else {
    console.error('[MeditationGen] ElevenLabs is not configured');
    return { success: false, error: 'ElevenLabs is not configured' };
  }

  const getVoiceForGender = (gender: string) => {
    if (voices.length === 0) return null;
    const maleNames = ['adam', 'antoni', 'arnold', 'josh', 'sam', 'michael', 'clyde', 'dave', 'fin', 'daniel'];
    const femaleNames = ['rachel', 'domi', 'bella', 'elli', 'nicole', 'sarah', 'charlotte', 'jessica', 'lily', 'alice'];
    const targetNames = gender === 'female' ? femaleNames : maleNames;
    const voice = voices.find(v => targetNames.some(n => v.name.toLowerCase().includes(n)));
    return voice || voices[0];
  };

  const audioDir = path.join(process.cwd(), 'uploads', 'admin-meditations');
  if (!fs.existsSync(audioDir)) {
    fs.mkdirSync(audioDir, { recursive: true });
  }

  const results: any[] = [];

  // 1. Generate Spanish translations for meditations 28 and 29
  const meditationsToTranslate = [
    { id: 28, title: 'God Provides for me', script: 'I do not worry about what I will eat or what I will wear, because my Father feeds the birds of the air, clothes the lilies of the field, and as my Shepherd He provides for me. I do not worry about what I will eat or what I will wear.' },
    { id: 29, title: 'Yesterday is Gone', script: 'One day with the Lord is as a thousand years and a thousand years are as one day, so yesterday is gone, I do not rush, I forgive and forget, and I walk forward in peace. Yesterday is gone, and I forgive and forget.' }
  ];

  for (const original of meditationsToTranslate) {
    console.log(`[MeditationGen] Processing Spanish translations for: ${original.title}`);

    // Translate to Spanish
    try {
      const prompt = `Translate this meditation script to Spanish. 
Translate EXACTLY and LITERALLY - do not change, adapt, or modify the meaning, pronouns, or tone in any way.
Keep the exact same sentence structure and wording, just in Spanish.

Original script:
"${original.script}"

Provide ONLY the translated text, nothing else. Do not add quotes around the text.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
      });

      const spanishScript = (completion.choices[0].message.content || original.script).replace(/^["']|["']$/g, '');

      // Translate title
      const titlePrompt = `Translate this meditation title to Spanish: "${original.title}". Provide ONLY the translated title, nothing else. Do not add quotes.`;
      const titleCompletion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: titlePrompt }],
      });
      const spanishTitle = (titleCompletion.choices[0].message.content || original.title).replace(/^["']|["']$/g, '');

      console.log(`[MeditationGen] Spanish translation: ${spanishTitle}`);

      // Create male and female Spanish variants
      for (const gender of ['male', 'female']) {
        const variant = await storage.createAdminMeditation({
          title: spanishTitle,
          description: null,
          script: spanishScript,
          category: null,
          gender: gender,
          language: 'es',
          parentId: original.id,
          isOriginal: false,
          isPublished: true,
        });

        console.log(`[MeditationGen] Created Spanish ${gender} variant ${variant.id}`);

        // Generate audio
        const voice = getVoiceForGender(gender);
        if (voice) {
          try {
            console.log(`[MeditationGen] Generating audio with voice: ${voice.name}`);
            const result = await elevenlabs.textToSpeech(spanishScript, voice.voice_id);

            const audioFileName = `meditation-${variant.id}-${Date.now()}.mp3`;
            const audioFilePath = path.join(audioDir, audioFileName);
            fs.writeFileSync(audioFilePath, result.audioBuffer);

            const variantAudioUrl = `/uploads/admin-meditations/${audioFileName}`;
            await storage.updateAdminMeditation(variant.id, { audioUrl: variantAudioUrl });
            console.log(`[MeditationGen] Audio saved: ${variantAudioUrl}`);

            results.push({ id: variant.id, title: spanishTitle, language: 'es', gender, audioUrl: variantAudioUrl });
          } catch (audioErr) {
            console.error(`[MeditationGen] Failed to generate audio:`, audioErr);
            results.push({ id: variant.id, title: spanishTitle, language: 'es', gender, error: 'Audio generation failed' });
          }
        }
      }
    } catch (err) {
      console.error(`[MeditationGen] Failed to translate ${original.title}:`, err);
    }
  }

  // 2. Generate audio for Italian female meditations 108 and 109
  const italianMeditations = [
    { id: 108, script: '"Non mi preoccupo di cosa mangerò o di cosa vestirò, perché il mio Padre nutre gli uccelli del cielo, veste i gigli del campo, e come mio Pastore provvede per me. Confido nella Sua cura, sapendo che veglia su di me con amore e proposito. Non mi preoccupo di cosa mangerò o di cosa vestirò, perché sono sempre provveduta nelle Sue mani."' },
    { id: 109, script: '"Un giorno con il Signore è come mille anni, e mille anni come un giorno. Ieri è passato, e lascio andare l\'urgenza. Scelgo di perdonare, di rilasciare, e di andare avanti con calma. Ieri è alle mie spalle, e perdono completamente, rilasciandolo nella pace."' }
  ];

  for (const meditation of italianMeditations) {
    console.log(`[MeditationGen] Generating audio for Italian meditation ${meditation.id}`);

    const voice = getVoiceForGender('female');
    if (voice) {
      try {
        const cleanScript = meditation.script.replace(/^["']|["']$/g, '');
        console.log(`[MeditationGen] Generating audio with voice: ${voice.name}`);
        const result = await elevenlabs.textToSpeech(cleanScript, voice.voice_id);

        const audioFileName = `meditation-${meditation.id}-${Date.now()}.mp3`;
        const audioFilePath = path.join(audioDir, audioFileName);
        fs.writeFileSync(audioFilePath, result.audioBuffer);

        const audioUrl = `/uploads/admin-meditations/${audioFileName}`;
        await storage.updateAdminMeditation(meditation.id, { audioUrl });
        console.log(`[MeditationGen] Audio saved for Italian meditation ${meditation.id}: ${audioUrl}`);

        results.push({ id: meditation.id, language: 'it', gender: 'female', audioUrl });
      } catch (audioErr) {
        console.error(`[MeditationGen] Failed to generate audio for ${meditation.id}:`, audioErr);
        results.push({ id: meditation.id, language: 'it', gender: 'female', error: 'Audio generation failed' });
      }
    }
  }

  console.log('[MeditationGen] Completed! Results:', results);
  return { success: true, results };
}
