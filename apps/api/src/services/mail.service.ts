import { Resend } from 'resend';

export class MailService {
  private resend: Resend | null = null;
  private fromEmail: string;

  constructor() {
    const apiKey = process.env.RESEND_API_KEY;
    if (apiKey) {
      this.resend = new Resend(apiKey);
    }
    this.fromEmail = process.env.EMAIL_FROM || 'FacturaJá <onboarding@resend.dev>';
  }

  async sendVerificationCode(to: string, code: string, name: string): Promise<boolean> {
    if (!this.resend) {
      console.warn(
        `[MailService] RESEND_API_KEY não definida. Código de verificação para ${to}: ${code}`
      );
      return false;
    }

    try {
      const { error } = await this.resend.emails.send({
        from: this.fromEmail,
        to,
        subject: `${code} é o seu código de confirmação - FacturaJá`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1D2939; background-color: #FFFFFF; border: 1px solid #E4E7EC; border-radius: 8px;">
            <h2 style="color: #1E4E8C; margin-top: 0;">Bem-vindo ao FacturaJá!</h2>
            <p>Olá <strong>${name}</strong>,</p>
            <p>Obrigado por registar a sua empresa no FacturaJá. Utilize o código de 6 dígitos abaixo para confirmar a sua conta:</p>
            <div style="text-align: center; margin: 30px 0;">
              <span style="display: inline-block; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #1E4E8C; background-color: #F6F7F9; padding: 14px 28px; border-radius: 6px; border: 1px dashed #1E4E8C;">
                ${code}
              </span>
            </div>
            <p style="color: #667085; font-size: 13px;">Este código é válido por 15 minutos. Se não solicitou este registo, pode ignorar este e-mail com segurança.</p>
            <hr style="border: none; border-top: 1px solid #E4E7EC; margin: 24px 0;" />
            <p style="color: #667085; font-size: 12px; margin-bottom: 0;">FacturaJá — Gestão Comercial para PMEs em Moçambique</p>
          </div>
        `,
      });

      if (error) {
        console.error('[MailService] Erro ao enviar e-mail via Resend:', error);
        return false;
      }
      return true;
    } catch (err) {
      console.error('[MailService] Falha na comunicação com o Resend:', err);
      return false;
    }
  }
}

