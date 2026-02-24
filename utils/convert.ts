// @ts-ignore
import encodeWebp, { init as initWebpEncode } from '@jsquash/webp/encode';
// @ts-ignore
import decodeWebp, { init as initWebpDecode } from '@jsquash/webp/decode';
// @ts-ignore
import decodePng, { init as initPngDecode } from '@jsquash/png/decode';
// @ts-ignore
import decodeJpeg, { init as initJpegDecode } from '@jsquash/jpeg/decode';

let isInitialized = false;

async function initModules(wasmBinaries: { [key: string]: ArrayBuffer }) {
    if (isInitialized) return;
    try {
        console.log('Initializing WASM modules...');
        await Promise.all([
            initWebpEncode(wasmBinaries['webp_enc']),
            initWebpDecode(wasmBinaries['webp_dec']),
            initPngDecode(wasmBinaries['png_dec']),
            initJpegDecode(wasmBinaries['jpeg_dec'])
        ]);
        isInitialized = true;
        console.log('WASM Modules Initialized Successfully');
    } catch (e) {
        console.error('Failed to initialize WASM modules:', e);
        throw e;
    }
}

export async function convertToWebP(
    buffer: Uint8Array,
    extension: string,
    quality: number,
    wasmBinaries: { [key: string]: ArrayBuffer }
): Promise<Uint8Array> {

    await initModules(wasmBinaries);

    let imageData: ImageData | null = null;
    const ext = (extension || '').toLowerCase();
    console.log(`Converting file. Ext: ${ext}, Size: ${buffer.length} bytes`);

    // Try decoding based on extension first
    try {
        if (ext === 'png') {
            console.log('Attempting PNG decode...');
            imageData = await decodePng(buffer.buffer as ArrayBuffer);
        } else if (ext === 'jpg' || ext === 'jpeg') {
            console.log('Attempting JPEG decode...');
            imageData = await decodeJpeg(buffer.buffer as ArrayBuffer);
        } else if (ext === 'webp') {
            console.log('Attempting WebP decode...');
            imageData = await decodeWebp(buffer.buffer as ArrayBuffer);
        }
    } catch (e) {
        console.warn(`Failed to decode as ${ext}:`, e);
    }

    // Fallback: Try all decoders if specific one failed or extension is unknown
    if (!imageData) {
        console.log('Starting decoding fallbacks...');
        const decoders = [
            { name: 'png', fn: decodePng },
            { name: 'jpeg', fn: decodeJpeg },
            { name: 'webp', fn: decodeWebp }
        ];

        for (const decoder of decoders) {
            try {
                console.log(`Trying ${decoder.name} fallback...`);
                imageData = await decoder.fn(buffer.buffer as ArrayBuffer);
                if (imageData) {
                    console.log(`Successfully decoded with ${decoder.name} fallback`);
                    break;
                }
            } catch (e) {
                console.warn(`${decoder.name} fallback failed:`, e);
            }
        }
    }

    if (!imageData) {
        throw new Error('Unsupported or corrupted image format. Could not decode.');
    }

    console.log(`Decoding successful. Dimensions: ${imageData.width}x${imageData.height}. Encoding to WebP...`);

    // Encode to WebP
    try {
        const webpBuffer = await encodeWebp(imageData, { quality });
        console.log(`Encoding successful. Result size: ${webpBuffer.byteLength} bytes`);
        return new Uint8Array(webpBuffer);
    } catch (e) {
        console.error('WebP encoding failed:', e);
        throw e;
    }
}
