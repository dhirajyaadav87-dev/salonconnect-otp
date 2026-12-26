const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');

const app = express();
app.use(cors());
app.use(express.json());

// OTP 5 minute samma valid hunxa
const otpStore = new Map();

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD
  }
});

// Send OTP
app.post('/send-otp', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email required' });

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  otpStore.set(email.toLowerCase(), {
    otp,
    expiresAt: Date.now() + 5 * 60 * 1000
  });

  try {
    await transporter.sendMail({
      from: `"SalonConnect" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: 'Your SalonConnect OTP Code',
      html: `<h2>SalonConnect Verification</h2><p>Your 6-digit OTP is: <b style="font-size:24px;">${otp}</b></p><p>Valid for 5 minutes.</p>`
    });
    res.json({ success: true, message: 'OTP sent to Gmail' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

// Verify OTP
app.post('/verify-otp', (req, res) => {
  const { email, otp } = req.body;
  const record = otpStore.get((email || '').toLowerCase());

  if (!record) return res.status(400).json({ error: 'No OTP found. Please resend.' });
  if (Date.now() > record.expiresAt) {
    otpStore.delete(email.toLowerCase());
    return res.status(400).json({ error: 'OTP expired' });
  }
  if (record.otp !== String(otp).trim()) {
    return res.status(400).json({ error: 'Invalid OTP' });
  }

  otpStore.delete(email.toLowerCase());
  res.json({ success: true, verified: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`OTP server running on port ${PORT}`));
