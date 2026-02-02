import { generateMissingMeditations } from '../server/generate-missing-meditations';

async function main() {
  console.log('Starting meditation generation...');
  try {
    const result = await generateMissingMeditations();
    console.log('Generation result:', JSON.stringify(result, null, 2));
    process.exit(0);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  }
}

main();
