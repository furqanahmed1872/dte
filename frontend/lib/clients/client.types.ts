export interface Client {
  id: string;
  name: string;
  externalSlug: string;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ClientListResponse {
  success: boolean;
  data: Client[];
  pagination: Pagination;
}

export interface ClientDetailResponse {
  success: boolean;
  data: Client;
}

export interface ClientDoc {
  id: string;
  fileName: string;
  fileUrl: string;
  year: string | null;
  fetchedAt: string;
}

export interface ClientDocsResponse {
  success: boolean;
  data: ClientDoc[];
}
