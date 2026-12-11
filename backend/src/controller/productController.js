const db = require("../../db");
const { generateBarcode } = require("../controller/barcodeController");
// ✅ Create Product
// backend/controllers/productController.js
exports.createProduct = async (req, res) => {
  try {
    const {
      product_name,
      category_id,
      inventory_item_id,
      kilo,
      grams,
      mfg_date,
      mrp,
      saleMrp,
      exp_date,
      unit,
      start_range = 1,
      end_range = 1,
    } = req.body;

    if (
      !product_name ||
      !category_id ||
      !inventory_item_id ||
      !unit ||
      mrp == null ||
      saleMrp == null
    ) {
      return res.status(400).json({
        message: "All required fields must be filled.",
      });
    }

    // 🔹 Get inventory item_code
    const [inventoryData] = await db.query(
      `SELECT item_code FROM inventory WHERE id = ?`,
      [inventory_item_id]
    );

    if (inventoryData.length === 0) {
      return res.status(400).json({ message: "Invalid inventory ID" });
    }

    const itemCode = inventoryData[0].item_code;

    // 🔹 Get last barcode number used for this inventory
    const [lastProduct] = await db.query(
      `SELECT barcode_id 
       FROM products 
       WHERE inventory_Item_id = ? 
       ORDER BY id DESC 
       LIMIT 1`,
      [inventory_item_id]
    );

    let lastNumber = 0;
    if (lastProduct.length > 0) {
      const lastBarcode = lastProduct[0].barcode_id;
      const numberPart = lastBarcode.split("-")[1];
      lastNumber = parseInt(numberPart) || 0;
    }

    const createdProducts = [];

    // 🔹 Loop for creating multiple products
    for (let i = start_range; i <= end_range; i++) {
      lastNumber++; // increment per inventory

      const barcode_id = `${itemCode}-${String(lastNumber).padStart(3, "0")}`;

      const [result] = await db.query(
        `INSERT INTO products 
        (product_name, category_id, inventory_Item_id, kilo, grams, mrp, saleMrp, exp_date, mfg_date, unit, barcode_id) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          product_name,
          category_id,
          inventory_item_id,
          kilo || 0,
          grams || 0,
          mrp,
          saleMrp,
          exp_date || null,
          mfg_date || null,
          unit,
          barcode_id,
        ]
      );

      const productId = result.insertId;

      // ✅ Directly update inventory.stock_quantity (no trigger dependency, no double-counting)
      await db.query(
        `UPDATE inventory SET stock_quantity = stock_quantity + 1 WHERE id = ?`,
        [inventory_item_id]
      );

      // 🔹 Generate barcode SVG (does NOT overwrite barcode_id)
      const fakeReq = { params: { productId } };
      const fakeRes = { status: () => ({ json: () => {} }) };
      await generateBarcode(fakeReq, fakeRes);

      createdProducts.push({
        id: productId,
        barcode_id,
      });
    }

    res.status(201).json({
      message: `Created ${createdProducts.length} products successfully.`,
      products: createdProducts,
    });

  } catch (error) {
    console.error("❌ Create Product Error:", error);
    res.status(500).json({ error: error.message });
  }
};

// ✅ Get All Products (ignore soft-deleted)
exports.getProducts = async (req, res) => {
  try {
    const query = `
      SELECT 
        p.id,
        COALESCE(i.item_name, p.product_name) AS product_name,
        COALESCE(i.category_id, p.category_id) AS category_id,
        p.inventory_item_id,
        p.kilo,
        p.grams,
        p.exp_date,
        p.mfg_date,
        p.mrp,
        p.saleMrp,
        p.barcode_id,
        p.barcode_path,
        p.barcode_status,
        p.unit,
        p.Qty,
        i.item_code,
        i.width_inches,
        i.height_inches,
        i.stock_quantity AS inventory_quantity,
        COALESCE(ci.category_name, c.category_name) AS category_name,
        COALESCE(ci.CGST, c.CGST) AS CGST,
        COALESCE(ci.SGST, c.SGST) AS SGST
      FROM products p
      LEFT JOIN inventory i ON p.inventory_item_id = i.id AND i.is_deleted = 0
      LEFT JOIN categories c ON p.category_id = c.id AND c.is_deleted = 0
      LEFT JOIN categories ci ON i.category_id = ci.id AND ci.is_deleted = 0
      WHERE p.is_deleted = 0
      ORDER BY p.id DESC
    `;

    const [products] = await db.query(query);
    const port = process.env.PORT || 5005;
    const backendUrl = process.env.BACKEND_URL || `http://${req.hostname}:${port}`;

    const mappedProducts = products.map((p) => {
      return {
        ...p,
        barcode_path: p.barcode_path ? `uploads/${p.barcode_path}` : null,
      };
    });
    res.json({
      success: true,
      count: mappedProducts.length,
      products: mappedProducts,
    });
  } catch (error) {
    console.error("❌ Fetch Products Error:", error);
    res.status(500).json({ error: error.message });
  }
};

// ✅ Get Product By ID (auto replace product_name from inventory)
exports.getProductById = async (req, res) => {
  try {
    const { productId } = req.params;

    const query = `
      SELECT 
        p.id,
        COALESCE(i.item_name, p.product_name) AS product_name,
        p.category_id,
        p.inventory_item_id,
        p.kilo,
        p.grams,
        p.exp_date,
        p.mfg_date,
        p.mrp,
        p.saleMrp,
        p.barcode_id,
        p.barcode_path,
        p.barcode_status,
        p.unit,
        c.category_name,
        c.SGST,
        c.CGST
      FROM products p
      LEFT JOIN inventory i ON p.inventory_item_id = i.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id = ?
    `;

    const [rows] = await db.query(query, [productId]);

    if (rows.length === 0)
      return res.status(404).json({ message: "Product not found" });

    res.json(rows[0]);
  } catch (error) {
    console.error("❌ Get Product Error:", error);
    res.status(500).json({ error: error.message });
  }
};

// ✅ Get Product by Inventory Item ID
exports.getProductByInventoryId = async (req, res) => {
  try {
    const { inventoryItemId } = req.params;

    const query = `
      SELECT 
        p.id,
        COALESCE(i.item_name, p.product_name) AS product_name,
        p.category_id,
        p.inventory_item_id,
        p.mrp,
        p.saleMrp,
        p.unit,
        c.category_name,
        c.SGST,
        c.CGST
      FROM products p
      LEFT JOIN inventory i ON p.inventory_item_id = i.id AND i.is_deleted = 0
      LEFT JOIN categories c ON p.category_id = c.id AND c.is_deleted = 0
      WHERE p.inventory_item_id = ? AND p.is_deleted = 0
      LIMIT 1
    `;

    const [rows] = await db.query(query, [inventoryItemId]);
    if (rows.length === 0) {
      return res
        .status(404)
        .json({ message: "Product not found for given inventory_item_id" });
    }

    res.status(200).json(rows[0]);
  } catch (error) {
    console.error("❌ Error fetching product by inventory_item_id:", error);
    res.status(500).json({ error: "Failed to fetch product" });
  }
};

// ✅ Update Product By ID
exports.updateProductById = async (req, res) => {
  try {
    const { productId } = req.params;
    let {
      product_name,
      category_id,
      inventory_item_id,
      kilo,
      grams,
      mfg_date,
      mrp,
      saleMrp,
      exp_date,
      unit,
    } = req.body;

    const [existingRows] = await db.query(
      "SELECT * FROM products WHERE id = ?",
      [productId]
    );
    if (existingRows.length === 0)
      return res.status(404).json({ message: "Product not found" });

    const existing = existingRows[0];

    const fields = [];
    const values = [];

    const add = (field, val) => {
      if (val !== undefined) {
        fields.push(`${field} = ?`);
        values.push(val);
      }
    };

    add("product_name", product_name);
    add("category_id", category_id);
    add("inventory_item_id", inventory_item_id);
    add("kilo", Number(kilo) || 0);
    add("grams", Number(grams) || 0);
    add("mrp", parseFloat(mrp) || 0);
    add("saleMrp", parseFloat(saleMrp) || 0);
    add("mfg_date", mfg_date || null);
    add("exp_date", exp_date || null);
    add("unit", unit);

    if (existing.barcode_status === "barcode updated") {
      add("barcode_status", "barcode not updated");
    }

    const finalQuery = `UPDATE products SET ${fields.join(", ")} WHERE id = ?`;
    values.push(productId);

    await db.query(finalQuery, values);

    // ✅ Only regenerate barcode if MRP or Sale MRP changed
    const mrpChanged = parseFloat(existing.mrp || 0) !== parseFloat(mrp || 0);
    const saleMrpChanged =
      parseFloat(existing.saleMrp || 0) !== parseFloat(saleMrp || 0);

    if (mrpChanged || saleMrpChanged) {
      const fakeReq = { params: { productId } };
      const fakeRes = {
        status: (code) => ({ json: (obj) => obj }),
      };
      await generateBarcode(fakeReq, fakeRes);
    }

    res.json({ message: "Product updated successfully" });
  } catch (error) {
    console.error("❌ Update Product Error:", error);
    res.status(500).json({ error: error.message });
  }
};

// ✅ Delete Product By ID
exports.deleteProductById = async (req, res) => {
  try {
    const { productId } = req.params;

    const [result] = await db.query(
      "UPDATE products SET is_deleted = 1 WHERE id = ?",
      [productId]
    );

    if (result.affectedRows === 0)
      return res.status(404).json({ message: "Product not found" });

    res.json({ message: "Product soft-deleted successfully" });
  } catch (error) {
    console.error("❌ Delete Product Error:", error);
    res.status(500).json({ error: error.message });
  }
};
