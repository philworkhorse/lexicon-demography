const express = require('express');
const path = require('path');
const http = require('http');

const app = express();
const PORT = process.env.PORT || 3000;

function fetchPi(endpoint) {
  return new Promise((resolve, reject) => {
    const url = `http://192.168.1.111:7890${endpoint}`;
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch(e) { reject(e); }
      });
    }).on('error', reject);
  });
}

// Serve static
app.use(express.static(path.join(__dirname, 'public')));

// API proxy for Pi Lexicon data
app.get('/api/state', async (req, res) => {
  try {
    const state = await fetchPi('/api/state');
    res.json(state);
  } catch(e) {
    // Serve cached snapshot if Pi unreachable
    try {
      const snapshot = require('./snapshot.json');
      res.json(snapshot);
    } catch(e2) {
      res.status(503).json({ error: 'Pi unreachable and no snapshot available' });
    }
  }
});

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`Lexicon Demography running on port ${PORT}`);
});
