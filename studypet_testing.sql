-- StudyPet Database Testing
-- Completed by: Saba Wali
-- Assignment 4: Database
-- Testing Environment: MySQL Workbench
-- Date: November 23, 2026
--
-- Run on a fresh StudyPet database after executing
-- studypet_database.sql.
-- Execute each test separately.
-- Tests 5 and 6 intentionally produce errors.

USE StudyPet;

-- TEST 1: Verify all six database tables
SHOW TABLES;


-- TEST 2: Verify foreign key relationships
SELECT TABLE_NAME, COLUMN_NAME,
       REFERENCED_TABLE_NAME,
       REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE()
AND REFERENCED_TABLE_NAME IS NOT NULL;


-- TEST 3: Insert a sample user
INSERT INTO Users
(full_name, email, password_hash, created_at)
VALUES
('Test User', 'test@example.com', 'test_hash', NOW());

SET @test_user_id = LAST_INSERT_ID();

SELECT * FROM Users;


-- TEST 4: Insert a sample pet
INSERT INTO Pets
(user_id, pet_name, pet_type, adopted_at)
VALUES
(@test_user_id, 'Mochi', 'Cat', NOW());

SET @test_pet_id = LAST_INSERT_ID();

SELECT * FROM Pets;


-- TEST 5: Verify duplicate email prevention
-- Expected: Error Code 1062
INSERT INTO Users
(full_name, email, password_hash, created_at)
VALUES
('Duplicate User', 'test@example.com', 'test_hash', NOW());


-- TEST 6: Verify foreign key enforcement
-- Expected: Error Code 1452
-- Assumes user ID 9999 does not exist.
INSERT INTO Pets
(user_id, pet_name, pet_type, adopted_at)
VALUES
(9999, 'Invalid Pet', 'Cat', NOW());


-- TEST 7: Update pet rewards
UPDATE Pets
SET xp = 100, coins = 50, happiness = 80
WHERE user_id = @test_user_id;

SELECT * FROM Pets;


-- TEST 8: Verify DELETE operation
INSERT INTO Users
(full_name, email, password_hash, created_at)
VALUES
('Temporary User', 'delete@example.com', 'test_hash', NOW());

DELETE FROM Users
WHERE email = 'delete@example.com';

SELECT * FROM Users;


-- TEST 9: Populate Tasks table
INSERT INTO Tasks
(user_id, task_title, task_type, due_date,
is_completed, created_at, completed_at)
VALUES
(@test_user_id, 'Complete Database Assignment',
'Assignment', '2026-11-25', 1, NOW(), NOW()),

(@test_user_id, 'Study for Final Exam',
'Exam', '2026-12-10', 0, NOW(), NULL),

(@test_user_id, 'Review Lecture Notes',
'Study', '2026-11-30', 0, NOW(), NULL);

SELECT * FROM Tasks;


-- TEST 10: Populate StudySessions table
INSERT INTO StudySessions
(user_id, start_time, end_time, duration_minutes,
session_status, xp_earned, coins_earned)
VALUES
(@test_user_id, '2026-11-23 14:00:00',
'2026-11-23 14:25:00', 25, 'Completed', 25, 10),

(@test_user_id, '2026-11-23 15:00:00',
'2026-11-23 15:50:00', 50, 'Completed', 50, 20);

SELECT * FROM StudySessions;


-- TEST 11: Populate Items table
INSERT INTO Items
(item_name, item_type, coin_cost, happiness_increase)
VALUES
('Apple', 'Food', 5, 10),
('Carrot', 'Food', 10, 15),
('Premium Treat', 'Food', 20, 25);

SELECT * FROM Items;

SET @apple_id = (
    SELECT item_id FROM Items WHERE item_name = 'Apple'
);

SET @carrot_id = (
    SELECT item_id FROM Items WHERE item_name = 'Carrot'
);


-- TEST 12: Populate FeedingTransactions table
INSERT INTO FeedingTransactions
(pet_id, item_id, quantity, coins_spent,
happiness_gained, fed_at)
VALUES
(@test_pet_id, @apple_id, 1, 5, 10, NOW()),
(@test_pet_id, @carrot_id, 1, 10, 15, NOW());

SELECT * FROM FeedingTransactions;


-- FINAL VERIFICATION: Display all populated tables
SELECT * FROM Users;
SELECT * FROM Pets;
SELECT * FROM Tasks;
SELECT * FROM StudySessions;
SELECT * FROM Items;
SELECT * FROM FeedingTransactions;

-- End of database testing script