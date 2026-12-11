const express = require("express");
const http = require("http");
const cors = require("cors");
const path = require("path");
const os = require("os");
const fs = require("fs");
require("dotenv").config();

const WebSocketManager = require("./src/webSocket/webSocket");

// Routes
const authRoutes = require("./src/routes/authRoutes");
const profileroutes = require("./src/routes/companyProfileRoutes");
const categoryRoutes = require("./src/routes/categoryRoutes");
const productRoutes = require("./src/routes/productRoutes");
const invoiceRoutes = require("./src/routes/invoiceRoutes");
const customerRoutes = require("./src/routes/customerRoutes");
const inventoryRoutes = require("./src/routes/inventoryRoutes");
const whatsappRoutes = require("./src/routes/whatsappRoutes");
const barcodeGeratorRoutes = require("./src/routes/barcodeGeratorRoutes");

const app = express();
const server = http.createServer(app);

// -------------------------------
// MIDDLEWARES
// -------------------------------
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// -------------------------------
// ROUTES
// -------------------------------
app.use("/auth", authRoutes);
app.use("/profile", profileroutes);
app.use("/categories", categoryRoutes);
app.use("/products", productRoutes);
app.use("/customers", customerRoutes);
app.use("/invoices", invoiceRoutes);
app.use("/inventory", inventoryRoutes);
app.use("/whatsapp", whatsappRoutes);
app.use("/barcode", barcodeGeratorRoutes);

// -------------------------------
// STATIC UPLOADS
// -------------------------------

// Always store uploads outside snapshot
const uploadDir = path.join(
  process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"),
  "RightupNext Billing Software",
  "uploads",
);

// Ensure uploads folder exists
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
console.log("✅ Uploads folder:", uploadDir);

// Serve uploads folder
app.use("/uploads", express.static(uploadDir));

// -------------------------------
// TEST ROUTE
// -------------------------------
app.get("/", (req, res) => {
  res.send("Server is running...");
});

// -------------------------------
// GET LOCAL IP
// -------------------------------
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return "localhost";
}

// -------------------------------
// START WEBSOCKET
// -------------------------------
WebSocketManager.start(server);

// -------------------------------
// START SERVER
// -------------------------------
// 2. Set the environment (usually passed via terminal, but defaulted here)
const mode = process.env.NODE_ENV || "offline";
const port = process.env.PORT || 5005;
// 3. Determine URL based on your specific requirements
// Offline = Network IP | Online = Localhost
const host = mode === "offline" ? getLocalIP() : "localhost";

server.listen(port, () => {
  console.log(`🚀 Server running in ${mode} mode`);
  console.log(`🌐 Access URL: http://${host}:${port}`);
});

// pkg server.js --targets node18-win-x64 --output dist/billing-backend.exe --assets ".env"
// pkg server.js \
//   --targets node18-win-x64 \
//   --output dist/billing-backend.exe \
//   --assets ".env;uploads/**/*;node_modules/**/*"
// pkg server.js \
//   --targets node18-win-x64 \
//   --output dist/billing-backend.exe \
//   --assets "node_modules/canvas/build/Release/**/*;uploads/**/*;.env"
