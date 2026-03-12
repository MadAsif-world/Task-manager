import { Client } from 'minio';
import logger from '../utils/logger';

const minioClient = new Client({
  endPoint: process.env.MINIO_ENDPOINT || 'localhost',
  port: parseInt(process.env.MINIO_PORT || '9000'),
  useSSL: process.env.MINIO_USE_SSL === 'true',
  accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
  secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
});

const BUCKET_NAME = process.env.MINIO_BUCKET || 'project-files';

// Initialize bucket on startup
async function initializeBucket() {
  try {
    const exists = await minioClient.bucketExists(BUCKET_NAME);
    if (!exists) {
      await minioClient.makeBucket(BUCKET_NAME, 'us-east-1');
      logger.info(`MinIO bucket '${BUCKET_NAME}' created successfully`);
    } else {
      logger.info(`MinIO bucket '${BUCKET_NAME}' already exists`);
    }
  } catch (error) {
    logger.error('Error initializing MinIO bucket:', error);
    throw error;
  }
}

// Call initialization
initializeBucket();

export { minioClient, BUCKET_NAME };
