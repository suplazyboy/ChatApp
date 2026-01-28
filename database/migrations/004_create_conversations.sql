-- Conversations table
CREATE TABLE IF NOT EXISTS conversations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    type ENUM('private', 'group') NOT NULL,
    -- For private chats
    participant1_id INT DEFAULT NULL,
    participant2_id INT DEFAULT NULL,
    -- For group chats
    group_id INT DEFAULT NULL,
    last_message_id BIGINT DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (participant1_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (participant2_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (group_id) REFERENCES `groups`(id) ON DELETE CASCADE,

    INDEX idx_participants (participant1_id, participant2_id),
    INDEX idx_group_id (group_id),
    INDEX idx_updated_at (updated_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
