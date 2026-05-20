// Listen for messages from inject.js
window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  
  if (event.data && event.data.type === 'GEOTRACKER_LOCATION') {
    const { lat, lng } = event.data;
    chrome.runtime.sendMessage({
      type: 'GEOTRACKER_LOCATION',
      lat: lat,
      lng: lng
    });
  }
});

// Listen for messages from popup or background
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'PERFORM_GUESS') {
    window.postMessage({
      type: 'DO_AUTO_GUESS'
    }, '*');
  }
  return true;
});

// Listen for storage changes (background.js intercepts WorldGuessr iframe coords)
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.lastLocation && changes.lastLocation.newValue) {
    const loc = changes.lastLocation.newValue;
    window.postMessage({
      type: 'UPDATE_COORDS',
      lat: loc.lat,
      lng: loc.lng
    }, '*');
  }
});

// Push initial coords just in case
chrome.storage.local.get(['lastLocation'], (result) => {
  if (result.lastLocation) {
    window.postMessage({
      type: 'UPDATE_COORDS',
      lat: result.lastLocation.lat,
      lng: result.lastLocation.lng
    }, '*');
  }
});
