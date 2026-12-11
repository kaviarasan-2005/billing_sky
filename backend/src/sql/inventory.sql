-- STEP 1 — Create inventory
CREATE TABLE inventory (
    id INT AUTO_INCREMENT PRIMARY KEY,
    item_name VARCHAR(255) NOT NULL,
    category VARCHAR(100), 
    category_id INT,
    item_code VARCHAR(100) UNIQUE,
    width_inches VARCHAR(50),
    Height_inches VARCHAR(50),
    manual_stock TINYINT(1) DEFAULT 0,
    is_deleted TINYINT(1) DEFAULT 0,
    stock_quantity DECIMAL(10,2) NOT NULL DEFAULT 0,
    unit ENUM('kg','g','liter','ml','quintal','tonne','gram','milligram','dozen','piece') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
-- STEP 2 — Create products (WITH FK)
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
    Qty TINYINT(1) DEFAULT 1,
    saleMrp DECIMAL(10,2) DEFAULT 0,
    barcode_id VARCHAR(50) UNIQUE,
    barcode_path VARCHAR(255) DEFAULT NULL,
    barcode_status ENUM('barcode not generated','barcode not updated','barcode updated') 
        DEFAULT 'barcode not generated',
    unit ENUM('kg','g','liter','ml','quintal','tonne','gram','milligram','dozen','piece') 
        NOT NULL DEFAULT 'piece',

    FOREIGN KEY (inventory_Item_id) REFERENCES inventory(id) ON DELETE CASCADE
);
-- STEP 3 — Create stock_transactions
CREATE TABLE stock_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    inventory_id INT,
    transaction_type ENUM('add','reduce') NOT NULL,
    quantity DECIMAL(10,2) NOT NULL,
    unit ENUM('kg','g','liter','ml','quintal','tonne','gram','milligram','dozen','piece') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (inventory_id) REFERENCES inventory(id) ON DELETE CASCADE
);
-- STEP 4 — Create Triggers (After All Tables Exist) Stock Update Trigger
DELIMITER $$

CREATE TRIGGER stock_update_trigger
AFTER INSERT ON stock_transactions
FOR EACH ROW
BEGIN
    IF NEW.transaction_type = 'add' THEN
        UPDATE inventory 
        SET stock_quantity = stock_quantity + NEW.quantity 
        WHERE id = NEW.inventory_id;
    ELSEIF NEW.transaction_type = 'reduce' THEN
        UPDATE inventory 
        SET stock_quantity = stock_quantity - NEW.quantity 
        WHERE id = NEW.inventory_id;
    END IF;
END $$

DELIMITER ;
-- Product Auto Stock Trigger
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