# StudyPet

StudyPet is a virtual study companion. Students adopt a pet, manage assignments, and earn XP and coins by completing tasks and focus sessions. Food costs coins and increases the pet's happiness.

## Run locally on your Mac

You need Python 3.10+ and a running MySQL server. MySQL Workbench is a client you can use to run the SQL files.

### 1. Prepare MySQL

1. In MySQL Workbench, connect to your local MySQL server. For a fresh database, open and run **studypet_detabase.sql**. The spelling is from the team's original repository. If your existing `StudyPet` database already has the original six tables, start with the next step.
2. Open and run **studypet_integration.sql** to add task priority, active timer storage, and the food catalog. You can run this integration script again if needed. Keep the original database testing script for a separate test database or a disposable instance. Its sample accounts and intentional failure cases are for SQL testing.
3. Use a MySQL account with access to the `StudyPet` database. To create a dedicated local account, run the following as your MySQL administrator and substitute your own password.

   ```sql
   CREATE USER 'studypet'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_A_LOCAL_PASSWORD';
   GRANT SELECT, INSERT, UPDATE, DELETE ON StudyPet.* TO 'studypet'@'127.0.0.1';
   ```

### 2. Start the website

Open this folder in VS Code and open **Terminal → New Terminal**. In your Mac's default zsh shell, run:

```zsh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
export STUDYPET_DB_USER=studypet
read -rs 'STUDYPET_DB_PASSWORD?MySQL password: '
export STUDYPET_DB_PASSWORD
export STUDYPET_SECRET="$(python -c 'import secrets; print(secrets.token_hex(32))')"
python app.py
```

If you use an existing MySQL user, set `STUDYPET_DB_USER` to that name. The default database host and port are `127.0.0.1:3306`. Set `STUDYPET_DB_HOST` or `STUDYPET_DB_PORT` if your local server uses a different address.

Open [http://127.0.0.1:5001](http://127.0.0.1:5001) in your browser. Use this URL so the pages can call the Python server. StudyPet's server is configured for a local demo. Keep the terminal running while you use it. Use a new demo email and a password with at least eight characters.

The generated session secret lasts for the current terminal session. Restarting with a new secret requires browser users to sign in again. Account data stays in MySQL.


## Database behavior

The browser sends requests to the Flask server, which validates inputs and uses the signed-in user's ID for account-specific queries. MySQL stores accounts and password hashes, tasks, pets, study sessions, and feeding history. Task completion, timer completion, and feeding each save the related records in a database transaction. Completed tasks and finished timers award rewards once. A study session that reaches zero while the page is closed is finalized when the user reopens the Study Timer.

The previous frontend used browser session storage. Create a new account to demo the MySQL-backed version. The SQL file from the team and the existing testing report are included for reference.
