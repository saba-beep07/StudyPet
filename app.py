import os
from contextlib import contextmanager
from datetime import date, datetime, timezone

import mysql.connector
from flask import Flask, abort, jsonify, request, send_from_directory, session
from mysql.connector import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

app = Flask(__name__, static_folder=None)
app.config.update(
    SECRET_KEY=os.environ.get("STUDYPET_SECRET"),
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("STUDYPET_HTTPS") == "1",
    MAX_CONTENT_LENGTH=16 * 1024,
)
PAGES = {
    "index.html", "login.html", "signup.html", "adopt.html", "dashboard.html",
    "tasks.html", "timer.html", "feed.html", "progress.html",
}


def utc_now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


@contextmanager
def database():
    connection = mysql.connector.connect(
        host=os.environ.get("STUDYPET_DB_HOST", "127.0.0.1"),
        port=int(os.environ.get("STUDYPET_DB_PORT", "3306")),
        user=os.environ.get("STUDYPET_DB_USER", "studypet"),
        password=os.environ.get("STUDYPET_DB_PASSWORD", ""),
        database="StudyPet",
        connection_timeout=5,
    )
    cursor = connection.cursor(dictionary=True, buffered=True)
    try:
        yield cursor
        connection.commit()
    except BaseException:
        connection.rollback()
        raise
    finally:
        connection.close()


@app.errorhandler(400)
@app.errorhandler(401)
@app.errorhandler(403)
@app.errorhandler(404)
@app.errorhandler(409)
@app.errorhandler(413)
def client_error(error):
    return jsonify(error=error.description), error.code


@app.errorhandler(mysql.connector.Error)
def database_error(error):
    app.logger.error("StudyPet database error (%s): %s", error.errno, error.msg)
    return jsonify(error="Database unavailable. Check the server setup and try again."), 503


@app.after_request
def prevent_cached_account_data(response):
    if request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/")
@app.get("/<page>")
def page(page="index.html"):
    if page not in PAGES:
        abort(404)
    return send_from_directory(app.root_path, page)


@app.get("/<folder>/<path:filename>")
def asset(folder, filename):
    if folder not in {"images", "css", "js"}:
        abort(404)
    return send_from_directory(os.path.join(app.root_path, folder), filename)


def user_id():
    account_id = session.get("user_id")
    if account_id is None:
        abort(401, "Please log in to continue.")
    return account_id


def body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "Expected a JSON object.")
    return data


def field(data, key, limit, label, *, strip=True):
    value = data.get(key)
    if isinstance(value, str):
        value = value.strip() if strip else value
        if 0 < len(value) <= limit:
            return value
    abort(400, f"Enter a valid {label} (up to {limit} characters).")


def email_field(data):
    email = field(data, "email", 255, "email address").lower()
    if email.count("@") != 1 or any(char.isspace() for char in email):
        abort(400, "Enter a valid email address.")
    if not all(email.split("@")):
        abort(400, "Enter a valid email address.")
    return email


@app.post("/api/signup")
def signup():
    data = body()
    name = field(data, "name", 100, "name")
    email = email_field(data)
    password = field(data, "password", 128, "password", strip=False)
    if len(password) < 8:
        abort(400, "Use at least eight characters for your password.")
    try:
        with database() as db:
            db.execute(
                "INSERT INTO Users (full_name, email, password_hash, created_at) "
                "VALUES (%s, %s, %s, %s)",
                (name, email, generate_password_hash(password, method="pbkdf2:sha256"), utc_now()),
            )
            account_id = db.lastrowid
    except IntegrityError as error:
        if error.errno == 1062:
            abort(409, "That email already has an account.")
        raise
    session.clear()
    session["user_id"] = account_id
    return jsonify(hasPet=False), 201


@app.post("/api/login")
def login():
    data = body()
    email = email_field(data)
    password = field(data, "password", 128, "password", strip=False)
    with database() as db:
        db.execute(
            "SELECT user_id, password_hash FROM Users WHERE email = %s", (email,),
        )
        account = db.fetchone()
        if not account or not check_password_hash(account["password_hash"], password):
            abort(401, "The email or password is incorrect.")
        has_pet = find_pet(db, account["user_id"]) is not None
    session.clear()
    session["user_id"] = account["user_id"]
    return jsonify(hasPet=has_pet)


@app.post("/api/logout")
def logout():
    body()
    session.clear()
    return jsonify(ok=True)


def find_pet(db, account_id, *, lock=False, required=False):
    query = (
        "SELECT pet_id, pet_name, pet_type, xp, coins, happiness, level "
        "FROM Pets WHERE user_id = %s"
    )
    db.execute(query + (" FOR UPDATE" if lock else ""), (account_id,))
    pet = db.fetchone()
    if required and pet is None:
        abort(409, "Adopt a pet before continuing.")
    return pet


@app.get("/api/account")
def account():
    account_id = user_id()
    with database() as db:
        pet = find_pet(db, account_id)
    return jsonify(pet=pet)


@app.post("/api/adopt")
def adopt():
    account_id = user_id()
    data = body()
    name = field(data, "name", 30, "pet name")
    pet_type = data.get("type")
    if pet_type not in ("Cat", "Dog", "Rabbit"):
        abort(400, "Choose a cat, dog, or rabbit.")
    try:
        with database() as db:
            db.execute(
                "INSERT INTO Pets (user_id, pet_name, pet_type, adopted_at) "
                "VALUES (%s, %s, %s, %s)", (account_id, name, pet_type, utc_now()),
            )
    except IntegrityError as error:
        if error.errno == 1062:
            abort(409, "You have already adopted a pet.")
        raise
    return jsonify(ok=True), 201


def reward_pet(db, pet, xp, coins):
    total_xp = pet["xp"] + xp
    db.execute(
        "UPDATE Pets SET xp = %s, coins = %s, level = %s WHERE pet_id = %s",
        (total_xp, pet["coins"] + coins, total_xp // 100 + 1, pet["pet_id"]),
    )


def task_list(db, account_id):
    db.execute(
        "SELECT task_id AS id, task_title AS title, task_type AS type, "
        "due_date AS date, priority, is_completed AS completed "
        "FROM Tasks WHERE user_id = %s ORDER BY due_date, task_id", (account_id,),
    )
    tasks = db.fetchall()
    for task in tasks:
        task["date"] = task["date"].isoformat()
        task["completed"] = bool(task["completed"])
    return tasks


@app.get("/api/tasks")
def get_tasks():
    account_id = user_id()
    with database() as db:
        return jsonify(tasks=task_list(db, account_id))


def task_fields(data):
    title = field(data, "title", 255, "task title")
    task_type = field(data, "type", 50, "task type")
    priority = data.get("priority")
    if priority not in ("Low", "Medium", "High"):
        abort(400, "Choose a valid task priority.")
    try:
        date_text = field(data, "date", 10, "due date")
        due_date = date.fromisoformat(date_text)
        if due_date.isoformat() != date_text or due_date.year < 1000:
            raise ValueError
    except ValueError:
        abort(400, "Enter a valid due date.")
    return title, task_type, priority, due_date


@app.post("/api/tasks")
def create_task():
    account_id = user_id()
    fields = task_fields(body())
    with database() as db:
        db.execute(
            "INSERT INTO Tasks (user_id, task_title, task_type, priority, due_date, created_at) "
            "VALUES (%s, %s, %s, %s, %s, %s)",
            (account_id, *fields, utc_now()),
        )
    return jsonify(ok=True), 201


@app.post("/api/tasks/<int:task_id>/<action>")
def change_task(task_id, action):
    account_id = user_id()
    data = body()
    with database() as db:
        db.execute(
            "SELECT is_completed FROM Tasks WHERE task_id = %s AND user_id = %s FOR UPDATE",
            (task_id, account_id),
        )
        task = db.fetchone()
        if task is None:
            abort(404, "Task not found.")
        if action == "edit":
            fields = task_fields(data)
            db.execute(
                "UPDATE Tasks SET task_title = %s, task_type = %s, priority = %s, due_date = %s "
                "WHERE task_id = %s", (*fields, task_id),
            )
        elif action == "delete":
            db.execute("DELETE FROM Tasks WHERE task_id = %s", (task_id,))
        elif action == "complete":
            if task["is_completed"]:
                return jsonify(rewarded=False)
            pet = find_pet(db, account_id, lock=True, required=True)
            db.execute(
                "UPDATE Tasks SET is_completed = TRUE, completed_at = %s WHERE task_id = %s",
                (utc_now(), task_id),
            )
            reward_pet(db, pet, 25, 10)
            return jsonify(rewarded=True)
        else:
            abort(404)
    return jsonify(ok=True)


@app.get("/api/food")
def food():
    user_id()
    with database() as db:
        db.execute(
            "SELECT item_id, item_name, coin_cost, happiness_increase "
            "FROM Items WHERE item_type = 'Food' ORDER BY coin_cost, item_id",
        )
        return jsonify(items=db.fetchall())


@app.post("/api/feed")
def feed():
    account_id = user_id()
    item_id = body().get("itemId")
    if type(item_id) is not int or not 1 <= item_id <= 2147483647:
        abort(400, "Choose a valid food item.")
    with database() as db:
        db.execute(
            "SELECT coin_cost, happiness_increase FROM Items "
            "WHERE item_id = %s AND item_type = 'Food'", (item_id,),
        )
        item = db.fetchone()
        if item is None:
            abort(404, "Food item not found.")
        pet = find_pet(db, account_id, lock=True, required=True)
        cost = item["coin_cost"]
        gain = min(100 - pet["happiness"], item["happiness_increase"])
        if pet["coins"] < cost:
            abort(409, "Not enough coins. Complete tasks to earn more.")
        if gain <= 0:
            abort(409, "Your pet is already completely happy.")
        coins = pet["coins"] - cost
        happiness = pet["happiness"] + gain
        db.execute(
            "UPDATE Pets SET coins = %s, happiness = %s WHERE pet_id = %s",
            (coins, happiness, pet["pet_id"]),
        )
        db.execute(
            "INSERT INTO FeedingTransactions (pet_id, item_id, coins_spent, happiness_gained, fed_at) "
            "VALUES (%s, %s, %s, %s, %s)", (pet["pet_id"], item_id, cost, gain, utc_now()),
        )
        return jsonify(coins=coins, happiness=happiness)


def active_timer(db, account_id):
    db.execute(
        "SELECT t.session_id, t.remaining_ms, t.running_since, s.duration_minutes "
        "FROM StudyTimerState AS t JOIN StudySessions AS s ON s.session_id = t.session_id "
        "WHERE t.user_id = %s FOR UPDATE", (account_id,),
    )
    return db.fetchone()


def remaining_ms(timer, now):
    if timer["running_since"] is None:
        return timer["remaining_ms"]
    elapsed = int((now - timer["running_since"]).total_seconds() * 1000)
    return max(0, timer["remaining_ms"] - max(0, elapsed))


def timer_details(timer, now):
    if timer is None:
        return None
    return {
        "id": timer["session_id"], "minutes": timer["duration_minutes"],
        "remainingMs": remaining_ms(timer, now), "running": timer["running_since"] is not None,
    }


def lock_account(db, account_id):
    db.execute("SELECT user_id FROM Users WHERE user_id = %s FOR UPDATE", (account_id,))
    if db.fetchone() is None:
        abort(401, "Please log in again.")


@app.get("/api/timer")
def get_timer():
    account_id = user_id()
    with database() as db:
        return jsonify(timer=timer_details(active_timer(db, account_id), utc_now()))


@app.post("/api/timer/start")
def start_timer():
    account_id = user_id()
    minutes = body().get("minutes")
    if type(minutes) is not int or not 1 <= minutes <= 120:
        abort(400, "Choose a duration between 1 and 120 minutes.")
    with database() as db:
        lock_account(db, account_id)
        if active_timer(db, account_id):
            abort(409, "A study session is already active. Reload the timer to continue it.")
        find_pet(db, account_id, lock=True, required=True)
        now = utc_now()
        db.execute(
            "INSERT INTO StudySessions (user_id, start_time, duration_minutes, session_status) "
            "VALUES (%s, %s, %s, 'in_progress')", (account_id, now, minutes),
        )
        session_id = db.lastrowid
        db.execute(
            "INSERT INTO StudyTimerState (user_id, session_id, remaining_ms, running_since) "
            "VALUES (%s, %s, %s, %s)", (account_id, session_id, minutes * 60000, now),
        )
        return jsonify(timer={
            "id": session_id, "minutes": minutes, "remainingMs": minutes * 60000, "running": True,
        }), 201


@app.post("/api/timer/<int:session_id>/<action>")
def change_timer(session_id, action):
    account_id = user_id()
    body()
    with database() as db:
        lock_account(db, account_id)
        timer = active_timer(db, account_id)
        if timer is None or timer["session_id"] != session_id:
            if action == "finish":
                db.execute(
                    "SELECT xp_earned AS xp, coins_earned AS coins FROM StudySessions "
                    "WHERE session_id = %s AND user_id = %s AND session_status = 'completed'",
                    (session_id, account_id),
                )
                reward = db.fetchone()
                if reward is not None:
                    return jsonify(timer=None, reward=reward)
            abort(404, "This session is no longer active. Reload the timer.")
        now = utc_now()
        remaining = remaining_ms(timer, now)
        if action == "pause":
            timer["remaining_ms"] = remaining
            timer["running_since"] = None
        elif action == "resume":
            if timer["running_since"] is None:
                timer["running_since"] = now
        elif action == "reset":
            db.execute("DELETE FROM StudyTimerState WHERE user_id = %s", (account_id,))
            db.execute(
                "UPDATE StudySessions SET session_status = 'cancelled', end_time = %s, "
                "duration_minutes = 0 WHERE session_id = %s", (now, session_id),
            )
            return jsonify(timer=None)
        elif action == "finish":
            if remaining > 0:
                return jsonify(timer=timer_details(timer, now))
            pet = find_pet(db, account_id, lock=True, required=True)
            xp = timer["duration_minutes"]
            coins = xp * 2 // 5
            db.execute(
                "UPDATE StudySessions SET end_time = %s, session_status = 'completed', "
                "xp_earned = %s, coins_earned = %s WHERE session_id = %s",
                (now, xp, coins, session_id),
            )
            reward_pet(db, pet, xp, coins)
            db.execute("DELETE FROM StudyTimerState WHERE user_id = %s", (account_id,))
            return jsonify(timer=None, reward={"xp": xp, "coins": coins})
        else:
            abort(404)
        db.execute(
            "UPDATE StudyTimerState SET remaining_ms = %s, running_since = %s WHERE user_id = %s",
            (timer["remaining_ms"], timer["running_since"], account_id),
        )
        return jsonify(timer=timer_details(timer, now))


@app.get("/api/progress")
def progress():
    account_id = user_id()
    with database() as db:
        pet = find_pet(db, account_id)
        db.execute(
            "SELECT COUNT(*) AS total FROM Tasks WHERE user_id = %s AND is_completed = TRUE",
            (account_id,),
        )
        completed_tasks = db.fetchone()["total"]
        db.execute(
            "SELECT end_time, duration_minutes AS minutes FROM StudySessions "
            "WHERE user_id = %s AND session_status = 'completed' AND end_time IS NOT NULL "
            "ORDER BY end_time", (account_id,),
        )
        history = [
            {"date": row["end_time"].isoformat() + "Z", "minutes": row["minutes"]}
            for row in db.fetchall()
        ]
    return jsonify(
        pet=pet, completedTasks=completed_tasks, history=history,
        studyMinutes=sum(entry["minutes"] for entry in history),
    )


if __name__ == "__main__":
    if not app.secret_key or len(app.secret_key) < 32:
        raise SystemExit("Set STUDYPET_SECRET to a random value of at least 32 characters.")
    app.run(host="127.0.0.1", port=int(os.environ.get("STUDYPET_PORT", "5001")))
