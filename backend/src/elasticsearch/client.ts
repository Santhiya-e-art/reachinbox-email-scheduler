import { Client } from '@elastic/elasticsearch';
import { env } from '../config/env';
import { logger } from '../utils/logger';

const esNode = env.ELASTICSEARCH_NODE || env.ELASTICSEARCH_URL || 'https://my-elasticsearch-project-da5fcc.es.us-central1.gcp.elastic.cloud:443';

export const esClient = new Client({
  node: esNode,
  auth: {
    apiKey: env.ELASTICSEARCH_API_KEY,
  },
  tls: {
    rejectUnauthorized: false,
  },
});

export async function initElasticsearchIndex(): Promise<void> {
  try {
    const indexName = env.ELASTICSEARCH_INDEX;
    const exists = await esClient.indices.exists({ index: indexName });

    if (!exists) {
      await esClient.indices.create({
        index: indexName,
        mappings: {
          properties: {
            id: { type: 'keyword' },
            userId: { type: 'keyword' },
            senderId: { type: 'keyword' },
            recipient: { type: 'text', fields: { keyword: { type: 'keyword' } } },
            subject: { type: 'text' },
            body: { type: 'text' },
            status: { type: 'keyword' },
            scheduledAt: { type: 'date' },
            sentAt: { type: 'date' },
            createdAt: { type: 'date' },
            errorMessage: { type: 'text' },
          },
        },
      });
      logger.info(`✅ Created Elasticsearch index: ${indexName}`);
    } else {
      logger.info(`ℹ️ Elasticsearch index '${indexName}' already exists.`);
    }
  } catch (error: any) {
    logger.error('⚠️ Elasticsearch Index Initialization Warning:', error?.message || error);
    // Do not throw to allow app startup even if ES cloud is temporarily unreachable
  }
}
