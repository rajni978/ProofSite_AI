import { randomUUID } from "node:crypto";
import { PassThrough, type Writable } from "node:stream";
import { v2 as cloudinary } from "cloudinary";

interface UploadOptions {
  folder: string;
  resource_type: "image";
}

interface UploadedAsset {
  secure_url: string;
  public_id: string;
  format: string;
  bytes: number;
}

type UploadError = Error | { message: string; name?: string; http_code?: number };
type UploadCallback = (
  error?: UploadError,
  result?: UploadedAsset,
) => void;

interface CloudinaryClient {
  uploader: {
    upload_stream(options: UploadOptions, callback: UploadCallback): Writable;
    destroy(publicId: string): Promise<unknown>;
  };
}

function createE2ECloudinaryStub(): CloudinaryClient {
  return {
    uploader: {
      upload_stream(_options, callback) {
        const stream = new PassThrough();
        let bytes = 0;
        stream.on("data", (chunk: Buffer) => {
          bytes += chunk.length;
        });
        stream.once("finish", () => {
          callback(undefined, {
            secure_url:
              "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
            public_id: `e2e-test/${randomUUID()}`,
            format: "jpg",
            bytes,
          });
        });
        return stream;
      },
      async destroy(publicId) {
        return { result: "ok", public_id: publicId };
      },
    },
  };
}

function createCloudinaryClient(): CloudinaryClient {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary environment variables are missing");
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return {
    uploader: {
      upload_stream(options, callback) {
        return cloudinary.uploader.upload_stream(options, (error, result) => {
          callback(error, result);
        });
      },
      destroy(publicId) {
        return cloudinary.uploader.destroy(publicId);
      },
    },
  };
}

const client =
  process.env.E2E_TEST_MODE === "true"
    ? createE2ECloudinaryStub()
    : createCloudinaryClient();

export default client;

