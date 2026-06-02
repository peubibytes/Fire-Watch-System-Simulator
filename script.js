// ─── CLOCK ──────────────────────────────────────────────────────────────
function updateClock() {
  const now = new Date();
  document.getElementById('clock').textContent =
    now.toLocaleTimeString('pt-BR', { hour12: false });
}
setInterval(updateClock, 1000);
updateClock();

// ─── KEYBOARD SUPPORT ───────────────────────────────────────────────────
document.getElementById('search-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') doSearch();
});

// ─── MAP INIT ───────────────────────────────────────────────────────────
const map = L.map('map', {
  center: [-14, -51],
  zoom: 4,
  zoomControl: true,
  attributionControl: false,
});

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 18,
}).addTo(map);

// Add subtle attribution
L.control.attribution({ prefix: false, position: 'bottomright' })
  .addAttribution('© OSM · OWM · NASA FIRMS')
  .addTo(map);

let fireLayerGroup = L.layerGroup().addTo(map);
let locationMarker = null;

// ─── HELPERS ────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
function show(id)  { $(id).classList.add('visible'); }
function hide(id)  { $(id).classList.remove('visible'); }
function fadeClass(el) {
  el.classList.remove('fade-in');
  void el.offsetWidth;
  el.classList.add('fade-in');
}

function setVisible(ids, all) {
  ['placeholder','loading','error-state','location-header','temp-hero','stat-grid','fire-risk']
    .forEach(id => hide(id));
  if(all) {
    all.forEach(id => show(id));
  } else if (ids) {
    ids.forEach(id => show(id));
  }
}

// ─── CONDITION META ──────────────────────────────────────────────────────
const conditionMap = {
  'Thunderstorm': { icon: '⛈️', label: 'Tempestade' },
  'Drizzle':      { icon: '🌦️', label: 'Garoa' },
  'Rain':         { icon: '🌧️', label: 'Chuva' },
  'Snow':         { icon: '❄️', label: 'Neve' },
  'Mist':         { icon: '🌫️', label: 'Névoa' },
  'Smoke':        { icon: '💨', label: 'Fumaça' },
  'Haze':         { icon: '🌫️', label: 'Neblina' },
  'Dust':         { icon: '🌪️', label: 'Poeira' },
  'Fog':          { icon: '🌁', label: 'Nevoeiro' },
  'Sand':         { icon: '🌪️', label: 'Areia' },
  'Ash':          { icon: '🌋', label: 'Cinzas' },
  'Squall':       { icon: '💨', label: 'Rajada' },
  'Tornado':      { icon: '🌪️', label: 'Tornado' },
  'Clear':        { icon: '☀️', label: 'Céu Limpo' },
  'Clouds':       { icon: '⛅', label: 'Nublado' },
};

function getCondMeta(main) {
  return conditionMap[main] || { icon: '🌡️', label: main };
}

const windDirs = ['N','NNE','NE','ENE','L','ESE','SE','SSE','S','SSO','SO','OSO','O','ONO','NO','NNO'];
function degToDir(deg) {
  return windDirs[Math.round(deg / 22.5) % 16];
}

function humidityDesc(h) {
  if (h < 30) return 'Muito seco — risco de incêndio';
  if (h < 50) return 'Seco';
  if (h < 70) return 'Confortável';
  if (h < 85) return 'Úmido';
  return 'Muito úmido';
}

function pressureDesc(p) {
  if (p < 1000) return 'Baixa — tempo instável';
  if (p < 1013) return 'Normal-baixa';
  if (p < 1020) return 'Normal';
  if (p < 1030) return 'Alta — tempo estável';
  return 'Muito alta';
}

function visibilityDesc(v) {
  if (v < 1)  return 'Muito baixa — neblina densa';
  if (v < 4)  return 'Baixa';
  if (v < 10) return 'Moderada';
  return 'Boa visibilidade';
}

// ─── FIRE RISK CALC ──────────────────────────────────────────────────────
function calcFireRisk(data) {
  const { main: { humidity, temp }, wind: { speed }, weather } = data;
  let score = 0;
  if (humidity < 20) score += 3;
  else if (humidity < 35) score += 2;
  else if (humidity < 50) score += 1;
  if (temp > 35) score += 2;
  else if (temp > 28) score += 1;
  if (speed > 10) score += 1;
  const main = weather[0].main;
  if (['Smoke','Ash','Dust','Haze'].includes(main)) score += 2;
  if (main === 'Clear') score += 1;
  return score;
}

// ─── GENERATE FIRE MARKERS ──────────────────────────────────────────────
function generateFireMarkers(lat, lon, count, riskScore) {
  const fires = [];
  const spread = riskScore > 4 ? 1.8 : riskScore > 2 ? 1.2 : 0.8;

  for (let i = 0; i < count; i++) {
    const angle  = Math.random() * Math.PI * 2;
    const dist   = (0.1 + Math.random() * spread) * (Math.random() > 0.3 ? 1 : 0.3);
    const fLat   = lat + Math.sin(angle) * dist;
    const fLon   = lon + Math.cos(angle) * dist;
    
    // Simula a temperatura em Kelvin, mas já converte para Celsius arredondado
    const brightKelvin = 290 + Math.random() * 280;
    const brightCelsius = Math.round(brightKelvin - 273.15);

    let intensity, color;
    // Limites atualizados para Celsius
    if (brightCelsius > 227)      { intensity = 'Alta';  color = 'rgba(255,30,0,0.88)'; }
    else if (brightCelsius > 107) { intensity = 'Média'; color = 'rgba(255,140,30,0.85)'; }
    else if (brightCelsius > 47)  { intensity = 'Baixa'; color = 'rgba(255,200,60,0.80)'; }
    else                          { intensity = 'Normal'; color = 'rgba(0,212,170,0.60)'; }

    const area = (0.5 + Math.random() * 3).toFixed(1);
    
    // Armazena a temperatura já em Celsius na propriedade brightness
    fires.push({ lat: fLat, lon: fLon, brightness: brightCelsius, intensity, color, area });
  }
  return fires;
}

function renderFireMarkers(fires) {
  fireLayerGroup.clearLayers();

  fires.forEach(f => {
    // Usando os novos limiares em Celsius para definir o raio (r) visual
    const r = f.brightness > 227 ? 14 : f.brightness > 107 ? 10 : f.brightness > 47 ? 7 : 5;
    const border = f.brightness > 107 ? '2px solid rgba(255,255,255,0.25)' : '1px solid rgba(255,255,255,0.15)';

    const icon = L.divIcon({
      className: '',
      iconSize: [r * 2, r * 2],
      iconAnchor: [r, r],
      html: `<div style="
        width:${r*2}px;height:${r*2}px;
        background:${f.color};
        border-radius:50%;
        border:${border};
        box-shadow: 0 0 ${r + 4}px ${f.color};
        cursor:pointer;
      "></div>`
    });

    const marker = L.marker([f.lat, f.lon], { icon }).addTo(fireLayerGroup);
    
    // Atualizado a unidade de 'K' para '°C' no popup
    marker.bindPopup(`
      <div class="popup-title">🔥 Foco de Incêndio</div>
      <div class="popup-row"><span>Intensidade</span><span>${f.intensity}</span></div>
      <div class="popup-row"><span>Temp. Brilho</span><span>${f.brightness} °C</span></div>
      <div class="popup-row"><span>Área est.</span><span>${f.area} ha</span></div>
      <div class="popup-row"><span>Lat / Lon</span><span>${f.lat.toFixed(4)} / ${f.lon.toFixed(4)}</span></div>
    `, { maxWidth: 220 });

    // Animated pulse ring para focos de altíssima intensidade (> 177°C equivalente a antigo > 450K)
    if (f.brightness > 177) {
      const pulse = L.divIcon({
        className: '',
        iconSize: [40, 40],
        iconAnchor: [20, 20],
        html: `<div style="
          width:40px;height:40px;
          border:2px solid ${f.color};
          border-radius:50%;
          animation: fireRing 2s ease-out infinite;
          opacity:0;
          pointer-events:none;
        "></div>`
      });
      L.marker([f.lat, f.lon], { icon: pulse, interactive: false }).addTo(fireLayerGroup);
    }
  });
}

// ─── SEARCH & FETCH DATA ────────────────────────────────────────────────
async function doSearch() {
  const query = $('search-input').value.trim();
  if (!query) return;

  // Set loading state
  setVisible(['loading']);
  $('map-placeholder-msg').style.display = 'none';

  try {
    // 1. Fetch data from OpenWeatherMap
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(query)}&units=metric&lang=pt_br&appid=${OWM_KEY}`;
    const response = await fetch(url);
    
    if (!response.ok) throw new Error('Location not found');
    
    const data = await response.json();
    
    // 2. Process Coords
    const lat = data.coord.lat;
    const lon = data.coord.lon;

    // 3. Update Climate Panel UI
    $('loc-city').textContent = data.name;
    $('loc-country').textContent = data.sys.country;
    $('loc-coords').textContent = `lat ${lat.toFixed(4)} / lon ${lon.toFixed(4)}`;

    $('temp-val').innerHTML = `${Math.round(data.main.temp)}<span class="unit">°C</span>`;
    $('feels-like').textContent = `Sensação: ${Math.round(data.main.feels_like)}°C`;
    $('temp-range').textContent = `↓ ${Math.round(data.main.temp_min)}°C / ↑ ${Math.round(data.main.temp_max)}°C`;

    const meta = getCondMeta(data.weather[0].main);
    $('cond-icon').textContent = meta.icon;
    $('cond-text').textContent = data.weather[0].description.charAt(0).toUpperCase() + data.weather[0].description.slice(1);

    // Stats
    $('humidity-val').innerHTML = `${data.main.humidity}<span class="stat-unit">%</span>`;
    $('humidity-bar').style.width = `${data.main.humidity}%`;
    $('humidity-sub').textContent = humidityDesc(data.main.humidity);

    const windKmh = (data.wind.speed * 3.6).toFixed(1);
    $('wind-val').innerHTML = `${windKmh}<span class="stat-unit"> km/h</span>`;
    $('wind-dir').textContent = `Direção: ${degToDir(data.wind.deg)}`;

    $('pressure-val').innerHTML = `${data.main.pressure}<span class="stat-unit"> hPa</span>`;
    $('pressure-sub').textContent = pressureDesc(data.main.pressure);

    const visKm = (data.visibility / 1000).toFixed(1);
    $('visibility-val').innerHTML = `${visKm}<span class="stat-unit"> km</span>`;
    $('visibility-sub').textContent = visibilityDesc(visKm);

    // 4. Calculate Fire Risk
    const riskScore = calcFireRisk(data);
    let riskLevel = '';
    
    if (riskScore >= 3) {
      if (riskScore >= 5) riskLevel = 'EXTREMO';
      else if (riskScore === 4) riskLevel = 'MUITO ALTO';
      else riskLevel = 'ALTO';
      
      $('fire-risk-level').textContent = riskLevel;
    }

    // 5. Update Map Data
    map.setView([lat, lon], 10);
    if (locationMarker) map.removeLayer(locationMarker);
    
    // Add simple pin for the searched city
    locationMarker = L.circleMarker([lat, lon], {
      radius: 6, fillColor: '#ffffff', color: '#000', weight: 2, opacity: 1, fillOpacity: 0.8
    }).addTo(map);

    // Generate Mock Fire Data based on calculated risk
    const fireCount = riskScore > 2 ? Math.floor(Math.random() * 12) + 3 : Math.floor(Math.random() * 2);
    const fires = generateFireMarkers(lat, lon, fireCount, riskScore);
    renderFireMarkers(fires);

    // Update Fire Count Badge
    $('fire-count-num').textContent = fireCount;
    $('fire-count-badge').style.display = fireCount > 0 ? 'flex' : 'none';

    // 6. Transition UI Elements
    const elementsToShow = ['location-header', 'temp-hero', 'stat-grid'];
    if (riskScore >= 3) elementsToShow.push('fire-risk');
    
    setVisible(elementsToShow);
    
    elementsToShow.forEach(id => fadeClass($(id)));

  } catch (err) {
    setVisible(['error-state']);
    $('error-msg').textContent = "Localização não encontrada. Verifique o nome e tente novamente.";
  }
}