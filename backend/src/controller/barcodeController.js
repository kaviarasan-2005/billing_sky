const fs = require("fs");
const path = require("path");
const bwipjs = require("bwip-js");
const db = require("../../db.js");
const WebSocketManager = require("../../src/webSocket/webSocket.js");
const os = require("os");

// Determine environment
const isDev = process.env.NODE_ENV === "offline";

// Set base upload folder
const baseUploadDir = isDev
  ? path.join(
      process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"),
      "RightupNext Billing Software",
      "uploads",
      "barcodes",
    )
  : path.join(__dirname, "../../uploads/barcodes");

if (!fs.existsSync(baseUploadDir))
  fs.mkdirSync(baseUploadDir, { recursive: true });

exports.generateBarcode = async (req, res) => {
  try {
    const { productId } = req.params;

    // 🔹 1. Fetch product details
    const [rows] = await db.query(
      `SELECT p.*, i.item_code 
       FROM products p
       JOIN inventory i ON p.inventory_item_id = i.id
       WHERE p.id = ?`,
      [productId],
    );

    if (rows.length === 0)
      return res.status(404).json({ message: "Product not found" });

    const product = rows[0];
    const barcodeId = product.barcode_id || "N/A";

    // 🔹 2. Generate barcode SVG
    // We keep height at 10-15 and use the SVG 'transform' to place it.
    const barcodeSVG = bwipjs.toSVG({
      bcid: "code128",
      text: barcodeId,
      scale: 3,
      height: 12,
      includetext: false,
    });

    // 🔹 3. Full SVG with Fixed Alignment
    // Increased height to 800 to ensure everything fits without overlapping
    // 🔹 3. Full SVG with Fixed Alignment
    const svgContent = `
<svg width="600" height="300" xmlns="http://www.w3.org/2000/svg">
  <rect x="10" y="10" width="580" height="280" fill="white" stroke="black" stroke-width="4"/>
  
  <rect x="30" y="30" width="540" height="40" fill="black"/>
  <text x="300" y="60" font-family="Arial, Helvetica, sans-serif" font-size="25" text-anchor="middle" fill="white" font-weight="bold">SKYLINE</text>
  
  <text x="300" y="90" font-family="Arial, sans-serif" font-size="22" text-anchor="middle" font-weight="bold">${product.product_name.toUpperCase()}</text>
  
  ${
    product.saleMrp
      ? `
      <text x="97" y="125" font-family="Arial, sans-serif" font-size="25" text-anchor="middle" font-weight="bold">₹${parseFloat(product.saleMrp).toFixed(2)}</text>
      `
      : ""
  }
  
  <text x="485" y="125" font-size="25" text-anchor="middle" font-family="monospace" font-weight="bold">${barcodeId}</text>
<g transform="translate(160, 90)">
  <g transform="translate(-100, 0) scale(0.8)">
    ${barcodeSVG}
  </g>
</g>
  
</svg>
`;

    // 🔹 4. Save SVG
    const fileName = `barcode_${barcodeId.replace(/[\s/:]/g, "_")}.svg`;
    const filePath = path.join(baseUploadDir, fileName);
    fs.writeFileSync(filePath, svgContent);

    const relativePath = path
      .relative(path.join(baseUploadDir, "../"), filePath)
      .replace(/\\/g, "/");

    // 🔹 5. Update Database
    await db.query(
      `UPDATE products SET barcode_path=?, barcode_status='barcode updated' WHERE id=?`,
      [relativePath, productId],
    );

    const backendUrl =
      process.env.BACKEND_URL ||
      `http://${req.hostname}:${process.env.PORT || 5005}`;
    const barcodeURL = `${backendUrl}/uploads/${relativePath}`;

    res.status(200).json({
      message: "Barcode generated successfully",
      barcode_id: barcodeId,
      barcode_url: barcodeURL,
    });
  } catch (error) {
    console.error("❌ Barcode Error:", error);
    res.status(500).json({ error: error.message });
  }
};
// ✅ Scan Product by Barcode
exports.scanProductByBarcode = async (req, res) => {
  try {
    const { item_code } = req.body;

    console.log("item_code", item_code);

    if (!item_code) {
      return res.status(400).json({ message: "❌ Item code is required" });
    }

    const [rows] = await db.query(
      `SELECT 
        p.id, 
        p.product_name, 
        p.category_id, 
        p.inventory_Item_id AS inventory_item_id,
        p.kilo, 
        p.grams, 
        p.mrp, 
        p.saleMrp, 
        p.exp_date, 
        p.mfg_date, 
        p.barcode_id, 
        p.barcode_path, 
        p.barcode_status, 
        p.unit,
        p.Qty,
        c.category_name, 
        c.CGST, 
        c.SGST
      FROM products p
      JOIN inventory i ON p.inventory_Item_id = i.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE i.item_code = ? 
         OR p.barcode_id = ?`,
      [item_code, item_code],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `❌ Product not found for "${item_code}"`,
      });
    }

    const product = rows[0];

    // 🔥 NEW LOGIC — Check Qty
    // 🔥 If Qty = 0 → Find Invoice Number Properly
if (product.Qty === 0) {

const [invoiceRows] = await db.query(
  `
  SELECT i.id, i.invoice_no
  FROM invoices i
  JOIN JSON_TABLE(
      i.items,
      '$[*]' COLUMNS (
          productId INT PATH '$.productId'
      )
  ) AS jt
  ON jt.productId = ?
  LIMIT 1
  `,
  [product.id]
);

  let invoiceNo = null;
  let invoiceId = null;

  if (invoiceRows.length > 0) {
    invoiceNo = invoiceRows[0].invoice_no;
    invoiceId = invoiceRows[0].id;
  }

  console.log("invoiceNo", invoiceNo);

  return res.status(409).json({
    success: false,
    message: `⚠️ This product is already billed ${invoiceNo ?? ""}`,
    invoice_no: invoiceNo,
     invoice_id: invoiceId
  });
}

    const barcodeURL = product.barcode_path
      ? `http://localhost:5001/barcodes/${product.barcode_path}`
      : null;

    const scannedProduct = {
      id: product.id,
      product_id: product.id,
      product_name: product.product_name,
      category_id: product.category_id,
      inventory_item_id: product.inventory_item_id,
      category_name: product.category_name,
      CGST: product.CGST,
      SGST: product.SGST,
      kilo: product.kilo,
      grams: product.grams,
      mrp: product.mrp,
      saleMrp: product.saleMrp,
      exp_date: product.exp_date,
      mfg_date: product.mfg_date,
      barcode_id: product.barcode_id,
      barcode_url: barcodeURL,
      barcode_status: product.barcode_status,
      unit: product.unit,
    };

    WebSocketManager.sendScannedProduct(scannedProduct);

    res.status(200).json({
      success: true,
      message: "✅ Product details fetched successfully",
      product: scannedProduct,
    });
  } catch (error) {
    console.error("❌ Error fetching product:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// // ✅ Reset Scanned Product
exports.resetScannedProduct = async (req, res) => {
  try {
    WebSocketManager.resetScannedProduct();

    res.status(200).json({
      message: "Scanned product reset successfully",
    });
  } catch (error) {
    console.error("❌ Error resetting scanned product:", error);
    res.status(500).json({ error: error.message });
  }
};

// // ✅ Get Barcode Image
// exports.getProductBarcodeImage = async (req, res) => {
//   try {
//     const { dbName, productId } = req.params;
//     const db = await getUserDbConnection(dbName);

//     const [rows] = await db.query(
//       "SELECT barcode_path FROM products WHERE id = ?",
//       [productId]
//     );

//     if (rows.length === 0 || !rows[0].barcode_path) {
//       return res.status(404).json({ message: "Barcode not found" });
//     }

//     const barcodeFilePath = path.join(
//       __dirname,
//       "../../barcodes",
//       dbName,
//       rows[0].barcode_path
//     );

//     if (!fs.existsSync(barcodeFilePath)) {
//       return res.status(404).json({ message: "Barcode image not found" });
//     }

//     res.sendFile(barcodeFilePath);
//   } catch (error) {
//     console.error("❌ Error fetching barcode image:", error);
//     res.status(500).json({ error: error.message });
//   }
// };

// // ✅ Update All Barcodes
// exports.updateAllBarcodeIds = async (req, res) => {
//   try {
//     const { dbName } = req.params;
//     const { barcodeIds } = req.body;

//     if (!Array.isArray(barcodeIds) || barcodeIds.length === 0) {
//       return res.status(400).json({ message: "Invalid barcode IDs format" });
//     }

//     const db = await getUserDbConnection(dbName);
//     let updatedCount = 0;

//     for (const barcodeId of barcodeIds) {
//       if (barcodeId === "No Bar code Id Generate") continue;

//       const [rows] = await db.query(
//         "SELECT id FROM products WHERE barcode_id = ?",
//         [barcodeId]
//       );

//       if (rows.length === 0) continue;

//       const productId = rows[0].id;
//       await generateBarcodeForUpdate(dbName, productId, db);
//       updatedCount++;
//     }

//     res.status(200).json({
//       message: `Updated ${updatedCount} barcode records successfully`,
//     });
//   } catch (error) {
//     console.error("❌ Error updating barcode IDs:", error);
//     res.status(500).json({ error: error.message });
//   }
// };

// // ✅ Barcode Regenerator Helper
// const generateBarcodeForUpdate = async (dbName, productId, db) => {
//   try {
//     const [rows] = await db.query("SELECT * FROM products WHERE id = ?", [
//       productId,
//     ]);
//     if (rows.length === 0) return;

//     const product = rows[0];
//     const productPrice = product.mrp
//       ? parseFloat(product.mrp).toFixed(2)
//       : "0.00";
//     const productSalePrice = product.saleMrp
//       ? parseFloat(product.saleMrp).toFixed(2)
//       : "0.00";
//     const mfgDate = product.mfg_date || "N/A";
//     const expDate = product.exp_date || "N/A";

//     const productNamePart = product.product_name.substring(0, 3).toUpperCase();
//     const dbIdPart = dbName.slice(-3).toUpperCase();
//     const barcodeId = `${productId}-${productNamePart}-${dbIdPart}`;

//     const tenantBarcodeDir = path.join(__dirname, "../../barcodes", dbName);
//     if (!fs.existsSync(tenantBarcodeDir))
//       fs.mkdirSync(tenantBarcodeDir, { recursive: true });

//     const barcodeFileName = `barcode_${barcodeId}.png`;
//     const barcodeFilePath = path.join(tenantBarcodeDir, barcodeFileName);

//     const barcodeBuffer = await bwipjs.toBuffer({
//       bcid: "code128",
//       text: barcodeId,
//       scale: 5,
//       height: 40,
//       includetext: true,
//       textxalign: "center",
//       backgroundcolor: "FFFFFF",
//     });

//     const canvas = createCanvas(600, 600, "png");
//     const ctx = canvas.getContext("2d");
//     ctx.fillStyle = "white";
//     ctx.fillRect(0, 0, canvas.width, canvas.height);
//     ctx.fillStyle = "black";
//     ctx.textAlign = "center";
//     ctx.font = "bold 36px Arial";
//     ctx.fillText(product.product_name.toUpperCase(), 300, 80);
//     ctx.font = "bold 28px Arial";
//     ctx.fillText(`MRP: ${productPrice}`, 150, 140);
//     ctx.fillText(`Sale: ${productSalePrice}`, 450, 140);

//     const formatDate = (date) => {
//       if (!date || date === "N/A") return "N/A";
//       const d = new Date(date);
//       return `${d.getDate().toString().padStart(2, "0")}-${(d.getMonth() + 1)
//         .toString()
//         .padStart(2, "0")}-${d.getFullYear()}`;
//     };

//     ctx.fillText(`MFG: ${formatDate(mfgDate)}`, 150, 200);
//     ctx.fillText(`EXP: ${formatDate(expDate)}`, 450, 200);

//     const barcodeImg = await loadImage(barcodeBuffer);
//     ctx.drawImage(barcodeImg, 50, 250, 500, 150);
//     ctx.font = "bold 30px Arial";
//     ctx.fillText(barcodeId, 300, 450);
//     ctx.fillText("POS 1.6 ANDROID", 300, 500);

//     const out = fs.createWriteStream(barcodeFilePath);
//     const stream = canvas.createPNGStream();
//     stream.pipe(out);

//     return new Promise((resolve, reject) => {
//       out.on("finish", async () => {
//         await db.query(
//           "UPDATE products SET barcode_id = ?, barcode_path = ? WHERE id = ?",
//           [barcodeId, barcodeFileName, productId]
//         );
//         resolve();
//       });
//       out.on("error", reject);
//     });
//   } catch (error) {
//     console.error(
//       `❌ Error generating barcode for Product ID ${productId}:`,
//       error
//     );
//   }
// };
