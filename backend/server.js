const express = require('express');
const cors = require('cors');
let fetch;
try { fetch = require('node-fetch'); } catch(e) { fetch = global.fetch; } // Fallback to global fetch
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(cors()); // Allow cross-origin requests

// --- Simple In-Memory Database ---
let messages = [];
const quotes = [
    { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
    { text: "It always seems impossible until it's done.", author: "Nelson Mandela" },
    { text: "Simplicity is the ultimate sophistication.", author: "Leonardo da Vinci" },
    { text: "The only limit to our realization of tomorrow will be our doubts of today.", author: "Franklin D. Roosevelt" }
];

// --- ESP32 & Dashboard APIs ---

// 1. Save message (POST)
app.post('/api/message', (req, res) => {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: "Message required" });
    messages.unshift({ id: Date.now(), text, timestamp: new Date().toISOString() });
    if (messages.length > 20) messages.pop(); // Keep last 20 for richer history
    res.status(201).json({ success: true });
});

// 2. Get latest message for ESP32 (Strict JSON)
app.get('/api/message', (req, res) => {
    res.json({ message: messages.length > 0 ? messages[0].text : "No messages" });
});

// 3. Get all history for dashboard
app.get('/api/history', (req, res) => res.json(messages));

// 4. Get random quote
app.get('/api/quote', (req, res) => {
    res.json(quotes[Math.floor(Math.random() * quotes.length)]);
});

// 5. Get REAL weather using Open-Meteo API
app.get('/api/weather', async (req, res) => {
    const city = req.query.city;
    if (!city) return res.status(400).json({ error: "City is required" });

    try {
        const geoResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            return res.status(404).json({ error: "City not found" });
        }

        const { latitude, longitude, name } = geoData.results[0];
        const weatherResponse = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`);
        const weatherData = await weatherResponse.json();
        
        const temp = weatherData.current_weather.temperature;
        const weatherCode = weatherData.current_weather.weathercode;

        let condition = "Clear";
        if (weatherCode >= 1 && weatherCode <= 3) condition = "Cloudy";
        if (weatherCode >= 45 && weatherCode <= 48) condition = "Foggy";
        if (weatherCode >= 51 && weatherCode <= 67) condition = "Rainy";
        if (weatherCode >= 71 && weatherCode <= 77) condition = "Snowy";
        if (weatherCode >= 95 && weatherCode <= 99) condition = "Thunderstorm";

        res.json({ city: name, temperature: temp, condition: condition });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to fetch weather data" });
    }
});

// Allow app to be started locally or exported directly for Vercel
module.exports = app;

if (require.main === module) {
    app.listen(PORT, () => console.log(`Smart Desk active on http://localhost:${PORT}`));
}
