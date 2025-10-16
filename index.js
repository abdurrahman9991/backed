// Basic Express backend for your Telegram Mini App

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { createClient } = require('@supabase/supabase-js');

// ⚠️ Replace with your Supabase credentials
const SUPABASE_URL = 'https://uqackkstmdzefllutvrk.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVxYWNra3N0bWR6ZWZsbHV0dnJrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjA0NDk3MzksImV4cCI6MjA3NjAyNTczOX0.rrvA-ZMTcQKxQiQAATwYE3awT1tGpCbY31FoBorPUUg';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);



(async () => {
  try {
    const { data, error } = await supabase.from('users').select('id').limit(1);
    if (error) {
      console.error('❌ Supabase connection failed:', error.message);
    } else {
      console.log('✅ Supabase connected successfully!');
      console.log('Sample data:', data);
    }
  } catch (err) {
    console.error('❌ Error while connecting to Supabase:', err);
  }
})();

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());

// Example endpoint: Verify Telegram initData (for authentication)
const crypto = require('crypto');
function checkTelegramAuth(initData) {
    // Parse query string to object
    const params = {};
    initData.split('&').forEach(pair => {
        const [key, value] = pair.split('=');
        params[key] = decodeURIComponent(value);
    });
    const hash = params.hash;
    delete params.hash;

    // Sort and join params
    const dataCheckString = Object.keys(params)
        .sort()
        .map(key => `${key}=${params[key]}`)
        .join('\n');

    // Create secret key
    const secret = crypto.createHmac('sha256', 'WebAppData').update(TELEGRAM_BOT_TOKEN).digest();
    // Calculate hash
    const calculatedHash = crypto.createHmac('sha256', secret).update(dataCheckString).digest('hex');

    return calculatedHash === hash;
}

app.post('/api/verify', (req, res) => {
    const { initData } = req.body;
    if (!initData) return res.status(400).json({ ok: false, error: 'No initData' });

    const valid = checkTelegramAuth(initData);
    res.json({ ok: valid });
});

// Create or update user
app.post('/api/user', async (req, res) => {
    const { id, name, number, referred_by } = req.body;
    const { data, error } = await supabase
        .from('users')
        .upsert({ id, name, number, referred_by }, { onConflict: ['id'] });
    if (error) return res.status(500).json({ ok: false, error: error.message });
    res.json({ ok: true, data });
});

// Get user data
app.get('/api/user/:id', async (req, res) => {
    const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', req.params.id)
        .single();
    if (error) return res.status(404).json({ ok: false, error: error.message });
    res.json({ ok: true, data });
});

// Update balance or completed tasks
app.post('/api/user/update', async (req, res) => {
    const { id, balance, completed_tasks } = req.body;
    const updates = {};
    if (balance !== undefined) updates.balance = balance;
    if (completed_tasks !== undefined) updates.completed_tasks = completed_tasks;
    const { data, error } = await supabase
        .from('users')
        .update(updates)
        .eq('id', id);
    if (error) return res.status(500).json({ ok: false, error: error.message });
    res.json({ ok: true, data });
});

// Add referral and bonus
app.post('/api/user/refer', async (req, res) => {
    const { id, bonus } = req.body;
    const { data, error } = await supabase
        .from('users')
        .update({
            total_refer: supabase.rpc('increment', { x: 1 }),
            refer_bonus: supabase.rpc('increment', { x: bonus })
        })
        .eq('id', id);
    if (error) return res.status(500).json({ ok: false, error: error.message });
    res.json({ ok: true, data });
});

// Withdraw history (add)
app.post('/api/withdraw', async (req, res) => {
    const { user_id, method, number, amount } = req.body;
    const { data, error } = await supabase
        .from('withdrawals')
        .insert({ user_id, method, number, amount });
    if (error) return res.status(500).json({ ok: false, error: error.message });
    res.json({ ok: true, data });
});

// Get withdraw history
app.get('/api/withdraw/:user_id', async (req, res) => {
    const { data, error } = await supabase
        .from('withdrawals')
        .select('*')
        .eq('user_id', req.params.user_id)
        .order('created_at', { ascending: false });
    if (error) return res.status(500).json({ ok: false, error: error.message });
    res.json({ ok: true, data });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});