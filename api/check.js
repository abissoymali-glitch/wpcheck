export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { numbers } = req.body;
  if (!numbers || numbers.length > 50) return res.status(400).json({ error: 'Maksimum 50 numara gönderebilirsiniz.' });

  try {
    const engineUrl = process.env.WHATSAPP_ENGINE_URL;
    const response = await fetch(`${engineUrl}/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numbers })
    });
    const data = await response.json();
    const clean = data.results.filter(x => x.registered).map(x => x.number);
    
    return res.status(200).json({ 
      total_checked: numbers.length, 
      registered_count: clean.length,
      clean_numbers: clean,
      details: data.results 
    });
  } catch (error) {
    return res.status(500).json({ error: 'Motor sunucusuna ulaşılamadı.' });
  }
}
