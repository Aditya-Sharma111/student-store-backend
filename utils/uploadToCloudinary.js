const cloudinary = require("../config/cloudinary");

const uploadBufferToCloudinary = (buffer) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "student-store/products",
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }

        resolve({ secure_url: result.secure_url, public_id: result.public_id, raw: result });
      }
    );

    stream.end(buffer);
  });
};

const deleteByPublicId = (publicId) => {
  return new Promise((resolve, reject) => {
    if (!publicId) return resolve({ ok: false, message: "no public id" });
    cloudinary.uploader.destroy(publicId, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
  });
};

module.exports = { uploadBufferToCloudinary, deleteByPublicId };
