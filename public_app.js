// app.js - interage com a API
async function postJSON(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return res.json();
}

document.getElementById('btn-register').addEventListener('click', async () => {
  const name = document.getElementById('r-name').value;
  const cpf = document.getElementById('r-cpf').value;
  const password = document.getElementById('r-pass').value;
  const msg = document.getElementById('register-msg');
  msg.textContent = 'Registrando...';
  const res = await postJSON('/api/register', { name, cpf, password });
  msg.textContent = res.message || JSON.stringify(res);
});

document.getElementById('btn-generate-qr').addEventListener('click', async () => {
  const cpf = document.getElementById('d-cpf').value;
  const amount = Number(document.getElementById('d-amount').value);
  const area = document.getElementById('qr-area');
  area.innerHTML = 'Gerando QR...';
  const res = await postJSON('/api/generate-qr', { cpf, amount });
  if (res.qrDataUrl) {
    area.innerHTML = `<p>Escaneie para pagar R$${amount}</p><img src="${res.qrDataUrl}" alt="QR" />`;
  } else {
    area.textContent = res.error || JSON.stringify(res);
  }
});

document.getElementById('btn-play').addEventListener('click', async () => {
  const cpf = document.getElementById('g-cpf').value;
  const bet = Number(document.getElementById('g-bet').value);
  const out = document.getElementById('game-result');
  out.textContent = 'Jogando...';
  const res = await postJSON('/api/play/tigrin', { cpf, bet });
  out.textContent = JSON.stringify(res);
});

document.getElementById('btn-user').addEventListener('click', async () => {
  const cpf = document.getElementById('u-cpf').value;
  const out = document.getElementById('user-info');
  out.textContent = 'Buscando...';
  const res = await fetch(`/api/user/${cpf}`);
  if (res.ok) {
    const json = await res.json();
    out.textContent = JSON.stringify(json, null, 2);
  } else {
    const json = await res.json();
    out.textContent = JSON.stringify(json);
  }
});