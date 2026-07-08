import { readFileSync } from 'fs';
import { join } from 'path';
import { Resend } from 'resend';

const resend = new Resend(String(process.env.RESEND_API_KEY));

const EMAIL_FROM = String(process.env.EMAIL_FROM || 'noreply@yourdomain.com');
const ADMIN_EMAIL = String(process.env.ADMIN_EMAIL || 'admin@yourdomain.com');

export type EmailTemplate = 'lead-form-confirmation' | 'lead-form-admin' | 'newsletter-subscription-confirmation' | 'newsletter-subscription-admin';

interface TemplateVariables {
  [key: string]: string | number | boolean | null;
}

function renderTemplate(template: string, variables: TemplateVariables): string {
  let html = template;

  // Simple Handlebars-like replacement
  Object.entries(variables).forEach(([key, value]) => {
    const regex = new RegExp(`{{${key}}}`, 'g');
    html = html.replace(regex, value !== null && value !== undefined ? String(value) : '');
  });

  // Remove conditional blocks if condition is false
  html = html.replace(/{{#if\s+(\w+)}}([\s\S]*?){{\/if}}/g, (_match, key, content) => {
    return variables[key] ? content : '';
  });

  return html;
}

function loadTemplate(templateName: EmailTemplate): string {
  const templatePath = join(process.cwd(), 'templates', `${templateName}.html`);
  return readFileSync(templatePath, 'utf-8');
}

export async function sendEmail(
  to: string,
  subject: string,
  templateName: EmailTemplate,
  variables: TemplateVariables,
): Promise<{ success: boolean; error?: string }> {
  try {
    const template = loadTemplate(templateName);
    const html = renderTemplate(template, variables);

    const result = await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject,
      html,
    });

    if (result.error) {
      return { success: false, error: result.error.message };
    }

    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to send email';
    return { success: false, error: message };
  }
}

export async function sendLeadFormEmails(
  userEmail: string,
  fullName: string,
  firstName: string,
  variables: TemplateVariables,
): Promise<void> {
  // Send confirmation to user
  await sendEmail(
    userEmail,
    `We received your message — ${variables.company_name || 'Peach State CPA'}`,
    'lead-form-confirmation',
    {
      first_name: firstName,
      full_name: fullName,
      email: userEmail,
      ...variables,
    },
  );

  // Send admin notification
  await sendEmail(
    ADMIN_EMAIL,
    `New Lead Submission: ${fullName}`,
    'lead-form-admin',
    {
      full_name: fullName,
      email: userEmail,
      ...variables,
    },
  );
}

export async function sendNewsletterEmails(
  userEmail: string,
  variables: TemplateVariables,
): Promise<void> {
  // Send confirmation to subscriber
  await sendEmail(
    userEmail,
    'Welcome to our newsletter',
    'newsletter-subscription-confirmation',
    {
      email: userEmail,
      ...variables,
    },
  );

  // Send admin notification
  await sendEmail(
    ADMIN_EMAIL,
    `New Newsletter Subscriber: ${userEmail}`,
    'newsletter-subscription-admin',
    {
      subscriber_email: userEmail,
      ...variables,
    },
  );
}
