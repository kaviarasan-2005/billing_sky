CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    is_deleted TINYINT(1) DEFAULT 0,
    product_name VARCHAR(255) NOT NULL,
    category_id INT NOT NULL,
    inventory_Item_id INT NOT NULL,
    kilo INT DEFAULT 0,
    grams INT DEFAULT 0,
    exp_date DATE,
    mfg_date DATE,
    mrp DECIMAL(10,2),
    Qty TINYINT(1) DEFAULT 1,   -- stock 0,1--
    -- product_item_code
    saleMrp DECIMAL(10,2) DEFAULT 0,
    barcode_id VARCHAR(50) UNIQUE,
    barcode_path VARCHAR(255) DEFAULT NULL,
    barcode_status ENUM('barcode not generated', 'barcode not updated', 'barcode updated') DEFAULT 'barcode not generated',
    unit ENUM('kg', 'g', 'liter', 'ml', 'quintal', 'tonne', 'gram', 'milligram', 'dozen', 'piece') NOT NULL DEFAULT 'piece',
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);
DELIMITER $$

CREATE TRIGGER product_auto_stock_trigger
AFTER INSERT ON products
FOR EACH ROW
BEGIN
    INSERT INTO stock_transactions
    (inventory_id, transaction_type, quantity, unit)
    VALUES
    (NEW.inventory_Item_id, 'add', 1, NEW.unit);
END $$

DELIMITER ;