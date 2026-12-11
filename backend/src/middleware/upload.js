// uploadFile.js
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const os = require("os");

// 1️⃣ Determine environment
const isOffline = process.env.NODE_ENV === "offline"; // offline/dev mode

// 2️⃣ Set base upload directory
const uploadDir = isOffline
  ? path.join(
      process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"),
      "RightupNext Billing Software",
      "uploads"
    )
  : path.join(__dirname, "../../uploads"); // adjust __dirname as needed

// 3️⃣ Ensure base upload folder exists
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
console.log(`✅ Upload directory: ${uploadDir}`);

// 4️⃣ Configure multer (memory storage)
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  fileFilter(req, file, cb) {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Only image files are allowed!"));
    }
    cb(null, true);
  },
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

// 5️⃣ MIME type mapping
const mimeToExtension = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/tiff": "tiff",
  "image/bmp": "bmp",
};

// 6️⃣ Image saving middleware (no sharp)
const processImage = async (req, res, next) => {
  try {
    if (!req.file) return next();

    const ext = mimeToExtension[req.file.mimetype];
    if (!ext) return res.status(400).json({ message: "Unsupported image format" });

    // Subfolder inside uploads (e.g., logo)
    const type = req.body.type || "logo";
    const typeDir = path.join(uploadDir, type);
    if (!fs.existsSync(typeDir)) fs.mkdirSync(typeDir, { recursive: true });

    // Generate filename
    const filename = `${type}_${Date.now()}.${ext}`;
    const outputPath = path.join(typeDir, filename);

    // Save uploaded file directly
    fs.writeFileSync(outputPath, req.file.buffer);

    // Save relative path for DB or serving
    req.savedFile = path.join(type, filename).replace(/\\/g, "/");

    next();
  } catch (err) {
    console.error("❌ File Saving Error:", err.message);
    return res.status(500).json({ message: "File saving failed" });
  }
};

module.exports = { upload, processImage, uploadDir };
