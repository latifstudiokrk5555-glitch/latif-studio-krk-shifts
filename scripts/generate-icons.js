import fs from 'fs';
import path from 'path';

const svgContent = fs.readFileSync('public/icon.svg', 'utf-8');
const iconDir = 'public/icons';
if (!fs.existsSync(iconDir)) {
  fs.mkdirSync(iconDir, { recursive: true });
}

// Write SVG fallback for icons
fs.writeFileSync(path.join(iconDir, 'icon-192.png'), svgContent);
fs.writeFileSync(path.join(iconDir, 'icon-512.png'), svgContent);
console.log('Icons generated successfully.');
