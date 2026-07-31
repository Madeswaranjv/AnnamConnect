import { v2 as cloudinary } from 'cloudinary';

const isConfigured = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET,
);

if (isConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

const uploadViaCloudinary = (file, folder) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
          format: result.format,
        });
      },
    );

    stream.end(file.buffer);
  });

export const uploadImageBuffer = async (file, folder = 'annam-connect/food-posts') => {
  if (isConfigured) {
    return uploadViaCloudinary(file, folder);
  }

  return {
    url: `data:${file.mimetype};base64,${file.buffer.toString('base64')}`,
    publicId: '',
    width: 0,
    height: 0,
    format: file.mimetype,
  };
};

export const isCloudinaryConfigured = isConfigured;
