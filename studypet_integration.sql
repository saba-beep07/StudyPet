USE StudyPet;

-- The task form already collects priority and accepts task types up to 50 characters.
SET @priority_sql = IF(
    EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Tasks' AND COLUMN_NAME = 'priority'
    ),
    'SELECT ''Tasks.priority already exists'' AS setup_message',
    'ALTER TABLE Tasks ADD COLUMN priority VARCHAR(10) NOT NULL DEFAULT ''Medium'''
);
PREPARE priority_setup FROM @priority_sql;
EXECUTE priority_setup;
DEALLOCATE PREPARE priority_setup;

ALTER TABLE Tasks MODIFY COLUMN task_type VARCHAR(50) NOT NULL;

-- One active timer per user. Completed sessions remain in StudySessions.
CREATE TABLE IF NOT EXISTS StudyTimerState (
    user_id INT PRIMARY KEY,
    session_id INT UNIQUE NOT NULL,
    remaining_ms INT UNSIGNED NOT NULL,
    running_since DATETIME(6) NULL,
    FOREIGN KEY (user_id) REFERENCES Users(user_id),
    FOREIGN KEY (session_id) REFERENCES StudySessions(session_id)
);

-- Match the website's food choices on new installations.
-- Preserve catalog values already configured in an existing database.
INSERT INTO Items (item_name, item_type, coin_cost, happiness_increase)
VALUES ('Apple', 'Food', 5, 10), ('Carrot', 'Food', 10, 20), ('Cake', 'Food', 20, 40)
ON DUPLICATE KEY UPDATE item_name = Items.item_name;
