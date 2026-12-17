import { v2 as cloudinary } from "cloudinary";
import { Readable } from "stream";
import { AppError } from "../utils/AppError.js";
import { ERROR_CODES } from "../utils/errorCodes.js";
import { withTimeout } from "../utils/withTimeout.js";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const CLOUDINARY_TIMEOUT_MS = 20_000;

export const uploadImage = async (buffer) => {
  try {
    return await withTimeout(
      () =>
        new Promise((resolve, reject) => {
          const uploadStream = cloudinary.uploader.upload_stream(
            {
              folder: "ai-thumbnail-studio",
            },
            (error, result) => {
              if (error) {
                return reject(error);
              }
              resolve(result);
            }
          );

          Readable.from(buffer).pipe(uploadStream);
        }),
      CLOUDINARY_TIMEOUT_MS,
      {
        label: "Image storage",
        code: ERROR_CODES.STORAGE_UNAVAILABLE,
      }
    );
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(
      503,
      ERROR_CODES.STORAGE_UNAVAILABLE,
      "Image storage is temporarily unavailable. Please try again shortly.",
      { cause: err }
    );
  }
};

export const deleteImage = async (publicId) => {
  try {
    return await withTimeout(
      () => cloudinary.uploader.destroy(publicId),
      CLOUDINARY_TIMEOUT_MS,
      {
        label: "Image storage",
        code: ERROR_CODES.STORAGE_UNAVAILABLE,
      }
    );
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(
      503,
      ERROR_CODES.STORAGE_UNAVAILABLE,
      "Could not remove the image from storage. Please try again.",
      { cause: err }
    );
  }
};
