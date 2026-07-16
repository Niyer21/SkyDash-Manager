// ==================== REGISTRO DEL SERVICE WORKER ====================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js')
      .then(reg => console.log('[App] Service Worker registrado con éxito:', reg.scope))
      .catch(err => console.error('[App] Error al registrar Service Worker:', err));
  });
}

// ==================== CONFIGURACIÓN & ESTADO GENERAL ====================
const API_FORECAST = 'https://api.open-meteo.com/v1/forecast';
const API_REVERSE_GEO = 'https://nominatim.openstreetmap.org/reverse';
const API_SEARCH = 'https://nominatim.openstreetmap.org/search';

const state = {
  token: sessionStorage.getItem('jwt') || null,
  theme: localStorage.getItem('skydash_theme') || 'dark',
  favorites: JSON.parse(localStorage.getItem('skydash_favorites')) || [
    { name: 'Urucurá, Brasil', lat: -2.35, lon: -54.7 },
    { name: 'Poblado 13 Bar, España', lat: 40.42, lon: -3.7 },
    { name: 'Aponte, Colombia', lat: 1.55, lon: -77.3 }
  ],
  map: null,
  activeMarker: null,
  radarLayer: null,
  currentCoords: null,
  currentCityName: null
};

// ==================== MAPEADO DE CÓDIGOS DE CLIMA (WMO) ====================
function getWeatherCodeDetails(code) {
  const codes = {
    0: { desc: 'Despejado', emoji: '☀️' },
    1: { desc: 'Principalmente despejado', emoji: '🌤️' },
    2: { desc: 'Parcialmente nublado', emoji: '⛅' },
    3: { desc: 'Cubierto de nubes', emoji: '☁️' },
    45: { desc: 'Niebla', emoji: '🌫️' },
    48: { desc: 'Niebla de escarcha', emoji: '🌫️' },
    51: { desc: 'Llovizna ligera', emoji: '🌧️' },
    53: { desc: 'Llovizna moderada', emoji: '🌧️' },
    55: { desc: 'Llovizna densa', emoji: '🌧️' },
    61: { desc: 'Lluvia ligera', emoji: '🌧️' },
    63: { desc: 'Lluvia moderada', emoji: '🌧️' },
    65: { desc: 'Lluvia fuerte', emoji: '🌧️' },
    71: { desc: 'Nieve ligera', emoji: '❄️' },
    73: { desc: 'Nieve moderada', emoji: '❄️' },
    75: { desc: 'Nieve fuerte', emoji: '❄️' },
    80: { desc: 'Chubascos ligeros', emoji: '🌦️' },
    81: { desc: 'Chubascos moderados', emoji: '🌦️' },
    82: { desc: 'Chubascos violentos', emoji: '⛈️' },
    95: { desc: 'Tormenta eléctrica', emoji: '⛈️' },
    96: { desc: 'Tormenta con granizo', emoji: '⛈️' },
    99: { desc: 'Tormenta con granizo fuerte', emoji: '⛈️' }
  };
  return codes[code] || { desc: 'Clima Variable', emoji: '⛅' };
}

// Mapeado de días de la semana
const DAYS_OF_WEEK = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// ==================== SELECTORES DOM ====================
const loginSection = document.getElementById('login-section');
const dashboardSection = document.getElementById('dashboard-section');
const loginForm = document.getElementById('login-form');
const btnLogin = document.getElementById('btn-login');
const authError = document.getElementById('auth-error');

const togglePasswordBtn = document.getElementById('btn-toggle-password');
const passwordInput = document.getElementById('password');

const btnLogout = document.getElementById('btn-logout');

const searchInput = document.getElementById('search-input');
const btnSearch = document.getElementById('btn-search');
const favoritesList = document.getElementById('favorites-list');

const weatherPlaceholder = document.getElementById('weather-placeholder');
const weatherContent = document.getElementById('weather-content');
const weatherCity = document.getElementById('weather-city');
const weatherCoords = document.getElementById('weather-coords');
const weatherDesc = document.getElementById('weather-desc');
const weatherTemp = document.getElementById('weather-temp');
const weatherHumidity = document.getElementById('weather-humidity');
const weatherWind = document.getElementById('weather-wind');
const btnToggleFavorite = document.getElementById('btn-toggle-favorite');
const forecastList = document.getElementById('forecast-list');

const chkDarkView = document.getElementById('chk-dark-view');
const chkRadar = document.getElementById('chk-radar');
const btnToggleTheme = document.getElementById('btn-toggle-theme');

// ==================== VISIBILIDAD DE CONTRASEÑA ====================
togglePasswordBtn.addEventListener('click', function() {
  if (passwordInput.type === 'password') {
    passwordInput.type = 'text';
    togglePasswordBtn.textContent = '🙈';
  } else {
    passwordInput.type = 'password';
    togglePasswordBtn.textContent = '👁️';
  }
});

// ==================== CONTROL DE AUTENTICACIÓN ====================
function checkAuth() {
  if (state.token) {
    loginSection.classList.add('hidden');
    dashboardSection.classList.remove('hidden');
    
    // Inicializar mapa y favoritos
    setTimeout(() => {
      initMap();
      renderFavorites();
      
      // Auto-cargar última búsqueda si existe en local
      const cached = localStorage.getItem('skydash_last_weather');
      if (cached) {
        const parsed = JSON.parse(cached);
        onLocationSelected(parsed.lat, parsed.lon, parsed.cityName);
      } else {
        weatherPlaceholder.classList.remove('hidden');
        weatherContent.classList.add('hidden');
      }
    }, 50);
  } else {
    loginSection.classList.remove('hidden');
    dashboardSection.classList.add('hidden');
  }
}

loginForm.addEventListener('submit', function(e) {
  e.preventDefault();
  
  const user = document.getElementById('username').value.trim();
  const pass = passwordInput.value.trim();
  
  // Activar Spinner
  btnLogin.disabled = true;
  btnLogin.querySelector('.btn-text').classList.add('hidden');
  btnLogin.querySelector('.spinner').classList.remove('hidden');
  authError.classList.add('hidden');

  // Simular retraso de red de 1.5s
  setTimeout(() => {
    if (user === 'admin' && pass === 'admin2026') {
      const tokenFicticio = 'jwt_secure_token_ucab_25';
      sessionStorage.setItem('jwt', tokenFicticio);
      state.token = tokenFicticio;
      
      checkAuth();
    } else {
      authError.classList.remove('hidden');
    }
    
    // Desactivar Spinner
    btnLogin.disabled = false;
    btnLogin.querySelector('.btn-text').classList.remove('hidden');
    btnLogin.querySelector('.spinner').classList.add('hidden');
  }, 1500);
});

btnLogout.addEventListener('click', function() {
  // Limpieza total de sesión
  sessionStorage.removeItem('jwt');
  state.token = null;
  state.currentCoords = null;
  state.currentCityName = null;
  
  // Remover marcador y capas de mapa
  if (state.activeMarker && state.map) {
    state.map.removeLayer(state.activeMarker);
    state.activeMarker = null;
  }
  if (state.radarLayer && state.map) {
    state.map.removeLayer(state.radarLayer);
    state.radarLayer = null;
  }
  
  // Volver a mostrar placeholder
  weatherPlaceholder.classList.remove('hidden');
  weatherContent.classList.add('hidden');
  
  checkAuth();
});

// ==================== CONTROL DE TEMA CLARO / OSCURO ====================
function initTheme() {
  if (state.theme === 'light') {
    document.body.classList.add('light-theme');
    btnToggleTheme.textContent = 'Modo Oscuro';
  } else {
    document.body.classList.remove('light-theme');
    btnToggleTheme.textContent = 'Modo Claro';
  }
}

btnToggleTheme.addEventListener('click', function() {
  if (state.theme === 'dark') {
    document.body.classList.add('light-theme');
    localStorage.setItem('skydash_theme', 'light');
    state.theme = 'light';
    btnToggleTheme.textContent = 'Modo Oscuro';
  } else {
    document.body.classList.remove('light-theme');
    localStorage.setItem('skydash_theme', 'dark');
    state.theme = 'dark';
    btnToggleTheme.textContent = 'Modo Claro';
  }
});

// ==================== INTEGRACIÓN DEL MAPA (LEAFLET) ====================
function initMap() {
  if (state.map) {
    state.map.invalidateSize();
    return;
  }

  // Madrid, España por defecto
  const startLat = 40.4168;
  const startLng = -3.7038;

  state.map = L.map('map').setView([startLat, startLng], 6);

  // CartoDB Dark Matter por defecto (Vista Oscura)
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap © CARTO'
  }).addTo(state.map);

  const mapElement = document.getElementById('map');
  mapElement.classList.add('map-dark');

  // Escuchar clics en el mapa
  state.map.on('click', function(e) {
    const lat = e.latlng.lat;
    const lon = e.latlng.lng;
    onLocationSelected(lat, lon);
  });
}

// Control Vista Oscura
chkDarkView.addEventListener('change', function() {
  const mapElement = document.getElementById('map');
  if (this.checked) {
    mapElement.classList.add('map-dark');
  } else {
    mapElement.classList.remove('map-dark');
  }
});

// Control de Radar (RainViewer API)
chkRadar.addEventListener('change', function() {
  toggleRadar(this.checked);
});

async function toggleRadar(show) {
  if (!state.map) return;
  
  if (show) {
    try {
      const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
      const data = await res.json();
      if (data && data.radar && data.radar.past && data.radar.past.length > 0) {
        const latestTime = data.radar.past[data.radar.past.length - 1].time;
        const radarUrl = `https://tile.rainviewer.com/v2/radar/${latestTime}/256/{z}/{x}/{y}/2/1_1.png`;
        
        if (state.radarLayer) {
          state.map.removeLayer(state.radarLayer);
        }
        
        state.radarLayer = L.tileLayer(radarUrl, {
          opacity: 0.6,
          attribution: '© RainViewer'
        }).addTo(state.map);
      }
    } catch (err) {
      console.error('Error al cargar radar:', err);
    }
  } else {
    if (state.radarLayer) {
      state.map.removeLayer(state.radarLayer);
      state.radarLayer = null;
    }
  }
}

// ==================== LÓGICA DE SELECCIÓN DE UBICACIÓN ====================
async function onLocationSelected(lat, lon, customCityName = null) {
  state.currentCoords = { lat, lon };
  
  // 1. Obtener nombre de la ciudad
  let cityName = customCityName;
  if (!cityName) {
    cityName = await fetchReverseGeocoding(lat, lon);
  }
  state.currentCityName = cityName;

  // 2. Consultar clima
  fetchWeatherData(lat, lon, cityName);
}

// Geocodificación inversa
async function fetchReverseGeocoding(lat, lon) {
  try {
    const res = await fetch(`${API_REVERSE_GEO}?format=json&lat=${lat}&lon=${lon}&zoom=10&addressdetails=1`);
    const data = await res.json();
    if (data && data.address) {
      const name = data.address.city || data.address.town || data.address.village || data.address.state || 'Ubicación Geográfica';
      const country = data.address.country || '';
      return country ? `${name}, ${country}` : name;
    }
  } catch (err) {
    console.error('Error en geocodificación inversa:', err);
  }
  return 'Ubicación Desconocida';
}

// ==================== OBTENCIÓN DE CLIMA (OPEN-METEO) ====================
async function fetchWeatherData(lat, lon, cityName) {
  weatherPlaceholder.classList.add('hidden');
  weatherContent.classList.remove('hidden');

  weatherCity.textContent = cityName;
  weatherCoords.textContent = `Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)}`;
  weatherTemp.textContent = '--';
  weatherDesc.textContent = 'Cargando clima...';
  forecastList.innerHTML = '';

  const url = `${API_FORECAST}?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    
    if (data && data.current) {
      renderWeatherDetails(data, cityName, lat, lon);
      // Guardar en cache local (Offline Fallback)
      localStorage.setItem('skydash_last_weather', JSON.stringify({ data, cityName, lat, lon }));
    }
  } catch (err) {
    console.error('Error al obtener clima:', err);
    // Carga de contingencia offline
    const cached = localStorage.getItem('skydash_last_weather');
    if (cached) {
      const parsed = JSON.parse(cached);
      renderWeatherDetails(parsed.data, parsed.cityName + ' (Sin conexión 🔌)', parsed.lat, parsed.lon);
    } else {
      weatherDesc.textContent = 'Sin conexión de red.';
    }
  }
}

function renderWeatherDetails(data, cityName, lat, lon) {
  const current = data.current;
  const weatherDetails = getWeatherCodeDetails(current.weather_code);

  // Weather Card
  weatherCity.textContent = cityName;
  weatherCoords.textContent = `Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)}`;
  weatherTemp.textContent = Math.round(current.temperature_2m);
  weatherDesc.textContent = weatherDetails.desc;
  weatherHumidity.textContent = `${current.relative_humidity_2m}%`;
  weatherWind.textContent = `${current.wind_speed_10m} km/h`;

  // Marcador en el mapa
  updateMapMarker(lat, lon, weatherDetails.emoji);

  // Pronóstico 7 días (Vertical list en panel derecho)
  forecastList.innerHTML = '';
  const daily = data.daily;
  
  for (let i = 0; i < daily.time.length; i++) {
    const dateObj = new Date(daily.time[i] + 'T00:00:00');
    const dayName = DAYS_OF_WEEK[dateObj.getDay()];
    const dailyDetails = getWeatherCodeDetails(daily.weather_code[i]);
    const maxTemp = Math.round(daily.temperature_2m_max[i]);
    const minTemp = Math.round(daily.temperature_2m_min[i]);

    const forecastItem = document.createElement('div');
    forecastItem.className = 'forecast-item';
    forecastItem.innerHTML = `
      <span class="forecast-day">${i === 0 ? 'Hoy' : dayName}</span>
      <span class="forecast-icon" title="${dailyDetails.desc}">${dailyDetails.emoji}</span>
      <span class="forecast-temp">${maxTemp}° / ${minTemp}°C</span>
    `;
    forecastList.appendChild(forecastItem);
  }
  
  updateFavoriteHeartIcon();
}

function updateMapMarker(lat, lon, emoji) {
  if (!state.map) return;

  if (state.activeMarker) {
    state.map.removeLayer(state.activeMarker);
  }

  const icon = L.divIcon({
    html: `<span>${emoji}</span>`,
    className: 'custom-leaflet-icon',
    iconSize: [40, 40],
    iconAnchor: [20, 20]
  });

  state.activeMarker = L.marker([lat, lon], { icon: icon }).addTo(state.map);
  state.map.panTo([lat, lon]);
}

// ==================== BÚSQUEDA Y GEOCODIFICACIÓN DIRECTA ====================
btnSearch.addEventListener('click', function() {
  const query = searchInput.value.trim();
  if (query) {
    fetchSearchLocation(query);
  }
});

searchInput.addEventListener('keypress', function(e) {
  if (e.key === 'Enter') {
    const query = this.value.trim();
    if (query) {
      fetchSearchLocation(query);
    }
  }
});

async function fetchSearchLocation(query) {
  try {
    const res = await fetch(`${API_SEARCH}?format=json&q=${encodeURIComponent(query)}&limit=5`);
    const data = await res.json();
    
    if (data && data.length > 0) {
      const item = data[0];
      const lat = parseFloat(item.lat);
      const lon = parseFloat(item.lon);
      const displayName = item.display_name;
      
      state.map.flyTo([lat, lon], 12, { animate: true, duration: 1.5 });
      onLocationSelected(lat, lon, displayName);
      
      // AUTO-GUARDAR ÚNICAMENTE CUANDO EL USUARIO BUSCA EN EL BUSCADOR
      const exists = state.favorites.some(fav => fav.name.toLowerCase() === displayName.toLowerCase());
      if (!exists) {
        state.favorites.push({ name: displayName, lat, lon });
        localStorage.setItem('skydash_favorites', JSON.stringify(state.favorites));
        renderFavorites();
      }
      
      searchInput.value = '';
    } else {
      alert('No se encontraron resultados para la búsqueda.');
    }
  } catch (err) {
    console.error('Error al realizar búsqueda:', err);
  }
}

// ==================== GESTIÓN DE FAVORITOS ====================
function renderFavorites() {
  favoritesList.innerHTML = '';
  
  if (state.favorites.length === 0) {
    favoritesList.innerHTML = '<li class="favorite-item" style="justify-content: center; color: var(--text-muted); font-size: 0.85rem;">Sin favoritos</li>';
    return;
  }

  state.favorites.forEach((fav, index) => {
    const item = document.createElement('li');
    item.className = 'favorite-item';
    item.innerHTML = `
      <div class="favorite-item-info">
        <span class="favorite-item-name">${fav.name}</span>
        <span class="favorite-item-coords">Lat: ${fav.lat.toFixed(2)}, Lon: ${fav.lon.toFixed(2)}</span>
      </div>
      <button class="btn-remove-fav" title="Eliminar">❌</button>
    `;

    item.addEventListener('click', (e) => {
      if (e.target.className === 'btn-remove-fav') return;
      state.map.flyTo([fav.lat, fav.lon], 11);
      onLocationSelected(fav.lat, fav.lon, fav.name);
    });

    item.querySelector('.btn-remove-fav').addEventListener('click', (e) => {
      e.stopPropagation();
      removeFavorite(index);
    });

    favoritesList.appendChild(item);
  });
}

function updateFavoriteHeartIcon() {
  if (!state.currentCoords) return;
  
  const isFav = state.favorites.some(fav => 
    fav.lat.toFixed(4) === state.currentCoords.lat.toFixed(4) && 
    fav.lon.toFixed(4) === state.currentCoords.lon.toFixed(4)
  );

  if (isFav) {
    btnToggleFavorite.classList.add('active');
    btnToggleFavorite.querySelector('.heart-icon').textContent = '♥';
  } else {
    btnToggleFavorite.classList.remove('active');
    btnToggleFavorite.querySelector('.heart-icon').textContent = '☆';
  }
}

btnToggleFavorite.addEventListener('click', function() {
  if (!state.currentCoords) return;

  const lat = state.currentCoords.lat;
  const lon = state.currentCoords.lon;
  const name = state.currentCityName;

  const exists = state.favorites.some(fav => fav.name.toLowerCase() === name.toLowerCase());

  if (exists) {
    alert('Ya guardado.');
  } else {
    state.favorites.push({ name, lat, lon });
    localStorage.setItem('skydash_favorites', JSON.stringify(state.favorites));
    renderFavorites();
    updateFavoriteHeartIcon();
    alert('Ubicación guardada.');
  }
});

function removeFavorite(index) {
  state.favorites.splice(index, 1);
  localStorage.setItem('skydash_favorites', JSON.stringify(state.favorites));
  renderFavorites();
  updateFavoriteHeartIcon();
}

// ==================== INICIALIZACIÓN DE LA APLICACIÓN ====================
initTheme();
checkAuth();
