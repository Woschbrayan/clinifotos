export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/** Dev mailer: prints messages to the console. Swap for SMTP/Resend/SES in production. */
class ConsoleMailer implements Mailer {
  async send(message: MailMessage) {
    console.info(`\n📧 E-mail para ${message.to}\nAssunto: ${message.subject}\n\n${message.text}\n`);
  }
}

export const mailer: Mailer = new ConsoleMailer();
