if ('serviceWorker' in navigator) {
 navigator.serviceWorker.register('./tour-offline-worker.js').catch(()=>{});
}
