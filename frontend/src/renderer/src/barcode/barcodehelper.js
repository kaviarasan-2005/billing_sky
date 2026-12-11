const { default: axios } = require('axios');
const bwipjs = require('bwip-js');
const { createCanvas, loadImage } = require('canvas');
const fs = require('fs');

// Product Data
const product = {
    brand: "SKYLINE",
    name: "SDSDSD",
    price: 430.00,
    sku: "sku5001"
};

// Canvas size
const width = 600;
const height = 800;

const canvas = createCanvas(width, height);
const ctx = canvas.getContext('2d');

// Background
ctx.fillStyle = "#ffffff";
ctx.fillRect(0, 0, width, height);

// Border
ctx.lineWidth = 6;
ctx.strokeRect(10, 10, width - 20, height - 20);

// ===== BRAND HEADER =====
ctx.fillStyle = "#000000";
ctx.fillRect(30, 40, width - 60, 120);

ctx.fillStyle = "#ffffff";
ctx.font = "bold 60px Arial";
ctx.textAlign = "center";
ctx.fillText(product.brand, width / 2, 115);

// ===== PRODUCT NAME =====
ctx.fillStyle = "#000000";
ctx.font = "bold 48px Arial";
ctx.fillText(product.name, width / 2, 220);

// ===== PRICE BOX =====
ctx.lineWidth = 4;
ctx.strokeRect(width/2 - 150, 260, 300, 120);

ctx.font = "28px Arial";
ctx.fillText("SALE PRICE", width / 2, 300);

ctx.font = "bold 40px Arial";
ctx.fillText(`₹${product.price.toFixed(2)}`, width / 2, 350);

// ===== Generate Barcode =====
bwipjs.toBuffer({
    bcid: 'code128',
    text: product.sku,
    scale: 3,
    height: 20,
    includetext: false
}, async function (err, png) {
    if (err) {
        console.error(err);
        return;
    }

    const barcodeImage = await loadImage(png);

    // Draw Barcode
    ctx.drawImage(barcodeImage, 80, 420, width - 160, 200);

    // SKU Text
    ctx.font = "32px Arial";
    ctx.fillStyle = "#000";
    ctx.fillText(`1 - ${product.sku}`, width / 2, 650);

    // Footer Line
    ctx.beginPath();
    ctx.moveTo(100, 690);
    ctx.lineTo(width - 100, 690);
    ctx.stroke();

    ctx.font = "italic 26px Arial";
    ctx.fillText("Quality Assured Product", width / 2, 730);

    // Save Image
    const buffer = canvas.toBuffer("image/png");
    fs.writeFileSync("label.png", buffer);

    console.log("✅ Full Label Generated: label.png");
});
