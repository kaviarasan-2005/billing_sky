const path = require("path");
const fs = require("fs");
const multer = require("multer");
const Db = require("../../db");

// Multer memory storage
const storage = multer.memoryStorage();
exports.upload = multer({ storage }).single("file");

// Root uploads folder (outside snapshot)
const backendUploadDir = path.join(
  process.env.APPDATA || path.join(require("os").homedir(), "AppData", "Roaming"),
  "RightupNext Billing Software",
  "uploads"
);

if (!fs.existsSync(backendUploadDir)) {
  fs.mkdirSync(backendUploadDir, { recursive: true });
  console.log("📁 Created main uploads directory:", backendUploadDir);
}

exports.saveMessageAndSendPDF = async (req, res) => {
  const { fromNumber, toNumber, message, selectedOption } = req.body;

  try {
    if (!req.file) return res.status(400).json({ error: "PDF file is required." });

    const uploadFolder = path.join(backendUploadDir, selectedOption);
    if (!fs.existsSync(uploadFolder)) fs.mkdirSync(uploadFolder, { recursive: true });

    // Delete old files (>4 days)
    const now = Date.now();
    const fourDays = 4 * 24 * 60 * 60 * 1000;

    fs.readdir(uploadFolder, (err, files) => {
      if (err) return console.error(err);
      files.forEach(file => {
        const filePath = path.join(uploadFolder, file);
        fs.stat(filePath, (err, stats) => {
          if (!err && stats.isFile() && now - stats.mtimeMs > fourDays) {
            fs.unlink(filePath, () => {});
          }
        });
      });
    });

    // Save PDF
    const timestamp = Date.now();
    const originalExt = path.extname(req.file.originalname) || ".pdf";
    const pdfName = `uploaded_${timestamp}${originalExt}`;
    const pdfPath = path.join(uploadFolder, pdfName);

    fs.writeFileSync(pdfPath, req.file.buffer);

    // Save metadata in DB
    const sql = `
      INSERT INTO whatsapp_share_messages 
      (from_number, to_number, message, selected_option, pdf_file_path)
      VALUES (?, ?, ?, ?, ?)
    `;
    await Db.query(sql, [fromNumber, toNumber, message, selectedOption, path.join(selectedOption, pdfName)]);

    // Return public URL
    const publicUrl = `/uploads/${selectedOption}/${pdfName}`;
    res.status(200).json({ success: true, downloadUrl: publicUrl, message: "PDF uploaded successfully." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};
