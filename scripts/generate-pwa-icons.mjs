import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const svgPath = path.resolve('public/emdra-logo.svg');
const svgBuffer = fs.readFileSync(svgPath);

async function generateIcons() {
  console.log('Gerando ícones PWA a partir do SVG oficial EMDRA...');

  // 192x192 standard icon
  await sharp(svgBuffer)
    .resize(192, 192)
    .png()
    .toFile('public/pwa-192x192.png');
  console.log('✓ public/pwa-192x192.png gerado');

  // 512x512 standard icon
  await sharp(svgBuffer)
    .resize(512, 512)
    .png()
    .toFile('public/pwa-512x512.png');
  console.log('✓ public/pwa-512x512.png gerado');

  // Apple touch icon 180x180
  await sharp(svgBuffer)
    .resize(180, 180)
    .png()
    .toFile('public/apple-touch-icon.png');
  console.log('✓ public/apple-touch-icon.png gerado');

  // Favicon 64x64
  await sharp(svgBuffer)
    .resize(64, 64)
    .png()
    .toFile('public/favicon.png');
  console.log('✓ public/favicon.png gerado');

  // 512x512 Maskable Icon com 15% safe-zone margin (fundo verde escuro #113e25 com medalhão centralizado a 70% do tamanho)
  const innerIcon = await sharp(svgBuffer)
    .resize(360, 360)
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: { r: 17, g: 62, b: 37, alpha: 1 } // #113e25
    }
  })
    .composite([{ input: innerIcon, top: 76, left: 76 }])
    .png()
    .toFile('public/pwa-maskable-512x512.png');
  console.log('✓ public/pwa-maskable-512x512.png (maskable com safe-zone) gerado');

  console.log('Todos os ícones PWA foram criados com sucesso!');
}

generateIcons().catch((err) => {
  console.error('Erro ao gerar ícones PWA:', err);
  process.exit(1);
});
