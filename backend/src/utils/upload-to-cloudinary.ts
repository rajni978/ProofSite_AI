import { Readable } from "stream";
import cloudinary from "../config/cloudinary";

interface UploadedImage {
  url: string;
  publicId: string;
  format: string;
  bytes: number;
}

export function uploadToCloudinary(
  buffer: Buffer,
): Promise<UploadedImage> {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "proofsite/proof-submissions",
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }

        if (!result) {
          reject(new Error("Cloudinary did not return an upload result"));
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          format: result.format,
          bytes: result.bytes,
        });
      },
    );

    Readable.from(buffer).pipe(uploadStream);
  });
}
