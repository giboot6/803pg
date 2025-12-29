// server.js
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcrypt');
const { Low, JSONFile } = require('lowdb');
const { nanoid } = require('nanoid');
const QRCode = require('qrcode');
const path = require('path');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// Banco simples com lowdb (arquivo db.json)
const adapter = new JSONFile('db.json');
const db = new Low(adapter);

async function initDB() {
  await db.read();
  db.data = db.data || { users: [], transactions: [] };
  await db.write();
}
initDB();

const BONUS_CADASTRO = 20;
const DEPOSIT_ALLOWED = [5, 30, 40];
const DEPOSIT_MAX = 999;

// Util: gera QR dataURL que contém uma payload JSON com cpf e amount
async function generateQrDataUrl(payload) {
  const text = JSON.stringify(payload);
  return await QRCode.toDataURL(text, { errorCorrectionLevel: 'M' });
}

// Rota: cadastro
app.post('/api/register', async (req, res) => {
  const { name, cpf, password } = req.body;
  if (!name || !cpf || !password) return res.status(400).json({ error: 'name, cpf e password obrigatórios' });

  await db.read();
  const exists = db.data.users.find(u => u.cpf === cpf);
  if (exists) return res.status(400).json({ error: 'CPF já cadastrado' });

  const hash = await bcrypt.hash(password, 10);
  const user = {
    id: nanoid(),
    name,
    cpf,
    passwordHash: hash,
    balance: BONUS_CADASTRO, // bônus de cadastro
    created_at: new Date().toISOString()
  };
  db.data.users.push(user);
  db.data.transactions.push({ id: nanoid(), type: 'bonus_cadastro', cpf, amount: BONUS_CADASTRO, date: new Date().toISOString() });
  await db.write();

  const publicUser = { id: user.id, name: user.name, cpf: user.cpf, balance: user.balance };
  return res.json({ message: `Cadastro realizado. Bônus de R$${BONUS_CADASTRO} creditado.`, user: publicUser });
});

// Rota: login simples (retorna usuário)
app.post('/api/login', async (req, res) => {
  const { cpf, password } = req.body;
  if (!cpf || !password) return res.status(400).json({ error: 'cpf e password obrigatórios' });

  await db.read();
  const user = db.data.users.find(u => u.cpf === cpf);
  if (!user) return res.status(400).json({ error: 'Usuário não encontrado' });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Senha incorreta' });

  const publicUser = { id: user.id, name: user.name, cpf: user.cpf, balance: user.balance };
  return res.json({ message: 'Login OK', user: publicUser });
});

// Rota: gerar QR para pagamento (retorna dataURL)
app.post('/api/generate-qr', async (req, res) => {
  const { cpf, amount } = req.body;
  if (!cpf || amount == null) return res.status(400).json({ error: 'cpf e amount obrigatórios' });

  const numericAmount = Number(amount);
  if (isNaN(numericAmount) || numericAmount <= 0) return res.status(400).json({ error: 'amount inválido' });
  if (numericAmount > DEPOSIT_MAX) return res.status(400).json({ error: `amount maior que o máximo permitido R$${DEPOSIT_MAX}` });

  // Aceita apenas valores pré-definidos ou >= mínimo
  if (!DEPOSIT_ALLOWED.includes(numericAmount)) {
    return res.status(400).json({ error: `Valores de depósito permitidos: ${DEPOSIT_ALLOWED.join(', ')} (máx ${DEPOSIT_MAX})` });
  }

  const payload = {
    merchant: 'NickCasaAposta',
    cpf,
    amount: numericAmount,
    currency: 'BRL',
    created_at: new Date().toISOString()
  };

  try {
    const dataUrl = await generateQrDataUrl(payload);
    // registra transação pendente (simulado)
    await db.read();
    db.data.transactions.push({ id: nanoid(), type: 'deposit_request', cpf, amount: numericAmount, payload, date: new Date().toISOString() });
    await db.write();

    return res.json({ message: 'QR gerado. Efetue o pagamento e confirme manualmente.', qrDataUrl: dataUrl });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Erro ao gerar QR' });
  }
});

// Rota: endpoint de exemplo para gerar QR apenas a partir do CPF (solicitação do usuário)
app.get('/api/qr/:cpf', async (req, res) => {
  const cpf = req.params.cpf;
  const payload = { merchant: 'NickCasaAposta', cpf, info: 'QR de identificação', created_at: new Date().toISOString() };
  try {
    const dataUrl = await generateQrDataUrl(payload);
    return res.json({ cpf, qrDataUrl: dataUrl });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Erro ao gerar QR' });
  }
});

// Rota: depositar (simulação de confirmação manual do pagamento)
app.post('/api/deposit/confirm', async (req, res) => {
  const { cpf, amount } = req.body;
  if (!cpf || amount == null) return res.status(400).json({ error: 'cpf e amount obrigatórios' });

  const numericAmount = Number(amount);
  if (isNaN(numericAmount) || numericAmount <= 0) return res.status(400).json({ error: 'amount inválido' });

  await db.read();
  const user = db.data.users.find(u => u.cpf === cpf);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });

  // Simula confirmação e credita
  user.balance = (user.balance || 0) + numericAmount;
  db.data.transactions.push({ id: nanoid(), type: 'deposit_confirm', cpf, amount: numericAmount, date: new Date().toISOString() });
  await db.write();

  return res.json({ message: `Depósito de R$${numericAmount} confirmado e creditado.`, balance: user.balance });
});

// Rota: jogo "tigrin" (simples demonstração)
// Regras (exemplo): aposta x; chance de ganhar 45%; se ganhar recebe x * 1.8 (lucro 0.8x); se perder perde a aposta.
app.post('/api/play/tigrin', async (req, res) => {
  const { cpf, bet } = req.body;
  const betAmount = Number(bet);
  if (!cpf || isNaN(betAmount) || betAmount <= 0) return res.status(400).json({ error: 'cpf e bet válidos são obrigatórios' });

  await db.read();
  const user = db.data.users.find(u => u.cpf === cpf);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });

  if (user.balance < betAmount) return res.status(400).json({ error: 'Saldo insuficiente' });

  // aplica aposta
  user.balance -= betAmount;

  // sorteio
  const rnd = Math.random();
  const winProbability = 0.45;
  if (rnd <= winProbability) {
    // ganha
    const payout = +(betAmount * 1.8).toFixed(2);
    user.balance += payout;
    db.data.transactions.push({ id: nanoid(), type: 'tigrin_win', cpf, bet: betAmount, payout, date: new Date().toISOString() });
    await db.write();
    return res.json({ result: 'win', payout, balance: user.balance });
  } else {
    // perde
    db.data.transactions.push({ id: nanoid(), type: 'tigrin_lose', cpf, bet: betAmount, date: new Date().toISOString() });
    await db.write();
    return res.json({ result: 'lose', balance: user.balance });
  }
});

// Rota: obter usuário (apenas para debug/demo)
app.get('/api/user/:cpf', async (req, res) => {
  const cpf = req.params.cpf;
  await db.read();
  const user = db.data.users.find(u => u.cpf === cpf);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
  const publicUser = { id: user.id, name: user.name, cpf: user.cpf, balance: user.balance };
  return res.json({ user: publicUser });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Nick Casa Aposta rodando em http://localhost:${PORT}`);
});