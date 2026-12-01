
import cloudinary from '../config/cloudinary.js';

const uploadToCloudinary = (filePath, resourceType = 'image') => {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload(
      filePath,
      {
        folder: 'sms-charity/program-media',
        resource_type: resourceType
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          resourceType: result.resource_type,
          format: result.format,
          bytes: result.bytes
        });
      }
    );
  });
};

export default uploadToCloudinary;
