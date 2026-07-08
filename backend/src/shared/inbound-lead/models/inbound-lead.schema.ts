export type InboundLeadEntity = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  companyName: string | null;
  serviceInterest: string | null;
  message: string | null;
  source: string;
  emailConsent: boolean;
  smsConsent: boolean;
  createdAt: Date;
};

export type InboundLeadResponse = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  companyName: string | null;
  serviceInterest: string | null;
  message: string | null;
  source: string;
  emailConsent: boolean;
  smsConsent: boolean;
  createdAt: string;
};

export type CreateInboundLeadDto = {
  fullName: string;
  email: string;
  phone: string;
  companyName?: string;
  serviceInterest?: string;
  message?: string;
  source: string;
  emailConsent?: boolean;
  smsConsent?: boolean;
};
