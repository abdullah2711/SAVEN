// Generate the runtime capability module from the readable contract, or verify
// that the committed runtime copy matches it. The JSON contract remains the
// reviewable source; the generated module is what the browser can import.
import {readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const source = resolve(root, 'contracts/capability-catalog-v1.json');
const target = resolve(root, 'docs/design/save/ui/capability-catalog.js');
const contract = JSON.parse(await readFile(source, 'utf8'));
const banner = `// Generated from contracts/capability-catalog-v1.json. Do not edit by hand.\n// Run: node tools/build-capability-catalog.mjs\n`;
const body = `${banner}export const CAPABILITY_CONTRACT = ${JSON.stringify(contract, null, 2)};\n`;

if (process.argv.includes('--check')) {
  const current = await readFile(target, 'utf8').catch(() => '');
  if (current !== body) {
    console.error('Capability runtime module is out of date. Run node tools/build-capability-catalog.mjs');
    process.exitCode = 1;
  } else {
    console.log('Capability runtime module matches the contract.');
  }
} else {
  await writeFile(target, body, 'utf8');
  console.log(`Wrote ${target}`);
}
