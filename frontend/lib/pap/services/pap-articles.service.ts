import { apiClient } from "@/lib/api/client";
import { PAP_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  PapArticleDetail,
  PapArticleDetailResponse,
  PapArticleFilter,
  PapArticleListResponse,
  PapArticleRow,
  PublishArticleResponse,
  PublishArticleResult
} from "@/lib/pap/types/articles.types";

export const papArticlesService = {
  async listArticles(status: PapArticleFilter = "all"): Promise<PapArticleRow[]> {
    const response = await apiClient.get<PapArticleListResponse>(
      PAP_ENDPOINTS.ARTICLES(status)
    );
    return response.data;
  },

  async getArticle(id: string): Promise<PapArticleDetail> {
    const response = await apiClient.get<PapArticleDetailResponse>(PAP_ENDPOINTS.ARTICLE(id));
    return response.data;
  },

  async publishArticle(id: string): Promise<PublishArticleResult> {
    const response = await apiClient.post<PublishArticleResponse>(
      PAP_ENDPOINTS.ARTICLE_PUBLISH(id),
      {}
    );
    return response.data;
  }
};
