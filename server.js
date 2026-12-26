const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// OTP 5 minute samma valid hunxa
const otpStore = new Map();

app.get('/', (req, res) => {
  res.send('SalonConnect OTP server is running!');
});

// Send OTP (Fast HTTP API via Brevo)
app.post('/send-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email required' });
    }

    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.SENDER_EMAIL || 'dhirajyaadav87@gmail.com';

    if (!apiKey) {
      return res.status(500).json({ error: 'BREVO_API_KEY is missing in Render' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(email.toLowerCase(), {
      otp,
      expiresAt: Date.now() + 5 * 60 * 1000
    });

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        sender: { name: 'SalonConnect', email: senderEmail },
        to: [{ email: email }],
        subject: 'Your SalonConnect OTP Code',
        htmlContent: `<h2>Your OTP is: <b>${otp}</b></h2><p>This code expires in 5 minutes.</p>`
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Brevo API Error:', data);
      return res.status(500).json({ error: data.message || 'Failed to send OTP' });
    }

    return res.json({ success: true, message: 'OTP sent successfully' });
  } catch (err) {
    console.error('Send OTP Error:', err);
    return res.status(500).json({ error: err.message || 'Failed to send OTP' });
  }
});

// Verify OTP
app.post('/verify-otp', (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) {
    return res.status(400).json({ error: 'Email and OTP required' });
  }

  const record = otpStore.get(email.toLowerCase());
  if (!record) {
    return res.status(400).json({ error: 'OTP not found or expired' });
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(email.toLowerCase());
    return res.status(400).json({ error: 'OTP expired' });
  }

  if (record.otp !== otp.toString()) {
    return res.status(400).json({ error: 'Invalid OTP' });
  }

  otpStore.delete(email.toLowerCase());
  return res.json({ success: true, message: 'OTP verified' });
});

const PORT = process.env.PORT || 10000;
app.listen(PORT, () => {
  console.log(`OTP server running on port ${PORT}`);
});
