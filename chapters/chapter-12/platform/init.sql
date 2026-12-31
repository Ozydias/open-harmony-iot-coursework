CREATE DATABASE IF NOT EXISTS agri DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE agri;

CREATE TABLE IF NOT EXISTS telemetry (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  ts DATETIME(3) NOT NULL,
  dev_id VARCHAR(32) NOT NULL,
  temp DECIMAL(5,2),
  humi DECIMAL(5,2),
  lux INT,
  fan TINYINT,
  light TINYINT,
  INDEX idx_dev_ts (dev_id, ts)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS alarm_event (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  ts DATETIME(3) NOT NULL,
  dev_id VARCHAR(32) NOT NULL,
  type VARCHAR(32) NOT NULL,
  level VARCHAR(16) NOT NULL,
  value DECIMAL(6,2),
  threshold DECIMAL(6,2),
  status VARCHAR(16) NOT NULL DEFAULT 'open',
  INDEX idx_dev_type_ts (dev_id, type, ts)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS device (
  dev_id VARCHAR(32) PRIMARY KEY,
  farm_id VARCHAR(32) NOT NULL,
  name VARCHAR(64),
  model VARCHAR(32),
  online TINYINT DEFAULT 0,
  last_seen DATETIME(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO device (dev_id, farm_id, name, model, online)
VALUES ('dev01', 'farm01', '1 号棚东侧', 'E53_IA1', 0)
ON DUPLICATE KEY UPDATE name = VALUES(name);
