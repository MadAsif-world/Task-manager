import prisma from '../config/database';
import { StorageLimitError } from '../utils/errors';
import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs';
import * as path from 'path';

const STORAGE_TYPE = process.env.STORAGE_TYPE || 'local';
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

// Lazy load MinIO only if needed
let minioClient: any = null;
let BUCKET_NAME: string = '';

async function getMinioClient() {
  if (!minioClient && STORAGE_TYPE === 'minio') {
    const minio = await import('../config/minio');
    minioClient = minio.minioClient;
    BUCKET_NAME = minio.BUCKET_NAME;
  }
  return { minioClient, BUCKET_NAME };
}

// Ensure upload directory exists
function ensureUploadDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export class StorageService {
  async uploadFile(
    teamId: string,
    file: Express.Multer.File
  ): Promise<{ storageKey: string; fileSize: number }> {
    // Check team storage limit
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      select: { storageUsed: true, storageLimit: true },
    });

    if (!team) {
      throw new Error('Team not found');
    }

    const newStorageUsed = team.storageUsed + BigInt(file.size);

    if (newStorageUsed > team.storageLimit) {
      throw new StorageLimitError(
        `Storage limit exceeded. Used: ${team.storageUsed}, Limit: ${team.storageLimit}`
      );
    }

    // Generate unique storage key
    const fileExtension = file.originalname.split('.').pop();
    const storageKey = `${teamId}/${uuidv4()}.${fileExtension}`;

    if (STORAGE_TYPE === 'local') {
      // Local file storage
      const filePath = path.join(UPLOAD_DIR, storageKey);
      const fileDir = path.dirname(filePath);
      ensureUploadDir(fileDir);
      fs.writeFileSync(filePath, file.buffer);
    } else {
      // MinIO storage
      const { minioClient, BUCKET_NAME } = await getMinioClient();
      await minioClient.putObject(
        BUCKET_NAME,
        storageKey,
        file.buffer,
        file.size,
        {
          'Content-Type': file.mimetype,
        }
      );
    }

    // Update team storage usage
    await prisma.team.update({
      where: { id: teamId },
      data: { storageUsed: newStorageUsed },
    });

    return {
      storageKey,
      fileSize: file.size,
    };
  }

  async deleteFile(teamId: string, storageKey: string, fileSize: bigint): Promise<void> {
    if (STORAGE_TYPE === 'local') {
      // Local file deletion
      const filePath = path.join(UPLOAD_DIR, storageKey);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } else {
      // MinIO deletion
      const { minioClient, BUCKET_NAME } = await getMinioClient();
      await minioClient.removeObject(BUCKET_NAME, storageKey);
    }

    // Update team storage usage
    await prisma.team.update({
      where: { id: teamId },
      data: {
        storageUsed: {
          decrement: fileSize,
        },
      },
    });
  }

  async getFileUrl(storageKey: string, expirySeconds: number = 3600): Promise<string> {
    if (STORAGE_TYPE === 'local') {
      // Return local file URL (served by Express static middleware)
      return `/uploads/${storageKey}`;
    } else {
      // Generate presigned URL from MinIO
      const { minioClient, BUCKET_NAME } = await getMinioClient();
      const url = await minioClient.presignedGetObject(
        BUCKET_NAME,
        storageKey,
        expirySeconds
      );
      return url;
    }
  }

  getStorageLimitByTier(tier: string): bigint {
    const limits: Record<string, bigint> = {
      free: BigInt(1073741824), // 1GB
      starter: BigInt(10737418240), // 10GB
      pro: BigInt(53687091200), // 50GB
      enterprise: BigInt(107374182400), // 100GB
    };

    return limits[tier] || limits.free;
  }
}

export default new StorageService();
