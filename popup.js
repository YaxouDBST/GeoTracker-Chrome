// Fix Leaflet's default icon paths (needed when bundled in an extension)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl:       "marker-icon.png",
  iconRetinaUrl: "marker-icon-2x.png",
  shadowUrl:     "marker-shadow.png",
});

// ── Custom pulsing icon ────────────────────────────────────────────────────────
const pulsingIcon = L.divIcon({
  className: "",
  html: `
    <div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
      <div style="
        position:absolute;inset:0;border-radius:50%;
        background:rgba(255,75,75,0.25);
        animation:radar 2s ease-out infinite;
      "></div>
      <div style="
        width:12px;height:12px;border-radius:50%;
        background:#ff4b4b;
        border:2.5px solid white;
        box-shadow:0 0 0 3px rgba(255,75,75,0.35),0 0 16px 6px rgba(255,75,75,0.3);
        position:relative;z-index:2;
      "></div>
    </div>
    <style>
      @keyframes radar {
        0%  { transform:scale(1); opacity:.7; }
        100%{ transform:scale(3); opacity:0; }
      }
    </style>`,
  iconSize:   [20, 20],
  iconAnchor: [10, 10],
  popupAnchor:[0, -14],
});

// ── Init Leaflet map ───────────────────────────────────────────────────────────
const map = L.map("map", {
  zoomControl: true,
  attributionControl: true,
  scrollWheelZoom: true,
  doubleClickZoom: true,
  dragging: true,
});

L.tileLayer("https://{s}.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}", {
  attribution: '© Google',
  maxZoom: 20,
  subdomains: ['mt0', 'mt1', 'mt2', 'mt3']
}).addTo(map);

// Start with a world view
map.setView([20, 0], 2);

// ── Helpers ───────────────────────────────────────────────────────────────────
const coordsText = document.getElementById("coords-text");
const copyBtn    = document.getElementById("copy-btn");
let currentLat   = null;
let currentLng   = null;
let marker       = null;

function formatCoord(val, isLat) {
  const dir = isLat ? (val >= 0 ? "N" : "S") : (val >= 0 ? "E" : "W");
  return Math.abs(val).toFixed(5) + "° " + dir;
}

// ── Copy coords ───────────────────────────────────────────────────────────────
copyBtn.addEventListener("click", () => {
  if (currentLat === null) return;
  navigator.clipboard.writeText(`${currentLat.toFixed(6)}, ${currentLng.toFixed(6)}`).then(() => {
    copyBtn.textContent = "✓ Copied";
    copyBtn.classList.add("copied");
    setTimeout(() => {
      copyBtn.textContent = "Copy";
      copyBtn.classList.remove("copied");
    }, 2000);
  });
});



// ── Place marker & update UI ──────────────────────────────────────────────────
function showLocation(loc) {
  const { country, flag, region, city, lat, lng } = loc;

  currentLat = lat;
  currentLng = lng;

  // Header
  document.getElementById("flag").textContent     = flag || "🌍";
  document.getElementById("country").textContent  = country || "—";
  document.getElementById("locality").textContent = [city, region, country]
    .filter(Boolean)
    .join(", ") || "—";

  // Coords bar
  coordsText.textContent =
    `${formatCoord(lat, true)}   ${formatCoord(lng, false)}`;

  // Build popup HTML
  const localityLine = [city, region].filter(Boolean).join(", ");
  const popupHtml = `
    <div class="popup-flag">${flag || "🌍"}</div>
    <div class="popup-country">${country || "Unknown"}</div>
    ${localityLine ? `<div class="popup-locality">${localityLine}</div>` : ""}
    <div class="popup-coords">${lat.toFixed(5)}, ${lng.toFixed(5)}</div>`;

  // Add / update marker
  if (marker) {
    marker.setLatLng([lat, lng]);
    marker.getPopup().setContent(popupHtml);
  } else {
    marker = L.marker([lat, lng], { icon: pulsingIcon })
      .addTo(map)
      .bindPopup(popupHtml, { maxWidth: 220, minWidth: 160 });
  }

  // Fly to location
  map.flyTo([lat, lng], 12, { duration: 1.2, easeLinearity: 0.3 });

  // Open popup after fly
  setTimeout(() => marker.openPopup(), 1300);

  // Show map, hide no-data
  document.getElementById("map").style.display    = "block";
  document.getElementById("no-data").style.display = "none";
}

// ── Boot ──────────────────────────────────────────────────────────────────────
chrome.storage.local.get("lastLocation", (data) => {
  if (!data.lastLocation) {
    document.getElementById("map").style.display    = "none";
    document.getElementById("no-data").style.display = "flex";
    return;
  }
  showLocation(data.lastLocation);
});

// ── Live update while popup is open ──────────────────────────────────────────
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.lastLocation) {
    showLocation(changes.lastLocation.newValue);
  }
});
