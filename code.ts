figma.showUI(__html__, { width: 440, height: 680, themeColors: true, title: "AlltowebP - WebP Converter for Figma" });

const exportedBytes = new Map<string, Uint8Array>();

async function updateSelection() {
  const selection = figma.currentPage.selection;
  const images: { name: string, hash: string, size: { width: number, height: number } }[] = [];

  exportedBytes.clear();

  for (const node of selection) {
    try {
      // Export node as high-quality PNG for thumbnail and conversion
      const bytes = await node.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 2 } });
      exportedBytes.set(node.id, bytes);

      images.push({
        name: node.name,
        hash: node.id, // Use node ID as hash
        size: { width: node.width, height: node.height }
      });
    } catch (e) {
      console.error('Export failed for node:', node.name, e);
    }
  }

  console.log('Selection changed. Units found:', images.length);
  figma.ui.postMessage({ type: 'selection-changed', images });
}

figma.on("selectionchange", updateSelection);

figma.ui.onmessage = async (msg) => {
  if (msg.type === 'get-image-bytes') {
    const bytes = exportedBytes.get(msg.hash);
    if (bytes) {
      figma.ui.postMessage({ type: 'image-bytes', hash: msg.hash, bytes });
    } else {
      // Fallback: search by ID if it's not in cache
      const node = figma.getNodeById(msg.hash) as SceneNode;
      if (node && "exportAsync" in node) {
        const b = await node.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 2 } });
        figma.ui.postMessage({ type: 'image-bytes', hash: msg.hash, bytes: b });
      }
    }
  }

  if (msg.type === 'reset') {
    updateSelection();
  }

  if (msg.type === 'clear-all') {
    figma.currentPage.selection = [];
    updateSelection();
  }
};

// Initial check
updateSelection();
