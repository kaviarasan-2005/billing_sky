import fs from "fs";
import { exec } from "child_process";
import path from "path";

// ✅ Printer path (check your share name!)
const PRINTER_PATH = "\\\\localhost\\Bar Code Printer TT065-50";

// ✅ Products to print
const products = [
  { product_name: "Kerchief Premium Cotton", saleMrp: "60.00", code: "KF01-015" },
  { product_name: "Towel", saleMrp: "35.00", code: "TW02-008" },
  { product_name: "Kerchief Premium Cotton", saleMrp: "60.00", code: "KF01-015" },
  { product_name: "Towel", saleMrp: "35.00", code: "TW02-008" },
  { product_name: "Kerchief Premium Cotton", saleMrp: "60.00", code: "KF01-015" },
  { product_name: "Towel", saleMrp: "35.00", code: "TW02-008" },
];

// 🔥 Printer resolution & calculations
const DOTS_PER_MM = 8; // LP46 Lite ~203 dpi

// 🔥 Label size in mm
const LABEL_WIDTH_MM = 50;
const LABEL_HEIGHT_MM = 25;

// 🔥 Column & gap in dots
const COL_WIDTH = LABEL_WIDTH_MM * DOTS_PER_MM;
const GAP_BETWEEN = 16; // dots between columns

// 🔥 Offsets
const X_OFFSET = 4; // move right slightly
const V_OFFSET = 20; // move down slightly

// 🔥 Approx text width (TSPL font 0)
function getTextWidth(text, fontW = 1) {
  return text.length * 8 * fontW;
}

// 🔥 Centering helper
function centerX(text, colWidth, fontW = 1) {
  const textWidth = getTextWidth(text, fontW);
  return Math.max(0, Math.floor((colWidth - textWidth) / 2));
}

// 🔥 Auto wrap (2 lines max)
function wrapText(text, maxChars = 18) {
  if (text.length <= maxChars) return [text];
  const words = text.split(" ");
  let line1 = "";
  let line2 = "";

  words.forEach(word => {
    if ((line1 + (line1 ? " " : "") + word).length <= maxChars) {
      line1 += (line1 ? " " : "") + word;
    } else {
      line2 += (line2 ? " " : "") + word;
    }
  });

  return [line1, line2];
}

// ✅ Generate TSPL for multiple labels
function generateTSPL(products) {
  let tspl = `SIZE ${LABEL_WIDTH_MM} mm,${LABEL_HEIGHT_MM} mm
GAP 2 mm,0 mm
DIRECTION 1
CLS
`;

  products.forEach((p, index) => {
    const xBase = index * (COL_WIDTH + GAP_BETWEEN) + X_OFFSET;

    const nameLines = wrapText(p.product_name.toUpperCase());
    const price = `Rs.${parseFloat(p.saleMrp).toFixed(2)}`;
    const code = p.code;

    const nameX1 = centerX(nameLines[0], COL_WIDTH) + X_OFFSET;
    const nameX2 = nameLines[1] ? centerX(nameLines[1], COL_WIDTH) + X_OFFSET : 0;

    const barcodeWidth = Math.floor(COL_WIDTH * 0.6); // 60% of label
    const barcodeX = Math.floor((COL_WIDTH - barcodeWidth) / 2) + X_OFFSET;

    const priceX = xBase + 8; // left margin
    const codeX = xBase + COL_WIDTH - 70; // right margin

    tspl += `
; ===== COLUMN ${index + 1} =====

BOX ${xBase},${V_OFFSET},${xBase + COL_WIDTH},${LABEL_HEIGHT_MM * DOTS_PER_MM + V_OFFSET},2

; Product Name
TEXT ${xBase + nameX1},${15 + V_OFFSET},"0",0,1,1,"${nameLines[0]}"
${nameLines[1] ? `TEXT ${xBase + nameX2},${32 + V_OFFSET},"0",0,1,1,"${nameLines[1]}"` : ""}

; Price (left)
TEXT ${priceX},${55 + V_OFFSET},"0",0,1,1,"${price}"

; Code (right)
TEXT ${codeX},${55 + V_OFFSET},"0",0,1,1,"${code}"

; Barcode (center)
BARCODE ${xBase + barcodeX},${75 + V_OFFSET},"128",50,1,0,2,2,"${code}"
`;
  });

  tspl += `\nPRINT 1\n`;
  return tspl;
}

// ✅ Print function
function printLabel() {
  const tspl = generateTSPL(products);
  const filePath = path.resolve("label.txt");

  fs.writeFileSync(filePath, tspl);

  console.log("✅ TSPL Generated:\n", tspl);

  // Use copy /b for Windows shared printer
  exec(`copy /b "${filePath}" "${PRINTER_PATH}"`, (err) => {
    if (err) {
      console.error("❌ Print error:", err.message);
      return;
    }
    console.log("✅ Printed successfully");
  });
}

// 🚀 Run
printLabel();