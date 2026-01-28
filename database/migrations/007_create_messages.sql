-- Messages table
CREATE TABLE IF NOT EXISTS messages (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    conversation_id INT NOT NULL,
    sender_id INT NOT NULL,
    type ENUM('text', 'image', 'video', 'audio', 'file') NOT NULL DEFAULT 'text',
    content TEXT,
    file_id INT DEFAULT NULL,
    reply_to_id BIGINT DEFAULT NULL,
    status ENUM('sending', 'sent', 'delivered', 'read') DEFAULT 'sent',
    is_deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE SET NULL,
    FOREIGN KEY (reply_to_id) REFERENCES messages(id) ON DELETE SET NULL,

    INDEX idx_conversation_created (conversation_id, created_at DESC),
    INDEX idx_sender (sender_id),
    INDEX idx_created_at (created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add foreign key for last_message_id in conversations
ALTER TABLE conversations
ADD FOREIGN KEY (last_message_id) REFERENCES messages(id) ON DELETE SET NULL;
