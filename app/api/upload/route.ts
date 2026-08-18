import { NextRequest } from 'next/server';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { requireAuth } from '@/lib/utils/roleGuard';
import { v2 as cloudinary } from 'cloudinary';

// Cloudinary auto-configures from CLOUDINARY_URL env var
// Fallback to individual vars for local development
if (!process.env.CLOUDINARY_URL) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const timestamp = Math.round(new Date().getTime() / 1000);
    const folder = 'biztrack/whatsapp';
    
    const signature = cloudinary.utils.api_sign_request(
      { timestamp, folder },
      cloudinary.config().api_secret!
    );

    return successResponse({
      signature,
      timestamp,
      folder,
      cloudName: cloudinary.config().cloud_name,
      apiKey: cloudinary.config().api_key
    });
  } catch (err) {
    return errorResponse('INTERNAL', 'Failed to generate upload signature', 500);
  }
}

export async function POST(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return errorResponse('VALIDATION_ERROR', 'No file provided', 400);
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const maxUploadSize = 600 * 1024 * 1024; // 600MB max
    
    if (buffer.length > maxUploadSize) {
      return errorResponse('PAYLOAD_TOO_LARGE', `File size exceeds the ${Math.round(maxUploadSize / 1024 / 1024)}MB limit`, 413);
    }
    
    const result = await new Promise<any>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'biztrack/whatsapp',
          public_id: `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.[^.]+$/, '')}`,
          resource_type: 'auto',
        },
        (err, result) => {
          if (err) reject(err);
          else resolve(result);
        }
      );
      uploadStream.end(buffer);
    });

    return successResponse(
      { url: result.secure_url, filename: file.name, mimetype: file.type, size: file.size },
      undefined,
      201
    );
  } catch (err) {
    console.error('[upload] POST failed:', err instanceof Error ? err.message : err);
    return errorResponse('INTERNAL', `Upload failed: ${err instanceof Error ? err.message : 'Unknown error'}`, 500);
  }
}
