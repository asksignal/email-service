// email-service/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// Импорт сервисного аккаунта
const serviceAccount = require('./serviceAccountKey.json');

// Инициализация Firebase Admin
initializeApp({
  credential: cert(serviceAccount)
});

const db = getFirestore();

// --- Настройка SMTP (Nodemailer) ---
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT, 10),
  secure: process.env.SMTP_PORT === '465',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// --- Express приложение ---
const app = express();
app.use(cors());
app.use(express.json());

// --- Эндпоинт для отправки кода ---
app.post('/send-verification', async (req, res) => {
  const { email, uid } = req.body;

  if (!email || !uid) {
    return res.status(400).json({ error: 'Email и uid обязательны' });
  }

  // Генерируем 6-значный код
  const code = Math.floor(100000 + Math.random() * 900000).toString();

  try {
    // Сохраняем код в Firestore (используем обычный Date)
    await db.collection('users').doc(uid).set({
      verificationCode: code,
      codeExpires: new Date(Date.now() + 10 * 60 * 1000), // 10 минут
    }, { merge: true });

    // Отправляем письмо
    const mailOptions = {
      from: process.env.FROM_EMAIL,
      to: email,
      subject: 'Код подтверждения для Хоккейного ассистента',
      html: `
        <h1>Подтверждение email</h1>
        <p>Ваш код подтверждения:</p>
        <h2 style="font-size: 32px; letter-spacing: 4px;">${code}</h2>
        <p>Код действителен 10 минут.</p>
        <p>Если вы не регистрировались, проигнорируйте это письмо.</p>
      `,
    };

    await transporter.sendMail(mailOptions);
    res.status(200).json({ success: true, message: 'Код отправлен' });
  } catch (error) {
    console.error('Ошибка:', error);
    res.status(500).json({ error: error.message });
  }
});

// --- Запуск сервера ---
const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`Email-сервис запущен на порту ${PORT}`);
});