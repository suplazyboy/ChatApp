-- Files table
CREATE TABLE IF NOT EXISTS files (
    id INT PRIMARY KEY AUTO_INCREMENT,
    uploader_id INT NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    stored_name VARCHAR(255) NOT NULL UNIQUE,
    mime_type VARCHAR(100) NOT NULL,
    size BIGINT NOT NULL,
    path VARCHAR(500) NOT NULL,
    thumbnail_path VARCHAR(500) DEFAULT NULL,
    duration INT DEFAULT NULL,  -- Audio/video duration in seconds
    width INT DEFAULT NULL,     -- Image/video width
    height INT DEFAULT NULL,    -- Image/video height
    hash VARCHAR(64) DEFAULT NULL,  -- File hash for instant upload
    upload_status ENUM('pending', 'uploading', 'completed', 'failed') DEFAULT 'pending',
    total_chunks INT DEFAULT 1,
    uploaded_chunks INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP DEFAULT NULL,

    FOREIGN KEY (uploader_id) REFERENCES users(id) ON DELETE CASCADE,

    INDEX idx_uploader (uploader_id),
    INDEX idx_hash (hash),
    INDEX idx_status (upload_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
