import { prisma } from '../config/prisma';

export class FeedbackService {
  async create(
    tenantId: string,
    userId: string,
    data: { rating: number; category: string; comment?: string | null; pageRoute: string }
  ) {
    return prisma.feedback.create({
      data: {
        tenantId,
        userId,
        rating: data.rating,
        category: data.category,
        comment: data.comment ?? null,
        pageRoute: data.pageRoute,
      },
      select: { id: true, rating: true, category: true, isRead: true, createdAt: true },
    });
  }
}
