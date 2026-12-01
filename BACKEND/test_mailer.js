import 'dotenv/config';
import { MailerSend, EmailParams, Sender, Recipient } from 'mailersend';

const destinatario = 'workflow.sistem@gmail.com';
const apiKey = (process.env.MAILERSEND_API_KEY && process.env.MAILERSEND_API_KEY.trim())
  ? process.env.MAILERSEND_API_KEY.trim()
  : 'mlsn.a25feb8af29d7f19472dd574a607354c9fa6bca836169c726bef1501a839b589';

const fromEmail = (process.env.MAILERSEND_FROM_EMAIL && process.env.MAILERSEND_FROM_EMAIL.trim())
  ? process.env.MAILERSEND_FROM_EMAIL.trim()
  : 'nao-responda@test-pzkmgq7me52l059v.mlsender.net';

const mailerSend = new MailerSend({ apiKey });
const sentFrom = new Sender(fromEmail, 'WorkFlow Sistema');
const recipients = [new Recipient(destinatario, 'WorkFlow Sistema')];

const emailParams = new EmailParams()
  .setFrom(sentFrom)
  .setTo(recipients)
  .setSubject('IDEIA SCRIPT - WORKFLOW SISTEMA (TESTE MAILER)')
  .setText('Teste automático de envio de sugestão de script via Mailer para workflow.sistem@gmail.com.')
  .setHtml('<p>Teste automático de envio de sugestão de script via <strong>Mailer</strong> para <strong>workflow.sistem@gmail.com</strong>.</p>');

console.log(`Disparando teste MailerSend -> ${destinatario} (from: ${fromEmail})...`);

mailerSend.email.send(emailParams)
  .then((res) => {
    console.log('RESPOSTA MAILER (SUCESSO):', {
      statusCode: res?.statusCode,
      headers: res?.headers,
      body: res?.body
    });
  })
  .catch((err) => {
    console.error('RESPOSTA MAILER (ERRO):', {
      statusCode: err?.statusCode,
      body: err?.body || err?.message
    });
    process.exitCode = 1;
  });
