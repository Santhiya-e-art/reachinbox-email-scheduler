import { esClient } from '../elasticsearch/client';
import { env } from '../config/env';
import { prisma } from '../config/database';
import { logger } from '../utils/logger';

export interface ElasticsearchEmailDocument {
  id: string;
  userId: string;
  senderId: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  scheduledAt: string;
  sentAt?: string | null;
  createdAt: string;
  errorMessage?: string | null;
}

export async function indexEmailDoc(doc: ElasticsearchEmailDocument): Promise<void> {
  try {
    await esClient.index({
      index: env.ELASTICSEARCH_INDEX,
      id: doc.id,
      document: doc,
      refresh: 'wait_for',
    });
  } catch (error: any) {
    logger.error(`⚠️ Failed to index document ${doc.id} in Elasticsearch:`, error?.message || error);
    // Non-blocking
  }
}

export async function updateEmailDocStatus(
  id: string,
  status: string,
  sentAt?: Date | null,
  errorMessage?: string | null
): Promise<void> {
  try {
    const docUpdates: Record<string, any> = { status };
    if (sentAt !== undefined) docUpdates.sentAt = sentAt ? sentAt.toISOString() : null;
    if (errorMessage !== undefined) docUpdates.errorMessage = errorMessage;

    await esClient.update({
      index: env.ELASTICSEARCH_INDEX,
      id,
      doc: docUpdates,
    });
  } catch (error: any) {
    logger.error(`⚠️ Failed to update Elasticsearch status for email ${id}:`, error?.message || error);
  }
}

export async function searchEmailsInES(params: {
  userId: string;
  query?: string;
  status?: string;
  senderId?: string;
  page?: number;
  limit?: number;
}) {
  const { userId, query, status, senderId, page = 1, limit = 20 } = params;
  const from = (page - 1) * limit;

  try {
    const mustConditions: any[] = [{ term: { userId } }];

    if (status) {
      mustConditions.push({ term: { status } });
    }

    if (senderId) {
      mustConditions.push({ term: { senderId } });
    }

    if (query && query.trim()) {
      mustConditions.push({
        multi_match: {
          query: query.trim(),
          fields: ['recipient^3', 'subject^2', 'body', 'errorMessage'],
          fuzziness: 'AUTO',
        },
      });
    }

    const response = await esClient.search({
      index: env.ELASTICSEARCH_INDEX,
      from,
      size: limit,
      query: {
        bool: {
          must: mustConditions,
        },
      },
      sort: [{ scheduledAt: { order: 'desc' } }],
    });

    const hits = response.hits.hits.map((hit: any) => hit._source);
    const total = typeof response.hits.total === 'number' ? response.hits.total : response.hits.total?.value || 0;

    return {
      source: 'elasticsearch',
      data: hits,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  } catch (error: any) {
    logger.warn('⚠️ Elasticsearch search failed or unavailable, falling back to PostgreSQL:', error?.message || error);
    return null; // Fallback signal for controller to query PostgreSQL directly
  }
}

export async function reindexAllEmailsFromDB(): Promise<{ totalCount: number; indexedCount: number }> {
  try {
    const emails = await prisma.scheduledEmail.findMany();
    let indexedCount = 0;

    for (const email of emails) {
      await indexEmailDoc({
        id: email.id,
        userId: email.userId,
        senderId: email.senderId,
        recipient: email.recipient,
        subject: email.subject,
        body: email.body,
        status: email.status,
        scheduledAt: email.scheduledAt.toISOString(),
        sentAt: email.sentAt ? email.sentAt.toISOString() : null,
        createdAt: email.createdAt.toISOString(),
        errorMessage: email.errorMessage,
      });
      indexedCount++;
    }

    return { totalCount: emails.length, indexedCount };
  } catch (error: any) {
    logger.error('❌ Reindexing failed:', error?.message || error);
    throw error;
  }
}
