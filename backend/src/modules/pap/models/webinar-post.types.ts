/** Matches Website `lib/content/webinars.ts` — public webinar JSON shape. */

export type WebinarTag = {
  label: string;
  highlighted?: boolean;
};

export type WebinarObjective = {
  title: string;
  description: string;
};

export type WebinarSpeaker = {
  name: string;
  role: string;
  image: string;
  bio: string;
  linkedin?: string;
};

export type WebinarContentSection = {
  heading?: string;
  paragraphs?: string[];
  list?: string[];
  quote?: { text: string; author: string };
  highlights?: { title: string; text: string }[];
};

export type WebinarFAQ = {
  question: string;
  answer: string;
};

export type WebsiteWebinar = {
  slug: string;
  title: string;
  tags: WebinarTag[];
  icon: string;
  date: string;
  duration: string;
  image: string;
  status: 'upcoming' | 'on-demand';
  description: string;
  excerpt: string;
  overview: string;
  bannerTitle?: string;
  objectives: WebinarObjective[];
  intro: string;
  paragraphs: string[];
  sections: WebinarContentSection[];
  presenter: string;
  presenterRole: string;
  speakers: WebinarSpeaker[];
  whoShouldAttend: string[];
  faq: WebinarFAQ[];
};
