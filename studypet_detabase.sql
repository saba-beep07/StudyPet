CREATE DATABASE IF NOT EXISTS StudyPet;
USE StudyPet;

CREATE TABLE Users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at DATETIME NOT NULL
);
CREATE TABLE Pets (
    pet_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNIQUE NOT NULL,
    pet_name VARCHAR(30) NOT NULL,
    pet_type VARCHAR(20) NOT NULL,
    level INT NOT NULL DEFAULT 1,
    xp INT NOT NULL DEFAULT 0,
    coins INT NOT NULL DEFAULT 0,
    happiness INT NOT NULL DEFAULT 50,
    adopted_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES Users(user_id)
);
CREATE TABLE Tasks (
    task_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    task_title VARCHAR(255) NOT NULL,
    task_type VARCHAR(30) NOT NULL,
    due_date DATE NOT NULL,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL,
    completed_at DATETIME NULL,

    FOREIGN KEY (user_id) REFERENCES Users(user_id)
);
CREATE TABLE StudySessions (
    session_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    start_time DATETIME NOT NULL,
    end_time DATETIME NULL,
    duration_minutes INT NOT NULL DEFAULT 0,
    session_status VARCHAR(20) NOT NULL,
    xp_earned INT NOT NULL DEFAULT 0,
    coins_earned INT NOT NULL DEFAULT 0,

    FOREIGN KEY (user_id) REFERENCES Users(user_id)
);
CREATE TABLE Items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    item_name VARCHAR(50) UNIQUE NOT NULL,
    item_type VARCHAR(30) NOT NULL,
    coin_cost INT NOT NULL,
    happiness_increase INT NOT NULL
);
CREATE TABLE FeedingTransactions (
    transaction_id INT AUTO_INCREMENT PRIMARY KEY,
    pet_id INT NOT NULL,
    item_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    coins_spent INT NOT NULL,
    happiness_gained INT NOT NULL,
    fed_at DATETIME NOT NULL,

    FOREIGN KEY (pet_id) REFERENCES Pets(pet_id),
    FOREIGN KEY (item_id) REFERENCES Items(item_id)
);


SHOW TABLES FROM StudyPet;