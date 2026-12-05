// Assemble le prototype en un seul fichier HTML autonome.
// Usage : node build.js <dossier hanzi-writer/dist> <dossier données kanji>
const fs = require('fs'), path = require('path');
const [libDir, dataDir] = process.argv.slice(2);
const chars = ['日','本','映','画','語','食'];
const data = {};
for (const c of chars) data[c] = JSON.parse(fs.readFileSync(path.join(dataDir, c + '.json'), 'utf8'));
const lib = fs.readFileSync(path.join(libDir, 'hanzi-writer.min.js'), 'utf8');
let html = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
html = html.replace('/*__LIB__*/', () => lib).replace('/*__DATA__*/', () => JSON.stringify(data));
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html', html.length);
