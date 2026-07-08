export interface Lead {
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
}

export interface LeadListResponse {
  success: boolean;
  data: Lead[];
}
