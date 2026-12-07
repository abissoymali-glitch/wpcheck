const { Client, RemoteAuth } = require('whatsapp-web.js');
const { RedisStore } = require('wwebjs-redis');
const { createClient } = require('@redis/client');
const express = require('express');
const path = require('path');
const app = express();
app.use(express.json());

const redisClient = createClient({ url: process.env.REDIS_URL });
redisClient.connect().catch(console.error);

let waClient = null;

app.post('/admin/pair', async (req, res) => {
  const { phone } = req.body;
  if (waClient) await waClient.destroy();

  const dataPath = path.resolve('./.wwebjs_auth');
  const store = new RedisStore({ redis: redisClient, keyPrefix: 'wa-session:', dataPath });

  waClient = new Client({
    authStrategy: new RemoteAuth({ store, dataPath }),
    puppeteer: { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] },
    pairWithPhoneNumber: { phoneNumber: phone, showNotification: true }
  });

  waClient.on('code', async (code) => {
    await redisClient.set('wa:pairing_code', code);
    res.json({ code });
  });

  waClient.on('ready', async () => {
    await redisClient.set('wa:status', 'active');
    await redisClient.del('wa:pairing_code');
  });

  await waClient.initialize();
});

app.get('/admin/status', async (req, res) => {
  res.json({
    status: await redisClient.get('wa:status'),
    code: await redisClient.get('wa:pairing_code')
  });
});

app.post('/check', async (req, res) => {
  const { numbers } = req.body;
  if (!waClient || !waClient.info) return res.status(400).json({ error: 'Oturum aktif değil' });
  const results = [];
  for (const n of numbers) {
    try {
      const id = await waClient.getNumberId(n);
      results.push({ number: n, registered: !!id });
    } catch { results.push({ number: n, registered: false }); }
  }
  res.json({ results });
});

app.listen(process.env.PORT || 3000, () => console.log('Motor çalışıyor...'));
