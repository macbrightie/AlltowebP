/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/*!*****************!*\
  !*** ./code.ts ***!
  \*****************/

figma.showUI(__html__, { width: 440, height: 680, themeColors: true, title: "AlltowebP - WebP Converter for Figma" });
const exportedBytes = new Map();
async function updateSelection() {
    const selection = figma.currentPage.selection;
    const images = [];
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
        }
        catch (e) {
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
        }
        else {
            // Fallback: search by ID if it's not in cache
            const node = figma.getNodeById(msg.hash);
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

/******/ })()
;
//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiY29kZS5qcyIsIm1hcHBpbmdzIjoiOzs7OztBQUFhO0FBQ2IseUJBQXlCLDJGQUEyRjtBQUNwSDtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsbURBQW1ELDZCQUE2QiwyQkFBMkI7QUFDM0c7QUFDQTtBQUNBO0FBQ0E7QUFDQSx3QkFBd0I7QUFDeEIsYUFBYTtBQUNiO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBLDJCQUEyQixtQ0FBbUM7QUFDOUQ7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsbUNBQW1DLDRDQUE0QztBQUMvRTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0EsbURBQW1ELDZCQUE2QiwyQkFBMkI7QUFDM0csdUNBQXVDLCtDQUErQztBQUN0RjtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBO0FBQ0E7QUFDQSIsInNvdXJjZXMiOlsid2VicGFjazovL2FsbHRvd2VicC8uL2NvZGUudHMiXSwic291cmNlc0NvbnRlbnQiOlsiXCJ1c2Ugc3RyaWN0XCI7XG5maWdtYS5zaG93VUkoX19odG1sX18sIHsgd2lkdGg6IDQ0MCwgaGVpZ2h0OiA2ODAsIHRoZW1lQ29sb3JzOiB0cnVlLCB0aXRsZTogXCJBbGx0b3dlYlAgLSBXZWJQIENvbnZlcnRlciBmb3IgRmlnbWFcIiB9KTtcbmNvbnN0IGV4cG9ydGVkQnl0ZXMgPSBuZXcgTWFwKCk7XG5hc3luYyBmdW5jdGlvbiB1cGRhdGVTZWxlY3Rpb24oKSB7XG4gICAgY29uc3Qgc2VsZWN0aW9uID0gZmlnbWEuY3VycmVudFBhZ2Uuc2VsZWN0aW9uO1xuICAgIGNvbnN0IGltYWdlcyA9IFtdO1xuICAgIGV4cG9ydGVkQnl0ZXMuY2xlYXIoKTtcbiAgICBmb3IgKGNvbnN0IG5vZGUgb2Ygc2VsZWN0aW9uKSB7XG4gICAgICAgIHRyeSB7XG4gICAgICAgICAgICAvLyBFeHBvcnQgbm9kZSBhcyBoaWdoLXF1YWxpdHkgUE5HIGZvciB0aHVtYm5haWwgYW5kIGNvbnZlcnNpb25cbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgbm9kZS5leHBvcnRBc3luYyh7IGZvcm1hdDogJ1BORycsIGNvbnN0cmFpbnQ6IHsgdHlwZTogJ1NDQUxFJywgdmFsdWU6IDIgfSB9KTtcbiAgICAgICAgICAgIGV4cG9ydGVkQnl0ZXMuc2V0KG5vZGUuaWQsIGJ5dGVzKTtcbiAgICAgICAgICAgIGltYWdlcy5wdXNoKHtcbiAgICAgICAgICAgICAgICBuYW1lOiBub2RlLm5hbWUsXG4gICAgICAgICAgICAgICAgaGFzaDogbm9kZS5pZCwgLy8gVXNlIG5vZGUgSUQgYXMgaGFzaFxuICAgICAgICAgICAgICAgIHNpemU6IHsgd2lkdGg6IG5vZGUud2lkdGgsIGhlaWdodDogbm9kZS5oZWlnaHQgfVxuICAgICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICAgICAgY2F0Y2ggKGUpIHtcbiAgICAgICAgICAgIGNvbnNvbGUuZXJyb3IoJ0V4cG9ydCBmYWlsZWQgZm9yIG5vZGU6Jywgbm9kZS5uYW1lLCBlKTtcbiAgICAgICAgfVxuICAgIH1cbiAgICBjb25zb2xlLmxvZygnU2VsZWN0aW9uIGNoYW5nZWQuIFVuaXRzIGZvdW5kOicsIGltYWdlcy5sZW5ndGgpO1xuICAgIGZpZ21hLnVpLnBvc3RNZXNzYWdlKHsgdHlwZTogJ3NlbGVjdGlvbi1jaGFuZ2VkJywgaW1hZ2VzIH0pO1xufVxuZmlnbWEub24oXCJzZWxlY3Rpb25jaGFuZ2VcIiwgdXBkYXRlU2VsZWN0aW9uKTtcbmZpZ21hLnVpLm9ubWVzc2FnZSA9IGFzeW5jIChtc2cpID0+IHtcbiAgICBpZiAobXNnLnR5cGUgPT09ICdnZXQtaW1hZ2UtYnl0ZXMnKSB7XG4gICAgICAgIGNvbnN0IGJ5dGVzID0gZXhwb3J0ZWRCeXRlcy5nZXQobXNnLmhhc2gpO1xuICAgICAgICBpZiAoYnl0ZXMpIHtcbiAgICAgICAgICAgIGZpZ21hLnVpLnBvc3RNZXNzYWdlKHsgdHlwZTogJ2ltYWdlLWJ5dGVzJywgaGFzaDogbXNnLmhhc2gsIGJ5dGVzIH0pO1xuICAgICAgICB9XG4gICAgICAgIGVsc2Uge1xuICAgICAgICAgICAgLy8gRmFsbGJhY2s6IHNlYXJjaCBieSBJRCBpZiBpdCdzIG5vdCBpbiBjYWNoZVxuICAgICAgICAgICAgY29uc3Qgbm9kZSA9IGZpZ21hLmdldE5vZGVCeUlkKG1zZy5oYXNoKTtcbiAgICAgICAgICAgIGlmIChub2RlICYmIFwiZXhwb3J0QXN5bmNcIiBpbiBub2RlKSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYiA9IGF3YWl0IG5vZGUuZXhwb3J0QXN5bmMoeyBmb3JtYXQ6ICdQTkcnLCBjb25zdHJhaW50OiB7IHR5cGU6ICdTQ0FMRScsIHZhbHVlOiAyIH0gfSk7XG4gICAgICAgICAgICAgICAgZmlnbWEudWkucG9zdE1lc3NhZ2UoeyB0eXBlOiAnaW1hZ2UtYnl0ZXMnLCBoYXNoOiBtc2cuaGFzaCwgYnl0ZXM6IGIgfSk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG4gICAgaWYgKG1zZy50eXBlID09PSAncmVzZXQnKSB7XG4gICAgICAgIHVwZGF0ZVNlbGVjdGlvbigpO1xuICAgIH1cbiAgICBpZiAobXNnLnR5cGUgPT09ICdjbGVhci1hbGwnKSB7XG4gICAgICAgIGZpZ21hLmN1cnJlbnRQYWdlLnNlbGVjdGlvbiA9IFtdO1xuICAgICAgICB1cGRhdGVTZWxlY3Rpb24oKTtcbiAgICB9XG59O1xuLy8gSW5pdGlhbCBjaGVja1xudXBkYXRlU2VsZWN0aW9uKCk7XG4iXSwibmFtZXMiOltdLCJzb3VyY2VSb290IjoiIn0=