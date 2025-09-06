
// API Endpoints
const weather = "https://api.open-meteo.com/v1/forecast?latitude=31.5497&longitude=74.3436&hourly=temperature_2m,relative_humidity_2m&timezone=auto&current_weather=true";
const country_name = "https://restcountries.com/v3.1/name/pakistan";
const exchange_rate = "https://api.exchangerate-api.com/v4/latest/USD";

// initializing map
var map = L.map('map').setView([20, 0], 2);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
}).addTo(map);

// global marker variable

let marker; 

// search city function and update map 

document.getElementById("search-city").addEventListener("input", function(e) {
    e.preventDefault();
    const city = document.getElementById("search-city").value;
    if (city) {
        searchCity(city);
    }
});
async function searchCity(city) {
    try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${city}`);
        const data = await response.json();
        if (data.length === 0) {
            alert("City not found");
            return;
        }
        const lat = data[0].lat;
        const lon = data[0].lon;
        map.setView([lat, lon], 10);
        if (marker) {
            map.removeLayer(marker);
        }
        marker = L.marker([lat, lon]).addTo(map);
        fetchWeather(lat, lon);

            // fetch country info
            fetchCountry(city);

            // fetch currency
            fetchCurrency();
    } catch (error) {
        console.error('Error:', error);
    }
}

// fetch weather data
async function fetchWeather(lat, lon) {
    try {
        const response = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,relative_humidity_2m&current_weather=true&timezone=auto`
        );

        // ✅ you must parse the JSON here
        const data = await response.json();

        // ✅ now data exists
        updateWeather(data);

    } catch (error) {
        console.error('Error fetching weather data:', error);
    }
}

// current weather update
const updateWeather = (data) => {
    if (!data.current_weather) {
        console.error('No current weather data available');
        return;
    }

    const temp = data.current_weather.temperature;
    const wind = data.current_weather.windspeed;

    document.getElementById("weather").innerHTML = `
      <h5>🌤 Current Weather</h5>
      <p>Temperature: ${temp} °C</p>
      <p>Wind Speed: ${wind} km/h</p>
    `;

    // chart.js for temperature and humidity
    const hours = data.hourly.time.slice(0, 24);
    const temperatures = data.hourly.temperature_2m.slice(0, 24);
    const humidity = data.hourly.relative_humidity_2m.slice(0, 24);

    const ctx = document.getElementById('forecastChart').getContext('2d');
    if (window.forecastChart instanceof Chart) {
        window.forecastChart.destroy();
    }

    window.forecastChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: hours.map(time => new Date(time).getHours() + ":00"),
            datasets: [
                {
                    label: 'Temperature (°C)',
                    data: temperatures,
                    borderColor: 'rgba(255, 99, 132, 1)',
                    backgroundColor: 'rgba(255, 99, 132, 0.2)',
                    yAxisID: 'y',
                },
                {
                    label: 'Humidity (%)',
                    data: humidity,
                    borderColor: 'rgba(54, 162, 235, 1)',
                    backgroundColor: 'rgba(54, 162, 235, 0.2)',
                    yAxisID: 'y1',
                }
            ]
        },
        options: { 
            responsive: true,
        }
    });
};
  
// fetch country data
async function fetchCountry(city) {
    try {
        // Step 1: Get location details from Nominatim
        const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${city}&addressdetails=1&limit=1`
        );
        const geoData = await geoRes.json();

        if (geoData.length === 0) {
            document.getElementById("countryInfo").innerHTML = "<p>❌ City not found</p>";
            return;
        }

        // Extract country name directly
        const countryName = geoData[0].address.country;

        // Step 2: Get detailed country info from REST Countries API
        const countryRes = await fetch(`https://restcountries.com/v3.1/name/${countryName}?fullText=true`);
        const countryData = await countryRes.json();

        if (!countryData[0]) {
            document.getElementById("countryInfo").innerHTML = "<p>❌ Country details not available</p>";
            return;
        }

        const country = countryData[0];
        const name = country.name.common;
        const capital = country.capital ? country.capital[0] : "N/A";
        const region = country.region || "N/A";
        const population = country.population?.toLocaleString() || "N/A";
        const area = country.area ? country.area.toLocaleString() + " km²" : "N/A";
        const languages = country.languages ? Object.values(country.languages).join(", ") : "N/A";
        const currencies = country.currencies ? Object.values(country.currencies).map(c => c.name).join(", ") : "N/A";

        // Step 3: Update UI
        document.getElementById("countryInfo").innerHTML = `
            <h5>🏳️ Country: ${name}</h5>
            <p><strong>Capital:</strong> ${capital}</p>
            <p><strong>Region:</strong> ${region}</p>
            <p><strong>Population:</strong> ${population}</p>
            <p><strong>Area:</strong> ${area}</p>
            <p><strong>Languages:</strong> ${languages}</p>
            <p><strong>Currencies:</strong> ${currencies}</p>
        `;
    } catch (error) {
        console.error("Error fetching country data:", error);
    }
}

// Get exchange rates for searched city's country
async function getExchangeRates(countryName) {
  try {
    // Step 1: Get country details (currency info)
    const countryRes = await fetch(`https://restcountries.com/v3.1/name/${countryName}?fullText=true`);
    const countryData = await countryRes.json();

    if (!countryData[0] || !countryData[0].currencies) {
      document.getElementById("currency").innerHTML = "<p>❌ Currency info not available</p>";
      return;
    }

    // Extract currency code (e.g., JPY for Japan, PKR for Pakistan)
    const currencyCode = Object.keys(countryData[0].currencies)[0];
    const currencyName = countryData[0].currencies[currencyCode].name;

    // Step 2: Get exchange rates (base = USD)
    const exchangeRateAPI = `https://open.er-api.com/v6/latest/USD`;
    const res = await fetch(exchangeRateAPI);
    const data = await res.json();

    if (!data.rates[currencyCode]) {
      document.getElementById("currency").innerHTML = "<p>❌ Exchange rates not found</p>";
      return;
    }

    // Step 3: Show result
    document.getElementById("currency").innerHTML = `
      <h5>💱 Exchange Rates (Base: 1 USD)</h5>
      <p><strong>${currencyName} (${currencyCode}):</strong> ${data.rates[currencyCode]}</p>
      <p>EUR: ${data.rates.EUR}</p>
      <p>GBP: ${data.rates.GBP}</p>
      <p>PKR: ${data.rates.PKR}</p>
    `;
  } catch (error) {
    console.error("Exchange API error:", error);
    document.getElementById("currency").innerHTML = "<p>⚠️ Error fetching exchange rates</p>";
  }
}
async function fetchCurrency() {
    try {
        const city = document.getElementById("search-city").value || "Lahore";
        // Step 1: Get location details from Nominatim
        const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${city}&addressdetails=1&limit=1`
        );
        const geoData = await geoRes.json();
        if (geoData.length === 0) {
            document.getElementById("currency").innerHTML = "<p>❌ City not found</p>";
            return;
        }
        // Extract country name directly
        const countryName = geoData[0].address.country;

        // Fetch and display exchange rates
        getExchangeRates(countryName);
    } catch (error) {
        console.error("Error fetching currency data:", error);
    }
}


// Initial fetch for default location (Lahore, Pakistan)
searchCity("Lahore");

       
