import JSZip from 'jszip';

export async function createZip(files: { name: string, data: Uint8Array }[]): Promise<Blob> {
    const zip = new JSZip();

    for (const file of files) {
        zip.file(file.name, file.data);
    }

    return await zip.generateAsync({ type: 'blob' });
}
