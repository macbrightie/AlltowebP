import lottie from 'lottie-web';
import { convertToWebP } from './utils/convert';
import { createZip } from './utils/zip';
import { WASM_ASSETS } from './wasm-assets';
import { UI_ASSETS } from './ui-assets';

// --- LOGGING ---
console.log('--- AlltowebP Initialized ---');

// --- Error Reporting ---
window.onerror = function (msg, url, line, col, error) {
    console.error('CRITICAL UI ERROR:', msg, 'Line:', line);
    parent.postMessage({ pluginMessage: { type: 'ui-error', message: String(msg) + ' (line ' + line + ')', stack: error?.stack } }, '*');
};

// --- State ---
type ScreenName = 'default' | 'selection' | 'quality' | 'conversion' | 'complete' | 'downloaded';
let lottieUpload: any;
let lottieProcessing: any;
let lottieSuccess: any;
let lottieMiniSuccess: any;
let currentScreen: ScreenName = 'default';
let downloadCounter = 1;
let selectedImages: any[] = [];
let uploadedFiles: File[] = [];
let conversionResults: { name: string, originalSize: number, webpSize: number, data: Uint8Array }[] = [];
let currentQuality = 75;

// --- Assets Injection ---
function injectFonts() {
    try {
        const fontStyle = document.getElementById('custom-fonts');
        if (fontStyle) {
            fontStyle.innerHTML = `
                @font-face { font-family: 'Startup-Light'; src: url(data:font/otf;base64,${UI_ASSETS.fonts['Startup-Light']}) format('opentype'); }
                @font-face { font-family: 'Startup-Regular'; src: url(data:font/otf;base64,${UI_ASSETS.fonts['Startup-Regular']}) format('opentype'); }
                @font-face { font-family: 'Startup-Medium'; src: url(data:font/otf;base64,${UI_ASSETS.fonts['Startup-Medium']}) format('opentype'); }
                @font-face { font-family: 'Startup-Bold'; src: url(data:font/otf;base64,${UI_ASSETS.fonts['Startup-Bold']}) format('opentype'); }
                @font-face { font-family: 'Startup-Semibold'; src: url(data:font/otf;base64,${UI_ASSETS.fonts['Startup-Semibold']}) format('opentype'); }
                @font-face { font-family: 'Crustaceans-Signature'; src: url(data:font/otf;base64,${UI_ASSETS.fonts['Crustaceans']}) format('opentype'); }
            `;
        }
    } catch (e) { console.error('Fonts fail:', e); }
}

function base64ToUint8Array(base64: string) {
    if (!base64) return new ArrayBuffer(0);
    try {
        const binaryString = window.atob(base64.trim());
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) { bytes[i] = binaryString.charCodeAt(i); }
        return bytes.buffer;
    } catch (e) { return new ArrayBuffer(0); }
}

const wasmBuffers = {
    webp_enc: base64ToUint8Array(WASM_ASSETS.webp_enc),
    webp_dec: base64ToUint8Array(WASM_ASSETS.webp_dec),
    png_dec: base64ToUint8Array(WASM_ASSETS.squoosh_png_bg),
    jpeg_dec: base64ToUint8Array(WASM_ASSETS.mozjpeg_dec),
};

// --- UI Logic ---
const screens = {
    default: document.getElementById('screen-default'),
    selection: document.getElementById('screen-selection'),
    quality: document.getElementById('screen-quality'),
    conversion: document.getElementById('screen-conversion'),
    complete: document.getElementById('screen-complete'),
    downloaded: document.getElementById('screen-downloaded'),
};
const primaryBtn = document.getElementById('primary-btn') as HTMLButtonElement;
const qualitySlider = document.getElementById('quality-slider') as HTMLInputElement;
const qualityTooltip = document.getElementById('slider-tooltip');
const sliderTrackFill = document.getElementById('slider-track-fill');
const qualityHint = document.getElementById('quality-hint');
const imageGrid = document.getElementById('image-grid');
const resultsBody = document.getElementById('results-body');
const resultsSummary = document.getElementById('results-summary');
const fileInput = document.getElementById('file-input') as HTMLInputElement;
const uploadTrigger = document.getElementById('upload-trigger');
const clearAllBtn = document.getElementById('clear-all');

if (clearAllBtn) {
    clearAllBtn.addEventListener('click', () => {
        selectedImages = [];
        uploadedFiles = [];
        parent.postMessage({ pluginMessage: { type: 'clear-all' } }, '*');
        showScreen('default');
    });
}

function showScreen(name: ScreenName) {
    console.log('Switch to:', name);
    currentScreen = name;
    Object.values(screens).forEach(s => s?.classList.remove('active'));
    screens[name]?.classList.add('active');

    const fileCountEl = document.getElementById('file-count');
    if (fileCountEl) {
        if (name === 'selection') fileCountEl.classList.remove('hidden');
        else fileCountEl.classList.add('hidden');
    }

    if (primaryBtn) {
        primaryBtn.classList.remove('hidden');
        primaryBtn.disabled = false;
        if (name === 'default') {
            primaryBtn.textContent = 'Continue';
            primaryBtn.disabled = (selectedImages.length === 0 && uploadedFiles.length === 0);
            primaryBtn.classList.remove('btn-secondary');
            primaryBtn.classList.add('btn-primary');
        } else if (name === 'selection') {
            primaryBtn.textContent = 'Continue';
            renderSelection();
        } else if (name === 'quality') {
            primaryBtn.textContent = 'Convert to WebP?';
            updateSliderUI();
        } else if (name === 'conversion') {
            primaryBtn.classList.add('hidden');
            startConversion();
        } else if (name === 'complete') {
            const isSingle = conversionResults.length === 1;
            primaryBtn.textContent = isSingle ? 'Download WebP' : 'Download All (.zip)';
            primaryBtn.classList.remove('btn-secondary');
            primaryBtn.classList.add('btn-primary');
            const indicator = document.getElementById('success-indicator');
            if (indicator) indicator.classList.add('hidden');
            renderResults();
        } else if (name === 'downloaded') {
            primaryBtn.textContent = 'Convert new images';
        }
    }
}

// Minimal SVG path for masking or direct use
const FOLDER_PATH = "M0 30C0 21.1634 7.16344 14 16 14H113.033C115.638 14 118.204 13.3639 120.507 12.1471L139.993 1.85291C142.296 0.636054 144.862 0 147.467 0H208C216.837 0 224 7.16344 224 16V192C224 200.837 216.837 208 208 208H16C7.16345 208 0 200.837 0 192V30Z";

const FOLDER_SVG = `<svg viewBox="0 0 224 208" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="${FOLDER_PATH}" fill="currentColor"/>
</svg>`;

const thumbnailCache = new Map<string, string>();

async function getThumbnail(item: { hash?: string, name: string, file?: File }) {
    const key = item.hash || (item.file ? `${item.file.name}_${item.file.size}` : item.name);
    if (thumbnailCache.has(key)) return thumbnailCache.get(key);

    if (item.file) {
        const url = URL.createObjectURL(item.file);
        thumbnailCache.set(key, url);
        return url;
    }

    if (item.hash) {
        return new Promise<string>((resolve) => {
            const handler = (event: MessageEvent) => {
                const m = event.data.pluginMessage;
                if (m?.type === 'image-bytes' && m.hash === item.hash) {
                    window.removeEventListener('message', handler);
                    const blob = new Blob([m.bytes], { type: 'image/png' });
                    const url = URL.createObjectURL(blob);
                    thumbnailCache.set(key, url);
                    resolve(url);
                }
            };
            window.addEventListener('message', handler);
            parent.postMessage({ pluginMessage: { type: 'get-image-bytes', hash: item.hash } }, '*');
        });
    }
    return '';
}

function updateFileCount() {
    const el = document.getElementById('file-count');
    if (el) {
        const total = selectedImages.length + uploadedFiles.length;
        el.innerHTML = `<span class="count">${total}</span> File${total === 1 ? '' : 's'} Uploaded`;
        if (currentScreen === 'selection' && total > 0) el.classList.remove('hidden');
        else el.classList.add('hidden');
    }
}

function renderSelection() {
    if (!imageGrid) return;
    imageGrid.innerHTML = '';
    const allItems = [
        ...selectedImages.map((img, i) => ({ type: 'selection' as const, index: i, name: img.name, hash: img.hash })),
        ...uploadedFiles.map((file, i) => ({ type: 'upload' as const, index: i, name: file.name, file: file }))
    ];

    allItems.forEach(item => {
        const card = document.createElement('div');
        card.className = 'image-card';
        card.innerHTML = `
            <div class="card-content">
                <div class="card-bg"></div>
                <div class="folder-glass-wrapper">
                    <div class="folder-glass-bg"></div>
                    <div class="image-name">${item.name}</div>
                </div>
                <div class="image-preview-wrapper">
                    <img class="image-preview" src="" data-loading="true">
                </div>
            </div>
            <div class="remove-btn" data-type="${item.type}" data-index="${item.index}">×</div>
        `;

        const img = card.querySelector('.image-preview') as HTMLImageElement;
        getThumbnail(item).then(url => {
            if (url) {
                img.src = url;
                img.dataset.loading = 'false';
            }
        });

        const removeBtn = card.querySelector('.remove-btn');
        removeBtn?.addEventListener('click', (e) => {
            e.stopPropagation();
            if (item.type === 'selection') {
                selectedImages.splice(item.index, 1);
            } else {
                uploadedFiles.splice(item.index, 1);
            }
            renderSelection();
            if (selectedImages.length === 0 && uploadedFiles.length === 0) showScreen('default');
        });

        imageGrid.appendChild(card);
    });

    // Add card
    const addCard = document.createElement('div');
    addCard.className = 'add-card';
    addCard.innerHTML = `
        <div class="plus-btn">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
        </div>
    `;
    addCard.onclick = () => fileInput?.click();
    imageGrid.appendChild(addCard);

    updateFileCount();
}

async function startConversion() {
    conversionResults = [];
    const progressBar = document.getElementById('progress-bar');
    const total = uploadedFiles.length + selectedImages.length;
    let completed = 0;

    if (total === 0) {
        showScreen('complete');
        return;
    }

    for (const file of uploadedFiles) {
        try {
            const buffer = new Uint8Array(await file.arrayBuffer());
            const webpData = await convertToWebP(buffer, file.name.split('.').pop() || '', currentQuality, wasmBuffers);
            conversionResults.push({ name: file.name.replace(/\.[^/.]+$/, "") + ".webp", originalSize: file.size, webpSize: webpData.length, data: webpData });
        } catch (e) {
            console.error(e);
        }
        completed++;
        const percent = Math.round((completed / total) * 100);
        if (progressBar) progressBar.style.width = `${percent}%`;
        const percentEl = document.getElementById('progress-percent');
        if (percentEl) percentEl.textContent = `${percent}%`;
    }

    for (const img of selectedImages) {
        try {
            const bytes: any = await new Promise((resolve, reject) => {
                const handler = (event: MessageEvent) => {
                    const m = event.data.pluginMessage;
                    if (m?.type === 'image-bytes' && m.hash === img.hash) {
                        window.removeEventListener('message', handler);
                        resolve(m.bytes);
                    }
                };
                window.addEventListener('message', handler);
                parent.postMessage({ pluginMessage: { type: 'get-image-bytes', hash: img.hash } }, '*');
                setTimeout(() => reject('timeout waiting for bytes'), 5000);
            });

            const webpData = await convertToWebP(bytes, 'auto', currentQuality, wasmBuffers);
            conversionResults.push({ name: img.name + ".webp", originalSize: bytes.length, webpSize: webpData.length, data: webpData });
        } catch (e) {
            console.error(e);
        }
        completed++;
        const percent = Math.round((completed / total) * 100);
        if (progressBar) progressBar.style.width = `${percent}%`;
        const percentEl = document.getElementById('progress-percent');
        if (percentEl) percentEl.textContent = `${percent}%`;
    }

    showScreen('complete');
}

function renderResults() {
    console.log('Rendering results:', conversionResults.length, 'items');
    const rb = document.getElementById('results-body');
    const rs = document.getElementById('results-summary');
    if (!rb || !rs) {
        console.error('Results elements not found in DOM');
        return;
    }

    rb.innerHTML = '';

    const titleEl = document.getElementById('complete-title');
    const subtitleEl = document.getElementById('complete-subtitle');
    const isSingle = conversionResults.length === 1;

    if (titleEl) titleEl.textContent = 'Conversion Complete!';
    if (subtitleEl) {
        subtitleEl.textContent = isSingle
            ? 'Your image is now optimized for the web.'
            : 'Your images are now optimized for your website.';
    }

    let totOrg = 0, totWebp = 0;

    if (conversionResults.length === 0) {
        console.warn('No items in conversionResults');
        rs.textContent = 'Total Size Reduced by 0%';
        return;
    }

    conversionResults.forEach(res => {
        totOrg += res.originalSize;
        totWebp += res.webpSize;

        const saved = res.originalSize > 0
            ? Math.max(0, Math.round((1 - res.webpSize / res.originalSize) * 100))
            : 0;

        const formatSize = (bytes: number) => {
            if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + 'MB';
            if (bytes >= 1024) return (bytes / 1024).toFixed(0) + 'KB';
            return bytes + 'B';
        };

        const row = document.createElement('tr');
        row.innerHTML = `
            <td style="font-family: 'Startup-Medium', sans-serif;">${res.name}</td>
            <td>${formatSize(res.originalSize)}</td>
            <td>${formatSize(res.webpSize)}</td>
            <td class="saved-val">${saved}%</td>
        `;
        rb.appendChild(row);
    });

    if (totOrg > 0) {
        const totalSaved = Math.max(0, Math.round((1 - totWebp / totOrg) * 100));
        rs.textContent = `Total Size Reduced by ${totalSaved}%`;
    } else {
        rs.textContent = `Total Size Reduced by 0%`;
    }
}

// --- Interaction ---
primaryBtn?.addEventListener('click', () => {
    if (currentScreen === 'default') showScreen('selection');
    else if (currentScreen === 'selection') showScreen('quality');
    else if (currentScreen === 'quality') showScreen('conversion');
    else if (currentScreen === 'complete') {
        if (primaryBtn.classList.contains('btn-secondary')) {
            // "Convert more images" case: return to home screen
            uploadedFiles = [];
            selectedImages = [];
            conversionResults = [];
            const fileInput = document.getElementById('file-input') as HTMLInputElement;
            if (fileInput) fileInput.value = '';
            showScreen('default');
            parent.postMessage({ pluginMessage: { type: 'reset' } }, '*');
        } else {
            handleDownload();
        }
    }
    else if (currentScreen === 'downloaded') parent.postMessage({ pluginMessage: { type: 'reset' } }, '*');
});

qualitySlider?.addEventListener('input', updateSliderUI);

function updateSliderUI() {
    if (!qualitySlider) return;
    currentQuality = parseInt(qualitySlider.value);
    const min = parseInt(qualitySlider.min);
    const max = parseInt(qualitySlider.max);
    const percent = ((currentQuality - min) / (max - min)) * 100;

    if (sliderTrackFill) {
        // Align track fill to the RIGHT edge of the thumb
        // thumbCenter = 13px + (percent/100) * (100% - 26px)
        // rightEdge = thumbCenter + 13px = 26px + (percent/100) * (100% - 26px)
        sliderTrackFill.style.width = `calc(26px + (${percent} / 100) * (100% - 26px))`;
    }
    if (qualityTooltip) {
        qualityTooltip.textContent = `${currentQuality}%`;
        // Tooltip precisely above thumb center
        // wrapperPadding(16px) + thumbCenter(13px + ...) = 29px + ...
        qualityTooltip.style.left = `calc(29px + (${percent} / 100) * (100% - 26px))`;
    }

    if (qualityHint) {
        let label = "Balanced (Recommended)";
        if (currentQuality < 30) label = "Smallest Size (Fast)";
        else if (currentQuality < 60) label = "Good Quality (Moderate)";
        else if (currentQuality > 85) label = "High Quality (Best)";
        qualityHint.textContent = `${currentQuality}% - ${label}`;
    }
}

uploadTrigger?.addEventListener('click', () => fileInput?.click());
fileInput?.addEventListener('change', () => {
    uploadedFiles = [...uploadedFiles, ...Array.from(fileInput.files || [])];
    if (uploadedFiles.length > 0) showScreen('selection');
});

async function handleDownload() {
    let blob: Blob;
    let filename: string;

    if (conversionResults.length === 1) {
        // Single file: Avoid ZIP wrapping and export as a direct WebP Blob
        blob = new Blob([conversionResults[0].data], { type: 'image/webp' });
        filename = conversionResults[0].name;
    } else {
        // Multiple files: Zip them as before
        const zipBlob = await createZip(conversionResults.map(r => ({ name: r.name, data: r.data })));
        blob = zipBlob;
        filename = `AlltowebP-${downloadCounter}.zip`;
        downloadCounter++;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();

    // UI Feedback: Show secondary button and success badge
    if (primaryBtn) {
        primaryBtn.textContent = 'Convert more images';
        primaryBtn.classList.remove('btn-primary');
        primaryBtn.classList.add('btn-secondary');
    }

    const indicator = document.getElementById('success-indicator');
    if (indicator) indicator.classList.remove('hidden');

    if (lottieMiniSuccess) {
        lottieMiniSuccess.goToAndPlay(0, true);
    }
}

window.onmessage = (event) => {
    const msg = event.data.pluginMessage;
    if (msg?.type === 'selection-changed') {
        selectedImages = msg.images;
        if (selectedImages.length > 0 && (currentScreen === 'default' || currentScreen === 'selection')) showScreen('selection');
        else if (currentScreen === 'selection' && uploadedFiles.length === 0) showScreen('default');
        else if (currentScreen === 'default' && primaryBtn) primaryBtn.disabled = (selectedImages.length === 0 && uploadedFiles.length === 0);
    }
};

// --- Final Init ---
injectFonts();

try {
    lottieUpload = lottie.loadAnimation({
        container: document.getElementById('lottie-upload')!,
        renderer: 'svg', loop: true, autoplay: true,
        animationData: UI_ASSETS.lottie['LoadFile']
    });
} catch (e) { console.error('Lottie Fail:', e); }

try {
    lottieProcessing = lottie.loadAnimation({
        container: document.getElementById('lottie-processing')!,
        renderer: 'svg', loop: true, autoplay: true,
        animationData: UI_ASSETS.lottie['LoadFile']
    });
} catch (e) { console.error('Lottie Fail:', e); }

try {
    lottieSuccess = lottie.loadAnimation({
        container: document.getElementById('lottie-success')!,
        renderer: 'svg', loop: false, autoplay: false,
        animationData: UI_ASSETS.lottie['Success']
    });
} catch (e) { console.error('Lottie Fail:', e); }

try {
    lottieMiniSuccess = lottie.loadAnimation({
        container: document.getElementById('lottie-success-mini')!,
        renderer: 'svg', loop: true, autoplay: false,
        animationData: UI_ASSETS.lottie['Success']
    });
} catch (e) { console.error('Lottie Fail:', e); }

parent.postMessage({ pluginMessage: { type: 'reset' } }, '*');
