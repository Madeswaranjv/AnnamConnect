import multer from 'multer';

const storage = multer.memoryStorage();

export const uploadFoodImages = multer({
  storage,
  limits: {
    files: 3,
    fileSize: 8 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Only image uploads are allowed'));
      return;
    }

    cb(null, true);
  },
}).array('images', 3);
