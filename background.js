async function getLocationInfo(lat, long) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${long}&zoom=10&addressdetails=1`;
  
  try {
    const response = await fetch(url, {
      headers: {
        'Accept-Language': 'en-US,en;q=0.9',
        // Nominatim requires a User-Agent
        'User-Agent': 'GeoTracker-Extension/1.6'
      }
    });
    const data = await response.json();

    if (!data || !data.address) return null;

    const address = data.address;
    const country = address.country || "Unknown";
    // Nominatim doesn't provide emojis directly, so we use a generic earth or deduce it
    const flag    = "🌍"; 
    const region  = address.state || address.region || address.county || "";
    const city    = address.city || address.town || address.village || address.municipality || address.suburb || "";
    const postcode = address.postcode || "";

    return { country, flag, region, city, postcode };
  } catch (e) {
    console.error("Nominatim error:", e);
    return null;
  }
}

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    const url = details.url;
    if (!url.startsWith("https://www.google.com/maps/embed/v1/streetview?"))
      return;

    const params   = new URL(url).searchParams;
    const location = params.get("location");
    if (!location) return;

    const [lat, long] = location.split(",");

    getLocationInfo(lat, long)
      .then((info) => {
        const data = info || { country: "Unknown", flag: "🌍", region: "", city: "", postcode: "" };
        chrome.storage.local.set({
          lastLocation: {
            ...data,
            lat: parseFloat(lat),
            lng: parseFloat(long),
          },
        });
      })
      .catch((e) => {
        console.error("GeoTracker error:", e);
        // Save coords even if API completely crashes
        chrome.storage.local.set({
          lastLocation: {
            country: "Unknown", flag: "🌍", region: "", city: "", postcode: "",
            lat: parseFloat(lat),
            lng: parseFloat(long),
          },
        });
      });
  },
  { urls: ["https://www.google.com/maps/embed/v1/streetview*"] }
);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GEOTRACKER_LOCATION') {
    getLocationInfo(message.lat, message.lng)
      .then((info) => {
        if (!info) return;
        chrome.storage.local.set({
          lastLocation: {
            country:  info.country,
            flag:     info.flag,
            region:   info.region,
            city:     info.city,
            postcode: info.postcode,
            lat:      parseFloat(message.lat),
            lng:      parseFloat(message.lng),
          },
        });
      })
      .catch((e) => console.error("GeoTracker error:", e));
  }
});
