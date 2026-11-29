import nodemailer, { type Transporter } from 'nodemailer';
import { Resend } from 'resend';

type MailProvider = 'smtp' | 'resend' | 'brevo';

interface BrevoSender {
  name?: string;
  email: string;
}

function parseBrevoSender(value: string): BrevoSender | null {
  const formattedSender = /^(.*?)\s*<([^<>]+)>$/.exec(value.trim());
  const name = formattedSender?.[1].trim().replace(/^["']|["']$/g, '');
  const email = (formattedSender?.[2] ?? value).trim();

  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) {
    return null;
  }

  return name ? { name, email } : { email };
}

function brevoErrorDetails(responseBody: string, apiKey: string): string {
  let details = 'resposta sem detalhes';

  try {
    const body: unknown = JSON.parse(responseBody);
    if (typeof body === 'object' && body !== null) {
      const error = body as { code?: unknown; message?: unknown };
      const values = [error.code, error.message].filter(
        (value): value is string => typeof value === 'string',
      );
      if (values.length > 0) {
        details = values.join(': ');
      }
    }
  } catch {
    details = 'resposta não reconhecida';
  }

  return details.split(apiKey).join('[redigida]').replace(/[\r\n]/g, ' ').slice(0, 500);
}

function escapeHtml(value: string): string {
  const escapedCharacters: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };

  return value.replace(/[&<>"']/g, (character) => escapedCharacters[character]);
}

function safeErrorDetails(error: unknown): string {
  if (typeof error !== 'object' || error === null) {
    return 'sem detalhes técnicos';
  }

  const details: string[] = [];
  if (error instanceof Error) {
    details.push(`tipo=${error.name}`);
  }
  if ('code' in error && typeof error.code === 'string') {
    details.push(`código=${error.code}`);
  }
  if ('command' in error && typeof error.command === 'string') {
    details.push(`comando=${error.command}`);
  }
  if ('responseCode' in error && typeof error.responseCode === 'number') {
    details.push(`resposta=${error.responseCode}`);
  }

  return details.length > 0 ? details.join(', ') : 'sem detalhes técnicos';
}

function verificationEmail(name: string, code: string): { html: string; text: string } {
  const safeName = escapeHtml(name);

  return {
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1D2939; background-color: #FFFFFF; border: 1px solid #E4E7EC; border-radius: 8px;">
        <h2 style="color: #1E4E8C; margin-top: 0;">Bem-vindo ao FacturaJá</h2>
        <p>Olá <strong>${safeName}</strong>,</p>
        <p>Utilize o código de verificação de 6 dígitos abaixo para confirmar a sua conta:</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="display: inline-block; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #1E4E8C; background-color: #F6F7F9; padding: 14px 28px; border-radius: 6px; border: 1px dashed #1E4E8C;">
            ${code}
          </span>
        </div>
        <p>O código expira dentro de 15 minutos. Não o partilhe com ninguém.</p>
        <p style="color: #667085; font-size: 13px;">Se não pediu a criação desta conta, ignore este e-mail.</p>
        <hr style="border: none; border-top: 1px solid #E4E7EC; margin: 24px 0;" />
        <p style="color: #667085; font-size: 12px; margin-bottom: 0;">FacturaJá — Gestão Comercial para PME em Moçambique</p>
      </div>
    `,
    text: [
      'Bem-vindo ao FacturaJá',
      '',
      `Olá ${name},`,
      '',
      'Utilize o código de verificação de 6 dígitos abaixo para confirmar a sua conta:',
      '',
      code,
      '',
      'O código expira dentro de 15 minutos. Não o partilhe com ninguém.',
      'Se não pediu a criação desta conta, ignore este e-mail.',
      '',
      'FacturaJá — Gestão Comercial para PME em Moçambique',
    ].join('\n'),
  };
}

export class MailService {
  private readonly resend: Resend | null;
  private readonly smtpTransport: Transporter | null;
  private readonly brevoApiKey: string | null;
  private readonly brevoSender: BrevoSender | null;
  private readonly provider: MailProvider | null;
  private readonly fromEmail: string;
  private readonly configurationError: string | null;

  constructor() {
    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS;
    const resendApiKey = process.env.RESEND_API_KEY;
    const brevoApiKey = process.env.BREVO_API_KEY?.trim() || null;
    const requestedProvider = process.env.MAIL_PROVIDER?.trim().toLowerCase();
    const hasSmtpCredentials = Boolean(smtpUser && smtpPass);
    const configuredFrom = process.env.MAIL_FROM?.trim() || process.env.EMAIL_FROM?.trim() || '';

    this.resend = resendApiKey ? new Resend(resendApiKey) : null;
    this.brevoApiKey = brevoApiKey;

    let providerConfigurationError: string | null = null;
    if (
      requestedProvider &&
      requestedProvider !== 'smtp' &&
      requestedProvider !== 'resend' &&
      requestedProvider !== 'brevo'
    ) {
      this.provider = null;
      providerConfigurationError = 'MAIL_PROVIDER deve ser "smtp", "resend" ou "brevo".';
    } else {
      this.provider =
        (requestedProvider === 'smtp' || requestedProvider === 'resend' || requestedProvider === 'brevo'
          ? requestedProvider
          : null) ??
        (hasSmtpCredentials ? 'smtp' : brevoApiKey ? 'brevo' : this.resend ? 'resend' : 'smtp');
    }

    const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const smtpPortValue = process.env.SMTP_PORT?.trim() || '465';
    const smtpPort = Number(smtpPortValue);
    const smtpSecureValue = process.env.SMTP_SECURE?.trim().toLowerCase() || 'true';
    const smtpSecure = smtpSecureValue === 'true';

    let smtpConfigurationError: string | null = null;
    if (this.provider === 'smtp' && (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535)) {
      smtpConfigurationError = 'SMTP_PORT deve ser um número inteiro entre 1 e 65535.';
    } else if (this.provider === 'smtp' && smtpSecureValue !== 'true' && smtpSecureValue !== 'false') {
      smtpConfigurationError = 'SMTP_SECURE deve ser "true" ou "false".';
    }

    this.smtpTransport =
      this.provider === 'smtp' && hasSmtpCredentials && !smtpConfigurationError
        ? nodemailer.createTransport({
            host: smtpHost,
            port: smtpPort,
            secure: smtpSecure,
            auth: { user: smtpUser, pass: smtpPass },
          })
        : null;

    this.fromEmail =
      configuredFrom ||
      (this.provider === 'smtp' && smtpUser
        ? `FacturaJá <${smtpUser}>`
        : this.provider === 'resend'
          ? 'FacturaJá <onboarding@resend.dev>'
          : '');
    this.brevoSender = this.provider === 'brevo' ? parseBrevoSender(this.fromEmail) : null;

    if (providerConfigurationError) {
      this.configurationError = providerConfigurationError;
    } else if (this.provider === 'smtp' && !hasSmtpCredentials) {
      this.configurationError = 'SMTP_USER e SMTP_PASS são obrigatórios para enviar e-mails via SMTP.';
    } else if (this.provider === 'resend' && !this.resend) {
      this.configurationError = 'RESEND_API_KEY não está definida para o envio via Resend.';
    } else if (this.provider === 'brevo' && !this.brevoApiKey) {
      this.configurationError = 'BREVO_API_KEY não está definida para o envio via Brevo.';
    } else if (this.provider === 'brevo' && !this.brevoSender) {
      this.configurationError = 'MAIL_FROM deve conter um endereço de e-mail válido para o Brevo.';
    } else {
      this.configurationError = smtpConfigurationError;
    }
  }

  async sendVerificationCode(to: string, code: string, name: string): Promise<boolean> {
    if (this.configurationError) {
      console.error(`[MailService] Configuração de e-mail inválida: ${this.configurationError}`);
      return false;
    }

    if (!this.provider) {
      console.error('[MailService] Não foi possível determinar o fornecedor de e-mail.');
      return false;
    }

    const email = verificationEmail(name, code);
    const subject = `${code} é o seu código de verificação - FacturaJá`;

    if (this.provider === 'smtp') {
      if (!this.smtpTransport) {
        console.error('[MailService] Transporte SMTP indisponível. Verifique a configuração SMTP.');
        return false;
      }

      try {
        await this.smtpTransport.sendMail({
          from: this.fromEmail,
          to,
          subject,
          text: email.text,
          html: email.html,
        });
        return true;
      } catch (error) {
        console.error(
          `[MailService] Falha no envio via SMTP. Verifique o servidor, a porta e as credenciais SMTP. Detalhes: ${safeErrorDetails(error)}`
        );
        return false;
      }
    }

    if (this.provider === 'brevo') {
      if (!this.brevoApiKey || !this.brevoSender) {
        console.error('[MailService] Configuração do Brevo indisponível.');
        return false;
      }

      try {
        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            accept: 'application/json',
            'api-key': this.brevoApiKey,
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            sender: this.brevoSender,
            to: [{ email: to }],
            subject,
            htmlContent: email.html,
            textContent: email.text,
          }),
        });

        if (!response.ok) {
          const responseBody = await response.text();
          console.error(
            `[MailService] O Brevo recusou o envio (HTTP ${response.status}). Detalhes: ${brevoErrorDetails(responseBody, this.brevoApiKey)}`,
          );
          return false;
        }

        return true;
      } catch (error) {
        console.error(
          `[MailService] Falha na comunicação com o Brevo. Detalhes: ${safeErrorDetails(error)}`,
        );
        return false;
      }
    }

    if (!this.resend) {
      console.error('[MailService] RESEND_API_KEY não está definida para o envio via Resend.');
      return false;
    }

    try {
      const { error } = await this.resend.emails.send({
        from: this.fromEmail,
        to,
        subject,
        text: email.text,
        html: email.html,
      });

      if (error) {
        console.error(
          `[MailService] O Resend não conseguiu enviar o e-mail. Detalhes: ${safeErrorDetails(error)}`
        );
        return false;
      }

      return true;
    } catch (error) {
      console.error(
        `[MailService] Falha na comunicação com o Resend. Detalhes: ${safeErrorDetails(error)}`
      );
      return false;
    }
  }
}
