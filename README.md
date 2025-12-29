# Nick Casa de Aposta (protótipo)

Protótipo educacional de uma casa de apostas com:
- Bônus de R$20 no cadastro.
- Depósitos via QR (valores permitidos: R$5, R$30, R$40; máximo R$999).
- Jogo de demonstração "tigrin".
- Suporte WhatsApp: +55 12 98859-0174

Avisos importantes:
- Não use em produção sem adequação legal, segurança, verificação de idade, integração de pagamentos oficiais e auditoria.
- Proteja CPFs e dados pessoais conforme LGPD.

Como rodar:
1. Instale Node.js (>= 16).
2. No diretório do projeto:
   - npm install
   - npm start
3. Abra http://localhost:3000

Endpoints úteis (exemplos):
- POST /api/register
  Body JSON: { "name": "João", "cpf": "08980597398", "password": "senha" }
  Resultado: usuário criado e crédito de R$20.

- POST /api/generate-qr
  Body JSON: { "cpf": "08980597398", "amount": 30 }
  Retorna um `qrDataUrl` (PNG data URL) que contém um payload JSON com cpf e amount.
  Exemplo (curl):
  curl -s -H "Content-Type: application/json" -d '{"cpf":"08980597398","amount":30}' http://localhost:3000/api/generate-qr

- GET /api/qr/08980597398
  Gera um QR com payload simples apenas com o CPF (exemplo solicitado).

- POST /api/deposit/confirm
  Body JSON: { "cpf":"08980597398","amount":30 }
  Usar para simular confirmação manual do pagamento e creditar o valor.

- POST /api/play/tigrin
  Body JSON: { "cpf":"08980597398", "bet": 5 }
  Jogue o jogo de demonstração (retorna win/lose e balance).

Suporte WhatsApp:
- Link: https://wa.me/5512988590174
- Número informado: +55 12 98859-0174

Observação sobre o QR com CPF 08980597398:
- O endpoint `GET /api/qr/08980597398` retorna um `qrDataUrl` que você pode exibir no navegador para obter o QR pedido.