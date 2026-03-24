import multer, { diskStorage } from "multer";
import fs from "node:fs";
import { BadRequestException } from "./error.utils.js";
export const fileUpload = (
  allowedType = ["image/png", "image/jpeg", "image/gif", "image/jpg"],
) => {
  return multer({
    fileFilter: (req, file, cb) => {
      // condition >> cb
      if (!allowedType.includes(file.mimetype)) {
        return cb(new BadRequestException("invalid file format"), false);
      }
      cb(null, true);
    },
    limits: { fileSize: 5000000 },
    storage: diskStorage({
      destination: (req, file, cb) => {
        // create folder
        if (!fs.existsSync(`uploads/${req.user._id}`)) {
          return fs.mkdirSync(`uploads/${req.user._id}`, { recursive: true });
        }
        cb(null, `uploads/${req.user._id}`);
      }, // string || function
      filename: (req, file, cb) => {
        console.log({ file }); // information about file
        cb(null, Date.now() + Math.random() + "__" + file.originalname);
      }, // function
    }),
  });
};
