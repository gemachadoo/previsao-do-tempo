

const API_KEY = '7b59305098ae67015ac0b9d4fe4126ab'; 
const BASE_URL = 'https://api.openweathermap.org/data/2.5/';

// Elementos da interface
const body = document.body;
const themeToggle = document.getElementById('theme-toggle');
const cityInput = document.getElementById('city-input');
const searchBtn = document.getElementById('search-btn');
const geoBtn = document.getElementById('geo-btn');
const currentCityEl = document.getElementById('current-city');
const currentTempEl = document.getElementById('current-temp');
const currentMaxTempEl = document.getElementById('current-max-temp');
const currentMinTempEl = document.getElementById('current-min-temp');
const currentDescriptionEl = document.getElementById('current-description');
const currentHumidityEl = document.getElementById('current-humidity');
const currentWindEl = document.getElementById('current-wind');
const forecastTableBody = document.querySelector('#forecast-details tbody');

// Variáveis para os Gráficos
let tempChartInstance = null;
let humidityChartInstance = null;

// ===========================================
// FUNÇÕES DE CLIMA
// ===========================================

/**
 * 1. Busca dados de clima atual e previsão de 5 dias por LAT/LON
 * @param {number} lat - Latitude
 * @param {number} lon - Longitude
 */
async function fetchWeatherByCoords(lat, lon) {
    try {
        currentCityEl.textContent = 'Carregando...';
        
        // Requisições para Clima Atual e Previsão de 5 dias
        const [currentResponse, forecastResponse] = await Promise.all([
            fetch(`${BASE_URL}weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=pt`),
            fetch(`${BASE_URL}forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric&lang=pt`)
        ]);

        if (!currentResponse.ok || !forecastResponse.ok) {
            throw new Error('Erro ao buscar dados do clima.');
        }

        const currentData = await currentResponse.json();
        const forecastData = await forecastResponse.json();

        displayCurrentWeather(currentData);
        displayForecast(forecastData);

    } catch (error) {
        alert(`Erro ao buscar o clima: ${error.message}. Por favor, verifique sua API Key.`);
        console.error('Erro na API:', error);
        currentCityEl.textContent = 'Erro';
        clearData();
    }
}

/**
 * 2. Busca as coordenadas (lat/lon) a partir do nome da cidade.
 * @param {string} city - Nome da cidade
 */
async function getCoordsByCity(city) {
    if (!city) return;

    try {
        const geoResponse = await fetch(`${BASE_URL}weather?q=${city}&appid=${API_KEY}&units=metric&lang=pt`);
        if (!geoResponse.ok) {
            if (geoResponse.status === 404) {
                alert(`Cidade "${city}" não encontrada.`);
                currentCityEl.textContent = 'Cidade não encontrada';
                clearData();
                return;
            }
            throw new Error('Erro ao buscar coordenadas da cidade.');
        }
        
        const geoData = await geoResponse.json();
        const { lat, lon } = geoData.coord;

        // Após obter as coordenadas, busca o clima
        await fetchWeatherByCoords(lat, lon);
    } catch (error) {
        alert(`Erro na busca por cidade: ${error.message}`);
        console.error('Erro na busca por cidade:', error);
    }
}

/**
 * 3. Exibe o Clima Atual (Requisito 2).
 * @param {object} data - Dados do clima atual
 */
function displayCurrentWeather(data) {
    const cityName = data.name;
    const { temp, temp_min, temp_max, humidity } = data.main;
    const windSpeed = (data.wind.speed * 3.6).toFixed(1); // Converte m/s para km/h
    const description = data.weather[0].description.replace(/\b\w/g, l => l.toUpperCase()); // Capitaliza

    currentCityEl.textContent = cityName;
    currentTempEl.textContent = `${Math.round(temp)}°`;
    currentMaxTempEl.textContent = `${Math.round(temp_max)}`;
    currentMinTempEl.textContent = `${Math.round(temp_min)}`;
    currentDescriptionEl.textContent = description;
    currentHumidityEl.textContent = `${humidity}`;
    currentWindEl.textContent = `${windSpeed}`;
}

/**
 * 4. Processa os dados de previsão e exibe a Tabela e os Gráficos (Requisitos 3 e 6).
 * @param {object} data - Dados de previsão de 5 dias (3h/3h)
 */
function displayForecast(data) {
    // A OpenWeatherMap fornece dados a cada 3 horas. Agrupamos por dia.
    const dailyForecasts = {};
    const today = new Date().toISOString().split('T')[0];

    data.list.forEach(item => {
        const date = item.dt_txt.split(' ')[0]; // YYYY-MM-DD

        // Ignora as previsões de hoje para focar nos próximos 5 dias
        if (date === today) return; 

        if (!dailyForecasts[date]) {
            dailyForecasts[date] = {
                temps: [],
                wind: [],
                pop: [], // Probability of Precipitation
                conditions: [],
                count: 0
            };
        }

        dailyForecasts[date].temps.push(item.main.temp);
        dailyForecasts[date].wind.push(item.wind.speed * 3.6);
        dailyForecasts[date].pop.push(item.pop * 100);
        dailyForecasts[date].conditions.push(item.weather[0].description);
        dailyForecasts[date].count++;
    });

    const finalForecast = [];
    for (const date in dailyForecasts) {
        const dayData = dailyForecasts[date];
        
        // Calcula as médias e máximas/mínimas
        const tempSum = dayData.temps.reduce((a, b) => a + b, 0);
        const windSum = dayData.wind.reduce((a, b) => a + b, 0);
        const popMax = Math.max(...dayData.pop);
        const tempMax = Math.max(...dayData.temps);
        const tempMin = Math.min(...dayData.temps);
        
        // Condição mais comum (simplificado: usa a condição do meio do dia)
        const conditionIndex = Math.floor(dayData.conditions.length / 2);
        const condition = dayData.conditions[conditionIndex];
        
        finalForecast.push({
            date: date,
            tempAvg: tempSum / dayData.count,
            tempMax: tempMax,
            tempMin: tempMin,
            windAvg: windSum / dayData.count,
            pop: popMax,
            condition: condition.replace(/\b\w/g, l => l.toUpperCase())
        });
        
        // Limita a 5 dias para o gráfico e a tabela (Requisito 3)
        if (finalForecast.length >= 5) break; 
    }

    // Renderiza a Tabela
    renderTable(finalForecast);

    // Renderiza os Gráficos (Requisito 6)
    renderCharts(finalForecast);
}

/**
 * 5. Renderiza as linhas da Tabela de Previsão.
 * @param {Array} forecast - Previsão diária processada
 */
function renderTable(forecast) {
    forecastTableBody.innerHTML = '';

    if (forecast.length === 0) {
        forecastTableBody.innerHTML = '<tr><td colspan="6">Previsão não disponível.</td></tr>';
        return;
    }

    forecast.forEach(item => {
        const dateObj = new Date(item.date);
        const formattedDate = dateObj.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

        const row = `
            <tr>
                <td>${formattedDate}</td>
                <td>${item.condition}</td>
                <td>${Math.round(item.tempAvg)}°C</td>
                <td>${Math.round(item.tempMax)}°C</td>
                <td>${item.windAvg.toFixed(1)} km/h</td>
                <td>${Math.round(item.pop)}%</td>
            </tr>
        `;
        forecastTableBody.insertAdjacentHTML('beforeend', row);
    });
}

/**
 * 6. Cria e atualiza os Gráficos de Temperatura e Umidade (Prob. Chuva) (Requisito 6).
 * @param {Array} forecast - Previsão diária processada
 */
function renderCharts(forecast) {
    const dates = forecast.map(item => new Date(item.date).toLocaleDateString('pt-BR', { weekday: 'short' }));
    const maxTemps = forecast.map(item => Math.round(item.tempMax));
    const minTemps = forecast.map(item => Math.round(item.tempMin));
    const popValues = forecast.map(item => Math.round(item.pop));

    // Configuração base do gráfico (reutilizável)
    const chartConfig = (id, label, data, color) => ({
        type: 'line',
        data: {
            labels: dates,
            datasets: [{
                label: label,
                data: data,
                borderColor: color,
                backgroundColor: color.replace(')', ', 0.2)'), // Cor com transparência
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: false }
            },
            plugins: {
                legend: {
                    display: label === 'Temperatura Máxima' ? true : false // Apenas um gráfico precisa de legenda
                }
            }
        }
    });

    // Gráfico de Temperatura (Máxima e Mínima)
    if (tempChartInstance) tempChartInstance.destroy();
    const tempCtx = document.getElementById('temperatureChart').getContext('2d');
    tempChartInstance = new Chart(tempCtx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [
                {
                    label: 'Temperatura Máxima (°C)',
                    data: maxTemps,
                    borderColor: 'rgb(255, 99, 132)',
                    backgroundColor: 'rgba(255, 99, 132, 0.2)',
                    fill: false,
                    tension: 0.4
                },
                {
                    label: 'Temperatura Mínima (°C)',
                    data: minTemps,
                    borderColor: 'rgb(54, 162, 235)',
                    backgroundColor: 'rgba(54, 162, 235, 0.2)',
                    fill: false,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: false, title: { display: true, text: 'Temperatura (°C)' } }
            },
            plugins: {
                title: { display: true, text: 'Oscilação de Temperatura' }
            }
        }
    });

    // Gráfico de Probabilidade de Chuva (Umidade)
    if (humidityChartInstance) humidityChartInstance.destroy();
    const humidityCtx = document.getElementById('humidityChart').getContext('2d');
    humidityChartInstance = new Chart(humidityCtx, 
        chartConfig(
            'humidityChart', 
            'Probabilidade de Chuva (%)', 
            popValues, 
            'rgb(75, 192, 192)'
        )
    );
}

/**
 * Limpa os dados da interface em caso de erro.
 */
function clearData() {
    currentTempEl.textContent = '--';
    currentMaxTempEl.textContent = '--';
    currentMinTempEl.textContent = '--';
    currentDescriptionEl.textContent = 'N/A';
    currentHumidityEl.textContent = '--';
    currentWindEl.textContent = '--';
    forecastTableBody.innerHTML = '<tr><td colspan="6">Dados não disponíveis.</td></tr>';
    if (tempChartInstance) tempChartInstance.destroy();
    if (humidityChartInstance) humidityChartInstance.destroy();
}

// ===========================================
// GEOLOCALIZAÇÃO E EVENTOS
// ===========================================

/**
 * Requisito 5: Geolocalização do Usuário.
 */
function handleGeolocation() {
    if (navigator.geolocation) {
        currentCityEl.textContent = 'Localizando...';
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;
                fetchWeatherByCoords(lat, lon);
            },
            (error) => {
                console.error("Erro na geolocalização:", error);
                alert('Não foi possível obter sua localização. Por favor, digite uma cidade.');
                currentCityEl.textContent = 'Erro de Localização';
                clearData();
                getCoordsByCity('Porto Alegre'); // Padrão se a geo falhar
            }
        );
    } else {
        alert('Seu navegador não suporta Geolocalização.');
        getCoordsByCity('Porto Alegre');
    }
}

/**
 * Requisito 7: Alterna entre tema Dark e Light.
 */
themeToggle.addEventListener('click', () => {
    body.classList.toggle('dark-theme');
    body.classList.toggle('light-theme');
    // Forçar a atualização dos gráficos para o novo tema
    if (tempChartInstance) tempChartInstance.update();
    if (humidityChartInstance) humidityChartInstance.update();
});

/**
 * Requisito 4: Lida com a busca por cidade.
 */
searchBtn.addEventListener('click', () => {
    const city = cityInput.value.trim();
    if (city) {
        getCoordsByCity(city);
    } else {
        alert('Por favor, digite o nome de uma cidade.');
    }
});

cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        searchBtn.click();
    }
});

// Requisito 5: Botão de geolocalização
geoBtn.addEventListener('click', handleGeolocation);

// ===========================================
// INICIALIZAÇÃO
// ===========================================

// 1. Tenta buscar pela localização do usuário ao carregar
document.addEventListener('DOMContentLoaded', () => {
    handleGeolocation();
});